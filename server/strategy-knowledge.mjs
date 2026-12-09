import { readFile } from 'node:fs/promises';

const stopwords = new Set((
  'чтобы какой какие какие-то для есть если когда также этого этот эти это уже как что чем где при или про всех все нужно надо можно ' +
  'будет было может могут свой свою свои моя моего моих мой моей дней план составь предложи стратегией стратегии стратегию стратегия ' +
  'загруженных материалов материал файл файлa данных сбер сбера каждый каждом скажи расскажи объясни раздел источник 2029'
).split(' '));

export const normalizeEvidence = text => text.replace(/\s+/gu, ' ').trim();

function terms(text) {
  return new Set((text.toLowerCase().replace(/ё/g, 'е').match(/[\p{L}\p{N}]{3,}/gu) ?? [])
    .filter(word => !stopwords.has(word))
    .map(word => word.length > 6 ? word.slice(0, 5) : word));
}

function originUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password ? url : null;
  } catch {
    return null;
  }
}

export function prepareStrategyKnowledge(corpus) {
  if (!corpus || typeof corpus.version !== 'string' || !corpus.version.trim() || corpus.version.length > 100 ||
      typeof corpus.title !== 'string' || !corpus.title.trim() || corpus.title.length > 200 ||
      !originUrl(corpus.url) || !/^[a-f0-9]{64}$/.test(corpus.sha256) ||
      !Array.isArray(corpus.passages) || corpus.passages.length < 1 || corpus.passages.length > 600) {
    throw new Error('Invalid Strategy 2029 corpus metadata.');
  }
  const ids = new Set();
  const passages = corpus.passages.map(passage => {
    if (!passage || !/^S[0-9]{3}$/.test(passage.id) || ids.has(passage.id) ||
        typeof passage.text !== 'string' || !passage.text.trim() || passage.text.length > 2200 ||
        typeof passage.section !== 'string' || !passage.section.trim() || passage.section.length > 160 ||
        !(passage.page === null || (Number.isSafeInteger(passage.page) && passage.page > 0))) {
      throw new Error('Invalid Strategy 2029 passage.');
    }
    ids.add(passage.id);
    return { ...passage, tokens: terms(passage.section + ' ' + passage.text) };
  });
  const frequencies = new Map();
  for (const { tokens } of passages) {
    for (const token of tokens) frequencies.set(token, (frequencies.get(token) ?? 0) + 1);
  }
  return { title: corpus.title, url: corpus.url, version: corpus.version, sha256: corpus.sha256, passages, frequencies };
}

export async function loadStrategyKnowledge(path) {
  if (!path) return null;
  return prepareStrategyKnowledge(JSON.parse(await readFile(path, 'utf8')));
}

export function findStrategyPassages(knowledge, query, context, documents) {
  const sources = [
    { tokens: terms(query), weight: 3 },
    { tokens: terms(context), weight: 1 },
    { tokens: terms(documents.map(document => document.name + ' ' + document.content).join(' ')), weight: 1 },
  ];
  return knowledge.passages
    .map(passage => {
      let score = 0;
      for (const { tokens, weight } of sources) {
        for (const term of tokens) {
          if (passage.tokens.has(term)) score += weight / Math.sqrt(knowledge.frequencies.get(term));
        }
      }
      return { passage, score };
    })
    .filter(result => result.score > 0)
    .sort((left, right) => right.score - left.score)
    .slice(0, 6)
    .map(({ passage }) => ({ id: passage.id, section: passage.section, text: passage.text, page: passage.page }));
}

export function verifyStrategySections(result, titles, knowledge, passages) {
  if (result?.status !== 'grounded' || !Array.isArray(result.sections) || result.sections.length !== titles.length) {
    throw new Error('Invalid grounded result.');
  }
  const available = new Map(passages.map(passage => [passage.id, passage]));
  return result.sections.map((section, index) => {
    if (!section || typeof section.text !== 'string' || !section.text.trim() || section.text.length > 4800 ||
        !Array.isArray(section.citations) || section.citations.length < 1 || section.citations.length > 3) {
      throw new Error('Invalid grounded section.');
    }
    const seen = new Set();
    const citations = section.citations.map(citation => {
      const passage = available.get(citation?.id);
      const quote = typeof citation?.quote === 'string' ? normalizeEvidence(citation.quote) : '';
      if (!passage || quote.length < 20 || quote.length > 420 || !normalizeEvidence(passage.text).includes(quote) ||
          seen.has(passage.id + ' ' + quote)) {
        throw new Error('Unverified Strategy 2029 citation.');
      }
      seen.add(passage.id + ' ' + quote);
      const url = originUrl(knowledge.url);
      if (passage.page && /\.pdf$/i.test(url.pathname) && !url.hash) url.hash = 'page=' + passage.page;
      return {
        id: passage.id, quote, section: passage.section, page: passage.page,
        url: url.href, version: knowledge.version, title: knowledge.title, checksum: knowledge.sha256,
      };
    });
    return { title: titles[index], text: section.text.trim(), citations };
  });
}
