import { resolveCardByIdOrSlug } from './deck';
import type { DrawnCard, IntentAnalysis4, TarotSuit } from './types';

export interface CourtCardProfile {
  cardId: string;
  cardNameVi: string;
  rank: 'Page' | 'Knight' | 'Queen' | 'King';
  suit: TarotSuit;
  orientation: 'upright' | 'reversed';
  archetypeRoleVi: string;
  relationalStyleVi: string;
}

export interface CrossCardCombinationInsight {
  cardsLabel: string;
  relationType: 'contrast' | 'reinforce' | 'transition' | 'court_dynamic';
  insightVi: string;
}

export interface TarotConclusionEvidenceV5 {
  conclusionVi: string;
  supportingCards: string[];
  positions: string[];
  symbols: string[];
  supportingUserFacts: string[];
  unknowns: string[];
}

export interface TarotExpertSynthesis {
  majorCount: number;
  minorCount: number;
  uprightCount: number;
  reversedCount: number;
  elementCounts: Record<string, number>;
  dominantElementVi: string;
  missingElementsVi: string[];
  courtProfiles: CourtCardProfile[];
  numerologyPatternVi: string | null;
  combinations: CrossCardCombinationInsight[];
  narrativeProgressionVi?: string;
  evidenceTrace?: TarotConclusionEvidenceV5[];
  antiDeterminismGuardVi: string;
  promptBlockVi: string;
}

const SUIT_TO_ELEMENT: Record<TarotSuit, string> = {
  wands: 'Lửa',
  cups: 'Nước',
  swords: 'Khí',
  pentacles: 'Đất',
  major: 'Nguyên mẫu Lớn',
};

const COURT_ARCHETYPES: Record<
  'Page' | 'Knight' | 'Queen' | 'King',
  { upright: string; reversed: string }
> = {
  Page: {
    upright: 'năng lượng mới mẻ, tò mò, học hỏi và cởi mở khám phá',
    reversed: 'sự thiếu kiên nhẫn, rụt rè hoặc tín hiệu còn chưa chín muồi',
  },
  Knight: {
    upright: 'động lực hành động nhanh, nhiệt huyết, sẵn sàng tiến tới',
    reversed: 'nhịp cảm xúc/hành động thất thường, vội vàng hoặc dễ chững giữa chừng',
  },
  Queen: {
    upright: 'chiều sâu nội tâm, sự tinh tế, biết nuôi dưỡng và thấu cảm vững vàng',
    reversed: 'dễ nhạy cảm quá mức, giữ phòng vệ hoặc kìm nén nhu cầu thật',
  },
  King: {
    upright: 'bản lĩnh làm chủ, tầm nhìn rõ ràng, trách nhiệm và sự chủ động trưởng thành',
    reversed: 'xu hướng kiểm soát cứng nhắc, thiếu kiên nhẫn hoặc né tránh trách nhiệm',
  },
};

function detectCourtRank(nameEn: string): 'Page' | 'Knight' | 'Queen' | 'King' | null {
  if (/^Page\b/i.test(nameEn)) return 'Page';
  if (/^Knight\b/i.test(nameEn)) return 'Knight';
  if (/^Queen\b/i.test(nameEn)) return 'Queen';
  if (/^King\b/i.test(nameEn)) return 'King';
  return null;
}

function detectMinorPipNumber(nameEn: string): number | null {
  const map: Record<string, number> = {
    Ace: 1,
    Two: 2,
    Three: 3,
    Four: 4,
    Five: 5,
    Six: 6,
    Seven: 7,
    Eight: 8,
    Nine: 9,
    Ten: 10,
  };
  const firstWord = nameEn.split(/\s+/)[0];
  return map[firstWord] ?? null;
}

const NUMEROLOGY_MEANING: Record<number, string> = {
  1: 'số 1 (Ace): mầm khởi đầu tinh khiết, cơ hội mới mở ra',
  2: 'số 2: điểm cân nhắc, đối thoại và lựa chọn song hành',
  3: 'số 3: sự mở rộng, tương tác xã hội và kết nối đầu tiên',
  4: 'số 4: nền tảng ổn định hoặc vùng an toàn cần xem lại',
  5: 'số 5: va chạm, thử thách buộc phải điều chỉnh nhịp',
  6: 'số 6: hài hòa, trao-nhận và chuyển giao êm hơn',
  7: 'số 7: tự vấn, kiểm định động lực và chiến lược',
  8: 'số 8: tăng tốc, rèn luyện kỹ năng và bước chuyển rõ rệt',
  9: 'số 9: tiệm cận độ chín, tự chủ và tổng kết cá nhân',
  10: 'số 10: hoàn tất chu kỳ cũ để bước sang chương mới',
};

/**
 * Pure local Rider-Waite-Smith Tarot Expert Knowledge Engine:
 * Synthesizes Major/Minor arcana balance, 4 Elements, Court Cards, Numerology,
 * Upright/Reversed shifts, and Cross-Card Combinations/Contrasts — strictly without
 * deterministic fortune-telling.
 */
export function buildTarotExpertSynthesis(
  drawnCards: DrawnCard[],
  intent?: IntentAnalysis4
): TarotExpertSynthesis {
  let majorCount = 0;
  let minorCount = 0;
  let uprightCount = 0;
  let reversedCount = 0;
  const elementCounts: Record<string, number> = {
    Lửa: 0,
    Nước: 0,
    Khí: 0,
    Đất: 0,
  };
  const courtProfiles: CourtCardProfile[] = [];
  const pipNumbers: number[] = [];

  for (const drawn of drawnCards) {
    const card = resolveCardByIdOrSlug(drawn.cardId);
    if (!card) continue;

    if (card.suit === 'major') majorCount += 1;
    else minorCount += 1;

    if (drawn.orientation === 'reversed') reversedCount += 1;
    else uprightCount += 1;

    const el = card.suit === 'major' ? card.elementVi : SUIT_TO_ELEMENT[card.suit];
    if (el.includes('Lửa')) elementCounts['Lửa'] += 1;
    else if (el.includes('Nước')) elementCounts['Nước'] += 1;
    else if (el.includes('Khí')) elementCounts['Khí'] += 1;
    else if (el.includes('Đất')) elementCounts['Đất'] += 1;

    const rank = detectCourtRank(card.nameEn);
    if (rank) {
      const suitFlavor: Record<TarotSuit, string> = {
        wands: 'nhiệt huyết, chủ động và giàu sức hút hành động (Lửa)',
        cups: 'tinh tế, lãng mạn và nhạy bén với cảm xúc (Nước)',
        swords: 'sắc sảo, rõ ràng và đề cao tư duy thẳng thắn (Khí)',
        pentacles: 'điềm đạm, thực tế và đáng tin cậy về lâu dài (Đất)',
        major: 'nguyên mẫu lớn',
      };
      courtProfiles.push({
        cardId: card.id,
        cardNameVi: card.nameVi,
        rank,
        suit: card.suit,
        orientation: drawn.orientation,
        archetypeRoleVi: `${card.nameVi} (${drawn.orientation === 'reversed' ? 'Ngược' : 'Xuôi'}): ${
          drawn.orientation === 'reversed'
            ? COURT_ARCHETYPES[rank].reversed
            : COURT_ARCHETYPES[rank].upright
        }`,
        relationalStyleVi: suitFlavor[card.suit],
      });
    }

    const pip = detectMinorPipNumber(card.nameEn);
    if (pip) pipNumbers.push(pip);
  }

  const sortedElements = Object.entries(elementCounts).sort((a, b) => b[1] - a[1]);
  const dominantElementVi =
    sortedElements[0] && sortedElements[0][1] > 0
      ? `${sortedElements[0][0]} (${sortedElements[0][1]} lá)`
      : 'Cân bằng đa nguyên tố';
  const missingElementsVi = sortedElements.filter(([, count]) => count === 0).map(([el]) => el);

  // Numerology pattern detection (repeated numbers or progression)
  let numerologyPatternVi: string | null = null;
  if (pipNumbers.length >= 2) {
    const freq = new Map<number, number>();
    for (const n of pipNumbers) freq.set(n, (freq.get(n) ?? 0) + 1);
    const repeated = Array.from(freq.entries()).find(([, c]) => c >= 2);
    if (repeated) {
      numerologyPatternVi = `Lặp ${NUMEROLOGY_MEANING[repeated[0]]} (${repeated[1]} lá) — nhấn mạnh cùng một bài học trọng tâm.`;
    } else if (pipNumbers[pipNumbers.length - 1] > pipNumbers[0]) {
      numerologyPatternVi = `Nhịp số tăng dần (${pipNumbers.join(' → ')}): năng lượng đang chuyển từ khởi phát sang mức trưởng thành hơn.`;
    } else if (pipNumbers[pipNumbers.length - 1] < pipNumbers[0]) {
      numerologyPatternVi = `Nhịp số giảm dần (${pipNumbers.join(' → ')}): cần lùi lại tinh giản và củng cố lại nền tảng thay vì mở rộng quá nhanh.`;
    }
  } else if (pipNumbers.length === 1) {
    numerologyPatternVi = NUMEROLOGY_MEANING[pipNumbers[0]] ?? null;
  }

  // Cross-card symbolic combinations & contrasts
  const combinations: CrossCardCombinationInsight[] = [];

  for (let i = 0; i < drawnCards.length - 1; i++) {
    const a = drawnCards[i];
    const b = drawnCards[i + 1];
    const cardA = resolveCardByIdOrSlug(a.cardId);
    const cardB = resolveCardByIdOrSlug(b.cardId);
    if (!cardA || !cardB) continue;

    const rankA = detectCourtRank(cardA.nameEn);
    const rankB = detectCourtRank(cardB.nameEn);

    // Specific high-value symbolic interaction: King of Wands upright + Knight of Cups reversed (or general King upright vs Knight reversed)
    if (
      (rankA === 'King' && a.orientation === 'upright' && rankB === 'Knight' && b.orientation === 'reversed') ||
      (rankB === 'King' && b.orientation === 'upright' && rankA === 'Knight' && a.orientation === 'reversed')
    ) {
      combinations.push({
        cardsLabel: `${cardA.nameVi} (${a.orientation === 'reversed' ? 'Ngược' : 'Xuôi'}) ↔ ${cardB.nameVi} (${b.orientation === 'reversed' ? 'Ngược' : 'Xuôi'})`,
        relationType: 'contrast',
        insightVi:
          'Sự đối lập giữa năng lượng chủ động, có tầm nhìn và bản lĩnh (King xuôi) với nhịp cảm xúc lãng mạn dễ dao động hoặc thiếu nhất quán (Knight ngược): cho thấy sự thu hút ban đầu khá rõ nhưng cần phân biệt sức hút cảm xúc nhất thời với sự chín chắn dài lâu.',
      });
      continue;
    }

    // Fire vs Water dynamic
    const elA = cardA.suit === 'major' ? cardA.elementVi : SUIT_TO_ELEMENT[cardA.suit];
    const elB = cardB.suit === 'major' ? cardB.elementVi : SUIT_TO_ELEMENT[cardB.suit];
    if (
      (elA.includes('Lửa') && elB.includes('Nước')) ||
      (elA.includes('Nước') && elB.includes('Lửa'))
    ) {
      combinations.push({
        cardsLabel: `${cardA.nameVi} ↔ ${cardB.nameVi}`,
        relationType: 'contrast',
        insightVi:
          'Tương tác Lửa–Nước tạo sức hút mạnh giữa hành động bộc trực và chiều sâu cảm xúc, nhưng dễ phát sinh hiểu lầm nếu tốc độ biểu đạt của hai phía khác nhau.',
      });
    } else if (a.orientation === 'upright' && b.orientation === 'reversed') {
      combinations.push({
        cardsLabel: `${cardA.nameVi} (Xuôi) → ${cardB.nameVi} (Ngược)`,
        relationType: 'transition',
        insightVi:
          'Động lực ban đầu khá thông suốt ở lá trước, nhưng sang lá sau gặp lực cản hoặc sự chần chừ bên trong cần điều chỉnh nhịp.',
      });
    } else if (a.orientation === 'reversed' && b.orientation === 'upright') {
      combinations.push({
        cardsLabel: `${cardA.nameVi} (Ngược) → ${cardB.nameVi} (Xuôi)`,
        relationType: 'transition',
        insightVi:
          'Nút thắt hoặc sự phân tán trước đó có dấu hiệu được tháo gỡ, chuyển sang trạng thái rõ ràng và chủ động hơn.',
      });
    } else if (cardA.suit === cardB.suit && cardA.suit !== 'major') {
      combinations.push({
        cardsLabel: `${cardA.nameVi} + ${cardB.nameVi}`,
        relationType: 'reinforce',
        insightVi: `Hai lá cùng bộ ${SUIT_TO_ELEMENT[cardA.suit]} cộng hưởng mạnh, cho thấy trọng tâm trải bài dồn rõ vào khía cạnh này.`,
      });
    }
  }

  const antiDeterminismGuardVi =
    'Nguyên tắc Tarot chuyên nghiệp V5: (1) Mọi biểu tượng từ Court Cards, Major Arcana và 4 Nguyên tố chỉ phản ánh xu hướng/khí chất — KHÔNG khẳng định cứng danh tính, ngoại hình, suy nghĩ bí mật hay sự kiện đời thực; (2) Việc trải bài thiếu một nguyên tố KHÔNG đồng nghĩa người hỏi thiếu phẩm chất tương ứng; (3) KHÔNG gán đặc điểm thực tế cho người khác chỉ dựa vào lá bài.';

  const narrativeProgressionVi =
    drawnCards.length >= 2
      ? drawnCards
          .map((d) => {
            const c = resolveCardByIdOrSlug(d.cardId);
            return `[${d.positionLabel}: ${c?.nameVi ?? d.cardId} (${d.orientation === 'reversed' ? 'Ngược' : 'Xuôi'})]`;
          })
          .join(' → ')
      : undefined;

  const evidenceTrace: TarotConclusionEvidenceV5[] = drawnCards.map((d) => {
    const c = resolveCardByIdOrSlug(d.cardId);
    return {
      conclusionVi:
        d.orientation === 'reversed'
          ? c?.reversedMeaning ?? ''
          : c?.uprightMeaning ?? '',
      supportingCards: [c?.nameVi ?? d.cardId],
      positions: [d.positionLabel],
      symbols: (c?.symbolsVi ?? []).slice(0, 3),
      supportingUserFacts: (intent?.personalFacts ?? []).slice(0, 2),
      unknowns: (intent?.unknowns ?? ['Quyết định chủ quan của đối phương và biến số thực tế ngoài trải bài']).slice(0, 2),
    };
  });

  const lines: string[] = [
    `Tỷ lệ bộ bài: ${majorCount} Ẩn Chính (Major) / ${minorCount} Ẩn Phụ (Minor) · ${uprightCount} Xuôi / ${reversedCount} Ngược.`,
    `Nguyên tố nổi trội: ${dominantElementVi}${
      missingElementsVi.length
        ? ` · Nguyên tố không xuất hiện trong trải bài này: ${missingElementsVi.join(', ')} (lưu ý: chỉ là trọng tâm lá bài hiện tại, KHÔNG mặc định người hỏi thiếu phẩm chất đó)`
        : ''
    }.`,
  ];
  if (narrativeProgressionVi) {
    lines.push(`Mạch tiến triển trải bài: ${narrativeProgressionVi}`);
  }

  if (courtProfiles.length > 0) {
    lines.push(
      `Lá Hoàng Gia (Court Cards): ${courtProfiles
        .map((c) => `${c.archetypeRoleVi} — sắc thái ${c.relationalStyleVi}`)
        .join(' | ')}`
    );
  }
  if (numerologyPatternVi) {
    lines.push(`Số học Tarot: ${numerologyPatternVi}`);
  }
  if (combinations.length > 0) {
    lines.push(
      `Tương tác liên lá nổi bật:\n${combinations
        .slice(0, 3)
        .map((c) => `- ${c.cardsLabel}: ${c.insightVi}`)
        .join('\n')}`
    );
  }
  if (intent?.primaryIntent === 'future_partner') {
    lines.push(
      'Gợi ý áp dụng cho câu hỏi Người yêu tương lai: Dùng khí chất Court Cards, biểu tượng RWS và nguyên tố để phác họa tính cách, phong thái, cách gặp gỡ và điểm hòa hợp; giữ giọng tinh tế, tránh phán cứng.'
    );
  }
  lines.push(antiDeterminismGuardVi);

  return {
    majorCount,
    minorCount,
    uprightCount,
    reversedCount,
    elementCounts,
    dominantElementVi,
    missingElementsVi,
    courtProfiles,
    numerologyPatternVi,
    combinations,
    narrativeProgressionVi,
    evidenceTrace,
    antiDeterminismGuardVi,
    promptBlockVi: lines.join('\n'),
  };
}
