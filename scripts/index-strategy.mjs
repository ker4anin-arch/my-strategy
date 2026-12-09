import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { dirname, extname, resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { normalizeEvidence, prepareStrategyKnowledge } from '../server/strategy-knowledge.mjs';

const [path, version, url, output = 'knowledge/strategy-2029.json'] = process.argv.slice(2);
if (!path || !version || !url) {
  console.error('Укажи файл первоисточника, версию документа и официальный HTTPS-адрес. Четвёртый аргумент — путь к индексу.');
  process.exit(1);
}

function chunks(text) {
  const result = [];
  let remaining = normalizeEvidence(text);
  while (remaining.length > 1600) {
    const sentenceEnd = remaining.lastIndexOf('. ', 1600) + 1;
    const boundary = sentenceEnd >= 800 ? sentenceEnd : remaining.lastIndexOf(' ', 1600);
    const end = boundary > 0 ? boundary : 1600;
    result.push(remaining.slice(0, end));
    remaining = remaining.slice(end).trimStart();
  }
  if (remaining) result.push(remaining);
  return result;
}

// Строки PDF собираются в смысловые куски: заголовок остаётся рядом со своим телом,
// строка-продолжение приклеивается к предыдущей, а длинные абзацы делятся по концу
// предложения. Так модель получает непрерывный текст, который можно цитировать дословно.
function linesToChunks(text) {
  const result = [];
  let buffer = '';
  const flush = () => {
    const value = normalizeEvidence(buffer);
    if (value) result.push(value);
    buffer = '';
  };
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) {
      if (buffer.length >= 200) flush();
      continue;
    }
    if (/^\d{1,3}$/u.test(line)) continue;
    if (/^Стратегия развития Сбера 2029\s*\d*\s*$/u.test(line)) continue;
    if (!buffer) {
      buffer = line;
      continue;
    }
    buffer += ' ' + line;
    if (buffer.length >= 900 || (/[.!?;:]$/u.test(line) && buffer.length >= 320)) flush();
  }
  flush();
  return result;
}

function pdfPages(raw) {
  const pages = raw.split('\f');
  const isSberStrategy = pages[1]?.includes('Куда мы идём: целевое состояние 2029') &&
    pages[11]?.includes('Стратегическая цель 2029') && pages[20]?.includes('Вызовы и риски');

  return pages.flatMap((page, index) => {
    const number = index + 1;
    let section = 'Страница ' + number;
    if (isSberStrategy) {
      if ([1, 2, 3, 6, 11, 20, 22, 26].includes(number)) return [];
      if (number <= 5) section = 'Где мы сейчас';
      else if (number <= 10) section = 'Контекст и видение';
      else if (number === 12) section = 'Стратегическая цель и ИИ-Помощник';
      else if (number === 13) section = 'ИИ-Помощник и доверенное межагентное взаимодействие';
      else if (number === 14) section = 'Доверенное межагентное взаимодействие и экосистема';
      else if (number <= 17) section = 'Экосистема продуктов и сервисов';
      else if (number <= 19) section = 'Трансформация Сбера';
      else if (number === 21) section = 'Вызовы и риски';
      else section = 'Ограничение ответственности';
    }
    const clean = page
      .replace(/^\s*Стратегия развития Сбера 2029[ \t]+\d*[ \t]*\r?\n/gm, '')
      .replace(/(\p{Ll})-\r?\n[ \t]*(?=\p{Ll})/gu, '$1');
    return linesToChunks(clean).map(text => ({ section, page: number, text }));
  });
}

try {
  const file = await readFile(path);
  const extension = extname(path).toLowerCase();
  const passages = [];
  let raw;
  if (extension === '.pdf') {
    // Без -layout: колоночный режим перемешивает ячейки таблиц и делает цитаты невозможными.
    ({ stdout: raw } = await promisify(execFile)('pdftotext', ['-enc', 'UTF-8', resolve(path), '-'],
      { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 }));
    passages.push(...pdfPages(raw));
  } else if (['.txt', '.md'].includes(extension)) {
    raw = new TextDecoder('utf-8', { fatal: true }).decode(file);
    let heading = 'Текст стратегии';
    let body = [];
    function appendSection() {
      for (const text of chunks(body.join('\n'))) passages.push({ section: heading, page: null, text });
      body = [];
    }
    for (const line of raw.split(/\r?\n/)) {
      const match = line.match(/^#{1,6}\s+(.+?)\s*$/);
      if (match) {
        appendSection();
        heading = match[1].slice(0, 160);
      } else {
        body.push(line);
      }
    }
    appendSection();
  } else {
    throw new Error('Поддерживаются PDF с текстовым слоем, TXT и Markdown.');
  }
  if (passages.reduce((length, passage) => length + passage.text.length, 0) < 120) {
    throw new Error('Из документа не удалось извлечь достаточно текста. Для скана нужен текст с распознанным слоем.');
  }
  const corpus = {
    title: 'Стратегия Сбера 2029',
    version,
    url,
    sha256: createHash('sha256').update(file).digest('hex'),
    passages: passages.map((passage, index) => ({ id: 'S' + String(index + 1).padStart(3, '0'), ...passage })),
  };
  prepareStrategyKnowledge(corpus);
  await mkdir(dirname(output), { recursive: true });
  await writeFile(output, JSON.stringify(corpus, null, 2) + '\n', { flag: 'wx' });
  console.log('Собран индекс: ' + passages.length + ' фрагментов · ' + output);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
