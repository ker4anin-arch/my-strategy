import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planFields } from '../src/planFromContext.ts';

test('plan fields preserve multiline generated content and colons inside values', () => {
  assert.deepEqual(planFields('Действие: Проверить отчёт\nи сверить данные\nМетрика: Время: 30 минут\nМоя работа: Убрать копирование\nОпора: Эффективность'), {
    action: 'Проверить отчёт\nи сверить данные', metric: 'Время: 30 минут', work: 'Убрать копирование', basis: 'Эффективность',
  });
});

test('empty and context-only plans do not invent structured fields', () => {
  const empty = { action: '', work: '', metric: '', basis: '' };
  assert.deepEqual(planFields(''), empty);
  assert.deepEqual(planFields('Материал из файла без структурированных полей'), empty);
});
