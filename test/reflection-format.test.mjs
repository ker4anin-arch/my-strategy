import { test } from 'node:test';
import assert from 'node:assert/strict';
import { reflectionText } from '../server/reflection.mjs';
const entries = [1, 2, 3].map(index => ({ title: 'Ограничение ' + index, text: 'Без согласованного доступа команда не сможет проверить материал до публикации.' }));
test('reflection rejects merged prose and embedded neighbouring section names', () => {
  assert.throws(() => reflectionText({ text: 'Где усилить вклад Оркестрация знаний Стоперы и риски' }, 'Стоперы и риски'));
  assert.throws(() => reflectionText({ entries: [{ title: 'Где усилить вклад', text: 'Склеенный текст.' }, ...entries.slice(1)] }, 'Стоперы и риски'));
  assert.equal(reflectionText({ entries }, 'Стоперы и риски').split('\n').length, 3);
});
test('directions require all three distinct labels and two actions each', () => {
  const directions = ['Начать', 'Продолжить', 'Сократить'].map(title => ({ title, items: ['Проверить задачу', 'Согласовать шаг'] }));
  assert.equal(reflectionText({ directions }, 'Первый шаг').split('\n').length, 3);
  assert.throws(() => reflectionText({ directions: [directions[0], directions[0], directions[2]] }, 'Первый шаг'));
});
test('reflection rejects cut endings instead of displaying them as complete items', () => {
  assert.throws(() => reflectionText({ entries: [{ title: 'Доступ к данным', text: 'Не хватает доступа для сохранения те…' }, ...entries.slice(1)] }, 'Стоперы и риски'));
});
