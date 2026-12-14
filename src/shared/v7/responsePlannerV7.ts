import { TAROT_DECK_MAP } from '../deck';
import type { DrawnCard } from '../types';
import type {
  AmbivalencePairV7,
  CrossCardReasoningV7,
  DeepContextV7,
  EmotionalTimelineV7,
  EntityRelationshipGraphV7,
  GoldenInsightResultV7,
  MultiLabelEmotionResultV7,
  PsychologicalHypothesisV7,
  RelationshipResponsivenessProfileV7,
  ResponsePlanV7,
} from './types';

function resolvePrimaryFocusVi(
  deepContext: DeepContextV7,
  entityGraph: EntityRelationshipGraphV7
): string {
  const c = deepContext.explicitConstraints;
  if (c.includes('focus_new_person_not_ex')) {
    return 'Cập nhật lại trọng tâm sang người mới theo đúng lời đính chính, gác bỏ hoàn toàn giả định người yêu cũ.';
  }
  if (c.includes('no_reconciliation')) {
    return 'Tôn trọng quyết định không quay lại với người yêu cũ và hỗ trợ giữ ranh giới bình an.';
  }
  if (c.includes('only_listen') || c.includes('no_advice')) {
    return 'Lắng nghe và phản ánh cảm xúc một cách ấm áp, tuyệt đối không áp đặt lời khuyên hành động.';
  }
  if (c.includes('focus_future_partner_traits')) {
    return 'Khám phá hình mẫu tính cách và phong cách đồng hành mang tính biểu tượng của người yêu tương lai.';
  }
  if (c.includes('focus_self_growth')) {
    return 'Tập trung vào điều bạn chủ động muốn điều chỉnh và nuôi dưỡng ở bản thân cho chặng sắp tới.';
  }

  const primaryEntity = entityGraph.entities.find(
    (e) => e.entityId === entityGraph.primaryTargetEntityId
  );
  if (primaryEntity && primaryEntity.kind !== 'user') {
    return `Soi chiếu hoàn cảnh hiện tại xoay quanh ${primaryEntity.labelVi.toLowerCase()} trên nền các dữ kiện bạn đã chia sẻ.`;
  }
  if (deepContext.intentCategory === 'study') {
    return 'Phân tích áp lực học tập/thi cử theo đúng mốc thời gian đã xảy ra hay sắp tới và nhịp chuẩn bị thực tế.';
  }
  if (deepContext.intentCategory === 'career') {
    return 'Cân bằng giữa sự ổn định, cơ hội phát triển và những tiêu chí công việc thực tế của bạn.';
  }
  return 'Phản tư câu chuyện hiện tại qua biểu tượng của các lá bài đã rút.';
}

/**
 * Layer 14 of ARCANA V7 Pipeline: Structured Response Planner (§4 & §13).
 * Produces an explicit, auditable answer plan that genuinely diverges across contrastive pairs!
 */
export function buildResponsePlanV7(params: {
  deepContext: DeepContextV7;
  entityGraph: EntityRelationshipGraphV7;
  timeline: EmotionalTimelineV7;
  emotions: MultiLabelEmotionResultV7;
  ambivalence: AmbivalencePairV7[];
  responsiveness: RelationshipResponsivenessProfileV7;
  selectedHypotheses: PsychologicalHypothesisV7[];
  crossCard: CrossCardReasoningV7;
  goldenInsight: GoldenInsightResultV7;
}): ResponsePlanV7 {
  const {
    deepContext,
    entityGraph,
    timeline,
    emotions,
    ambivalence,
    selectedHypotheses,
    crossCard,
    goldenInsight,
  } = params;

  const constraints = deepContext.explicitConstraints;
  const practicalGuidanceAllowed =
    !constraints.includes('no_advice') &&
    !constraints.includes('only_listen') &&
    !constraints.includes('focus_future_partner_traits');

  const topHyp = selectedHypotheses[0];

  // Build concise factual mirror without verbatim parroting
  const factsSummaryVi: string[] = [];
  if (deepContext.corrections.length > 0) {
    factsSummaryVi.push(`Đã cập nhật theo đính chính của bạn: ${deepContext.corrections[0]}.`);
  }
  if (timeline.initialContext) {
    factsSummaryVi.push(`Bối cảnh ban đầu: ${timeline.initialContext}.`);
  }
  if (timeline.behavioralShifts.length > 0) {
    factsSummaryVi.push(`Điểm chuyển nhịp hành vi: ${timeline.behavioralShifts[0]}.`);
  } else if (timeline.currentState && timeline.currentState !== timeline.initialContext) {
    factsSummaryVi.push(`Hiện tại: ${timeline.currentState}.`);
  }
  if (deepContext.negatedFacts.length > 0) {
    factsSummaryVi.push(`Ranh giới/phủ định bạn nêu rõ: ${deepContext.negatedFacts[0]}.`);
  }
  if (timeline.hypotheticalEventsSeparated.length > 0) {
    factsSummaryVi.push(
      `Điều bạn đang lo/giả định (chưa xảy ra): ${timeline.hypotheticalEventsSeparated[0]}.`
    );
  }

  // Reflective listening & complex/double-sided reflection (PSY-001)
  let reflectiveMirrorVi: string | null = null;
  if (!emotions.insufficientEvidence && emotions.primaryEmotions.length > 0) {
    const emoNames = emotions.primaryEmotions.map((e) => e.labelVi).join(' xen lẫn ');
    reflectiveMirrorVi = `Từ những gì bạn chia sẻ, có thể cảm nhận rõ sắc thái ${emoNames} đang đi cùng câu chuyện này.`;
  } else if (topHyp) {
    reflectiveMirrorVi = topHyp.appropriateWordingVi;
  }

  let complexOrDoubleSidedReflectionVi: string | null = null;
  if (ambivalence.length > 0) {
    complexOrDoubleSidedReflectionVi = ambivalence[0].doubleSidedReflectionVi;
  } else if (topHyp && topHyp.appropriateWordingVi !== reflectiveMirrorVi) {
    complexOrDoubleSidedReflectionVi = topHyp.appropriateWordingVi;
  }

  // Gather deduplicated Counterfactual Alternative Explanations (§3.9)
  const counterfactualAlternativesVi: string[] = [];
  for (const hyp of selectedHypotheses.slice(0, 2)) {
    for (const alt of hyp.alternativeExplanations) {
      if (!counterfactualAlternativesVi.includes(alt) && counterfactualAlternativesVi.length < 3) {
        counterfactualAlternativesVi.push(alt);
      }
    }
  }

  const openEndedQuestionVi =
    topHyp?.openQuestionVi ??
    (constraints.includes('only_listen')
      ? 'Trong toàn bộ câu chuyện này, phần nào khiến bạn thấy nhẹ lòng nhất khi được nói ra?'
      : 'Trong các góc nhìn từ trải bài này, điểm nào chạm gần nhất với điều bạn đang cảm nhận thực tế?');

  const toneDirectiveVi = constraints.includes('only_listen')
    ? 'Ấm áp, chậm rãi, tập trung lắng nghe không phán xét, tuyệt đối không đưa danh sách lời khuyên.'
    : constraints.includes('no_healing_lecture')
      ? 'Trực diện, sâu sắc, bám đúng yêu cầu câu hỏi, tuyệt đối không giảng về chữa lành hay tự hoàn thiện.'
      : 'Ấm áp, tinh tế, tự nhiên như người đối thoại có chiều sâu, tôn trọng quyền tự quyết, không sáo rỗng.';

  const planId = `PLAN-${deepContext.intentCategory}-${deepContext.relationshipState}-${constraints.join('+') || 'std'}-${topHyp?.mechanismId ?? 'GEN'}`;

  return {
    planId,
    intentCategory: deepContext.intentCategory,
    relationshipState: deepContext.relationshipState,
    primaryFocusVi: resolvePrimaryFocusVi(deepContext, entityGraph),
    explicitConstraintsHonored: [...constraints],
    factsSummaryVi,
    unknownsBoundaryVi: [...deepContext.unknownFacts],
    reflectiveMirrorVi,
    complexOrDoubleSidedReflectionVi,
    selectedHypotheses,
    counterfactualAlternativesVi,
    crossCardNarrativeVi: crossCard.unifiedArcVi,
    goldenInsight,
    practicalGuidanceAllowed,
    openEndedQuestionVi,
    toneDirectiveVi,
  };
}

/**
 * Layer 15 (Offline Realizer): Natural Vietnamese Proposition-Based Synthesizer (§14 & §16).
 * Assembles structured propositions from the V7 pipeline into fluid, non-repetitive,
 * cliché-free Vietnamese prose running 100% locally (0 API calls, works in Web Worker!).
 */
export function renderOfflineReadingV7(params: {
  plan: ResponsePlanV7;
  deepContext: DeepContextV7;
  entityGraph: EntityRelationshipGraphV7;
  timeline: EmotionalTimelineV7;
  crossCard: CrossCardReasoningV7;
  drawnCards: DrawnCard[];
}): string {
  const { plan, deepContext, entityGraph, crossCard, drawnCards } = params;
  const paragraphs: string[] = [];

  // 1. Opening grounded acknowledgement + correction/constraint confirmation
  const openingParts: string[] = [];
  if (deepContext.corrections.length > 0) {
    openingParts.push(
      `Mình đã cập nhật theo phần bạn vừa làm rõ và gác bỏ giả định cũ để bám đúng hoàn cảnh hiện tại.`
    );
  }
  if (deepContext.explicitConstraints.includes('no_reconciliation')) {
    openingParts.push(
      'Ghi nhận rõ ranh giới bạn đã chọn là không muốn quay lại — trải bài này tập trung vào sự nhẹ lòng và ổn định cho bước đi tiếp theo của bạn.'
    );
  } else if (
    deepContext.extractedBehaviors.some((b) => b.actionTag === 'user_likes_other') &&
    deepContext.extractedBehaviors.some((b) => b.actionTag === 'not_confessed') &&
    deepContext.extractedBehaviors.some((b) => b.actionTag === 'user_reduced_initiative') &&
    deepContext.extractedBehaviors.some((b) => b.actionTag === 'other_invited_out')
  ) {
    const dur = deepContext.durationMarkers[0] ? ` suốt ${deepContext.durationMarkers[0]}` : '';
    openingParts.push(
      `Bạn đã giữ tình cảm cho họ${dur} mà chưa từng tỏ tình, và đúng lúc bạn giảm mức độ chủ động thì phía kia lại nhắn tin rủ đi ăn — đây là mối quan hệ chưa chính thức nên hoàn toàn dễ hiểu khi bạn vừa thấy tò mò vừa thận trọng.`
    );
  } else if (plan.reflectiveMirrorVi) {
    openingParts.push(plan.reflectiveMirrorVi);
  }

  if (plan.complexOrDoubleSidedReflectionVi) {
    openingParts.push(plan.complexOrDoubleSidedReflectionVi);
  }

  if (openingParts.length > 0) {
    paragraphs.push(openingParts.join(' '));
  }

  // 2. Tarot Cross-Card Synthesis (never isolated card-by-card dictionary dumps!)
  if (drawnCards.length > 0) {
    const cardSummaryBits = drawnCards.slice(0, 4).map((d) => {
      const c = TAROT_DECK_MAP[d.cardId];
      if (!c) return d.cardId;
      const orient = d.orientation === 'reversed' ? 'ngược' : 'xuôi';
      const meaning = d.orientation === 'reversed' ? c.reversedMeaning : c.uprightMeaning;
      const shortMeaning = meaning.split(/[.;]/)[0]?.trim() || c.keywordsVi[0];
      return `• **${c.nameVi} (${c.nameEn} — ${orient}, vị trí ${d.positionLabel}):** ${shortMeaning}.`;
    });

    const tarotSection = [
      `**Mạch kết nối trải bài:** ${crossCard.unifiedArcVi}`,
      ...cardSummaryBits,
    ];
    if (crossCard.edges.length > 1) {
      tarotSection.push(`• **Điểm tương tác giữa các lá:** ${crossCard.edges[1].symbolicSynthesisVi}`);
    }
    paragraphs.push(tarotSection.join('\n'));
  }

  // 3. Counterfactual Perspective & Epistemic Boundary (PSY-004 & PSY-005)
  if (plan.counterfactualAlternativesVi.length > 0) {
    const altLines = plan.counterfactualAlternativesVi
      .slice(0, 2)
      .map((a) => `• ${a}`);
    const boundary =
      entityGraph.primaryTargetEntityId &&
      entityGraph.primaryTargetEntityId !== 'future_partner_symbolic'
        ? 'Các biểu tượng Tarot giúp soi chiếu góc nhìn của bạn, chứ không khẳng định chắc chắn suy nghĩ chưa nói ra của đối phương.'
        : 'Các hình ảnh lá bài đóng vai trò gợi mở góc nhìn để bạn đối chiếu với thực tế, không thay thế quyết định hay tiên đoán cứng nhắc.';
    paragraphs.push(
      [`**Các cách nhìn song song cần giữ mở:**`, ...altLines, boundary].join('\n')
    );
  }

  // 4. Golden Insight V7 (ONLY when hard-gate & quality score pass!)
  if (plan.goldenInsight.selected) {
    paragraphs.push(`✦ **Điểm nhấn tâm lý:** ${plan.goldenInsight.selected.textVi}`);
  }

  // 5. Practical orientation (ONLY when user constraints allow it!) + MI OARS Open Question
  const closingBits: string[] = [];
  if (plan.practicalGuidanceAllowed && plan.selectedHypotheses.length > 1) {
    const secondHyp = plan.selectedHypotheses[1];
    if (secondHyp.appropriateWordingVi && !paragraphs.join(' ').includes(secondHyp.appropriateWordingVi)) {
      closingBits.push(secondHyp.appropriateWordingVi);
    }
  }
  if (plan.openEndedQuestionVi) {
    closingBits.push(plan.openEndedQuestionVi);
  }
  if (closingBits.length > 0) {
    paragraphs.push(closingBits.join(' '));
  }

  return paragraphs.join('\n\n').trim();
}

/**
 * Builds a compact, high-signal V7 psychological brief for the SINGLE DeepSeek CKEY Hybrid call
 * (bounded token footprint, zero raw training data, zero prompt bloat §15 & §22).
 */
export function formatV7ForHybridPrompt(params: {
  plan: ResponsePlanV7;
  deepContext: DeepContextV7;
  entityGraph: EntityRelationshipGraphV7;
  timeline: EmotionalTimelineV7;
  emotions: MultiLabelEmotionResultV7;
  crossCard: CrossCardReasoningV7;
}): string {
  const { plan, deepContext, entityGraph, timeline, emotions, crossCard } = params;
  const lines: string[] = ['[PHÂN TÍCH TÂM LÝ & NGỮ CẢNH CỤC BỘ — ARCANA V7]'];

  lines.push(`- Trọng tâm & Định hướng: ${plan.primaryFocusVi}`);

  const activeEntities = entityGraph.entities
    .filter((e) => e.relationStatus !== 'superseded')
    .map((e) => `${e.labelVi} [${e.relationStatus}]`);
  if (activeEntities.length > 0) {
    lines.push(`- Thực thể hoạt động: ${activeEntities.join('; ')}`);
  }
  if (entityGraph.supersededEntityIds.length > 0) {
    lines.push(
      `- Thực thể ĐÃ BỊ ĐÍNH CHÍNH / LOẠI BỎ (không nhắc lại như giả định hiện tại): ${entityGraph.supersededEntityIds.join(', ')}`
    );
  }

  if (timeline.initialContext || timeline.behavioralShifts.length > 0) {
    const tlBits = [
      timeline.initialContext ? `Ban đầu: ${timeline.initialContext}` : '',
      timeline.behavioralShifts[0] ? `Đổi nhịp hành vi: ${timeline.behavioralShifts[0]}` : '',
      timeline.currentState ? `Hiện tại: ${timeline.currentState}` : '',
    ].filter(Boolean);
    lines.push(`- Dòng thời gian: ${tlBits.join(' -> ')}`);
  }
  if (timeline.hypotheticalEventsSeparated.length > 0) {
    lines.push(
      `- Sự kiện GIẢ ĐỊNH / LO LẮNG (chưa xảy ra, không coi là sự thật): ${timeline.hypotheticalEventsSeparated[0]}`
    );
  }

  if (!emotions.insufficientEvidence && emotions.primaryEmotions.length > 0) {
    lines.push(
      `- Sắc thái cảm xúc (đã kiểm định): ${emotions.primaryEmotions.map((e) => e.labelVi).join(', ')}`
    );
  } else {
    lines.push('- Sắc thái cảm xúc: Trung tính / chưa đủ dấu hiệu cảm xúc sâu — không tự gán nỗi đau.');
  }

  if (plan.complexOrDoubleSidedReflectionVi) {
    lines.push(`- Phản ánh chiều sâu gợi ý (diễn đạt dạng giả thuyết): ${plan.complexOrDoubleSidedReflectionVi}`);
  }
  if (plan.counterfactualAlternativesVi.length > 0) {
    lines.push(
      `- Cách giải thích song song (Counterfactual): ${plan.counterfactualAlternativesVi.slice(0, 2).join(' | ')}`
    );
  }
  lines.push(`- Mạch kết nối lá bài V7: ${crossCard.unifiedArcVi}`);

  if (plan.goldenInsight.selected) {
    lines.push(`- Hạt nhân Golden Insight V7 (đã vượt Anti-Barnum): ${plan.goldenInsight.selected.textVi}`);
  } else {
    lines.push('- Golden Insight V7: Không bắt buộc tạo câu châm ngôn nếu ngữ cảnh ngắn.');
  }

  if (deepContext.explicitConstraints.length > 0) {
    lines.push(
      `- RÀNG BUỘC NGƯỜI DÙNG BẮT BUỘC TUÂN THỦ: ${deepContext.explicitConstraints.join(', ')} (${plan.toneDirectiveVi})`
    );
  }
  lines.push(
    '- QUY TẮC ANTI-BARNUM & TIẾNG VIỆT TỰ NHIÊN: Không dùng "Vũ trụ đang gửi đến bạn", "Hãy yêu thương bản thân", "Bạn cần chữa lành", "Mọi chuyện xảy ra đều có lý do". Không khẳng định chắc chắn suy nghĩ người thứ ba hoặc tương lai.'
  );

  return lines.join('\n');
}
