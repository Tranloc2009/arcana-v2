import assert from 'node:assert/strict';
import test from 'node:test';
import { getGuestTrialReading, isGuestTrialOpen, matchesGuestTrialReplay } from './guestTrial';

const now = Date.parse('2026-12-14T16:00:00Z');
const env = { ARCANA_FREE_TRIAL: 'true', ARCANA_FREE_TRIAL_ID: 'v7-guest-full-reading', ARCANA_FREE_TRIAL_UNTIL: '2026-12-14T19:00:00Z' };
test('guest trial requires explicit rollout, future expiry, and enable flag', () => {
  assert.equal(isGuestTrialOpen({}, now), false);
  assert.equal(isGuestTrialOpen(env, now), true);
  assert.equal(isGuestTrialOpen({...env, ARCANA_FREE_TRIAL: 'false'}, now), false);
  assert.equal(isGuestTrialOpen({...env, ARCANA_FREE_TRIAL_ID: 'old'}, now), false);
  assert.equal(isGuestTrialOpen({...env, ARCANA_FREE_TRIAL_UNTIL: 'bad'}, now), false);
  assert.equal(isGuestTrialOpen(env, Date.parse(env.ARCANA_FREE_TRIAL_UNTIL)), false);
});
test('only verified live CKEY may return the whole reading', () => {
  const stored = {providerMode: 'deepseek_ckey_live', fullResponse: {structured: {title: 'reading'}, meta: {provider: 'deepseek_ckey', isMock: false, apiVerified: true, internal: 'never return'}}};
  assert.equal(getGuestTrialReading(stored, false), undefined);
  assert.equal(getGuestTrialReading({...stored, providerMode: 'staging_symbolic_preview'}, true), undefined);
  assert.equal(getGuestTrialReading({...stored, fullResponse: {...stored.fullResponse, meta: {provider: 'deepseek_ckey', isMock: true, apiVerified: false}}}, true), undefined);
  const result = getGuestTrialReading(stored, true);
  assert.ok(result);
  assert.deepEqual(result.structured, stored.fullResponse.structured);
  assert.deepEqual(result.meta, {provider: 'deepseek_ckey', isMock: false, apiVerified: true, responseTimeMs: 0});
});
test('idempotent replay must match the original request and cards', () => {
  const request = {idempotencyKey: 'trial-1', question: 'same question', spreadType: 'three', cards: [{cardId:'the-fool', orientation:'upright', positionLabel:'present'}]};
  assert.equal(matchesGuestTrialReplay(request, request), true);
  assert.equal(matchesGuestTrialReplay(request, {...request, idempotencyKey: 'trial-2'}), false);
  assert.equal(matchesGuestTrialReplay(request, {...request, question: 'other question'}), false);
  assert.equal(matchesGuestTrialReplay(request, {...request, cards: [{...request.cards[0], orientation: 'reversed'}]}), false);
  assert.equal(matchesGuestTrialReplay(request, {...request, idempotencyKey: undefined}), false);
});
