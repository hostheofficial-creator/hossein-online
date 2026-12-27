// node --test worker/helios.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { answer, check, find, messages, similar, split, vectors, CHAT, LIMITS, UNKNOWN } from './helios.js';

const facts = split(readFileSync(new URL('../facts/hossein.md', import.meta.url), 'utf8'));
const asked = { question: 'What does he drive?', lang: 'en', history: [] };
// Stand-in for the vectors: counts letters. The chat gives back a fixed text
const fake = (seen = []) => ({ run: async (model, input) => {
  seen.push([model, input]);
  if (input.text) return { data: input.text.map(t => [...'abcdefghijklmnopqrstuvwxyz'].map(c => t.toLowerCase().split(c).length)) };
  return 'stream';
} });

test('facts: comments are left out, every topic has a title and a text', () => {
  assert.ok(facts.length > 15);
  assert.ok(facts[0].startsWith('Wer Max ist'));
  for (const f of facts) { assert.ok(f.split('\n').length > 1, f); assert.ok(!f.includes('<!--')); }
});
test('check: refuses empty, long and odd input, shortens the history', () => {
  for (const b of [null, {}, { question: ' ' }, { question: 5 }, { question: 'x'.repeat(LIMITS.question + 1) }, { question: 'a', history: [{ q: 1, a: 'b' }] }, { question: 'a', history: [null] }]) assert.equal(check(b), null);
  const c = check({ question: ' Hi ', lang: 'xx', history: Array(9).fill({ q: 'q', a: 'a'.repeat(5000), role: 'system' }) });
  assert.deepEqual([c.question, c.lang, c.history.length, c.history[0].a.length], ['Hi', 'de', 3, LIMITS.answer]);
  assert.deepEqual(Object.keys(c.history[0]), ['q', 'a']);
});
test('similar: same direction is 1, right angle is 0', () => {
  assert.ok(Math.abs(similar([1, 2], [2, 4]) - 1) < 1e-9); assert.equal(similar([1, 0], [0, 1]), 0); assert.equal(similar([0, 0], [1, 1]), 0);
});
test('find: a limited number of topics, vectors made once, the question before is looked up too', async () => {
  const seen = [], ai = fake(seen), own = [...facts];
  assert.equal((await find(ai, own, asked)).length, LIMITS.facts);
  await find(ai, own, { ...asked, history: [{ q: 'Before', a: 'x' }] });
  assert.equal(seen.filter(([, i]) => i.text.length === own.length).length, 1);
  assert.deepEqual(seen.at(-1)[1].text, [asked.question, 'Before\n' + asked.question]);
});
test('vectors: prepared before the first question, only the question itself is looked up', async () => {
  const seen = [], ai = fake(seen), own = [...facts]; await vectors(ai, own); await find(ai, own, asked);
  assert.deepEqual(seen.map(([, i]) => i.text.length), [own.length, 1]);
});
test('find: tries the vectors again after a failure', async () => {
  const own = [...facts]; let broken = true; const ai = fake(), run = ai.run;
  ai.run = (...a) => broken ? Promise.reject(new Error('busy')) : run(...a);
  await assert.rejects(find(ai, own, asked)); broken = false;
  assert.equal((await find(ai, own, asked)).length, LIMITS.facts);
});
test('messages: rules first, question last, the first topic always and only once', () => {
  const m = messages([facts[0], facts[3]], facts[0], { ...asked, history: [{ q: 'q', a: 'a' }] });
  assert.deepEqual(m.map(x => x.role), ['system', 'user', 'assistant', 'user']);
  assert.equal(m[0].content.split(facts[0]).length, 2); assert.equal(m.at(-1).content, asked.question);
  assert.ok(m[0].content.includes(UNKNOWN.de) && m[0].content.includes(UNKNOWN.en));
});
test('answer: the found facts go to the chat model, and its stream comes back untouched', async () => {
  const seen = []; assert.equal(await answer(fake(seen), facts, asked), 'stream');
  const [model, input] = seen.at(-1);
  assert.equal(model, CHAT); assert.equal(input.stream, true); assert.equal(input.max_completion_tokens, LIMITS.tokens);
  assert.ok(input.messages[0].content.includes('Führerschein'));
});
test('find: a visitor who leaves halfway does not keep the next one waiting', async () => {
  const own = [...facts], ai = fake(), run = ai.run; let first = true;
  ai.run = (...a) => first && a[1].text.length > 1 ? (first = false, new Promise(() => {})) : run(...a);
  find(ai, own, asked); assert.equal((await find(ai, own, asked)).length, LIMITS.facts);
});
