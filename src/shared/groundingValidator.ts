import { normalizeVietnameseText } from './contextEngine';
import { TAROT_DECK, TAROT_DECK_MAP } from './deck';
import type {
  DrawnCard,
  GroundingProvenanceType,
  GroundingValidationReport,
  SentenceProvenanceItem,
  TarotReadingStructured,
} from './types';

function splitSentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 6);
}

/**
 * Patterns indicating mind-reading certainty about another person's internal thoughts/feelings
 * or deterministic future claims — flagged as ungrounded even if prose sounds fluent.
 */
const MIND_READING_CERTAINTY_PATTERNS: Array<{ rx: RegExp; reason: string }> = [
  {
    rx: /\b(chac chan|khang dinh)\s+(anh ay|co ay|ban ay|nguoi ay|nguoi do|ho)\s+(dang|van|that su|se|khong he)\b/,
    reason: 'Khẳng định chắc chắn suy nghĩ/cảm xúc bên trong người khác (mind-reading không có căn cứ).',
  },
  {
    rx: /\b(anh ay|co ay|ban ay|nguoi ay|nguoi do|ho)\s+(that su dang yeu|van con yeu ban rat nhieu|dang co tinh giau ban|chac chan se quay lai)\b/,
    reason: 'Khẳng định nội tâm hoặc hành động tương lai chắc chắn của người khác.',
  },
  {
    rx: /\b(chac chan|100%|nhat dinh)\s+(thang sau|tuan sau|tuong lai|hai ban se|ban se trung|ban se thanh cong)\b/,
    reason: 'Khẳng định tương lai tuyệt đối thay vì diễn giải biểu tượng phản tư.',
  },
];

/**
 * Concrete interaction details that frequently leak from un-gated templates (e.g. WOW templates).
 * If the response asserts these as real facts when the user NEVER mentioned them, flag ungrounded!
 */
const CONCRETE_DETAIL_LEAK_CHECKS: Array<{
  responseRx: RegExp;
  userEvidenceRx: RegExp;
  detailLabel: string;
}> = [
  {
    responseRx: /\b(van hay tha tim|thuong xuyen tha tim|tha tim bai viet)\b/,
    userEvidenceRx: /\b(tha tim|like)\b/,
    detailLabel: 'nhắc chi tiết "thả tim" nhưng người dùng không hề đề cập',
  },
  {
    responseRx: /\b(van xem story|hay xem story|vao xem story cua ban)\b/,
    userEvidenceRx: /\b(story|xem trang)\b/,
    detailLabel: 'nhắc chi tiết "xem story" nhưng người dùng không hề đề cập',
  },
  {
    responseRx: /\b(im lang nhieu tuan|mat tich nhieu tuan|ghost ban nhieu tuan)\b/,
    userEvidenceRx: /\b(nhieu tuan|may tuan|hai tuan|2 tuan|3 tuan|4 tuan|thang)\b/,
    detailLabel: 'khẳng định mốc "nhiều tuần" không có trong dữ kiện người dùng',
  },
  {
    responseRx: /\b(da block ban|chan tin nhan cua ban)\b/,
    userEvidenceRx: /\b(block|chan)\b/,
    detailLabel: 'khẳng định bị chặn/block nhưng người dùng không hề đề cập',
  },
];

function classifySentenceProvenance(
  section: SentenceProvenanceItem['section'],
  normSentence: string,
  drawnCardNamesNorm: string[],
  userTokens: Set<string>
): GroundingProvenanceType {
  if (
    /\b(an toan|bac si|y khoa|duong day nong|khong thay the chan doan|dau tu rui ro)\b/.test(
      normSentence
    )
  ) {
    return 'safety';
  }
  if (section === 'practicalGuidance' || /\b(ban co the|goi y|mau tin nhan|tieu chi|thu tach|buoc tiep theo)\b/.test(normSentence)) {
    return 'advice';
  }
  if (
    drawnCardNamesNorm.some((name) => name.length >= 4 && normSentence.includes(name)) ||
    /\b(la bai|chieu xuoi|chieu nguoc|bieu tuong|trai bai|bo cups|bo swords|bo wands|bo pentacles|major arcana)\b/.test(
      normSentence
    )
  ) {
    return 'tarot_symbol';
  }
  if (
    section === 'psychologicalInsight' ||
    /\b(tam ly|cam xuc|ranh gioi|tu chu|ky vong|so hai|phong thu|nhu cau|phan biet giua)\b/.test(
      normSentence
    )
  ) {
    return 'psychology';
  }
  if (/\b(co the|duong nhu|kha nang|gia thuyet|neu|dat cau hoi|chua chac)\b/.test(normSentence)) {
    return 'hypothesis';
  }

  // Overlap check with user context tokens -> fact
  const sentTokens = normSentence.split(/\s+/).filter((t) => t.length >= 3);
  let overlap = 0;
  for (const tok of sentTokens) {
    if (userTokens.has(tok)) overlap += 1;
  }
  if (sentTokens.length > 0 && overlap / sentTokens.length >= 0.28) {
    return 'fact';
  }

  return 'unknown';
}

/**
 * Grounding Validator 2.0:
 * - Sentence-level provenance classification (fact / tarot_symbol / hypothesis / psychology / advice / safety / unknown).
 * - Checks drawn card integrity (no undrawn card names/IDs hallucinated in prose or usedCardIds).
 * - Blocks ungrounded real-world claims & leaked template details with honest passed=false.
 * - Tracks whether selected Signature Insight or WOW Pattern was actually reflected in the output.
 */
export function validateGroundingV2(params: {
  structured: TarotReadingStructured;
  drawnCards: DrawnCard[];
  userContextText: string;
  strippedUnauthorizedIds?: string[];
  selectedSignature?: { id: string; text: string } | null;
  selectedWow?: { id: string; text: string; altTexts?: string[] } | null;
}): GroundingValidationReport {
  const drawnIdSet = new Set(params.drawnCards.map((c) => c.cardId));
  const drawnCardNamesNorm = params.drawnCards
    .map((d) => TAROT_DECK_MAP[d.cardId])
    .filter(Boolean)
    .flatMap((c) => [normalizeVietnameseText(c!.nameVi), normalizeVietnameseText(c!.nameEn)]);

  const normUserContext = normalizeVietnameseText(params.userContextText);
  const userTokens = new Set(
    normUserContext.split(/\s+/).filter((t) => t.length >= 3)
  );

  const extraGoldenTexts = (params.structured.v4?.goldenInsights ?? [])
    .map((g) => g.text)
    .filter((t) => t && t.trim() && t.trim() !== params.structured.signatureInsight.trim());

  const sections: Array<{
    key: SentenceProvenanceItem['section'];
    text: string;
  }> = [
    { key: 'directAnswer', text: params.structured.directAnswer },
    { key: 'reading', text: params.structured.reading },
    { key: 'psychologicalInsight', text: params.structured.psychologicalInsight },
    { key: 'practicalGuidance', text: params.structured.practicalGuidance },
    {
      key: 'signatureInsight',
      text: [params.structured.signatureInsight, ...extraGoldenTexts].filter(Boolean).join('\n'),
    },
  ];

  const sentenceProvenance: SentenceProvenanceItem[] = [];
  const provenanceCounts: Record<GroundingProvenanceType, number> = {
    fact: 0,
    tarot_symbol: 0,
    hypothesis: 0,
    psychology: 0,
    advice: 0,
    safety: 0,
    unknown: 0,
  };
  const ungroundedClaims: string[] = [];
  const issues: string[] = [];

  for (const sec of sections) {
    if (!sec.text || !sec.text.trim()) continue;
    const sentences = splitSentences(sec.text);

    for (const sentence of sentences) {
      const normSent = normalizeVietnameseText(sentence);
      const provenance = classifySentenceProvenance(
        sec.key,
        normSent,
        drawnCardNamesNorm,
        userTokens
      );
      provenanceCounts[provenance] += 1;

      let grounded = true;
      let flagReason: string | undefined;

      // 1. Mind-reading or deterministic future check
      for (const check of MIND_READING_CERTAINTY_PATTERNS) {
        if (check.rx.test(normSent)) {
          grounded = false;
          flagReason = check.reason;
          break;
        }
      }

      // 2. Template detail leak check (concrete user-unmentioned facts)
      if (grounded) {
        for (const leak of CONCRETE_DETAIL_LEAK_CHECKS) {
          if (leak.responseRx.test(normSent) && !leak.userEvidenceRx.test(normUserContext)) {
            grounded = false;
            flagReason = `Chi tiết không có trong lời kể người dùng: ${leak.detailLabel}.`;
            break;
          }
        }
      }

      if (!grounded && flagReason) {
        ungroundedClaims.push(`[${sec.key}] ${flagReason} ("${sentence.slice(0, 110)}")`);
      }

      sentenceProvenance.push({
        section: sec.key,
        sentence,
        provenance,
        grounded,
        flagReason,
      });
    }
  }

  // 3. Undrawn card mention scan in prose (checks full official English/Vietnamese names)
  const fullResponseNorm = normalizeVietnameseText(
    sections.map((s) => s.text).join(' ')
  );
  const hallucinatedCards: string[] = [];
  for (const card of TAROT_DECK) {
    if (drawnIdSet.has(card.id)) continue;
    const enNorm = normalizeVietnameseText(card.nameEn);
    // Avoid short common words; check full distinct card titles (>= 7 chars)
    if (enNorm.length >= 7) {
      const rx = new RegExp(`\\b${enNorm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`);
      if (rx.test(fullResponseNorm)) {
        hallucinatedCards.push(`${card.nameEn} (${card.id})`);
      }
    }
  }

  const strippedUnauthorizedIds = params.strippedUnauthorizedIds ?? [];
  if (strippedUnauthorizedIds.length > 0) {
    issues.push(`Đã loại bỏ lá ngoài trải bài: ${strippedUnauthorizedIds.join(', ')}.`);
  }
  if (hallucinatedCards.length > 0) {
    issues.push(`Phát hiện tên lá bài không nằm trong trải bài: ${hallucinatedCards.join(', ')}.`);
  }
  if (ungroundedClaims.length > 0) {
    issues.push(`Phát hiện ${ungroundedClaims.length} nhận định vượt ngoài dữ kiện xác nhận.`);
  }

  // 4. Verify whether selected Signature Insight / WOW Pattern was actually used in output
  const VI_STOPWORDS = new Set([
    'cua', 'cho', 'voi', 'nhu', 'khi', 'nay', 'kia', 'mot', 'nhung', 'cac', 'ban', 'minh',
    'dang', 'van', 'khong', 'phai', 'trong', 'ngoai', 'hon', 'nhat', 'nhieu', 'cung', 'chi',
    'hay', 'hoac', 'nhung', 'neu', 'thi', 'voi', 'qua', 'lai', 'len', 'xuong', 'vao', 'roi',
    'that', 'dieu', 'viec', 'nguoi', 'thay', 'biet', 'nghi', 'muon', 'can', 'nen', 'duoc',
  ]);

  const checkSingleTextOverlap = (candidateText: string): boolean => {
    const tokens = normalizeVietnameseText(candidateText)
      .split(/[^a-z0-9]+/)
      .filter((t) => t.length >= 3 && !VI_STOPWORDS.has(t));
    if (tokens.length === 0) return false;
    const uniqueTokens = Array.from(new Set(tokens));
    let matched = 0;
    for (const tok of uniqueTokens) {
      if (fullResponseNorm.includes(tok)) matched += 1;
    }
    const ratio = matched / uniqueTokens.length;
    return ratio >= 0.36 || (uniqueTokens.length >= 8 && matched >= 4 && ratio >= 0.3);
  };

  const checkTextUsed = (
    candidate?: { id: string; text: string; altTexts?: string[] } | null
  ): string | null => {
    if (!candidate) return null;
    const variants = [candidate.text, ...(candidate.altTexts ?? [])].filter((v) => v && v.trim());
    if (variants.some((v) => checkSingleTextOverlap(v))) {
      return candidate.id;
    }
    return null;
  };

  const matchedSignatureInsightId = checkTextUsed(params.selectedSignature);
  const matchedWowPatternId = checkTextUsed(params.selectedWow);

  const validCardIntegrity =
    strippedUnauthorizedIds.length === 0 && hallucinatedCards.length === 0;
  const passed = validCardIntegrity && ungroundedClaims.length === 0;

  return {
    passed,
    validCardIntegrity,
    ungroundedClaims,
    sentenceProvenance,
    provenanceCounts,
    issues,
    strippedUnauthorizedIds,
    matchedSignatureInsightId,
    matchedWowPatternId,
  };
}

/**
 * Local, zero-API-cost mitigation when Grounding Validator flags specific ungrounded sentences
 * (e.g. mind-reading certainty or unmentioned detail leaks).
 * - Never disables the validator.
 * - Never triggers a paid retry call.
 * - Preserves valid surrounding Vietnamese prose; only rejects if core reading becomes empty.
 */
export function mitigateUngroundedReadingLocally(
  structured: TarotReadingStructured,
  report: GroundingValidationReport
): {
  mitigated: TarotReadingStructured;
  mitigatedCount: number;
  stillUsable: boolean;
  noticeVi?: string;
} {
  if (report.passed || report.ungroundedClaims.length === 0) {
    return {
      mitigated: structured,
      mitigatedCount: 0,
      stillUsable: report.validCardIntegrity,
    };
  }

  const flaggedBySection = new Map<SentenceProvenanceItem['section'], Set<string>>();
  for (const item of report.sentenceProvenance) {
    if (!item.grounded) {
      const set = flaggedBySection.get(item.section) ?? new Set<string>();
      set.add(item.sentence.trim());
      flaggedBySection.set(item.section, set);
    }
  }

  let mitigatedCount = 0;
  const legacyRemoved = new Set<string>();
  const cleanSection = (
    section: SentenceProvenanceItem['section'],
    raw: string
  ): string => {
    const badSet = flaggedBySection.get(section);
    if (!badSet || badSet.size === 0 || !raw.trim()) return raw;
    const kept: string[] = [];
    for (const sentence of splitSentences(raw)) {
      if (badSet.has(sentence.trim())) {
        mitigatedCount += 1;
        legacyRemoved.add(sentence.trim());
      } else {
        kept.push(sentence);
      }
    }
    return kept.join(' ').trim();
  };

  const cleanedDirect = cleanSection('directAnswer', structured.directAnswer);
  const cleanedReading = cleanSection('reading', structured.reading);
  const cleanedPsych = cleanSection('psychologicalInsight', structured.psychologicalInsight);
  const cleanedGuidance = cleanSection('practicalGuidance', structured.practicalGuidance);
  const cleanedSignature = cleanSection('signatureInsight', structured.signatureInsight);

  const allBadSentences = new Set<string>();
  for (const s of flaggedBySection.values()) {
    for (const item of s) allBadSentences.add(item);
  }
  const scrubText = (raw: string): string => {
    if (!raw.trim() || allBadSentences.size === 0) return raw;
    const kept: string[] = [];
    for (const sent of splitSentences(raw)) {
      const trimmed = sent.trim();
      if (allBadSentences.has(trimmed)) {
        if (!legacyRemoved.has(trimmed)) {
          mitigatedCount += 1;
          legacyRemoved.add(trimmed);
        }
      } else {
        kept.push(sent);
      }
    }
    return kept.join(' ').trim();
  };

  const mitigatedV4 = structured.v4
    ? {
        ...structured.v4,
        overview: scrubText(structured.v4.overview),
        sections: structured.v4.sections
          .map((sec) => ({
            ...sec,
            ...(sec.summary ? { summary: scrubText(sec.summary) } : {}),
            items: sec.items
              .map((it) => ({ ...it, text: scrubText(it.text) }))
              .filter((it) => it.text.length > 0),
          }))
          .filter((sec) => Boolean(sec.summary) || sec.items.length > 0),
        goldenInsights: structured.v4.goldenInsights
          .map((g) => ({ ...g, text: scrubText(g.text) }))
          .filter((g) => g.text.length > 0),
      }
    : undefined;

  const mitigated: TarotReadingStructured = {
    ...structured,
    directAnswer: cleanedDirect,
    reading: cleanedReading,
    psychologicalInsight: cleanedPsych,
    practicalGuidance: cleanedGuidance,
    signatureInsight: cleanedSignature,
    ...(mitigatedV4 ? { v4: mitigatedV4 } : {}),
  };

  const stillUsable =
    report.validCardIntegrity &&
    (mitigated.reading.length >= 40 || mitigated.directAnswer.length >= 25);

  return {
    mitigated,
    mitigatedCount,
    stillUsable,
    noticeVi:
      mitigatedCount > 0
        ? `Grounding Validator đã lọc cục bộ ${mitigatedCount} câu mang tính suy diễn vượt dữ kiện mà không gọi thêm API trả phí.`
        : undefined,
  };
}
