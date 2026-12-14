import { TAROT_DECK_MAP } from '../deck';
import type { DrawnCard, TarotCard } from '../types';
import type {
  CrossCardEdgeV7,
  CrossCardReasoningV7,
  CrossCardRelationTypeV7,
} from './types';

type SuitKey = 'major' | 'cups' | 'wands' | 'swords' | 'pentacles';

const SUIT_THEME_VI: Record<SuitKey, string> = {
  major: 'bước ngoặt nhận thức và giá trị cốt lõi (Major Arcana)',
  cups: 'đời sống cảm xúc, sự gắn kết và nhạy cảm nội tâm (Cups / Nước)',
  wands: 'động lực, mức độ chủ động và sức bật hành động (Wands / Lửa)',
  swords: 'lý trí, ranh giới, giao tiếp và những điểm cần làm rõ (Swords / Khí)',
  pentacles: 'nhịp độ thực tế, sự nhất quán và nền tảng bền vững (Pentacles / Đất)',
};

const SUIT_ELEMENT_COMPAT: Record<string, CrossCardRelationTypeV7> = {
  'cups:swords': 'opposing_needs',
  'swords:cups': 'opposing_needs',
  'wands:pentacles': 'modification',
  'pentacles:wands': 'modification',
  'cups:pentacles': 'reinforcement',
  'pentacles:cups': 'reinforcement',
  'wands:swords': 'reinforcement',
  'swords:wands': 'reinforcement',
  'cups:wands': 'emotional_progression',
  'wands:cups': 'emotional_progression',
  'swords:pentacles': 'modification',
  'pentacles:swords': 'modification',
};

function getCardSuit(card: TarotCard): SuitKey {
  if (card.suit === 'major') return 'major';
  return (card.suit as SuitKey) ?? 'major';
}

function getCardKeyword(card: TarotCard, orientation: 'upright' | 'reversed'): string {
  if (orientation === 'reversed') {
    return card.keywordsVi[1] ?? card.keywordsVi[0] ?? card.nameVi;
  }
  return card.keywordsVi[0] ?? card.nameVi;
}

function formatCardLabel(drawn: DrawnCard, card: TarotCard): string {
  const orient = drawn.orientation === 'reversed' ? 'ngược' : 'xuôi';
  return `${card.nameVi} (${card.nameEn}, chiều ${orient}, vị trí ${drawn.positionLabel})`;
}

/**
 * Layer 11 of ARCANA V7 Pipeline: Advanced Tarot Cross-Card Reasoning Graph (§10).
 * Synthesizes multi-card relations (reinforcement, modification, opposing_needs,
 * obstacle_explanation, shared_theme, emotional_progression, transformation)
 * strictly as reflective symbolism — never claiming objective proof of third-party thoughts.
 */
export function buildCrossCardReasoningV7(drawnCards: DrawnCard[]): CrossCardReasoningV7 {
  const suitDistribution: Record<SuitKey, number> = {
    major: 0,
    cups: 0,
    wands: 0,
    swords: 0,
    pentacles: 0,
  };

  const resolved: Array<{ drawn: DrawnCard; card: TarotCard; suit: SuitKey }> = [];
  let majorArcanaCount = 0;
  let reversedCount = 0;

  for (const drawn of drawnCards) {
    const card = TAROT_DECK_MAP[drawn.cardId];
    if (!card) continue;
    const suit = getCardSuit(card);
    suitDistribution[suit] += 1;
    if (suit === 'major') majorArcanaCount += 1;
    if (drawn.orientation === 'reversed') reversedCount += 1;
    resolved.push({ drawn, card, suit });
  }

  const edges: CrossCardEdgeV7[] = [];

  for (let i = 0; i < resolved.length; i += 1) {
    for (let j = i + 1; j < resolved.length; j += 1) {
      // Bound pairwise edges for 10-card spreads to keep narrative crisp and focused
      if (resolved.length > 5 && j - i > 2 && i > 0) continue;

      const a = resolved[i];
      const b = resolved[j];
      const kwA = getCardKeyword(a.card, a.drawn.orientation);
      const kwB = getCardKeyword(b.card, b.drawn.orientation);
      const labelA = formatCardLabel(a.drawn, a.card);
      const labelB = formatCardLabel(b.drawn, b.card);

      let relationType: CrossCardRelationTypeV7 = 'shared_theme';
      let symbolicSynthesisVi = '';

      const bPosLower = b.drawn.positionLabel.toLowerCase();
      const aPosLower = a.drawn.positionLabel.toLowerCase();

      if (bPosLower.includes('trở ngại') || bPosLower.includes('cản trở') || aPosLower.includes('trở ngại')) {
        relationType = 'obstacle_explanation';
        symbolicSynthesisVi = `${b.card.nameVi} làm rõ điểm vướng đang tác động lên ${a.card.nameVi}: năng lượng "${kwB}" cho thấy vì sao nhịp "${kwA}" chưa thể đi thẳng một mạch.`;
      } else if (a.suit === 'major' && b.suit === 'major') {
        relationType = 'transformation';
        symbolicSynthesisVi = `Hai lá Major Arcana ${a.card.nameVi} và ${b.card.nameVi} nối thành một mạch chuyển hóa rõ nét — đi từ "${kwA}" sang "${kwB}".`;
      } else if (a.suit === b.suit) {
        relationType = a.drawn.orientation === b.drawn.orientation ? 'reinforcement' : 'opposing_needs';
        symbolicSynthesisVi =
          relationType === 'reinforcement'
            ? `${b.card.nameVi} củng cố trực tiếp chủ đề của ${a.card.nameVi} trong cùng ${SUIT_THEME_VI[a.suit]}, nhấn mạnh sợi chỉ chung giữa "${kwA}" và "${kwB}".`
            : `Cùng nằm trong ${SUIT_THEME_VI[a.suit]} nhưng trái chiều xuôi/ngược, ${a.card.nameVi} ("${kwA}") và ${b.card.nameVi} ("${kwB}") phản chiếu hai nhu cầu đang kéo ngược nhau.`;
      } else if (a.drawn.orientation !== b.drawn.orientation) {
        relationType = 'modification';
        symbolicSynthesisVi = `${b.card.nameVi} (chiều ${b.drawn.orientation === 'reversed' ? 'ngược' : 'xuôi'}) điều chỉnh lại cách đọc ${a.card.nameVi}: thay vì chỉ nhìn "${kwA}", cần đặt thêm lăng kính "${kwB}" để tránh kết luận một chiều.`;
      } else {
        relationType = SUIT_ELEMENT_COMPAT[`${a.suit}:${b.suit}`] ?? 'shared_theme';
        if (relationType === 'opposing_needs') {
          symbolicSynthesisVi = `${a.card.nameVi} ("${kwA}") và ${b.card.nameVi} ("${kwB}") đặt cạnh nhau hai cực quen thuộc giữa cảm xúc và ranh giới lý trí — cả hai đều có lý do cần được lắng nghe.`;
        } else if (relationType === 'emotional_progression') {
          symbolicSynthesisVi = `Mạch đi từ ${a.card.nameVi} ("${kwA}") sang ${b.card.nameVi} ("${kwB}") gợi mở chuyển dịch từ cảm nhận bên trong sang cách bạn lựa chọn nhịp phản hồi bên ngoài.`;
        } else if (relationType === 'modification') {
          symbolicSynthesisVi = `${b.card.nameVi} ("${kwB}") bổ sung độ vững và điều tiết lại nhịp của ${a.card.nameVi} ("${kwA}"), giúp góc nhìn trở nên thực tế hơn.`;
        } else {
          symbolicSynthesisVi = `${a.card.nameVi} ("${kwA}") và ${b.card.nameVi} ("${kwB}") cộng hưởng cùng hướng, gợi ý rằng điều cần quan sát đang hiện lên khá nhất quán qua nhiều vị trí.`;
        }
      }

      edges.push({
        fromCardId: a.drawn.cardId,
        toCardId: b.drawn.cardId,
        fromCardLabelVi: labelA,
        toCardLabelVi: labelB,
        relationType,
        symbolicSynthesisVi,
        reflectiveBoundaryVi:
          'Đây là liên kết biểu tượng để soi chiếu góc nhìn và lựa chọn của bạn, không phải bằng chứng chắc chắn về suy nghĩ của người khác hay kết quả cố định.',
      });
    }
  }

  // Dominant themes (never claim user lacks a personal trait just because a suit is absent!)
  const dominantThemesVi: string[] = [];
  const sortedSuits = (Object.entries(suitDistribution) as Array<[SuitKey, number]>)
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1]);

  for (const [suit, count] of sortedSuits.slice(0, 2)) {
    dominantThemesVi.push(
      `${SUIT_THEME_VI[suit]} (${count}/${resolved.length} lá)`
    );
  }
  if (reversedCount > 0) {
    dominantThemesVi.push(
      `Có ${reversedCount}/${resolved.length} lá chiều ngược — gợi ý phần nội tâm đang chững lại, cần rà soát ranh giới hoặc còn điều chưa biểu lộ hết.`
    );
  }

  let unifiedArcVi = '';
  if (resolved.length === 0) {
    unifiedArcVi = 'Chưa có lá bài nào trong trải bài để kết nối.';
  } else if (resolved.length === 1) {
    const only = resolved[0];
    const kw = getCardKeyword(only.card, only.drawn.orientation);
    unifiedArcVi = `Trọng tâm duy nhất xoay quanh ${formatCardLabel(only.drawn, only.card)} với trục biểu tượng "${kw}", mời bạn quan sát điều đang hiện rõ nhất thay vì suy đoán quá xa.`;
  } else {
    const first = resolved[0];
    const last = resolved[resolved.length - 1];
    const primaryEdge = edges[0];
    unifiedArcVi = `Mạch tổng thể của trải bài đi từ ${first.card.nameVi} (${first.drawn.positionLabel}) đến ${last.card.nameVi} (${last.drawn.positionLabel}), tập trung vào ${dominantThemesVi[0] ?? 'nhịp chuyển biến hiện tại'}. ${primaryEdge ? primaryEdge.symbolicSynthesisVi : ''}`.trim();
  }

  return {
    edges,
    dominantThemesVi,
    majorArcanaCount,
    reversedCount,
    suitDistribution,
    unifiedArcVi,
  };
}
