import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseEntries, parseReflect } from '../src/reflection.ts';
import { sectionLines, planLines } from '../src/artifactText.ts';

test('all three risk descriptions survive long and wrapped model output', () => {
  const risks = ['Организационный риск', 'Ресурсный риск', 'Содержательный риск'].map((title, index) =>
    `${title} — ${('Проверить реальные ограничения роли. ').repeat(10)}\nПоследнее уточнение ${index}.`).join('\n');
  const parsed = parseReflect([{ text: risks }, { text: risks }, { text: 'Начать: проверить задачу; измерить эффект\nПродолжить: обсудить с командой; записать вывод\nСократить: убрать дубль; сверить результат' }]);
  assert.equal(parsed.risks.length, 3);
  assert.equal(parsed.opportunities.length, 3);
  for (let index = 0; index < 3; index++) assert(parsed.risks[index].text.endsWith(`Последнее уточнение ${index}.`));
});

test('fallback parsing retains text beyond the compact heading', () => {
  const sentence = 'Длинное описание реальной рабочей ситуации '.repeat(4);
  const [entry] = parseEntries(sentence + '. Проверить ограничения и зафиксировать следующий шаг.');
  assert((entry.title + entry.text).includes('рабочей ситуации'));
  assert(entry.text.includes(sentence.slice(90).trim()));
});

test('saved plan and answer contain results without citation payloads', () => {
  const citation = { id: 'S001', title: 'Стратегия', section: 'Раздел', page: 1, quote: 'Большая цитата из первоисточника', url: 'https://example.test/source.pdf', version: '2029', checksum: 'a'.repeat(64) };
  const sections = [{ title: 'Рекомендация', text: 'Проверить задачу на пилоте.', citations: [citation] }];
  assert.deepEqual(sectionLines(sections), ['Рекомендация\nПроверить задачу на пилоте.']);
  assert.deepEqual(planLines([{ days: 30, title: 'Пилот', detail: 'Действие: Проверить задачу', citations: [citation] }]), ['30 дней · Действие: Проверить задачу']);
  assert.equal(sections[0].citations[0].url, citation.url);
});
