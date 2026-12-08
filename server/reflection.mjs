const headings = /(?:Где усилить вклад|Где вклад будет заметен|Стоперы и риски|Первый шаг)/iu;

// Keep model fields separate until validated; prose cannot silently become a heading.
export function reflectionText(result, title) {
  if (title === 'Первый шаг') {
    const labels = ['Начать', 'Продолжить', 'Сократить'];
    if (!Array.isArray(result?.directions) || result.directions.length !== 3) throw new Error('Нужны три directions: Начать, Продолжить, Сократить.');
    return labels.map(label => {
      const direction = result.directions.find(item => item?.title === label);
      if (!direction || !Array.isArray(direction.items) || direction.items.length !== 2 || direction.items.some(item => typeof item !== 'string' || !item.trim() || item.length > 220)) throw new Error('У каждого направления нужны два коротких завершённых действия.');
      return label + ': ' + direction.items.map(item => item.replace(/\s+/gu, ' ').trim()).join('; ');
    }).join('\n');
  }
  if (!Array.isArray(result?.entries) || result.entries.length !== 3) throw new Error('Нужны ровно три entries с отдельными title и text, без соседних разделов.');
  const seen = new Set();
  return result.entries.map(entry => {
    if (typeof entry?.title !== 'string' || typeof entry.text !== 'string') throw new Error('У каждого пункта нужны title и text.');
    const heading = entry.title.trim();
    const text = entry.text.replace(/\s+/gu, ' ').trim();
    if (!heading || heading.length > 90 || /[:—–\n]/u.test(heading) || !text || text.length > 450 || /(?:…|\.\.\.)$/u.test(text) || !/[.!?]$/u.test(text) || headings.test(heading + ' ' + text) || seen.has(heading.toLowerCase())) throw new Error('Заголовок до 90 символов, пояснение до 450. Пояснение заканчивается завершённым предложением с точкой. Без названий разделов, повторов и склеенных пунктов.');
    seen.add(heading.toLowerCase());
    return heading + ' — ' + text;
  }).join('\n');
}

export function reflectionFormat(title) {
  const schema = title === 'Первый шаг'
    ? '"directions":[{"title":"Начать","items":["действие 1","действие 2"]},{"title":"Продолжить","items":["действие 1","действие 2"]},{"title":"Сократить","items":["действие 1","действие 2"]}]'
    : '"entries":[{"title":"короткий заголовок","text":"одно завершённое пояснение"},{"title":"другой заголовок","text":"одно завершённое пояснение"},{"title":"третий заголовок","text":"одно завершённое пояснение"}]';
  return 'Верни только JSON: {' + schema + ',"citations":[{"id":"S012","quote":"точная выдержка"}]}. Не добавляй поле text вне entries, названия разделов или соседние разделы.';
}
