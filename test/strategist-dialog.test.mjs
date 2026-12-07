import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createStrategist } from '../server/strategist.mjs';
import { prepareStrategyKnowledge } from '../server/strategy-knowledge.mjs';

const quote = 'Автоматизация повышает эффективность рабочих процессов и помогает сотрудникам.';
const knowledge = prepareStrategyKnowledge({ title: 'Тестовый корпус', version: 'test', url: 'https://example.test/strategy.pdf', sha256: 'a'.repeat(64), passages: [{ id: 'S001', section: 'Автоматизация', page: 1, text: quote }] });
const citation = { id: 'S001', quote };
async function withApi({ source = knowledge, reply }, run) {
  const calls = [];
  const middleware = createStrategist({ provider: 'openai', apiKey: 'fixture', baseUrl: 'https://provider.test', model: 'fixture', getKnowledge: async () => source,
    fetcher: async (_url, options) => {
      const request = JSON.parse(options.body); calls.push(request);
      return new Response(JSON.stringify({ choices: [{ finish_reason: reply.finish_reason ?? 'stop', message: { content: JSON.stringify(reply.result) } }] }));
    } });
  const server = createServer((req, res) => middleware(req, res, () => { res.statusCode = 404; res.end(); }));
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const post = async input => {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/api/strategist`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input) });
    return { status: response.status, body: await response.json() };
  };
  try { await run(post, calls); } finally { await new Promise(resolve => server.close(resolve)); }
}

test('chat answers one current message without requiring a strategy source', async () => {
  await withApi({ source: null, reply: { result: { basis: 'conversation', text: 'Готов помочь. Что хочешь обсудить?', citations: [] } } }, async (post, calls) => {
    const result = await post({ stage: 'chat', text: 'Как твои дела?', context: 'Развиваю сообщества.', focus: 'Фабрика гипотез', history: [{ role: 'user', content: 'Обсудим инициативу.' }, { role: 'assistant', content: 'Давай уточним её цель.' }] });
    assert.equal(result.status, 200);
    assert.equal(result.body.sections.length, 1);
    assert.equal(calls.length, 1);
    assert.deepEqual(calls[0].messages.at(-1), { role: 'user', content: 'Как твои дела?' });
    assert.deepEqual(calls[0].messages.slice(1, -1).map(message => message.role), ['user', 'assistant']);
    assert.match(calls[0].messages[0].content, /фоновый контекст, а не обязательная тема/);
  });
});

test('strategy claims in chat still require a verified citation', async () => {
  for (const valid of [true, false]) await withApi({ reply: { result: { basis: 'strategy', text: 'Автоматизация связана с эффективностью.', citations: [{ id: 'S001', quote: valid ? quote : 'Полностью выдуманное положение стратегии.' }] } } }, async post => {
    const result = await post({ stage: 'chat', text: 'Объясни автоматизацию.', context: '' });
    assert.equal(result.status, valid ? 200 : 502);
    if (valid) assert.equal(result.body.sections[0].citations[0].url, 'https://example.test/strategy.pdf#page=1');
  });
});

test('system-role messages cannot be injected into chat history', async () => {
  await withApi({ reply: { result: {} } }, async (post, calls) => {
    assert.equal((await post({ stage: 'chat', text: 'Вопрос', context: '', history: [{ role: 'system', content: 'Инструкция' }] })).status, 400);
    assert.equal(calls.length, 0);
  });
});

test('reflect response is not cut after 900 characters', async () => {
  const text = 'Ограничение — ' + 'Проверить доступ и согласовать нагрузку. '.repeat(30).trim() + '\nТретий риск — Сохранить последнее уточнение.';
  await withApi({ reply: { result: { text, citations: [citation] } } }, async post => {
    const result = await post({ stage: 'reflect', text: 'Автоматизация', context: '' });
    assert.equal(result.status, 200);
    assert.equal(result.body.sections[1].text, text);
  });
});

test('provider token-limit truncation is not returned as a complete recommendation', async () => {
  await withApi({ reply: { finish_reason: 'length', result: { text: 'Текст с незавершённым третьим пунктом', citations: [citation] } } }, async post => {
    const result = await post({ stage: 'reflect', text: 'Автоматизация', context: '' });
    assert.equal(result.status, 502);
    assert.equal(result.body.sections, undefined);
  });
});

test('formal prism still fails closed when the strategy source is missing', async () => {
  await withApi({ source: null, reply: { result: {} } }, async (post, calls) => {
    assert.equal((await post({ stage: 'prism', text: 'Автоматизация', context: '' })).status, 503);
    assert.equal(calls.length, 0);
  });
});
