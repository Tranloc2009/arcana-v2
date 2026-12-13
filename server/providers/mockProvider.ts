import { TAROT_DECK_MAP } from '../../src/shared/deck';
import { getSpreadConfig } from '../../src/shared/spreads';
import type {
  CardInterpretationItem,
  DrawnCard,
  ReadingStyle,
  TarotReadingStructured,
} from '../../src/shared/types';
import type {
  ProviderExecutionResult,
  ProviderFollowUpRequest,
  ProviderReadingRequest,
  TarotAIProvider,
} from './types';

function normalizeText(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');
}

function extractSupportingFacts(question: string): string[] {
  const sentences = question
    .split(/[.!?\n]+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 8);

  if (sentences.length === 0) {
    return [`Câu hỏi được đặt ra: "${question.trim()}"`];
  }
  return sentences.slice(0, 4).map((s) => (s.length > 140 ? `${s.slice(0, 137)}...` : s));
}

function detectLanguageCues(text: string) {
  const norm = normalizeText(text);
  return {
    asksForMessage:
      /\b(nhan tin|nt|rep|ib|mo loi|tra loi sao|viet tin|email|noi thang|xin loi)\b/.test(norm),
    hasNegation:
      /\b(khong phai|ko phai|khong he|ko he|khong muon|ko muon|khong con|ko con|khong gi)\b/.test(
        norm
      ),
    isCorrection:
      /\b(khoan da|hieu sai|hieu hoi lech|ke thieu|dinh chinh|that ra|khong dung y|chua dung y)\b/.test(
        norm
      ),
    isDecisionChange:
      /\b(doi y|nghi ky lai|thoi minh quyet dinh|khong cho nua|ko cho nua|quyet dinh roi)\b/.test(
        norm
      ),
    asksAboutOthersFeelings:
      /\b(nguoi ay|ban ay|anh ay|co ay|nguoi ta|ngta|nyc|ho co)\b/.test(norm),
    isWorkOrStudy:
      /\b(cong viec|sep|offer|luong|freelance|dai hoc|nganh|ielts|thi|du an|cong ty)\b/.test(
        norm
      ),
    isDecision:
      /\b(nen|hay la|tiep tuc|dung lai|o lai|roi di|cho hay|nghi viec|chuyen)\b/.test(norm),
  };
}

function styleTone(style: ReadingStyle) {
  switch (style) {
    case 'direct':
      return {
        opening: '[Mô phỏng · Trực diện] Đi thẳng vào trục câu hỏi của bạn: ',
        connector: 'Điểm chốt nằm ở chỗ ',
        guidancePrefix: 'Phương án cân nhắc cụ thể: ',
      };
    case 'deep':
      return {
        opening: '[Mô phỏng · Chuyên sâu] Đặt các biểu tượng vừa rút cạnh hoàn cảnh bạn kể, lớp nghĩa nổi bật nhất là: ',
        connector: 'Nhìn sâu hơn vào lực kéo bên dưới, ',
        guidancePrefix: 'Hướng dịch chuyển có chiều sâu cho bước tiếp theo: ',
      };
    case 'gentle':
    default:
      return {
        opening: '[Mô phỏng · Nhẹ nhàng] Nghe câu chuyện này có thể thấy bạn đang suy nghĩ khá kỹ; từ các lá bài vừa mở, ',
        connector: 'Điều đáng lắng nghe nhất lúc này là ',
        guidancePrefix: 'Một bước đi vừa vặn và tôn trọng nhịp của bạn lúc này: ',
      };
  }
}

function buildCardInterpretations(
  drawnCards: DrawnCard[],
  style: ReadingStyle,
  isFollowUp: boolean
): CardInterpretationItem[] {
  return drawnCards.map((drawn) => {
    const card = TAROT_DECK_MAP[drawn.cardId];
    const orientVi = drawn.orientation === 'upright' ? 'chiều xuôi' : 'chiều ngược';
    const meaning =
      drawn.orientation === 'upright'
        ? card?.uprightMeaning ?? ''
        : card?.reversedMeaning ?? '';
    const symbols = card?.symbolsVi?.slice(0, 2).join(' và ') ?? '';
    const extraLayer =
      style === 'deep' && card?.archetypeNote
        ? ` Hình ảnh ${symbols} nhắc lại thông điệp: ${card.archetypeNote}`
        : '';
    const prefix = isFollowUp
      ? `Trong góc nhìn vừa cập nhật ở vị trí "${drawn.positionLabel}", `
      : `Ở vị trí "${drawn.positionLabel}", `;

    return {
      cardId: drawn.cardId,
      cardNameVi: card?.nameVi ?? drawn.cardId,
      positionLabel: drawn.positionLabel,
      orientation: drawn.orientation,
      interpretation: `${prefix}${card?.nameVi ?? drawn.cardId} (${orientVi}) gợi lên sắc thái: ${meaning}${extraLayer}`,
    };
  });
}

function buildPracticalGuidance(
  cues: ReturnType<typeof detectLanguageCues>,
  lastCardName: string,
  stylePrefix: string
): string {
  if (cues.asksForMessage) {
    return (
      `${stylePrefix}Thay vì chờ cảm giác bớt hồi hộp hoàn toàn, bạn có thể gửi một tin nhắn ngắn, rõ ranh giới và không gây áp lực cho cả hai. ` +
      `Mẫu gợi ý tham khảo: "Chào bạn, dạo này mình nghĩ lại vài chuyện gần đây nên muốn nói gọn một điều cho rõ ràng và nhẹ lòng. Mình tôn trọng thời gian của bạn, khi nào tiện thì nhắn lại cho mình biết góc nhìn của bạn nhé." ` +
      `Sau khi gửi, hãy quan sát phản hồi thực tế thay vì diễn giải sự im lặng (tinh thần của lá ${lastCardName}).`
    );
  }
  if (cues.isDecision) {
    return (
      `${stylePrefix}Đặt hai lựa chọn lên giấy với đúng 3 tiêu chí có thể kiểm chứng trong 2 tuần tới: ` +
      `(1) bằng chứng thực tế hiện có thay vì lời hứa, (2) mức năng lượng bạn còn giữ được sau khi chọn, và (3) điều bạn sẵn sàng chịu trách nhiệm nếu kết quả khác kỳ vọng. ` +
      `Lá ${lastCardName} nhắc rằng một quyết định rõ ràng luôn đỡ hao sức hơn trạng thái lơ lửng kéo dài.`
    );
  }
  return (
    `${stylePrefix}Tách riêng hai cột trong 10 phút tối nay: cột "điều đã thật sự xảy ra" và cột "điều mình đang lo hoặc mong sẽ xảy ra". ` +
    `Chọn đúng một hành động kiểm chứng nhỏ trong 48 giờ tới gắn với năng lượng của lá ${lastCardName} để có thêm dữ kiện thật thay vì chỉ xoay vòng trong suy nghĩ.`
  );
}

export class MockTarotProvider implements TarotAIProvider {
  readonly mode = 'mock' as const;

  async generateReading(req: ProviderReadingRequest): Promise<ProviderExecutionResult> {
    const startedAt = Date.now();
    // Brief realistic local latency (120-220ms) without calling any external API
    await new Promise((resolve) => setTimeout(resolve, 140));

    const spread = getSpreadConfig(req.spreadType);
    const cues = detectLanguageCues(req.question);
    const tone = styleTone(req.style);
    const cardDetails = req.drawnCards.map((d) => ({
      drawn: d,
      card: TAROT_DECK_MAP[d.cardId],
    }));

    const first = cardDetails[0];
    const last = cardDetails[cardDetails.length - 1];
    const hasReversed = req.drawnCards.some((c) => c.orientation === 'reversed');
    const hasUpright = req.drawnCards.some((c) => c.orientation === 'upright');
    const hasTension = hasReversed && hasUpright && req.drawnCards.length >= 2;

    const arm = req.experimentArm ?? 'A_ai_only';
    const isHybrid = arm !== 'A_ai_only';
    const ctx = req.contextAnalysis;
    const graph = req.graphAnalysis;
    const passages = req.corpusPassages ?? [];
    const psychFrames = req.psychFrames ?? [];

    const directAnswerParts = [
      `${tone.opening}trọng tâm không nằm ở việc đoán trước một kết quả cố định, mà ở cách bạn nối giữa lá ${first?.card?.nameVi ?? first?.drawn.cardId} (${first?.drawn.orientation === 'upright' ? 'xuôi' : 'ngược'}) và hướng mở ở ${last?.card?.nameVi ?? last?.drawn.cardId}.`,
    ];
    if (cues.hasNegation || (ctx && ctx.negatedEvents.length > 0)) {
      directAnswerParts.push(
        'Mình ghi nhận rõ ranh giới phủ định bạn đã nêu trong câu hỏi và giữ nguyên lập luận trên đúng ý bạn muốn nói, không suy diễn ngược lại.'
      );
    }
    if (ctx && ctx.timelineMarkers.length > 0 && isHybrid) {
      directAnswerParts.push(
        `Các mốc thời gian bạn nhắc tới (${ctx.timelineMarkers.slice(0, 3).join(', ')}) được giữ tách bạch để không trộn lẫn giai đoạn cũ với thực tại hiện tại.`
      );
    }
    if (cues.asksAboutOthersFeelings || ctx?.asksAboutOthersInnerState) {
      directAnswerParts.push(
        'Trải bài này chỉ giúp soi lại các tín hiệu thực tế bạn đã chứng kiến chứ không khẳng định suy nghĩ bên trong người kia.'
      );
    }

    const armTag =
      arm === 'A_ai_only'
        ? 'Mock Mode · Nhánh A (AI_ONLY đối chứng)'
        : arm === 'B_corpus_10k'
          ? `Mock Mode · Nhánh B (AI + Corpus 10K · ${passages.length} đoạn truy xuất)`
          : `Mock Mode · Nhánh C (HYBRID AI Đầy Đủ · ${passages.length} đoạn Corpus + Knowledge Graph + Tâm lý 2.0)`;

    const readingParagraphs: string[] = [
      `[${armTag}, không gọi Gemini API] Trong trải bài ${spread.nameVi}, mạch chuyển động đi từ "${first?.drawn.positionLabel}" (${first?.card?.nameVi} — ${first?.drawn.orientation === 'upright' ? 'xuôi' : 'ngược'}) sang "${last?.drawn.positionLabel}" (${last?.card?.nameVi} — ${last?.drawn.orientation === 'upright' ? 'xuôi' : 'ngược'}). ` +
        `Ở điểm mở đầu, ${first?.card?.nameVi} phản chiếu bối cảnh: ${
          first?.drawn.orientation === 'upright'
            ? first?.card?.uprightMeaning
            : first?.card?.reversedMeaning
        }`,
    ];

    if (cardDetails.length >= 3) {
      const mid = cardDetails[Math.floor(cardDetails.length / 2)];
      readingParagraphs.push(
        `${tone.connector}điểm nút nằm ngay tại "${mid.drawn.positionLabel}" với lá ${mid.card?.nameVi} (${
          mid.drawn.orientation === 'upright' ? 'xuôi' : 'ngược'
        }): ${
          mid.drawn.orientation === 'upright'
            ? mid.card?.uprightMeaning
            : mid.card?.reversedMeaning
        }` +
          (hasTension
            ? ' Sự xen kẽ giữa chiều xuôi và chiều ngược trong cùng trải bài cho thấy bên trong bạn đang có hai lực kéo song song: một phần muốn bước tới rõ ràng, một phần vẫn còn dè chừng vì sợ mất cân bằng.'
            : '')
      );
    }

    if (arm === 'C_full_hybrid' && graph && graph.edges.length > 0) {
      const topEdges = graph.edges
        .slice(0, 2)
        .map((e) => e.labelVi)
        .join('; ');
      readingParagraphs.push(
        `Liên kết giữa các lá trong trải bài cho thấy một trục đối thoại đáng chú ý: ${topEdges}.${
          graph.desireVsActionConflict ? ` ${graph.desireVsActionConflict}` : ''
        }${graph.emotionVsDecisionGap ? ` ${graph.emotionVsDecisionGap}` : ''}`
      );
    }

    if (isHybrid && passages.length > 0) {
      readingParagraphs.push(
        `Tổng hợp từ tri thức chuyên sâu của các lá bài vừa rút cho bối cảnh này: ${passages
          .slice(0, 2)
          .map((p) => p.excerpt.slice(0, 140))
          .join(' ')}`
      );
    }

    if (arm === 'C_full_hybrid' && req.symbolicConnectionsSelected && req.symbolicConnectionsSelected.length > 0) {
      const sym = req.symbolicConnectionsSelected[0];
      if (sym.visualBridgeVi || sym.metaphorVi) {
        readingParagraphs.push(
          `Điểm nối biểu tượng nổi bật từ lá vừa rút: ${sym.visualBridgeVi || sym.metaphorVi}`
        );
      }
    }

    readingParagraphs.push(
      `Khép lại ở "${last?.drawn.positionLabel}", ${last?.card?.nameVi} (${
        last?.drawn.orientation === 'upright' ? 'xuôi' : 'ngược'
      }) kéo sự chú ý về quyền chủ động của bạn: ${
        last?.drawn.orientation === 'upright'
          ? last?.card?.uprightMeaning
          : last?.card?.reversedMeaning
      }` + (req.safetyNote ? `\n\n${req.safetyNote}` : '')
    );

    const corpusPsychRule = req.psychologyRulesSelected?.[0];
    const granSelected = req.emotionalGranularitySelected?.[0];
    const granClause =
      arm === 'C_full_hybrid' && granSelected
        ? ` Sắc thái cảm xúc nổi bật (${granSelected.vietnameseName}): ${granSelected.mirroringCue}`
        : '';
    const psychologicalInsight =
      arm === 'C_full_hybrid' && corpusPsychRule
        ? `Về mặt tâm lý (${corpusPsychRule.principle}): ${corpusPsychRule.guidanceVi}${
            corpusPsychRule.cognitiveReframeVi ? ` Góc nhìn lại: ${corpusPsychRule.cognitiveReframeVi}` : ''
          }${granClause}`
        : arm === 'C_full_hybrid' && granSelected
          ? `Về mặt tâm lý (${granSelected.vietnameseName}): ${granSelected.mirroringCue}`
          : arm === 'C_full_hybrid' && psychFrames.length > 0
            ? `Về mặt tâm lý, điểm then chốt trong hoàn cảnh này nằm ở việc phân tách rõ: ${psychFrames
                .slice(0, 2)
                .map((f) => f.distinctionVi)
                .join(' Đồng thời chú ý: ')}`
            : cues.isWorkOrStudy
              ? `Về mặt tâm lý, điểm dễ gây hao sức nhất trong tình huống này là nhầm lẫn giữa "kiên nhẫn có kế hoạch" và "trì hoãn vì sợ chọn sai". Các lá bài cho thấy bạn cần tiêu chí đo lường thực tế hơn là tiếp tục tìm thêm cảm giác chắc chắn tuyệt đối.`
              : `Về mặt tâm lý, điều đáng phân biệt kỹ lúc này là giữa "hy vọng vào kịch bản mình mong" với "bằng chứng hành động thực tế đang hiện hữu" — cũng như giữa việc muốn có một câu trả lời rõ ràng với việc chỉ muốn tạm thời được trấn an.`;

    let signatureInsight = '';
    if (arm === 'C_full_hybrid') {
      if (req.wowSelected?.patternText) {
        // Synthesize naturally from the eligible WOW pattern (prefer natural expression template when available)
        const baseWow = req.wowSelected.expressionTemplates?.[0] || req.wowSelected.patternText;
        signatureInsight = baseWow;
      } else if (req.signatureSelected?.[0]?.text) {
        signatureInsight = req.signatureSelected[0].text;
      } else if (req.drawnCards.length >= 3) {
        signatureInsight =
          'Điều làm bạn mệt nhất hiếm khi là câu trả lời thật, mà là khoảng thời gian tự xoay vòng trong những giả định chưa được kiểm chứng.';
      }
    } else if (arm === 'A_ai_only' && req.drawnCards.length >= 3) {
      signatureInsight =
        'Sự rõ ràng không làm bạn mất đi điều thuộc về mình; nó chỉ giúp bạn ngừng trả giá bằng sự mệt mỏi cho những điều vốn còn mờ nhạt.';
    }

    const supportingFacts =
      isHybrid && ctx && ctx.confirmedFacts.length > 0
        ? ctx.confirmedFacts.slice(0, 5)
        : extractSupportingFacts(req.question);

    const structured: TarotReadingStructured = {
      directAnswer: directAnswerParts.join(' '),
      reading: readingParagraphs.join('\n\n'),
      cardInterpretations: buildCardInterpretations(req.drawnCards, req.style, false),
      psychologicalInsight,
      practicalGuidance: buildPracticalGuidance(
        cues,
        last?.card?.nameVi ?? 'lá cuối cùng',
        tone.guidancePrefix
      ),
      signatureInsight,
      supportingFacts,
      usedCardIds: req.drawnCards.map((c) => c.cardId),
    };

    return {
      provider: 'mock',
      isMock: true,
      model: 'mock-tarot-simulator-v1',
      structured,
      inputTokens: 0,
      outputTokens: 0,
      responseTimeMs: Date.now() - startedAt,
    };
  }

  async generateFollowUp(req: ProviderFollowUpRequest): Promise<ProviderExecutionResult> {
    const startedAt = Date.now();
    await new Promise((resolve) => setTimeout(resolve, 120));

    const cues = detectLanguageCues(req.followUpMessage);
    const tone = styleTone(req.style);
    const cardNames = req.drawnCards
      .map((d) => {
        const card = TAROT_DECK_MAP[d.cardId];
        return `${card?.nameVi ?? d.cardId} (${d.orientation === 'upright' ? 'xuôi' : 'ngược'})`;
      })
      .join(', ');
    const lastDrawn = req.drawnCards[req.drawnCards.length - 1];
    const lastCard = lastDrawn ? TAROT_DECK_MAP[lastDrawn.cardId] : undefined;

    let directAnswer = `${tone.opening}cập nhật từ thông tin bạn vừa chia sẻ làm rõ thêm mạch của bộ bài đã rút (${cardNames}) mà không cần rút thêm lá mới.`;
    if (cues.isCorrection) {
      directAnswer =
        '[Mô phỏng] Cảm ơn bạn đã đính chính thẳng thắn — mình tiếp nhận chi tiết mới này và điều chỉnh lại lập luận ngay, bỏ qua giả định trước đó không còn đúng với bối cảnh thật của bạn.';
    } else if (cues.isDecisionChange) {
      directAnswer =
        '[Mô phỏng] Mình ghi nhận bạn vừa đổi hướng quyết định so với ban đầu. Giữ nguyên các lá bài đã mở, trọng tâm bây giờ chuyển sang cách thực hiện lựa chọn mới này một cách điềm tĩnh và rõ ranh giới.';
    }

    const reading = [
      `[Phản hồi mô phỏng — Mock Mode, không gọi Gemini API] Đặt tin nhắn vừa rồi ("${req.followUpMessage.trim().slice(0, 120)}") cạnh câu hỏi ban đầu và trải bài cũ (${cardNames}), ta thấy trọng tâm dịch chuyển rõ rệt hơn.`,
      cues.isCorrection
        ? `Khi dữ kiện được đính chính lại, vị trí "${lastDrawn?.positionLabel}" với lá ${lastCard?.nameVi} không còn nhấn vào việc phòng thủ nữa mà nhắc bạn chủ động chịu trách nhiệm đúng phần của mình và mở lại đối thoại gọn gàng.`
        : `Giữ nguyên các lá bài đã rút, lá ${lastCard?.nameVi ?? ''} (${
            lastDrawn?.orientation === 'upright' ? 'xuôi' : 'ngược'
          }) nhấn mạnh cách bạn xử lý bước tiếp theo theo dữ kiện vừa bổ sung thay vì đứng yên ở kịch bản cũ.`,
      req.safetyNote ?? '',
    ]
      .filter(Boolean)
      .join('\n\n');

    const structured: TarotReadingStructured = {
      directAnswer,
      reading,
      cardInterpretations: buildCardInterpretations(req.drawnCards, req.style, true),
      psychologicalInsight: cues.isDecisionChange
        ? 'Việc bạn dám đổi ý sau khi tự đối diện cảm xúc của mình là dấu hiệu của quyền tự chủ (Personal Agency), không phải sự thiếu nhất quán.'
        : 'Thông tin bạn vừa bổ sung giúp thu hẹp vùng suy đoán và đặt câu chuyện trở lại đúng trục dữ kiện thực tế.',
      practicalGuidance: buildPracticalGuidance(
        cues,
        lastCard?.nameVi ?? 'lá cuối cùng',
        tone.guidancePrefix
      ),
      signatureInsight: '',
      supportingFacts: [
        ...extractSupportingFacts(req.originalQuestion).slice(0, 2),
        `Thông tin cập nhật ở lượt tiếp nối: "${req.followUpMessage.trim().slice(0, 130)}"`,
      ],
      usedCardIds: req.drawnCards.map((c) => c.cardId),
    };

    return {
      provider: 'mock',
      isMock: true,
      model: 'mock-tarot-simulator-v1',
      structured,
      inputTokens: 0,
      outputTokens: 0,
      responseTimeMs: Date.now() - startedAt,
    };
  }
}

export const mockTarotProvider = new MockTarotProvider();
