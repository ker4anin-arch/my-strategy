import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findStrategyPassages, prepareStrategyKnowledge, verifyStrategySections } from '../server/strategy-knowledge.mjs';

const quote = 'Пилот по автоматизации оценивается по времени выполнения операции.';
const knowledge = prepareStrategyKnowledge({
  title: 'Тестовый корпус',
  version: 'test-1',
  url: 'https://example.test/strategy.pdf',
  sha256: 'a'.repeat(64),
  passages: [
    { id: 'S001', section: 'Автоматизация', page: 12, text: quote },
    { id: 'S002', section: 'Ликвидность', page: 19, text: 'Вымышленный раздел для проверки изоляции результатов поиска.' },
  ],
});
const passages = findStrategyPassages(knowledge, 'Как пройти пилот по автоматизации?', '', []);
const resultFor = citation => ({ status: 'grounded', sections: [{ text: 'Предложение', citations: [citation] }] });

test('retrieval limits the evidence to matching passages', () => {
  assert.deepEqual(passages.map(passage => passage.id), ['S001']);
  assert.deepEqual(findStrategyPassages(knowledge, 'велоспорт', '', []), []);
  assert.equal(findStrategyPassages(knowledge, '', '', [{ name: 'Проект', content: 'автоматизация' }])[0].id, 'S001');
});

test('verified citations use server-derived page, URL and version', () => {
  const [section] = verifyStrategySections(resultFor({ id: 'S001', quote, url: 'https://other.test' }), ['Рекомендация'], knowledge, passages);
  assert.equal(section.citations[0].quote, quote);
  assert.equal(section.citations[0].url, 'https://example.test/strategy.pdf#page=12');
  assert.equal(section.citations[0].version, 'test-1');
});

test('fabricated text and citations outside the retrieved passages are rejected', () => {
  assert.throws(() => verifyStrategySections(resultFor({ id: 'S001', quote: 'Цитата, которой нет в исходном документе.' }), ['Рекомендация'], knowledge, passages));
  assert.throws(() => verifyStrategySections(resultFor({ id: 'S002', quote: knowledge.passages[1].text }), ['Рекомендация'], knowledge, passages));
  assert.throws(() => verifyStrategySections({ status: 'grounded', sections: [{ text: 'Предложение без цитаты' }] }, ['Рекомендация'], knowledge, passages));
});
