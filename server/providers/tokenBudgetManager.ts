/**
 * Token Budget Manager V5 (Commercial Edition)
 *
 * Design Principles (§19 & §20):
 * - Target input budget: ~2,000–3,500 estimated tokens for normal Hybrid readings.
 * - NEVER truncates the user's valid question or the model's output by characters.
 * - Trims ONLY lower-priority optional augmentation blocks (excess corpus passages,
 *   excess few-shot examples, older conversation history) when approaching budget.
 * - Explicitly marks pre-call counts as `estimated` (never claims exact upstream tokenization);
 *   post-call cost/accounting always prefers actual provider `usage` metrics when reported.
 */

export interface TokenBudgetAllocation {
  maxInputTokensTarget: number;
  maxFewShotTokens: number;
  maxCorpusPassages: number;
  maxHistoryTurns: number;
  estimatedTokens: {
    systemPrompt: number;
    userQuestionAndCards: number;
    contextSnapshot: number;
    corpusPassages: number;
    fewShot: number;
    historySummary: number;
    totalEstimatedInput: number;
  };
  trimmedComponents: string[];
  estimationDisclaimerVi: string;
}

export const DEFAULT_INPUT_TOKEN_TARGET = 3200;
export const DEFAULT_FEWSHOT_TOKEN_CAP = 420;
export const MIN_CORPUS_PASSAGES = 4;
export const MAX_CORPUS_PASSAGES = 10;

/**
 * Conservative local token estimator for accented Vietnamese + Latin prompt text (~2.0 chars/token,
 * calibrated from real DeepSeek V4.1 Flash upstream usage telemetry).
 * Explicitly an estimate — post-call billing always prefers actual provider `usage` metrics.
 */
export function estimateVietnameseTokens(text: string): number {
  if (!text) return 0;
  return Math.ceil(text.length / 2.0);
}

/**
 * Summarizes older conversation turns locally (0 API calls) so multi-turn follow-ups
 * preserve key facts and decisions without blowing up input token cost.
 */
export function summarizeHistoryLocally(
  turns: Array<{ role: 'user' | 'reader'; content: string }>,
  maxRecentTurns = 4,
  maxCharsPerTurn = 320
): { summaryText: string; summarizedOlderCount: number } {
  if (turns.length === 0) {
    return { summaryText: '', summarizedOlderCount: 0 };
  }

  const recent = turns.slice(-maxRecentTurns);
  const older = turns.slice(0, Math.max(0, turns.length - maxRecentTurns));
  const lines: string[] = [];

  if (older.length > 0) {
    const olderUserPoints = older
      .filter((t) => t.role === 'user')
      .map((t) => t.content.replace(/\s+/g, ' ').trim().slice(0, 120))
      .filter(Boolean);
    if (olderUserPoints.length > 0) {
      lines.push(
        `[Tóm tắt ${older.length} lượt trước đó]: Người xem từng nêu: ${olderUserPoints.join(' ; ')}`
      );
    }
  }

  for (const turn of recent) {
    const label = turn.role === 'user' ? 'Người xem' : 'ARCANA';
    const compact = turn.content.replace(/\s+/g, ' ').trim();
    const snippet =
      compact.length > maxCharsPerTurn ? `${compact.slice(0, maxCharsPerTurn)}…` : compact;
    lines.push(`${label}: ${snippet}`);
  }

  return {
    summaryText: lines.join('\n'),
    summarizedOlderCount: older.length,
  };
}

/**
 * Budgets prompt components BEFORE dispatching to CKEY DeepSeek while guaranteeing:
 * 1. Full user question is NEVER truncated.
 * 2. Drawn cards & RWS expert grounding are NEVER dropped.
 * 3. Few-shot stays <= 420 estimated tokens.
 * 4. Corpus stays within 4–10 high-signal points (trimmed only if input exceeds target).
 */
export function allocatePromptTokenBudget(params: {
  systemPrompt: string;
  userQuestionAndCardsBlock: string;
  contextSnapshotBlock: string;
  corpusPassages: string[];
  fewShotBlock: string | null;
  historySummary: string;
  maxInputTokensTarget?: number;
  maxFewShotTokens?: number;
}): {
  selectedCorpusPassages: string[];
  selectedFewShotBlock: string | null;
  selectedHistorySummary: string;
  allocation: TokenBudgetAllocation;
} {
  const target = params.maxInputTokensTarget ?? DEFAULT_INPUT_TOKEN_TARGET;
  const fewShotCap = params.maxFewShotTokens ?? DEFAULT_FEWSHOT_TOKEN_CAP;
  const trimmedComponents: string[] = [];

  const systemTokens = estimateVietnameseTokens(params.systemPrompt);
  const coreTokens = estimateVietnameseTokens(params.userQuestionAndCardsBlock);
  const contextTokens = estimateVietnameseTokens(params.contextSnapshotBlock);

  let selectedHistory = params.historySummary;
  let historyTokens = estimateVietnameseTokens(selectedHistory);

  let selectedFewShot = params.fewShotBlock && params.fewShotBlock.trim() ? params.fewShotBlock.trim() : null;
  let fewShotTokens = selectedFewShot ? estimateVietnameseTokens(selectedFewShot) : 0;
  if (selectedFewShot && fewShotTokens > fewShotCap) {
    // Drop optional few-shot rather than truncating mid-sentence
    selectedFewShot = null;
    fewShotTokens = 0;
    trimmedComponents.push('fewShot_exceeded_420_token_cap');
  }

  // Keep 4–10 corpus passages initially
  let selectedPassages = params.corpusPassages.slice(0, MAX_CORPUS_PASSAGES);
  let corpusTokens = estimateVietnameseTokens(selectedPassages.join('\n'));

  const calcTotal = () =>
    systemTokens + coreTokens + contextTokens + corpusTokens + fewShotTokens + historyTokens;

  // Step 1: Trim excess corpus passages down to MIN_CORPUS_PASSAGES (4) if over target
  while (calcTotal() > target && selectedPassages.length > MIN_CORPUS_PASSAGES) {
    selectedPassages = selectedPassages.slice(0, selectedPassages.length - 1);
    corpusTokens = estimateVietnameseTokens(selectedPassages.join('\n'));
    if (!trimmedComponents.includes('corpus_trimmed_to_budget')) {
      trimmedComponents.push('corpus_trimmed_to_budget');
    }
  }

  // Step 2: Drop optional few-shot if still above target
  if (calcTotal() > target && selectedFewShot) {
    selectedFewShot = null;
    fewShotTokens = 0;
    trimmedComponents.push('fewShot_dropped_for_budget');
  }

  // Step 3: Compact history if still above target
  if (calcTotal() > target && selectedHistory.length > 480) {
    const lines = selectedHistory.split('\n');
    selectedHistory = lines.slice(-2).join('\n');
    historyTokens = estimateVietnameseTokens(selectedHistory);
    trimmedComponents.push('history_compacted_to_latest_2_turns');
  }

  return {
    selectedCorpusPassages: selectedPassages,
    selectedFewShotBlock: selectedFewShot,
    selectedHistorySummary: selectedHistory,
    allocation: {
      maxInputTokensTarget: target,
      maxFewShotTokens: fewShotCap,
      maxCorpusPassages: selectedPassages.length,
      maxHistoryTurns: 4,
      estimatedTokens: {
        systemPrompt: systemTokens,
        userQuestionAndCards: coreTokens,
        contextSnapshot: contextTokens,
        corpusPassages: corpusTokens,
        fewShot: fewShotTokens,
        historySummary: historyTokens,
        totalEstimatedInput: calcTotal(),
      },
      trimmedComponents,
      estimationDisclaimerVi:
        'Số token ước lượng cục bộ chỉ dùng để quản trị ngân sách trước khi gọi API; số token thực tế luôn ưu tiên lấy từ trường usage do nhà cung cấp CKEY trả về.',
    },
  };
}
