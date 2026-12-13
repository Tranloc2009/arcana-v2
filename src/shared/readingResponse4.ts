import { TAROT_DECK, TAROT_DECK_MAP } from './deck';
import type {
  CardInterpretationItem,
  DrawnCard,
  GoldenInsightItem,
  IntentAnalysis4,
  ReadingBulletItem,
  ReadingSection4,
  ResponseCompleteness,
  StructuredReading4,
  TarotReadingStructured,
} from './types';

function normalizeForDedupe(text: string): string {
  return text
    .toLowerCase()
    .replace(/đ/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenSet(text: string): Set<string> {
  return new Set(
    normalizeForDedupe(text)
      .split(' ')
      .filter((w) => w.length > 2)
  );
}

/**
 * Checks whether two Vietnamese prose blocks are identical or near-duplicates.
 */
export function areBlocksNearDuplicate(a: string, b: string): boolean {
  const na = normalizeForDedupe(a);
  const nb = normalizeForDedupe(b);
  if (!na || !nb) return false;
  if (na === nb) return true;
  const shorter = na.length <= nb.length ? na : nb;
  const longer = na.length > nb.length ? na : nb;
  if (shorter.length >= 24 && longer.includes(shorter)) return true;

  const setA = tokenSet(a);
  const setB = tokenSet(b);
  if (setA.size === 0 || setB.size === 0) return false;
  let overlap = 0;
  for (const t of setA) {
    if (setB.has(t)) overlap++;
  }
  const jaccard = overlap / (setA.size + setB.size - overlap);
  const containment = overlap / Math.min(setA.size, setB.size);
  return jaccard >= 0.72 || (Math.min(setA.size, setB.size) >= 7 && containment >= 0.86);
}

/**
 * Cleans broken Markdown markers (`**`, orphan asterisks, stray `#`, repeated card/orientation tokens)
 * without destroying legitimate Vietnamese punctuation or meaning.
 */
export function sanitizeMarkdownArtifacts(input: string): {
  text: string;
  cleaned: boolean;
  hasBrokenMarkers: boolean;
} {
  if (!input) return { text: '', cleaned: false, hasBrokenMarkers: false };

  let text = input
    .replace(/\r\n/g, '\n')
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(/```(?:json|markdown|md)?\s*/gi, '')
    .replace(/```/g, '')
    .trim();

  const before = text;

  // Fix repeated identical card-name + orientation strings like "King of Wands (Xuôi) — King of Wands (Xuôi)"
  text = text.replace(
    /([A-ZÀ-Ỵ][\wÀ-ỹ\s]{2,40}\((?:Xuôi|Ngược)\))\s*(?:—|–|-|:|\|)\s*\1/gi,
    '$1'
  );
  // Fix repeated orientation tags like "(Xuôi) (Xuôi)" or "(Ngược) (Ngược)"
  text = text.replace(/\((Xuôi|Ngược)\)\s*\(\1\)/gi, '($1)');

  // Process line-by-line to fix orphan `**` and stray heading hashes inside body lines
  const fixedLines = text.split('\n').map((rawLine) => {
    let line = rawLine.trimEnd();
    // Collapse malformed triple/quadruple asterisks
    line = line.replace(/\*{3,}/g, '**');
    // Remove empty bold markers like `** **` or `****`
    line = line.replace(/\*\*\s*\*\*/g, '');
    // Strip stray trailing orphan `**` or leading orphan `**` when count of `**` on the line is odd
    const boldTokens = line.match(/\*\*/g);
    if (boldTokens && boldTokens.length % 2 === 1) {
      line = line.replace(/\*\*/g, '');
    }
    // Strip stray single `*` used around words when unpaired (except bullet `- ` / `* `)
    const isBullet = /^\s*[*•-]\s+/.test(line);
    if (!isBullet) {
      const singleStars = line.replace(/\*\*/g, '').match(/\*/g);
      if (singleStars && singleStars.length % 2 === 1) {
        line = line.replace(/(?<!\*)\*(?!\*)/g, '');
      }
    }
    return line;
  });

  text = fixedLines.join('\n').replace(/\n{3,}/g, '\n\n').trim();

  const remainingUnpairedBold = text
    .split('\n')
    .some((l) => ((l.match(/\*\*/g) ?? []).length % 2) === 1);

  return {
    text,
    cleaned: text !== before,
    hasBrokenMarkers: remainingUnpairedBold,
  };
}

/**
 * Strips inline markdown emphasis cleanly for plain-text storage/comparison while preserving readable prose.
 */
export function stripInlineMarkdown(input: string): string {
  return sanitizeMarkdownArtifacts(input)
    .text.replace(/^#{1,6}\s+/gm, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/(?<!\*)\*([^*]+)\*(?!\*)/g, '$1')
    .replace(/\*\*/g, '')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

/**
 * Verifies card integrity across prose and cardInterpretations:
 * - Wrong / undrawn card names (English & Vietnamese)
 * - Wrong orientation attributed to a drawn card (Xuôi vs Ngược)
 * - Wrong spread position label compared to drawnCards
 */
export function verifyResponseCardIntegrity(params: {
  rawText: string;
  cardInterpretations?: CardInterpretationItem[];
  drawnCards: DrawnCard[];
}): string[] {
  const issues: string[] = [];
  if (!params.drawnCards || params.drawnCards.length === 0) return issues;

  const drawnById = new Map(params.drawnCards.map((c) => [c.cardId, c]));
  const normText = normalizeForDedupe(params.rawText || '');

  // 1. Check undrawn cards mentioned in prose
  if (normText.length > 0) {
    for (const card of TAROT_DECK) {
      if (drawnById.has(card.id)) continue;
      const enNorm = normalizeForDedupe(card.nameEn);
      const viNorm = normalizeForDedupe(card.nameVi);
      const candidates = Array.from(new Set([enNorm, viNorm])).filter((n) => n.length >= 7);
      for (const name of candidates) {
        const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        if (new RegExp(`\\b${escaped}\\b`).test(normText)) {
          issues.push(
            `Nhắc tới lá bài không có trong trải bài: ${card.nameVi} / ${card.nameEn} (${card.id}).`
          );
          break;
        }
      }
    }

    // 2. Check orientation drift for drawn cards in prose
    for (const drawn of params.drawnCards) {
      const card = TAROT_DECK_MAP[drawn.cardId];
      if (!card) continue;
      const names = Array.from(
        new Set([normalizeForDedupe(card.nameEn), normalizeForDedupe(card.nameVi)])
      ).filter((n) => n.length >= 5);
      const wrongOrient = drawn.orientation === 'upright' ? 'nguoc' : 'xuoi';
      const rightOrient = drawn.orientation === 'upright' ? 'xuoi' : 'nguoc';
      for (const name of names) {
        const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const wrongRx = new RegExp(
          `\\b${escaped}\\s*(?:\\(|la\\s+|chieu\\s+)?${wrongOrient}\\b`
        );
        const rightRx = new RegExp(
          `\\b${escaped}\\s*(?:\\(|la\\s+|chieu\\s+)?${rightOrient}\\b`
        );
        if (wrongRx.test(normText) && !rightRx.test(normText)) {
          issues.push(
            `Sai chiều lá bài "${card.nameVi}": đã rút chiều ${drawn.orientation === 'upright' ? 'Xuôi' : 'Ngược'} nhưng nội dung ghi ${drawn.orientation === 'upright' ? 'Ngược' : 'Xuôi'}.`
          );
          break;
        }
      }
    }
  }

  // 3. Check cardInterpretations for unauthorized cards, wrong orientation, or wrong spread position
  for (const item of params.cardInterpretations ?? []) {
    const drawn = drawnById.get(item.cardId);
    if (!drawn) {
      issues.push(`Diễn giải chứa lá ngoài trải bài: ${item.cardId}.`);
      continue;
    }
    const card = TAROT_DECK_MAP[drawn.cardId];
    if (item.orientation !== drawn.orientation) {
      issues.push(
        `Sai chiều lá bài ở mục chi tiết (${card?.nameVi ?? drawn.cardId}): mong đợi ${drawn.orientation}, nhận ${item.orientation}.`
      );
    }
    if (
      item.positionLabel &&
      drawn.positionLabel &&
      normalizeForDedupe(item.positionLabel) !== normalizeForDedupe(drawn.positionLabel)
    ) {
      issues.push(
        `Sai vị trí trải bài cho lá ${card?.nameVi ?? drawn.cardId}: mong đợi "${drawn.positionLabel}", nhận "${item.positionLabel}".`
      );
    }
  }

  return Array.from(new Set(issues));
}

/**
 * Detects whether a model output was truncated mid-thought, had parser errors,
 * or ended abnormally (`finish_reason === 'length' | 'max_tokens' | 'content_filter'`).
 * Never claims `isComplete: true` on unfinished or malformed responses.
 */
export function detectResponseTruncation(
  rawText: string,
  finishReason: string | null = null
): ResponseCompleteness {
  const trimmed = (rawText ?? '').trim();
  const normalizedReason = finishReason ? finishReason.toLowerCase() : null;
  const parserErrors: string[] = [];

  if (
    normalizedReason === 'length' ||
    normalizedReason === 'max_tokens' ||
    normalizedReason === 'content_filter' ||
    normalizedReason === 'error' ||
    normalizedReason === 'aborted'
  ) {
    return {
      isComplete: false,
      finishReason,
      truncated: true,
      parserErrors:
        normalizedReason === 'length' || normalizedReason === 'max_tokens'
          ? []
          : [`finish_reason bất thường: ${finishReason}`],
      warningVi:
        normalizedReason === 'length' || normalizedReason === 'max_tokens'
          ? 'Phản hồi có dấu hiệu bị cắt ngắn do chạm giới hạn độ dài đầu ra (finish_reason: length). Hệ thống không tự động gọi thêm API để bảo vệ ngân sách.'
          : `Phản hồi kết thúc chưa trọn vẹn (finish_reason: ${finishReason}). Bạn có thể thử lại hoặc chuyển sang chế độ Offline.`,
    };
  }

  if (!trimmed || trimmed.length < 36) {
    parserErrors.push(
      !trimmed ? 'Phản hồi rỗng từ bộ máy.' : 'Phản hồi quá ngắn, không đủ cấu trúc luận giải.'
    );
    return {
      isComplete: false,
      finishReason,
      truncated: true,
      parserErrors,
      warningVi: 'Phản hồi trống hoặc quá ngắn, chưa thể xem là lời giải hoàn chỉnh.',
    };
  }

  // Detect truncated / malformed JSON output
  if (trimmed.startsWith('{') && !tryExtractJsonObject(trimmed)) {
    parserErrors.push('Phát hiện khối JSON bị cắt dở hoặc sai cú pháp.');
    return {
      isComplete: false,
      finishReason,
      truncated: true,
      parserErrors,
      warningVi:
        'Dữ liệu phản hồi JSON bị cắt dở hoặc sai cú pháp, chưa hoàn chỉnh.',
    };
  }

  // Detect unclosed fenced code block
  const fenceCount = (trimmed.match(/```/g) ?? []).length;
  if (fenceCount % 2 === 1) {
    parserErrors.push('Phát hiện khối mã/Markdown chưa đóng (```).');
    return {
      isComplete: false,
      finishReason,
      truncated: true,
      parserErrors,
      warningVi:
        'Phản hồi có dấu hiệu bị cắt giữa chừng (khối Markdown chưa đóng).',
    };
  }

  const lines = trimmed.split('\n').map((l) => l.trim()).filter(Boolean);
  const lastLine = lines[lines.length - 1] ?? '';
  const tail = trimmed.slice(-60);
  const danglingBold = (lastLine.match(/\*\*/g) ?? []).length % 2 === 1;
  const danglingHeading = /^#{1,4}\s+\S+/.test(lastLine);
  const danglingEmptyBullet = /^[-•*]\s*(?:\*\*[^*]+\*\*|[^:]{2,40})[:：]\s*$/.test(lastLine);
  const endsWithDanglingConnector =
    /(?:,\s*|\s+(?:và|nhưng|hoặc|nên|vì|tuy|khi|để|của|là|với|trong|tại|cho|hay|nếu|mà)|:\s*|-)$/i.test(
      trimmed
    );
  const endsCleanly = /[.!?…”"')»\]]$/.test(trimmed);
  const looksCutMidWord =
    danglingHeading ||
    danglingEmptyBullet ||
    (!endsCleanly &&
      trimmed.length > 120 &&
      (danglingBold ||
        endsWithDanglingConnector ||
        (/[a-zà-ỹ]{1,4}$/i.test(tail) && !/[.!?]$/.test(tail) && trimmed.length > 500)));

  if (looksCutMidWord) {
    if (danglingHeading) parserErrors.push('Tiêu đề cuối cùng bị bỏ dở không có nội dung.');
    if (danglingEmptyBullet) parserErrors.push('Gạch đầu dòng cuối cùng bị cắt trước phần giải thích.');
    if (danglingBold) parserErrors.push('Cặp dấu in đậm (**) cuối phản hồi chưa được đóng.');
    return {
      isComplete: false,
      finishReason,
      truncated: true,
      parserErrors,
      warningVi:
        'Câu cuối có dấu hiệu kết thúc đột ngột hoặc chưa hoàn chỉnh. Bạn có thể đặt câu hỏi tiếp nối ngắn gọn để đào sâu thêm mà không cần rút bài lại.',
    };
  }

  return {
    isComplete: true,
    finishReason,
    truncated: false,
    parserErrors: [],
  };
}

/**
 * Parses bullet line like `- **Chiều sâu cảm xúc:** Người này...` into `{ label, text }`.
 */
export function parseBulletLine(rawLine: string): ReadingBulletItem | null {
  const line = rawLine.trim();
  const bulletMatch = /^(?:[-•*✦▪▫]|\d+[.)])\s+(.+)$/.exec(line);
  if (!bulletMatch) return null;
  const body = bulletMatch[1].trim();

  // Pattern 1: **Label:** Explanation OR **Label**: Explanation
  const boldLabel = /^\*\*([^*]{2,64}?)\*\*\s*[:：–—-]\s*(.+)$/.exec(body);
  if (boldLabel) {
    return {
      label: stripInlineMarkdown(boldLabel[1]).replace(/[:：]+$/, '').trim(),
      text: stripInlineMarkdown(boldLabel[2]),
    };
  }

  // Pattern 2: Plain Label: Explanation (short concise label <= 50 chars)
  const plainLabel = /^([^:：]{2,52}?)\s*[:：]\s+(.+)$/.exec(body);
  if (plainLabel && plainLabel[1].split(/\s+/).length <= 8) {
    return {
      label: stripInlineMarkdown(plainLabel[1]).trim(),
      text: stripInlineMarkdown(plainLabel[2]),
    };
  }

  return { text: stripInlineMarkdown(body) };
}

function classifyHeadingKind(title: string): string {
  const n = normalizeForDedupe(title);
  if (/(tra loi truc dien|tong quan|ket luan chinh|buc tranh chung|nhan dinh chung)/.test(n)) {
    return 'overview';
  }
  if (/(tam ly|goc nhin tam ly|co che tam ly)/.test(n)) return 'psychology';
  if (/(goi y|hanh dong|buoc tiep theo|loi khuyen|dinh huong thuc te|can luu y)/.test(n)) {
    return 'guidance';
  }
  if (/(diem cham|golden insight|thong diep cot loi|cau chot|duc ket|nhan dinh dat gia|signature|wow)/.test(n)) {
    return 'golden';
  }
  if (/(gioi han|khong khang dinh|luu y trung thuc|dieu trai bai chua)/.test(n)) {
    return 'limitations';
  }
  if (/(goi y cau hoi|cau hoi tiep noi|ban co the hoi them)/.test(n)) {
    return 'followups';
  }
  if (/(dien giai tung la|tung la bai|chi tiet la bai|cac la bai)/.test(n)) {
    return 'cards';
  }
  return 'section';
}

function isHeadingLine(line: string): { isHeading: boolean; title: string; inlineRest: string } {
  const trimmed = line.trim();
  if (!trimmed) return { isHeading: false, title: '', inlineRest: '' };

  // Markdown heading `## Title` or `### Title`
  const hashMatch = /^#{1,4}\s+(.+)$/.exec(trimmed);
  if (hashMatch) {
    const clean = stripInlineMarkdown(hashMatch[1]).replace(/[:：]+$/, '').trim();
    return { isHeading: true, title: clean, inlineRest: '' };
  }

  // Numbered or bold standalone heading: `1. **Title**` or `**Title:** rest`
  const boldHeadingMatch = /^(?:\d+[.)]\s*)?\*\*([^*]{3,80}?)\*\*\s*[:：]?\s*(.*)$/.exec(trimmed);
  if (boldHeadingMatch) {
    const candidateTitle = boldHeadingMatch[1].replace(/[:：]+$/, '').trim();
    const inlineRest = boldHeadingMatch[2].trim();
    // Distinguish bullet lines (already excluded if starts with `- `) from section headings
    if (!/^[-•*]/.test(trimmed) && candidateTitle.split(/\s+/).length <= 12) {
      return { isHeading: true, title: stripInlineMarkdown(candidateTitle), inlineRest };
    }
  }

  // Known Vietnamese Tarot heading labels without `#` or `**`, e.g. `Trả lời trực diện: ...`
  const knownPlainHeading =
    /^(?:\d+[.)]\s*)?(Trả lời trực diện|Tổng quan|Luận giải trải bài|Luận giải tổng hợp|Luận giải|Diễn giải từng lá|Các lá bài|Góc nhìn tâm lý|Phân tích tâm lý|Gợi ý thực tế|Gợi ý hành động|Gợi ý bước tiếp theo|Lời khuyên thực tế|Điểm chạm sâu sắc|Thông điệp cốt lõi|Câu chốt|Đúc kết|Golden Insight|Giới hạn của trải bài|Lưu ý trung thực|Gợi ý câu hỏi tiếp nối|Năng lượng & tính cách nổi bật|Cách hai người có thể gặp nhau|Động lực & điểm hòa hợp|Điều cần lưu ý trong tương lai|Cảm xúc và động lực hiện tại|Điều đang khiến mối quan hệ mập mờ|Khả năng tiến triển|Lý do còn vướng bận|Khả năng kết nối lại|Góc nhìn thực tế|Bức tranh hiện tại|Điểm mạnh|Rào cản|Hướng đi tiếp theo|Trạng thái công việc|Cơ hội và rủi ro|Gợi ý hành động cụ thể)\s*[:：]\s*(.*)$/i.exec(
      trimmed
    );
  if (knownPlainHeading) {
    return {
      isHeading: true,
      title: knownPlainHeading[1].trim(),
      inlineRest: knownPlainHeading[2].trim(),
    };
  }

  return { isHeading: false, title: '', inlineRest: '' };
}

function tryExtractJsonObject(content: string): Record<string, unknown> | null {
  const trimmed = content.trim();
  const fencedMatch = /```(?:json)?\s*([\s\S]*?)```/i.exec(trimmed);
  const candidate = fencedMatch ? fencedMatch[1].trim() : trimmed;
  if (!candidate.startsWith('{') || !candidate.endsWith('}')) {
    return null;
  }
  try {
    const parsed = JSON.parse(candidate);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    return null;
  }
  return null;
}

function buildDefaultTitle(question: string, intentAnalysis?: IntentAnalysis4): string {
  const intent = intentAnalysis?.primaryIntent;
  switch (intent) {
    case 'future_partner':
      return 'Chân dung & năng lượng người yêu tương lai';
    case 'crush_love':
      return 'Giải mã động lực tình cảm & điểm mập mờ';
    case 'ex_partner':
      return 'Nhìn thẳng dư âm & ranh giới với người cũ';
    case 'current_love':
      return 'Nhịp đập mối quan hệ hiện tại';
    case 'study':
      return 'Bức tranh học tập & hướng bứt phá';
    case 'career':
      return 'Định vị công việc, cơ hội & bước đi thực tế';
    case 'decision':
      return 'Soi chiếu lựa chọn & tiêu chí quyết định';
    case 'self_direction':
      return 'Định hướng bản thân trong giai đoạn tới';
    case 'follow_up':
      return 'Đào sâu trải bài theo góc hỏi tiếp nối';
    default: {
      const clean = question.trim();
      if (clean.length > 0 && clean.length <= 68) return clean;
      return 'Luận giải trải bài Tarot';
    }
  }
}

export function buildDefaultFollowUpSuggestions(
  drawnCards: DrawnCard[],
  intentAnalysis?: IntentAnalysis4
): string[] {
  const firstCardName = drawnCards[0]
    ? TAROT_DECK_MAP[drawnCards[0].cardId]?.nameVi ?? drawnCards[0].cardId
    : 'lá bài chính';
  const lastCardName =
    drawnCards.length > 1
      ? TAROT_DECK_MAP[drawnCards[drawnCards.length - 1].cardId]?.nameVi ??
        drawnCards[drawnCards.length - 1].cardId
      : firstCardName;

  switch (intentAnalysis?.primaryIntent) {
    case 'future_partner':
      return [
        `Tính cách nổi bật nhất mà ${firstCardName} gợi mở ở người yêu tương lai là gì?`,
        `Hai người dễ gặp nhau trong bối cảnh đời sống nào theo năng lượng trải bài này?`,
        `Điểm nào dễ tạo sức hút và điểm nào cần lưu ý khi bước vào mối quan hệ mới?`,
      ];
    case 'crush_love':
      return [
        `Tín hiệu thực tế nào cho thấy đối phương thực sự muốn tiến tới chứ không chỉ xã giao?`,
        `Nếu mình chủ động mở lời một bước nhỏ, ${lastCardName} gợi ý phản ứng có thể ra sao?`,
        `Ranh giới nào giúp mình giữ sự rõ ràng mà không tự tạo áp lực cho bản thân?`,
      ];
    case 'ex_partner':
      return [
        `Điều gì ở ${firstCardName} cho thấy dư âm cũ còn ảnh hưởng hay đã thực sự khép lại?`,
        `Nếu có liên lạc lại, tiêu chí nào để phân biệt thay đổi thật với cảm xúc nhất thời?`,
        `Bước nhỏ nào giúp mình khép lại câu chuyện cũ một cách nhẹ nhàng và rõ ràng hơn?`,
      ];
    case 'study':
      return [
        `Đâu là thói quen học tập đang làm giảm hiệu suất nhất theo tín hiệu của ${firstCardName}?`,
        `Trong 2 tuần tới, nên ưu tiên củng cố nền tảng hay luyện đề tăng tốc theo ${lastCardName}?`,
        `Cách giữ nhịp kỷ luật ổn định khi bắt đầu thấy nản hoặc quá tải?`,
      ];
    case 'career':
      return [
        `Đâu là lợi thế cốt lõi của mình cần làm rõ hơn theo lá ${firstCardName}?`,
        `Rủi ro nào cần kiểm chứng trước khi chốt quyết định ở ${lastCardName}?`,
        `Bước chuẩn bị cụ thể nào trong 30 ngày tới giúp mình tăng vị thế thương lượng?`,
      ];
    case 'decision':
      return [
        drawnCards.length > 1 && firstCardName !== lastCardName
          ? `So sánh nhanh rủi ro và lợi ích của hai phương án dựa trên ${firstCardName} và ${lastCardName}?`
          : `So sánh nhanh rủi ro và lợi ích của hai phương án dưới góc nhìn lá ${firstCardName}?`,
        `Điều kiện kiểm chứng nào nên xem trước khi chốt quyết định cuối cùng?`,
        `Nếu chọn phương án an toàn hơn, điều gì mình có thể tiếc hoặc bỏ lỡ?`,
      ];
    default:
      return [
        drawnCards.length > 1 && firstCardName !== lastCardName
          ? `Phân tích sâu hơn mối liên kết giữa ${firstCardName} và ${lastCardName} trong trải bài này.`
          : `Đào sâu thêm thông điệp cốt lõi của lá ${firstCardName} đối với hoàn cảnh hiện tại.`,
        `Đâu là dấu hiệu thực tế mình nên quan sát trong thời gian tới?`,
        `Một bước hành động nhỏ và rõ ràng nhất mình có thể thử ngay tuần này là gì?`,
      ];
  }
}

function deduplicateItems(
  items: ReadingBulletItem[],
  seenBlocks: string[]
): { unique: ReadingBulletItem[]; removed: number } {
  const unique: ReadingBulletItem[] = [];
  let removed = 0;
  for (const item of items) {
    const combined = item.label ? `${item.label}: ${item.text}` : item.text;
    const cleanText = stripInlineMarkdown(item.text);
    if (!cleanText || cleanText.length < 4) continue;
    const isDup =
      seenBlocks.some((s) => areBlocksNearDuplicate(s, combined) || areBlocksNearDuplicate(s, cleanText)) ||
      unique.some((u) => areBlocksNearDuplicate(u.text, cleanText));
    if (isDup) {
      removed += 1;
      continue;
    }
    seenBlocks.push(combined);
    unique.push({
      ...(item.label ? { label: stripInlineMarkdown(item.label) } : {}),
      text: cleanText,
    });
  }
  return { unique, removed };
}

function buildSectionBlocks(
  rawBody: string,
  seenBlocks: string[]
): { summary?: string; items: ReadingBulletItem[]; removed: number } {
  const lines = rawBody
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  const rawItems: ReadingBulletItem[] = [];
  const paragraphs: string[] = [];

  for (const line of lines) {
    const bullet = parseBulletLine(line);
    if (bullet) {
      rawItems.push(bullet);
    } else {
      const cleaned = stripInlineMarkdown(line);
      if (cleaned) paragraphs.push(cleaned);
    }
  }

  let removed = 0;
  const uniqueParagraphs: string[] = [];
  for (const p of paragraphs) {
    const isDup =
      seenBlocks.some((s) => areBlocksNearDuplicate(s, p)) ||
      uniqueParagraphs.some((u) => areBlocksNearDuplicate(u, p));
    if (isDup) {
      removed += 1;
      continue;
    }
    seenBlocks.push(p);
    uniqueParagraphs.push(p);
  }

  const dedupedBullets = deduplicateItems(rawItems, seenBlocks);
  removed += dedupedBullets.removed;

  // If a section only has long multi-sentence paragraphs and no bullets, split gracefully if long
  let summary = uniqueParagraphs.join('\n\n').trim() || undefined;
  const items = dedupedBullets.unique;
  if (!items.length && summary && summary.length > 420) {
    const parts = summary
      .split(/(?<=[.!?])\s+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length >= 3) {
      summary = parts[0];
      for (const rest of parts.slice(1)) {
        items.push({ text: rest });
      }
    }
  }

  return { summary, items, removed };
}

const LIMITATION_DISCLAIMER_RX =
  /(?:trải bài|các lá bài|tarot)\s+(?:chỉ\s+phản\s+ánh|không\s+(?:thể\s+)?xác\s+định|không\s+thể\s+khẳng\s+định|không\s+thay\s+thế)|nằm\s+ngoài\s+phạm\s+vi|chỉ\s+mang\s+tính\s+(?:biểu\s+tượng|tham\s+khảo)|không\s+xác\s+định\s+danh\s+tính/i;

function normalizeGoldenInsights(
  candidates: GoldenInsightItem[],
  seenBlocks: string[]
): { goldenInsights: GoldenInsightItem[]; removed: number } {
  const unique: GoldenInsightItem[] = [];
  let removed = 0;

  for (const cand of candidates) {
    const cleanText = stripInlineMarkdown(cand.text).replace(/^[✦•\-–—\s]+/, '').trim();
    if (!cleanText || cleanText.length < 16) continue;
    // Never render epistemic limitation disclaimers inside the champagne GoldenInsightCard
    if (LIMITATION_DISCLAIMER_RX.test(cleanText)) continue;

    // Never repeat an exact sentence already shown in overview/sections or another golden card
    const isDup =
      seenBlocks.some((s) => areBlocksNearDuplicate(s, cleanText)) ||
      unique.some((g) => areBlocksNearDuplicate(g.text, cleanText));

    if (isDup) {
      removed += 1;
      continue;
    }

    seenBlocks.push(cleanText);
    unique.push({
      type: cand.type,
      title: cand.title ? stripInlineMarkdown(cand.title) : undefined,
      text: cleanText,
      source: cand.source ?? 'model',
    });

    if (unique.length >= 3) break;
  }

  return { goldenInsights: unique, removed };
}

function deduplicateCardInterpretations(
  items: CardInterpretationItem[],
  drawnCards: DrawnCard[]
): CardInterpretationItem[] {
  const allowedIds = new Set(drawnCards.map((c) => c.cardId));
  const seen = new Set<string>();
  const clean: CardInterpretationItem[] = [];

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    if (!item || !allowedIds.has(item.cardId)) continue;
    const key = `${item.cardId}:${item.positionLabel}`;
    if (seen.has(key)) continue;
    seen.add(key);

    const card = TAROT_DECK_MAP[item.cardId];
    const orientationLabel = item.orientation === 'reversed' ? 'Ngược' : 'Xuôi';
    let interp = stripInlineMarkdown(item.interpretation);
    // Remove redundant leading "CardName (Xuôi): " if it repeats cardNameVi
    const cardName = card?.nameVi ?? item.cardNameVi ?? item.cardId;
    const redundantPrefix = new RegExp(
      `^${cardName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*(?:\\(${orientationLabel}\\))?\\s*[:—–-]+\\s*`,
      'i'
    );
    interp = interp.replace(redundantPrefix, '').trim();

    clean.push({
      cardId: item.cardId,
      cardNameVi: cardName,
      positionLabel: item.positionLabel || drawnCards[i]?.positionLabel || `Vị trí ${i + 1}`,
      orientation: item.orientation === 'reversed' ? 'reversed' : 'upright',
      interpretation: interp,
    });
  }

  return clean;
}

/**
 * Single Source of Truth parser & normalizer for DeepSeek / AI Markdown OR JSON output.
 * Produces BOTH backward-compatible `TarotReadingStructured` AND canonical `v4: StructuredReading4`,
 * guaranteeing zero duplicate sections, zero broken `**` artifacts, and honest truncation detection.
 */
export function parseMarkdownOrJsonToStructured4(params: {
  rawContent: string;
  drawnCards: DrawnCard[];
  question: string;
  finishReason?: string | null;
  intentAnalysis?: IntentAnalysis4;
  promptVersion?: string;
  goldenCandidate?: GoldenInsightItem | null;
  tokenUsage?: ResponseCompleteness['tokenUsage'];
}): TarotReadingStructured {
  const baseCompleteness = detectResponseTruncation(params.rawContent, params.finishReason ?? null);
  const sanitized = sanitizeMarkdownArtifacts(params.rawContent);
  const cleaned = sanitized.text;
  const proseIntegrityIssues = verifyResponseCardIntegrity({
    rawText: cleaned,
    drawnCards: params.drawnCards,
  });
  const completeness: ResponseCompleteness = {
    ...baseCompleteness,
    ...(params.tokenUsage ? { tokenUsage: params.tokenUsage } : {}),
    ...(proseIntegrityIssues.length > 0 ? { integrityIssues: proseIntegrityIssues } : {}),
  };

  // Path A: Structured JSON (from Gemini, Mock, or JSON-mode response)
  const asJson = tryExtractJsonObject(cleaned);
  if (asJson && (typeof asJson.directAnswer === 'string' || typeof asJson.reading === 'string' || typeof asJson.overview === 'string')) {
    const rawCards = Array.isArray(asJson.cardInterpretations)
      ? (asJson.cardInterpretations as Array<Record<string, unknown>>)
      : [];
    const cardInterpretations = deduplicateCardInterpretations(
      rawCards
        .filter((item) => item && typeof item.cardId === 'string')
        .map((item, idx) => {
          const fallback = params.drawnCards[idx];
          const card = TAROT_DECK_MAP[String(item.cardId)] ?? (fallback ? TAROT_DECK_MAP[fallback.cardId] : undefined);
          return {
            cardId: String(item.cardId),
            cardNameVi: String(item.cardNameVi ?? card?.nameVi ?? item.cardId),
            positionLabel: String(item.positionLabel ?? fallback?.positionLabel ?? `Vị trí ${idx + 1}`),
            orientation: item.orientation === 'reversed' ? 'reversed' : 'upright',
            interpretation: String(item.interpretation ?? '').trim(),
          };
        }),
      params.drawnCards
    );

    const legacy: TarotReadingStructured = {
      directAnswer: stripInlineMarkdown(String(asJson.directAnswer ?? asJson.overview ?? '')),
      reading: stripInlineMarkdown(String(asJson.reading ?? asJson.directAnswer ?? '')),
      cardInterpretations,
      psychologicalInsight: stripInlineMarkdown(String(asJson.psychologicalInsight ?? '')),
      practicalGuidance: stripInlineMarkdown(String(asJson.practicalGuidance ?? '')),
      signatureInsight: stripInlineMarkdown(String(asJson.signatureInsight ?? '')),
      supportingFacts: Array.isArray(asJson.supportingFacts)
        ? asJson.supportingFacts.map((s) => stripInlineMarkdown(String(s))).filter(Boolean)
        : [params.question.trim().slice(0, 140)],
      usedCardIds: params.drawnCards.map((c) => c.cardId),
    };

    const upgraded = buildStructured4FromLegacy({
      structured: legacy,
      drawnCards: params.drawnCards,
      question: params.question,
      intentAnalysis: params.intentAnalysis,
      completeness,
      promptVersion: params.promptVersion,
      goldenCandidate: params.goldenCandidate,
      markdownValid: !sanitized.hasBrokenMarkers,
    });

    return {
      ...legacy,
      v4: upgraded,
    };
  }

  // Path B: Natural Vietnamese Markdown / Prose (primary DeepSeek 4.0 path)
  const lines = cleaned.split('\n');
  type ParsedBlock = { title: string; kind: string; rawLines: string[] };
  const blocks: ParsedBlock[] = [];
  let current: ParsedBlock | null = null;

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      if (current) current.rawLines.push('');
      continue;
    }

    const heading = isHeadingLine(trimmed);
    if (heading.isHeading) {
      current = {
        title: heading.title,
        kind: classifyHeadingKind(heading.title),
        rawLines: heading.inlineRest ? [heading.inlineRest] : [],
      };
      blocks.push(current);
      continue;
    }

    if (!current) {
      current = { title: 'Tổng quan', kind: 'overview', rawLines: [] };
      blocks.push(current);
    }
    current.rawLines.push(trimmed);
  }

  const seenBlocks: string[] = [];
  let duplicateRemovedCount = 0;

  let overview = '';
  const sections: ReadingSection4[] = [];
  const goldenCandidates: GoldenInsightItem[] = [];
  const limitations: string[] = [];
  const followUpSuggestions: string[] = [];
  let psychText = '';
  let guidanceText = '';

  const seenSectionKinds = new Set<string>();
  const seenNormalizedTitles = new Map<string, ReadingSection4>();

  for (let idx = 0; idx < blocks.length; idx++) {
    const blk = blocks[idx];
    const body = blk.rawLines.join('\n').trim();
    if (!body) continue;

    if (blk.kind === 'overview' && !overview) {
      const cleanOverview = stripInlineMarkdown(body.replace(/\n{2,}/g, ' '));
      overview = cleanOverview;
      if (cleanOverview) seenBlocks.push(cleanOverview);
      continue;
    }

    if (blk.kind === 'golden') {
      const goldenLines = body
        .split('\n')
        .map((l) => l.replace(/^[-•*✦\s]+/, '').trim())
        .filter(Boolean);
      for (const gl of goldenLines) {
        goldenCandidates.push({
          type: 'core_conclusion',
          title: blk.title || 'Điểm sáng cốt lõi',
          text: gl,
          source: 'model',
        });
      }
      continue;
    }

    if (blk.kind === 'limitations') {
      const limLines = body
        .split('\n')
        .map((l) => stripInlineMarkdown(l.replace(/^[-•*\s]+/, '')))
        .filter(Boolean);
      for (const l of limLines) {
        if (!limitations.some((ex) => areBlocksNearDuplicate(ex, l))) {
          limitations.push(l);
          seenBlocks.push(l);
        } else {
          duplicateRemovedCount += 1;
        }
      }
      continue;
    }

    if (blk.kind === 'followups') {
      const fLines = body
        .split('\n')
        .map((l) => stripInlineMarkdown(l.replace(/^(?:[-•*]|\d+[.)])\s*/, '')))
        .filter((l) => l.length >= 10 && l.length <= 180);
      for (const f of fLines) {
        if (followUpSuggestions.length < 3 && !followUpSuggestions.some((ex) => areBlocksNearDuplicate(ex, f))) {
          followUpSuggestions.push(f);
        }
      }
      continue;
    }

    // Prevent repeating the exact same specialized section title OR any duplicate heading title
    const normTitle = normalizeForDedupe(blk.title);
    const duplicateTarget =
      (blk.kind === 'psychology' || blk.kind === 'guidance') && seenSectionKinds.has(blk.kind)
        ? sections.find((s) => s.id === blk.kind)
        : seenNormalizedTitles.get(normTitle);

    if (duplicateTarget) {
      const parsedExtra = buildSectionBlocks(body, seenBlocks);
      duplicateRemovedCount += parsedExtra.removed + 1;
      if (parsedExtra.items.length > 0) duplicateTarget.items.push(...parsedExtra.items);
      else if (parsedExtra.summary) {
        duplicateTarget.summary = duplicateTarget.summary
          ? `${duplicateTarget.summary}\n\n${parsedExtra.summary}`
          : parsedExtra.summary;
      }
      continue;
    }

    const parsedSec = buildSectionBlocks(body, seenBlocks);
    duplicateRemovedCount += parsedSec.removed;

    if (!parsedSec.summary && parsedSec.items.length === 0) continue;

    const sectionId =
      blk.kind === 'psychology' || blk.kind === 'guidance'
        ? blk.kind
        : `sec_${idx + 1}`;
    if (blk.kind === 'psychology' || blk.kind === 'guidance') {
      seenSectionKinds.add(blk.kind);
    }

    const newSection: ReadingSection4 = {
      id: sectionId,
      title: blk.title,
      ...(parsedSec.summary ? { summary: parsedSec.summary } : {}),
      items: parsedSec.items,
    };
    sections.push(newSection);
    if (normTitle) seenNormalizedTitles.set(normTitle, newSection);

    const flatText = [
      parsedSec.summary ?? '',
      ...parsedSec.items.map((it) => (it.label ? `${it.label}: ${it.text}` : it.text)),
    ]
      .filter(Boolean)
      .join(' ');

    if (blk.kind === 'psychology' && !psychText) psychText = flatText;
    if (blk.kind === 'guidance' && !guidanceText) guidanceText = flatText;
  }

  // Fallback if model returned pure prose without headings
  if (!overview && sections.length > 0) {
    const first = sections[0];
    overview = first.summary || first.items[0]?.text || stripInlineMarkdown(cleaned.slice(0, 260));
  }
  if (!overview) {
    overview = stripInlineMarkdown(cleaned);
  }

  // Add curated Golden Insight candidate (from WOW / Signature Corpus 10K) if not already covered
  if (params.goldenCandidate) {
    goldenCandidates.push(params.goldenCandidate);
  }

  // For multi-card readings with multi-paragraph prose (e.g. Offline Symbolic Engine) that lack
  // an explicit Golden Insight heading, promote the strongest closing synthesis paragraph ONLY if
  // it is grounded, NOT an epistemic disclaimer, and distinct from the remaining body.
  if (goldenCandidates.length === 0 && params.drawnCards.length >= 2) {
    const rawParas = cleaned
      .split(/\n+/)
      .map((p) => stripInlineMarkdown(p).trim())
      .filter((p) => p.length >= 35 && !LIMITATION_DISCLAIMER_RX.test(p) && !p.startsWith('#'));
    if (rawParas.length >= 3) {
      const candidatePara = rawParas[rawParas.length - 1];
      const candidateText =
        candidatePara.length <= 280
          ? candidatePara
          : candidatePara.split(/(?<=[.!?])\s+/)[0]?.trim() ?? candidatePara.slice(0, 240);
      const remainingOverview =
        sections.length === 0 && overview.includes(candidateText)
          ? overview.replace(candidateText, '').replace(/\n{3,}/g, '\n\n').trim()
          : overview;
      if (
        candidateText.length >= 35 &&
        remainingOverview.length >= 60 &&
        !areBlocksNearDuplicate(remainingOverview, candidateText)
      ) {
        if (sections.length === 0 && overview.includes(candidateText)) {
          overview = remainingOverview;
        }
        for (const sec of sections) {
          sec.items = sec.items.filter(
            (it) => !areBlocksNearDuplicate(it.text, candidateText)
          );
          if (sec.summary && areBlocksNearDuplicate(sec.summary, candidateText)) {
            sec.summary = undefined;
          }
        }
        for (let bi = seenBlocks.length - 1; bi >= 0; bi--) {
          if (areBlocksNearDuplicate(seenBlocks[bi], candidateText)) {
            seenBlocks.splice(bi, 1);
          }
        }
        goldenCandidates.push({
          type: 'synthesis',
          title: 'Điểm chốt đáng ghi nhớ',
          text: candidateText,
          source: 'synthesis',
        });
      }
    }
  }

  // If no golden insight yet, derive a crisp synthesis highlight only if distinct from overview
  const { goldenInsights, removed: goldenRemoved } = normalizeGoldenInsights(
    goldenCandidates,
    seenBlocks
  );
  duplicateRemovedCount += goldenRemoved;

  const finalFollowUps =
    followUpSuggestions.length >= 2
      ? followUpSuggestions.slice(0, 3)
      : buildDefaultFollowUpSuggestions(params.drawnCards, params.intentAnalysis);

  const v4: StructuredReading4 = {
    title: buildDefaultTitle(params.question, params.intentAnalysis),
    overview,
    sections,
    cardInterpretations: [],
    goldenInsights,
    limitations,
    followUpSuggestions: finalFollowUps,
    completeness,
    duplicateRemovedCount,
    markdownValid: !sanitized.hasBrokenMarkers,
    intentType: params.intentAnalysis?.primaryIntent,
    promptVersion: params.promptVersion,
  };

  // Build backward-compatible reading prose WITHOUT duplicating psych/guidance/signature
  const readingParts: string[] = [];
  for (const sec of sections) {
    if (sec.id === 'psychology' || sec.id === 'guidance') continue;
    const secBody = [
      sec.summary ?? '',
      ...sec.items.map((it) => (it.label ? `${it.label}: ${it.text}` : it.text)),
    ]
      .filter(Boolean)
      .join('\n');
    if (secBody) readingParts.push(`${sec.title}\n${secBody}`);
  }

  return {
    directAnswer: overview,
    reading: readingParts.join('\n\n') || overview,
    cardInterpretations: [],
    psychologicalInsight: psychText,
    practicalGuidance: guidanceText,
    signatureInsight: goldenInsights[0]?.text ?? '',
    supportingFacts: [params.question.trim().slice(0, 140)],
    usedCardIds: params.drawnCards.map((c) => c.cardId),
    v4,
  };
}

/**
 * Upgrades any legacy `TarotReadingStructured` (Mock, Gemini, Offline) into the canonical
 * `StructuredReading4` Single Source of Truth with strict deduplication & clean bullets.
 */
export function buildStructured4FromLegacy(params: {
  structured: TarotReadingStructured;
  drawnCards: DrawnCard[];
  question: string;
  intentAnalysis?: IntentAnalysis4;
  completeness?: ResponseCompleteness;
  promptVersion?: string;
  goldenCandidate?: GoldenInsightItem | null;
  markdownValid?: boolean;
}): StructuredReading4 {
  const s = params.structured;
  const seenBlocks: string[] = [];
  let duplicateRemovedCount = 0;

  const cleanDirect = stripInlineMarkdown(s.directAnswer || '');
  const cleanReading = stripInlineMarkdown(s.reading || '');
  const cleanPsych = stripInlineMarkdown(s.psychologicalInsight || '');
  const cleanGuidance = stripInlineMarkdown(s.practicalGuidance || '');
  const cleanSignature = stripInlineMarkdown(s.signatureInsight || '');

  const overview = cleanDirect || cleanReading.slice(0, 280);
  if (overview) seenBlocks.push(overview);

  const sections: ReadingSection4[] = [];

  if (cleanReading && !areBlocksNearDuplicate(overview, cleanReading)) {
    const parsedReading = buildSectionBlocks(s.reading, seenBlocks);
    duplicateRemovedCount += parsedReading.removed;
    if (parsedReading.summary || parsedReading.items.length > 0) {
      sections.push({
        id: 'synthesis',
        title: 'Luận giải tổng hợp trải bài',
        ...(parsedReading.summary ? { summary: parsedReading.summary } : {}),
        items: parsedReading.items,
      });
    }
  }

  if (cleanPsych && !params.intentAnalysis?.suppressUnsolicitedHealing) {
    const parsedPsych = buildSectionBlocks(s.psychologicalInsight, seenBlocks);
    duplicateRemovedCount += parsedPsych.removed;
    if (parsedPsych.summary || parsedPsych.items.length > 0) {
      sections.push({
        id: 'psychology',
        title: 'Góc nhìn tâm lý tinh tế',
        ...(parsedPsych.summary ? { summary: parsedPsych.summary } : {}),
        items: parsedPsych.items,
      });
    }
  }

  if (cleanGuidance) {
    const parsedGuide = buildSectionBlocks(s.practicalGuidance, seenBlocks);
    duplicateRemovedCount += parsedGuide.removed;
    if (parsedGuide.summary || parsedGuide.items.length > 0) {
      sections.push({
        id: 'guidance',
        title: 'Gợi ý thực tế',
        ...(parsedGuide.summary ? { summary: parsedGuide.summary } : {}),
        items: parsedGuide.items,
      });
    }
  }

  const goldenCandidates: GoldenInsightItem[] = [];
  if (cleanSignature) {
    goldenCandidates.push({
      type: 'signature',
      title: 'Thông điệp cốt lõi',
      text: cleanSignature,
      source: 'signature',
    });
  }
  if (params.goldenCandidate) {
    goldenCandidates.push(params.goldenCandidate);
  }

  const { goldenInsights, removed: goldenRemoved } = normalizeGoldenInsights(
    goldenCandidates,
    seenBlocks
  );
  duplicateRemovedCount += goldenRemoved;

  const cardInterpretations = deduplicateCardInterpretations(
    s.cardInterpretations ?? [],
    params.drawnCards
  );

  // Extract explicit limitation notes from intent answer requirements if any
  const limitations = (params.intentAnalysis?.answerRequirements ?? [])
    .map((r) => r.limitationNoteVi)
    .filter((n): n is string => Boolean(n && n.trim()));

  return {
    title: buildDefaultTitle(params.question, params.intentAnalysis),
    overview,
    sections,
    cardInterpretations,
    goldenInsights,
    limitations,
    followUpSuggestions: buildDefaultFollowUpSuggestions(params.drawnCards, params.intentAnalysis),
    completeness: params.completeness ?? {
      isComplete: true,
      finishReason: 'stop',
      truncated: false,
    },
    duplicateRemovedCount,
    markdownValid: params.markdownValid ?? true,
    intentType: params.intentAnalysis?.primaryIntent,
    promptVersion: params.promptVersion,
  };
}

/**
 * Formats a `StructuredReading4` into clean, deduplicated plain text ONLY for legacy clipboard/share/history
 * consumers (never concatenated with legacy fields again!).
 */
export function renderStructured4ToPlainText(v4: StructuredReading4): string {
  const parts: string[] = [];
  if (v4.overview) parts.push(v4.overview);

  for (const sec of v4.sections) {
    const lines: string[] = [sec.title];
    if (sec.summary) lines.push(sec.summary);
    for (const item of sec.items) {
      lines.push(item.label ? `• ${item.label}: ${item.text}` : `• ${item.text}`);
    }
    parts.push(lines.join('\n'));
  }

  if (v4.cardInterpretations.length > 0) {
    parts.push(
      v4.cardInterpretations
        .map(
          (ci) =>
            `${ci.positionLabel} — ${ci.cardNameVi} (${ci.orientation === 'reversed' ? 'Ngược' : 'Xuôi'}): ${ci.interpretation}`
        )
        .join('\n')
    );
  }

  for (const g of v4.goldenInsights) {
    parts.push(`✦ ${g.text}`);
  }

  if (v4.limitations.length > 0) {
    parts.push(`Lưu ý trung thực:\n${v4.limitations.map((l) => `• ${l}`).join('\n')}`);
  }

  return parts.filter(Boolean).join('\n\n').trim();
}
