/** Expiring guest trial; the existing signed-guest, quota and budget gates remain mandatory. */
export function isGuestTrialOpen(env: Record<string, string | undefined>, nowMs = Date.now()): boolean {
  const expiresAt = Date.parse(env.ARCANA_FREE_TRIAL_UNTIL ?? '');
  return env.ARCANA_FREE_TRIAL === 'true' &&
    env.ARCANA_FREE_TRIAL_ID === 'v7-guest-full-reading' &&
    Number.isFinite(expiresAt) && expiresAt > nowMs;
}

type TrialCard = { cardId: string; orientation: string; positionLabel: string };
type TrialRequest = { idempotencyKey?: string | null; question: string; spreadType: string; cards: TrialCard[] };

export function matchesGuestTrialReplay(stored: TrialRequest, request: TrialRequest): boolean {
  return Boolean(request.idempotencyKey) &&
    stored.idempotencyKey === request.idempotencyKey && stored.question === request.question &&
    stored.spreadType === request.spreadType && stored.cards.length === request.cards.length &&
    stored.cards.every((card, i) => card.cardId === request.cards[i].cardId &&
      card.orientation === request.cards[i].orientation && card.positionLabel === request.cards[i].positionLabel);
}

export function getGuestTrialReading(stored: { providerMode: string; fullResponse: Record<string, unknown> }, enabled: boolean) {
  if (!enabled || stored.providerMode !== 'deepseek_ckey_live') return undefined;
  const { structured, meta } = stored.fullResponse;
  if (!structured || typeof structured !== 'object' || Array.isArray(structured) || !meta || typeof meta !== 'object') return undefined;
  const m = meta as Record<string, unknown>;
  if (m.provider !== 'deepseek_ckey' || m.isMock !== false || m.apiVerified !== true) return undefined;
  return { structured, meta: { provider: 'deepseek_ckey', isMock: false, apiVerified: true,
    responseTimeMs: typeof m.responseTimeMs === 'number' ? m.responseTimeMs : 0 } };
}
