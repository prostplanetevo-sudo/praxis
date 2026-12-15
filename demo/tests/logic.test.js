/* Run with: node prototype/tests/logic.test.js */
'use strict';

const assert = require('node:assert/strict');
const logic = require('../assets/js/logic.js');

let passed = 0;
function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log('ok - ' + name);
  } catch (error) {
    console.error('FAIL - ' + name);
    console.error(error);
    process.exitCode = 1;
  }
}

function fresh() {
  return logic.createInitialState();
}

test('initial state has three clients, demo balance and one AI answer', () => {
  const state = fresh();
  assert.equal(state.psychologist.clients.length, 3);
  assert.equal(state.psychologist.profile.tokens, 495);
  assert.equal(state.psychologist.aiHistory.length, 1);
  assert.ok(state.materials.some((m) => m.status === 'published'));
});

test('AI answer about loss uses published sources and charges five tokens', () => {
  const state = fresh();
  const before = state.psychologist.profile.tokens;
  const result = logic.askAI(state, 'Как помочь клиенту пережить утрату?');
  assert.equal(result.found, true);
  assert.ok(result.sources.length > 0);
  assert.equal(state.psychologist.profile.tokens, before - 5);
  assert.equal(result.charge, 5);
});

test('medical question gets the fixed referral line', () => {
  const state = fresh();
  const result = logic.askAI(state, 'У клиента депрессия и он не спит');
  assert.equal(result.found, true);
  assert.equal(result.medical, true);
  assert.equal(result.medicalLine, logic.FIXED_MEDICAL_LINE);
  assert.ok(result.sources.some((s) => s.id === 'm9'));
});

test('question without materials is refused and not charged', () => {
  const state = fresh();
  const before = state.psychologist.profile.tokens;
  const result = logic.askAI(state, 'Выпадение волос на нервной почве');
  assert.equal(result.found, false);
  assert.equal(result.charge, 0);
  assert.equal(state.psychologist.profile.tokens, before);
  assert.equal(result.sources.length, 0);
});

test('not enough tokens blocks a found answer', () => {
  const state = fresh();
  state.psychologist.profile.tokens = 0;
  const result = logic.askAI(state, 'Как помочь при утрате?');
  assert.ok(result.error);
  assert.match(result.error, /Недостаточно токенов/);
});

test('expert upload -> moderation -> publication makes a new source findable', () => {
  const state = fresh();
  const created = logic.uploadMaterial(state, {
    title: 'Сон и тревога',
    topic: 'Тревога и паника',
    type: 'Текст',
    rights: 'Права подтверждены (демо)',
    description: 'Режим и вечерние привычки помогают при тревоге.',
    keywords: 'сон, тревога, засыпание',
  });
  assert.ok(created.material);
  assert.equal(created.material.status, 'draft');

  assert.ok(logic.submitMaterial(state, created.material.id).material);
  const mat = state.materials.find((m) => m.id === created.material.id);
  assert.equal(mat.status, 'under_review');

  const answerBefore = logic.answerQuestion(state, 'Тревога и сон');
  assert.equal(answerBefore.sources.some((s) => s.id === mat.id), false);

  assert.ok(logic.publishMaterial(state, mat.id).material);
  const answerAfter = logic.answerQuestion(state, 'Тревога и сон');
  assert.equal(answerAfter.found, true);
  assert.equal(answerAfter.sources[0].id, mat.id);
});

test('returned material needs a reason and can be resubmitted', () => {
  const state = fresh();
  const material = state.materials.find((m) => m.status === 'under_review');
  assert.ok(material);
  assert.ok(logic.returnMaterial(state, material.id, 'Нет источника прав.').material);
  assert.equal(material.status, 'returned');
  assert.equal(material.returnReason, 'Нет источника прав.');
  assert.ok(logic.submitMaterial(state, material.id).material);
  assert.equal(material.status, 'under_review');
});

test('client create/delete and session/note actions', () => {
  const state = fresh();
  const created = logic.addClient(state, 'Клиент Г.');
  assert.ok(created.client);
  assert.ok(logic.addClient(state, 'Клиент Г.').error);

  const session = logic.addSession(state, {
    clientId: created.client.id,
    date: logic.isoOffset(2),
    time: '12:00',
    topic: 'Первая встреча',
  });
  assert.ok(session.session);
  assert.ok(logic.addNote(state, session.session.id, 'Первая заметка.').note);
  assert.equal(session.session.notes.length, 1);

  assert.equal(logic.deleteClient(state, created.client.id), true);
  assert.equal(state.psychologist.sessions.some((s) => s.clientId === created.client.id), false);
});

test('session starts, finishes and saves a note', () => {
  const state = fresh();
  const planned = state.psychologist.sessions.find((s) => s.status === 'planned');
  assert.ok(planned);
  assert.ok(logic.startSession(state, planned.id).session);
  assert.equal(state.psychologist.activeSession.sessionId, planned.id);
  assert.ok(logic.finishSession(state, planned.id, 'Итог сессии.').session);
  assert.equal(planned.status, 'completed');
  assert.equal(state.psychologist.activeSession, null);
  assert.ok(planned.notes.some((n) => n.text === 'Итог сессии.'));
});

test('payout respects the minimum and can be requested once', () => {
  const state = fresh();
  const ok = logic.requestPayout(state);
  assert.equal(ok.amount, 8400);
  assert.equal(state.expert.payouts.available, 0);
  assert.equal(state.expert.payouts.requestedAmount, 8400);
  assert.ok(logic.requestPayout(state).error);

  const low = fresh();
  low.expert.payouts.available = 4999;
  assert.ok(logic.requestPayout(low).error);
});

test('export contains only the selected client and their sessions', () => {
  const state = fresh();
  const data = logic.exportClientData(state, 'client-a');
  assert.ok(data);
  assert.equal(data.client.alias, 'Клиент А.');
  assert.ok(data.sessions.length > 0);
  assert.ok(data.sessions.every((s) => s.topic));
});

console.log('\n' + passed + ' tests passed');
