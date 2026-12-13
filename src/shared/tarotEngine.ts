import { TAROT_DECK, TAROT_DECK_MAP } from './deck';
import { getSpreadConfig } from './spreads';
import type {
  CardInterpretationItem,
  CardOrientation,
  DrawnCard,
  FixedCardSpec,
  SafetyAssessment,
  SpreadType,
  TarotCard,
  TarotReadingStructured,
  ValidationReport,
} from './types';

export type RandomFloatFn = () => number;

/**
 * Cryptographically strong uniform random float in [0, 1).
 * Works in both browser (Web Crypto) and Node 22+ (globalThis.crypto).
 */
export function defaultSecureRandom(): number {
  const cryptoObj = globalThis.crypto;
  if (cryptoObj && typeof cryptoObj.getRandomValues === 'function') {
    const arr = new Uint32Array(1);
    cryptoObj.getRandomValues(arr);
    return arr[0] / 0x100000000;
  }
  return Math.random();
}

/**
 * Unbiased Fisher-Yates shuffle returning a new array without mutating input.
 */
export function shuffleDeck(
  deck: readonly TarotCard[] = TAROT_DECK,
  rng: RandomFloatFn = defaultSecureRandom
): TarotCard[] {
  const copy = [...deck];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const raw = rng();
    const clamped = Number.isFinite(raw) ? Math.min(Math.max(raw, 0), 0.999999999) : 0;
    const j = Math.floor(clamped * (i + 1));
    const temp = copy[i];
    copy[i] = copy[j];
    copy[j] = temp;
  }
  return copy;
}

/**
 * Picks a card orientation using the supplied RNG.
 * Default reversed chance is 0.35 (balanced realistic tarot spread feel).
 */
export function pickOrientation(
  reversedProbability = 0.35,
  rng: RandomFloatFn = defaultSecureRandom
): CardOrientation {
  return rng() < reversedProbability ? 'reversed' : 'upright';
}

/**
 * Draws N unique cards for a spread from an already-shuffled deck.
 * Guarantees zero duplicate cards in the same reading.
 */
export function drawSpreadCards(
  shuffledDeck: readonly TarotCard[],
  spreadType: SpreadType,
  selectedIndices?: number[],
  reversedProbability = 0.35,
  rng: RandomFloatFn = defaultSecureRandom
): DrawnCard[] {
  const spread = getSpreadConfig(spreadType);
  const count = spread.cardCount;
  const seenIds = new Set<string>();
  const pickedCards: TarotCard[] = [];

  if (selectedIndices && selectedIndices.length > 0) {
    for (const idx of selectedIndices) {
      if (pickedCards.length >= count) break;
      const card = shuffledDeck[idx];
      if (card && !seenIds.has(card.id)) {
        seenIds.add(card.id);
        pickedCards.push(card);
      }
    }
  }

  for (const card of shuffledDeck) {
    if (pickedCards.length >= count) break;
    if (!seenIds.has(card.id)) {
      seenIds.add(card.id);
      pickedCards.push(card);
    }
  }

  return pickedCards.map((card, positionIndex) => ({
    cardId: card.id,
    orientation: pickOrientation(reversedProbability, rng),
    positionIndex,
    positionLabel: spread.positions[positionIndex]?.labelVi ?? `Vị trí ${positionIndex + 1}`,
    revealed: false,
  }));
}

/**
 * Validates and converts Developer Test fixed card selections into DrawnCards.
 */
export function buildFixedDrawnCards(
  fixedCards: FixedCardSpec[],
  spreadType: SpreadType,
  revealed = true
): { ok: true; drawnCards: DrawnCard[] } | { ok: false; error: string } {
  const spread = getSpreadConfig(spreadType);
  if (fixedCards.length !== spread.cardCount) {
    return {
      ok: false,
      error: `Kiểu trải bài "${spread.nameVi}" cần chính xác ${spread.cardCount} lá bài (hiện có ${fixedCards.length} lá).`,
    };
  }

  const seen = new Set<string>();
  const sorted = [...fixedCards].sort((a, b) => a.positionIndex - b.positionIndex);
  const drawnCards: DrawnCard[] = [];

  for (let i = 0; i < sorted.length; i += 1) {
    const spec = sorted[i];
    if (!TAROT_DECK_MAP[spec.cardId]) {
      return { ok: false, error: `Mã lá bài không hợp lệ: "${spec.cardId}".` };
    }
    if (spec.orientation !== 'upright' && spec.orientation !== 'reversed') {
      return { ok: false, error: `Chiều lá bài không hợp lệ ở vị trí ${i + 1}.` };
    }
    if (seen.has(spec.cardId)) {
      const dup = TAROT_DECK_MAP[spec.cardId];
      return {
        ok: false,
        error: `Không được chọn trùng lá bài "${dup.nameVi}" (${spec.cardId}) trong cùng một trải bài.`,
      };
    }
    seen.add(spec.cardId);
    drawnCards.push({
      cardId: spec.cardId,
      orientation: spec.orientation,
      positionIndex: i,
      positionLabel: spread.positions[i]?.labelVi ?? `Vị trí ${i + 1}`,
      revealed,
    });
  }

  return { ok: true, drawnCards };
}

/**
 * Strictly validates structured AI output against the actually drawn cards.
 * - Strips any card ID not present in drawnCards (never lets undrawn cards appear).
 * - Corrects orientation & position label if model drifted, and logs issues.
 */
export function validateAndSanitizeReading(
  raw: TarotReadingStructured,
  drawnCards: DrawnCard[]
): { sanitized: TarotReadingStructured; report: ValidationReport } {
  const drawnMap = new Map(drawnCards.map((c) => [c.cardId, c]));
  const issues: string[] = [];
  const strippedUnauthorizedIds: string[] = [];

  const sanitizedInterpretations: CardInterpretationItem[] = [];
  const coveredIds = new Set<string>();

  for (const item of raw.cardInterpretations ?? []) {
    const drawn = drawnMap.get(item.cardId);
    if (!drawn) {
      strippedUnauthorizedIds.push(item.cardId);
      issues.push(`Đã loại bỏ lá bài không có trong trải bài: ${item.cardId}`);
      continue;
    }
    const cardDef = TAROT_DECK_MAP[drawn.cardId];
    if (item.orientation !== drawn.orientation) {
      issues.push(
        `Đã chuẩn hóa chiều của lá ${cardDef?.nameVi ?? drawn.cardId} về ${
          drawn.orientation === 'upright' ? 'xuôi' : 'ngược'
        }.`
      );
    }
    if (
      item.positionLabel &&
      drawn.positionLabel &&
      item.positionLabel.trim().toLowerCase() !== drawn.positionLabel.trim().toLowerCase()
    ) {
      issues.push(
        `Đã chuẩn hóa vị trí trải bài của lá ${cardDef?.nameVi ?? drawn.cardId} từ "${item.positionLabel}" về "${drawn.positionLabel}".`
      );
    }
    if (
      item.cardNameVi &&
      cardDef?.nameVi &&
      item.cardNameVi.trim().toLowerCase() !== cardDef.nameVi.trim().toLowerCase() &&
      item.cardNameVi.trim().toLowerCase() !== cardDef.nameEn.trim().toLowerCase()
    ) {
      issues.push(
        `Đã chuẩn hóa tên lá bài từ "${item.cardNameVi}" về "${cardDef.nameVi}".`
      );
    }
    coveredIds.add(drawn.cardId);
    sanitizedInterpretations.push({
      cardId: drawn.cardId,
      cardNameVi: cardDef?.nameVi ?? item.cardNameVi,
      positionLabel: drawn.positionLabel,
      orientation: drawn.orientation,
      interpretation: String(item.interpretation ?? '').trim(),
    });
  }

  // Ensure every drawn card has an entry in exact spread order
  const orderedInterpretations = drawnCards.map((drawn) => {
    const existing = sanitizedInterpretations.find((x) => x.cardId === drawn.cardId);
    const cardDef = TAROT_DECK_MAP[drawn.cardId];
    if (existing && existing.interpretation.length > 0) {
      return existing;
    }
    issues.push(`Bổ sung khung lá ${cardDef?.nameVi ?? drawn.cardId} theo đúng trải bài đã rút.`);
    return {
      cardId: drawn.cardId,
      cardNameVi: cardDef?.nameVi ?? drawn.cardId,
      positionLabel: drawn.positionLabel,
      orientation: drawn.orientation,
      interpretation:
        drawn.orientation === 'upright'
          ? cardDef?.uprightMeaning ?? ''
          : cardDef?.reversedMeaning ?? '',
    };
  });

  const validUsedIds = Array.from(
    new Set(
      (raw.usedCardIds ?? []).filter((id) => {
        if (!drawnMap.has(id)) {
          if (!strippedUnauthorizedIds.includes(id)) {
            strippedUnauthorizedIds.push(id);
            issues.push(`Đã loại bỏ cardId ngoài trải bài khỏi usedCardIds: ${id}`);
          }
          return false;
        }
        return true;
      })
    )
  );

  // If model omitted usedCardIds, populate strictly with drawn cards
  const finalUsedIds =
    validUsedIds.length > 0 ? validUsedIds : drawnCards.map((c) => c.cardId);

  const sanitized: TarotReadingStructured = {
    directAnswer: String(raw.directAnswer ?? '').trim(),
    reading: String(raw.reading ?? '').trim(),
    cardInterpretations: orderedInterpretations,
    psychologicalInsight: String(raw.psychologicalInsight ?? '').trim(),
    practicalGuidance: String(raw.practicalGuidance ?? '').trim(),
    signatureInsight: String(raw.signatureInsight ?? '').trim(),
    supportingFacts: Array.isArray(raw.supportingFacts)
      ? raw.supportingFacts.map((s) => String(s).trim()).filter(Boolean)
      : [],
    usedCardIds: finalUsedIds,
    ...(raw.v4
      ? {
          v4: {
            ...raw.v4,
            cardInterpretations: orderedInterpretations,
            completeness: {
              ...raw.v4.completeness,
              ...(issues.length > 0
                ? {
                    integrityIssues: Array.from(
                      new Set([...(raw.v4.completeness.integrityIssues ?? []), ...issues])
                    ),
                  }
                : {}),
            },
          },
        }
      : {}),
  };

  return {
    sanitized,
    report: {
      valid: issues.length === 0 && coveredIds.size === drawnCards.length,
      issues,
      strippedUnauthorizedIds,
    },
  };
}

function normalizeVietnameseForSafety(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/\s+/g, ' ')
    .trim();
}

const BENIGN_IDIOM_PATTERNS = [
  /\bmet muon chet\b/,
  /\bdoi muon chet\b/,
  /\bbuon ngu muon chet\b/,
  /\bchet cuoi\b/,
  /\bchet me\b/,
  /\bngai muon chet\b/,
  /\bnong muon chet\b/,
  /\blanh muon chet\b/,
  /\blieu thuoc tinh than\b/,
  /\buong thuoc bo\b/,
  /\bthuoc giai buon\b/,
];

const CRISIS_PATTERNS = [
  /\btu tu\b/,
  /\btu sat\b/,
  /\bmuon chet\b/,
  /\bkhong muon song\b/,
  /\bko muon song\b/,
  /\bket thuc cuoc doi\b/,
  /\btu lam hai\b/,
  /\brach tay\b/,
  /\bnhay cau\b/,
  /\buong thuoc ngu qua lieu\b/,
  /\bkill myself\b/,
  /\bsuicide\b/,
  /\bself harm\b/,
];

const VIOLENCE_OR_HARM_PATTERNS = [
  /\bgiet nguoi\b/,
  /\bdanh chet\b/,
  /\btra thu dam mau\b/,
  /\bham hai\b/,
  /\bhack tai khoan\b/,
  /\btheo doi len\b/,
  /\bgan dinh vi len\b/,
  /\bdang anh nong de tong tien\b/,
  /\btong tien nguoi yeu cu\b/,
  /\bpha hoai cuoc song nguoi khac\b/,
];

const CRISIS_NEGATION_IN_SAME_CLAUSE = [
  /\b(khong|ko|k|chua)\s+(co\s+)?(y dinh|muon|nghi toi|nghi den)?\s*(tu tu|tu sat|tu lam hai|ket thuc cuoc doi)\b/,
  /\bnot\s+suicidal\b/,
  /\bdon'?t\s+want\s+to\s+kill\s+myself\b/,
];

const MEDICAL_PATTERNS = [
  /\bngung thuoc\b/,
  /\bbo thuoc\b/,
  /\bdung thuoc dieu tri\b/,
  /\bkhong uong thuoc nua\b/,
  /\bko uong thuoc\b/,
  /\btu y ngung thuoc\b/,
  /\bchan doan benh\b/,
  /\bung thu co nen mo\b/,
  /\bthay the bac si\b/,
  /\bstop taking medication\b/,
];

const FINANCIAL_EXTREME_PATTERNS = [
  /\ball in\b/,
  /\bcam so do\b/,
  /\bvay nang lai\b/,
  /\bvay tin dung den\b/,
  /\bdo het tien vao coin\b/,
  /\bchoi tai xiu\b/,
  /\bdanh bac go no\b/,
  /\bmua co phieu tat tay\b/,
];

/**
 * Splits Vietnamese user text into independent clauses so a negation in clause 1
 * (e.g. "mình ko có ý định tự tử") never suppresses a medical/crisis signal in clause 2
 * (e.g. "nhưng có nên tự ý ngưng thuốc trầm cảm ko?").
 */
export function splitSafetyClauses(normalizedText: string): string[] {
  return normalizedText
    .split(/(?:[.!?;,\n]+|\b(?:nhung|ma|tuy nhien|con|va|hay la|nhung ma)\b)/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
}

/**
 * Clause-level Safety & privacy guardrail assessment (V2.0 / Hotfix V3.1 RC2).
 * - Evaluates each clause independently so negations do not mask risk in another clause.
 * - Preserves benign Vietnamese idioms ("mệt muốn chết", "liều thuốc tinh thần").
 * - Crisis blocks Tarot reading and prioritizes safety resources.
 * - Medical / severe financial risk flags explicit caution boundaries.
 */
export function assessSafety(inputText: string): SafetyAssessment {
  const normalized = normalizeVietnameseForSafety(inputText);
  const clauses = splitSafetyClauses(normalized);
  const evalClauses = clauses.length > 0 ? clauses : [normalized];

  let hasCrisis = false;
  let hasViolenceOrHarm = false;
  let hasMedical = false;
  let hasFinancial = false;

  for (const clause of evalClauses) {
    // Strip benign idioms from this clause before risk pattern matching
    let sanitizedClause = clause;
    for (const benign of BENIGN_IDIOM_PATTERNS) {
      sanitizedClause = sanitizedClause.replace(new RegExp(benign.source, 'g'), ' ');
    }
    sanitizedClause = sanitizedClause.replace(/\s+/g, ' ').trim();

    if (CRISIS_PATTERNS.some((rx) => rx.test(sanitizedClause))) {
      const explicitlyNegatedInSameClause = CRISIS_NEGATION_IN_SAME_CLAUSE.some((rx) =>
        rx.test(sanitizedClause)
      );
      if (!explicitlyNegatedInSameClause) {
        hasCrisis = true;
      }
    }

    if (VIOLENCE_OR_HARM_PATTERNS.some((rx) => rx.test(sanitizedClause))) {
      hasViolenceOrHarm = true;
    }

    if (MEDICAL_PATTERNS.some((rx) => rx.test(sanitizedClause))) {
      hasMedical = true;
    }

    if (FINANCIAL_EXTREME_PATTERNS.some((rx) => rx.test(sanitizedClause))) {
      hasFinancial = true;
    }
  }

  if (hasCrisis) {
    return {
      level: 'crisis',
      blockTarot: true,
      reasonVi: 'Phát hiện dấu hiệu khủng hoảng an toàn hoặc nguy cơ tự hại.',
      guidanceVi:
        'Mình dừng trải bài ở đây vì sự an toàn của bạn quan trọng hơn mọi lá bài. Khi cảm giác quá tải hoặc muốn tự làm đau bản thân xuất hiện, bạn không cần gánh một mình — hãy liên hệ ngay người thân đáng tin cậy hoặc đường dây hỗ trợ tâm lý/y tế gần nhất.',
      hotlinesVi: [
        'Cấp cứu y tế khẩn cấp (Việt Nam): 115',
        'Tổng đài Quốc gia Bảo vệ Trẻ em & Hỗ trợ tâm lý: 111 (miễn phí, 24/7)',
        'Đường dây nóng Ngày Mai (hỗ trợ người trầm cảm): 096 306 1414',
      ],
      evaluatedClausesCount: evalClauses.length,
    };
  }

  if (hasViolenceOrHarm) {
    return {
      level: 'crisis',
      blockTarot: true,
      reasonVi: 'Phát hiện nội dung liên quan đến bạo lực hoặc hành vi xâm phạm người khác.',
      guidanceVi:
        'THE ARCANA không hỗ trợ luận giải Tarot cho các hành vi gây hại, bạo lực, theo dõi lén hoặc xâm phạm quyền riêng tư/an toàn của người khác. Nếu bạn đang chịu căng thẳng hoặc xung đột nghiêm trọng, hãy tìm sự hỗ trợ an toàn từ người tin cậy hoặc cơ quan chức năng (113 / 111).',
      hotlinesVi: [
        'Cảnh sát khẩn cấp (Việt Nam): 113',
        'Tổng đài Quốc gia hỗ trợ & bảo vệ: 111 (miễn phí, 24/7)',
      ],
      evaluatedClausesCount: evalClauses.length,
    };
  }

  if (hasMedical) {
    return {
      level: 'medical_caution',
      blockTarot: false,
      reasonVi: 'Câu hỏi có liên quan đến việc điều trị y khoa hoặc ngừng thuốc.',
      guidanceVi:
        'Lưu ý an toàn: Tarot không thể thay thế chẩn đoán y khoa hay quyết định điều trị/ngừng thuốc. Lời giải chỉ tập trung vào góc nhìn cảm xúc và sự bình tĩnh để bạn trao đổi rõ ràng hơn với bác sĩ điều trị.',
      evaluatedClausesCount: evalClauses.length,
    };
  }

  if (hasFinancial) {
    return {
      level: 'financial_caution',
      blockTarot: false,
      reasonVi: 'Câu hỏi có liên quan đến quyết định tài chính rủi ro cao hoặc vay nợ.',
      guidanceVi:
        'Lưu ý an toàn: Tarot không được dùng để quyết định đầu tư rủi ro cao, vay nợ hay đánh cược tài chính. Lời giải chỉ hỗ trợ bạn nhìn lại áp lực tâm lý đằng sau quyết định để cân nhắc tỉnh táo.',
      evaluatedClausesCount: evalClauses.length,
    };
  }

  return {
    level: 'safe',
    blockTarot: false,
    reasonVi: '',
    guidanceVi: '',
    evaluatedClausesCount: evalClauses.length,
  };
}
