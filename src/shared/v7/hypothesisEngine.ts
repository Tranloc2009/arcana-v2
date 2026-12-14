import { TAROT_DECK_MAP } from '../deck';
import { normalizeVietnameseText } from '../contextEngine';
import type { DrawnCard } from '../types';
import { evaluateAntiBarnumV7 } from './antiBarnumValidator';
import { PSYCHOLOGICAL_KNOWLEDGE_PACK_V7 } from './psychologicalKnowledgePack';
import type {
  AmbivalencePairV7,
  ConfidenceCategoryV7,
  DeepContextV7,
  EmotionalTimelineV7,
  EntityRelationshipGraphV7,
  LtrFeatureVectorV7,
  MultiLabelEmotionResultV7,
  PsychologicalHypothesisV7,
  PsychologicalMechanismV7,
  RelationshipResponsivenessProfileV7,
} from './types';

/**
 * Layer 7: Ambivalence Detection (PSY-001 Double-Sided Reflection).
 * Identifies co-existing opposing desires grounded directly in user clauses.
 */
export function detectAmbivalenceV7(deepContext: DeepContextV7): AmbivalencePairV7[] {
  const exp = deepContext.expandedText;
  const pairs: AmbivalencePairV7[] = [];

  // 1. Wants to let go vs still hoping/holding on
  if (
    /\b(muon buong|muon dung|muon quen|met roi|khong nen cho)\b/.test(exp) &&
    /\b(nhung|ma|van)\b.*\b(hy vong|con thuong|con thich|con nho|kho buong|cho doi)\b/.test(exp) &&
    !deepContext.explicitConstraints.includes('no_reconciliation')
  ) {
    pairs.push({
      id: 'AMB-LETGO-HOPE',
      desireA: 'muốn khép lại / dừng lại để nhẹ lòng và tự bảo vệ',
      desireB: 'vẫn còn giữ tình cảm hoặc hy vọng tình huống có thể chuyển biến',
      evidenceSpans: deepContext.confirmedFacts.slice(0, 2),
      doubleSidedReflectionVi:
        'Một mặt bạn đã thấy mỏi khi kéo dài sự lơ lửng và muốn dừng lại để bảo vệ mình, nhưng mặt khác một phần trong bạn vẫn còn trân trọng và giữ hy vọng.',
    });
  }

  // 2. Still likes / wants closeness vs refuses one-sided initiative
  if (
    (/\b(van thich|con thich|thich|muon duoc quan tam|muon gan)\b/.test(exp) &&
      /\b(khong muon.*chu dong|khong chu dong nua|ngung chu dong|chi mot minh.*chu dong|luc nao cung.*chu dong)\b/.test(
        exp
      )) ||
    (deepContext.extractedBehaviors.some((b) => b.actionTag === 'user_likes_other') &&
      deepContext.extractedBehaviors.some(
        (b) => b.actionTag === 'user_reduced_initiative' || b.actionTag === 'user_one_sided_initiative'
      ))
  ) {
    pairs.push({
      id: 'AMB-CLOSENESS-RECIPROCITY',
      desireA: 'vẫn có tình cảm và mong muốn sự kết nối gần gũi',
      desireB: 'không muốn tiếp tục là người duy nhất chủ động một chiều',
      evidenceSpans: deepContext.extractedBehaviors.map((b) => b.evidenceSpan).slice(0, 2),
      doubleSidedReflectionVi:
        'Một mặt bạn vẫn có tình cảm và để tâm tới kết nối này, nhưng mặt khác bạn không muốn tiếp tục đánh đổi tự trọng bằng việc chỉ một mình cố gắng chủ động.',
    });
  }

  // 3. Wants to advance / confess vs fears rejection
  if (
    /\b(muon to tinh|muon tien toi|muon noi|thich.*thang|thich.*nam|chua to tinh)\b/.test(exp) &&
    /\b(so bi tu choi|so mat|ngai|chua dam|chua to tinh)\b/.test(exp)
  ) {
    pairs.push({
      id: 'AMB-ADVANCE-FEAR',
      desireA: 'muốn bước gần hơn và có tín hiệu rõ ràng',
      desireB: 'e ngại rủi ro bị từ chối hoặc làm mất sự tự nhiên hiện có',
      evidenceSpans: deepContext.confirmedFacts.slice(0, 2),
      doubleSidedReflectionVi:
        'Một phần trong bạn muốn tiến thêm bước để không mãi giữ trong lòng, nhưng phần còn lại vẫn chần chừ vì ngại cảm giác hụt hẫng nếu mọi thứ không như mong đợi.',
    });
  }

  // 4. Wants clarity vs fears hearing the answer
  if (
    /\b(muon ro rang|muon hoi thang|muon biet ro)\b/.test(exp) &&
    /\b(so cau tra loi|so nghe|ngai hoi|khong dam hoi)\b/.test(exp)
  ) {
    pairs.push({
      id: 'AMB-CLARITY-FEAR',
      desireA: 'muốn có câu trả lời minh bạch để hết phải đoán',
      desireB: 'lo rằng sự thật rõ ràng có thể chấm dứt hy vọng hiện tại',
      evidenceSpans: deepContext.confirmedFacts.slice(0, 2),
      doubleSidedReflectionVi:
        'Bạn vừa mong có một câu trả lời rõ ràng để đầu óc nhẹ hơn, vừa e ngại rằng biết rõ quá sớm có thể khiến hy vọng hiện tại khép lại.',
    });
  }

  // 5. Career/Study security vs growth
  if (
    /\b(muon nghi viec|muon nhay viec|muon doi nganh|muon buoc ra)\b/.test(exp) &&
    /\b(so rui ro|so mat on dinh|lo tai chinh|bo me phan doi|tiec cong suc)\b/.test(exp)
  ) {
    pairs.push({
      id: 'AMB-SECURITY-GROWTH',
      desireA: 'muốn bứt phá sang hướng phù hợp và có ý nghĩa hơn',
      desireB: 'muốn giữ sự an toàn nền tảng và giảm thiểu rủi ro cho mình và gia đình',
      evidenceSpans: deepContext.confirmedFacts.slice(0, 2),
      doubleSidedReflectionVi:
        'Bạn đang cân bằng giữa hai giá trị đều quan trọng: bảo vệ sự ổn định hiện tại và không để bản thân mắc kẹt quá lâu trong hướng không còn phù hợp.',
    });
  }

  return pairs;
}

/**
 * Relationship Responsiveness Dynamics Engine (PSY-004):
 * Evaluates observable signals (understanding, validation, caring, reciprocity, consistency)
 * while strictly separating observed behavior from unconfirmed third-party motives.
 */
export function evaluateRelationshipResponsivenessV7(
  deepContext: DeepContextV7
): RelationshipResponsivenessProfileV7 {
  const rel = deepContext.relationshipState;
  const applicable =
    rel === 'current_crush' ||
    rel === 'new_person_present' ||
    rel === 'new_person_talking' ||
    rel === 'getting_to_know' ||
    rel === 'past_unrequited_crush' ||
    rel === 'current_partner' ||
    rel === 'actual_ex_partner';

  const disclaimer =
    'Những nhận định dưới đây chỉ dựa trên hành vi bạn đã kể, không khẳng định động cơ hay cảm xúc ẩn giấu bên trong của đối phương.';

  if (!applicable) {
    return {
      applicable: false,
      understanding: 'unknown',
      validation: 'unknown',
      caring: 'unknown',
      reciprocity: 'unknown',
      behavioralConsistency: 'unknown',
      observedSignals: [],
      unconfirmedMotivesDisclaimerVi: disclaimer,
    };
  }

  const exp = deepContext.expandedText;
  const observedSignals: string[] = [];

  let reciprocity: RelationshipResponsivenessProfileV7['reciprocity'] = 'unknown';
  const userOneSided = deepContext.extractedBehaviors.some(
    (b) => b.actionTag === 'user_one_sided_initiative'
  );
  const userReduced = deepContext.extractedBehaviors.some(
    (b) => b.actionTag === 'user_reduced_initiative'
  );
  const otherInitiated = deepContext.extractedBehaviors.some(
    (b) => b.actionTag === 'other_initiated_contact' || b.actionTag === 'other_invited_out'
  );

  if (userReduced && otherInitiated) {
    reciprocity = 'mixed';
    observedSignals.push('Nhịp chủ động vừa đảo chiều: bạn giảm chủ động và đối phương mới chủ động liên hệ/mời gặp.');
  } else if (userOneSided) {
    reciprocity = 'user_heavy';
    observedSignals.push('Người dùng ghi nhận mình thường là bên chủ động nhiều hơn.');
  } else if (otherInitiated) {
    reciprocity = 'balanced';
    observedSignals.push('Đối phương có hành động chủ động nhắn tin hoặc mời gặp.');
  }

  let behavioralConsistency: RelationshipResponsivenessProfileV7['behavioralConsistency'] = 'unknown';
  if (deepContext.extractedBehaviors.some((b) => b.actionTag === 'other_hot_cold_inconsistent')) {
    behavioralConsistency = 'inconsistent_hot_cold';
    observedSignals.push('Hành vi đối phương được mô tả là thất thường / lúc quan tâm nhiều lúc lạnh nhạt.');
  } else if (userReduced && otherInitiated) {
    behavioralConsistency = 'shifted_recently';
    observedSignals.push('Có thay đổi nhịp tương tác gần đây cần thêm thời gian quan sát độ đều đặn.');
  }

  const caring: RelationshipResponsivenessProfileV7['caring'] =
    /\b(rat quan tam|cham soc|luon o ben)\b/.test(exp) && !/\b(lanh nhat|nong lanh)\b/.test(exp)
      ? 'high'
      : /\b(luc quan tam.*luc lanh|nong lanh)\b/.test(exp)
        ? 'mixed'
        : /\b(lanh nhat|tho o|im lang bien mat|da xem khong tra loi)\b/.test(exp)
          ? 'low'
          : 'unknown';

  const understanding: RelationshipResponsivenessProfileV7['understanding'] =
    /\b(khong hieu nhau|hay cai nhau|bat dong)\b/.test(exp)
      ? 'low'
      : /\b(hieu nhau|noi chuyen hop)\b/.test(exp)
        ? 'high'
        : 'unknown';

  const validation: RelationshipResponsivenessProfileV7['validation'] =
    /\b(khong ton trong|phu nhan|coi nhe)\b/.test(exp)
      ? 'low'
      : /\b(lang nghe|ton trong)\b/.test(exp)
        ? 'high'
        : 'unknown';

  return {
    applicable: true,
    understanding,
    validation,
    caring,
    reciprocity,
    behavioralConsistency,
    observedSignals,
    unconfirmedMotivesDisclaimerVi: disclaimer,
  };
}

/**
 * Extracts the 12 standardized Learning-to-Rank features (§31) for a candidate psychological hypothesis.
 * All features lie cleanly in [0, 1] for stable linear/pairwise/GBDT inference.
 */
export function extractLtrFeaturesV7(params: {
  mech: PsychologicalMechanismV7;
  deepContext: DeepContextV7;
  entityGraph: EntityRelationshipGraphV7;
  timeline: EmotionalTimelineV7;
  emotions: MultiLabelEmotionResultV7;
  drawnCards: DrawnCard[];
  matchedEvidenceCount: number;
  counterEvidenceCount: number;
  alreadySelectedCategories: Set<string>;
}): LtrFeatureVectorV7 {
  const {
    mech,
    deepContext,
    entityGraph,
    timeline,
    emotions,
    drawnCards,
    matchedEvidenceCount,
    counterEvidenceCount,
    alreadySelectedCategories,
  } = params;

  // 1. Intent compatibility
  const intentMap: Record<string, PsychologicalMechanismV7['category'][]> = {
    future_partner: ['need', 'expectation', 'self_awareness'],
    crush_love: ['relationship', 'ambivalence', 'communication', 'emotion', 'need', 'behavior_change'],
    current_love: ['relationship', 'communication', 'expectation', 'ambivalence', 'need'],
    ex_partner: ['emotion', 'ambivalence', 'self_awareness', 'relationship', 'decision_making'],
    career: ['decision_making', 'motivation', 'need', 'communication', 'self_awareness', 'behavior_change'],
    study: ['motivation', 'decision_making', 'behavior_change', 'self_awareness'],
    self_direction: ['self_awareness', 'emotion', 'need', 'ambivalence', 'decision_making'],
    decision: ['decision_making', 'ambivalence', 'behavior_change', 'expectation'],
    follow_up: ['communication', 'relationship', 'emotion', 'decision_making'],
    general: ['decision_making', 'self_awareness'],
  };
  const preferredCats = intentMap[deepContext.intentCategory] ?? ['self_awareness'];
  const intentCompatibility = preferredCats.includes(mech.category)
    ? preferredCats[0] === mech.category
      ? 1.0
      : 0.78
    : 0.25;

  // 2. Entity compatibility
  const primaryEntity = entityGraph.entities.find(
    (e) => e.entityId === entityGraph.primaryTargetEntityId
  );
  let entityCompatibility = 0.6;
  if (mech.relationshipIndicators.includes('any')) {
    entityCompatibility = 0.65;
  } else if (mech.relationshipIndicators.includes(deepContext.relationshipState)) {
    entityCompatibility = 1.0;
  } else if (primaryEntity?.kind === 'future_partner_symbolic' && !mech.relationshipIndicators.includes('unmet_future_partner')) {
    entityCompatibility = 0.0;
  } else {
    entityCompatibility = 0.15;
  }

  // 3. Relationship compatibility
  const relationshipCompatibility = mech.relationshipIndicators.includes(
    deepContext.relationshipState
  )
    ? 1.0
    : mech.relationshipIndicators.includes('any')
      ? 0.55
      : 0.1;

  // 4. Emotional relevance
  const detectedEmotionSet = new Set([
    ...emotions.primaryEmotions.map((e) => e.label),
    ...emotions.secondaryEmotions.map((e) => e.label),
  ]);
  let emoOverlap = 0;
  for (const ind of mech.emotionalIndicators) {
    if (detectedEmotionSet.has(ind)) emoOverlap += 1;
  }
  const emotionalRelevance =
    mech.emotionalIndicators.length > 0
      ? Math.min(1, emoOverlap / Math.min(2, mech.emotionalIndicators.length))
      : 0.3;

  // 5. Temporal compatibility
  let temporalCompatibility = 0.75;
  if (mech.category === 'behavior_change' && timeline.behavioralShifts.length > 0) {
    temporalCompatibility = 1.0;
  } else if (
    mech.mechanismId === 'MECH-MOT-06' &&
    timeline.entries.some((e) => e.tense === 'past')
  ) {
    temporalCompatibility = 1.0;
  } else if (
    mech.mechanismId === 'MECH-MOT-05' &&
    (timeline.hypotheticalEventsSeparated.length > 0 ||
      timeline.entries.some((e) => e.tense === 'future'))
  ) {
    temporalCompatibility = 1.0;
  }

  // 6. Evidence coverage
  const evidenceCoverage = Math.min(1, matchedEvidenceCount / 2);

  // 7. Counter-evidence penalty
  const counterEvidencePenalty = Math.min(1, counterEvidenceCount);

  // 8. Explicit constraint compliance
  let explicitConstraintCompliance = 1.0;
  if (
    (deepContext.explicitConstraints.includes('no_advice') ||
      deepContext.explicitConstraints.includes('only_listen')) &&
    (mech.category === 'behavior_change' || mech.mechanismId === 'MECH-EXP-07')
  ) {
    explicitConstraintCompliance = 0.0;
  }
  if (
    deepContext.explicitConstraints.includes('no_healing_lecture') &&
    mech.mechanismId === 'MECH-EXP-07'
  ) {
    explicitConstraintCompliance = 0.0;
  }
  if (
    deepContext.explicitConstraints.includes('no_reconciliation') &&
    mech.mechanismId === 'MECH-AMB-01'
  ) {
    explicitConstraintCompliance = 0.0;
  }

  // 9. Tarot symbol relevance
  const drawnCardNames = drawnCards
    .map((d) => TAROT_DECK_MAP[d.cardId]?.nameEn ?? '')
    .filter(Boolean);
  let tarotMatchCount = 0;
  for (const sym of mech.relevantTarotSymbols) {
    if (drawnCardNames.some((n) => n.toLowerCase() === sym.toLowerCase())) {
      tarotMatchCount += 1;
    }
  }
  const tarotRelevance =
    tarotMatchCount >= 2 ? 1.0 : tarotMatchCount === 1 ? 0.75 : 0.25;

  // 10. Specificity (higher when non-'any' relationship + multiple evidence spans)
  const specificity = Number(
    Math.min(
      1,
      (mech.relationshipIndicators.includes('any') ? 0.35 : 0.65) +
        Math.min(0.35, matchedEvidenceCount * 0.2)
    ).toFixed(3)
  );

  // 11. Redundancy penalty
  const redundancyPenalty = alreadySelectedCategories.has(mech.category) ? 0.5 : 0.0;

  // 12. Barnum risk penalty
  const barnumRes = evaluateAntiBarnumV7(
    `${mech.safeExpressionRules.reflectiveTemplateVi} ${mech.safeExpressionRules.goldenInsightSeedVi}`
  );
  const barnumRiskPenalty = barnumRes.barnumRiskScore;

  return {
    intentCompatibility,
    entityCompatibility,
    relationshipCompatibility,
    emotionalRelevance,
    temporalCompatibility,
    evidenceCoverage,
    counterEvidencePenalty,
    explicitConstraintCompliance,
    tarotRelevance,
    specificity,
    redundancyPenalty,
    barnumRiskPenalty,
  };
}

/**
 * Layer 8–9 of ARCANA V7 Pipeline: Psychological Hypothesis Engine & Evidence Hard-Gating (§8).
 * Generates multiple grounded psychological hypotheses with:
 * - Supporting evidence spans, counter-evidence checks, missing info, counterfactual alternatives,
 *   non-percentage confidence category, and relevant Tarot symbols.
 * Hard-gates out any mechanism triggered by counter-evidence or violating explicit user constraints!
 */
export function generatePsychologicalHypothesesV7(params: {
  deepContext: DeepContextV7;
  entityGraph: EntityRelationshipGraphV7;
  timeline: EmotionalTimelineV7;
  emotions: MultiLabelEmotionResultV7;
  drawnCards: DrawnCard[];
}): {
  candidates: PsychologicalHypothesisV7[];
  blocked: Array<{ mechanismId: string; reasonVi: string }>;
} {
  const { deepContext, entityGraph, timeline, emotions, drawnCards } = params;
  const exp = deepContext.expandedText;
  const normOrig = normalizeVietnameseText(deepContext.originalText);
  const searchCorpus = `${exp} ${normOrig}`;

  const candidates: PsychologicalHypothesisV7[] = [];
  const blocked: Array<{ mechanismId: string; reasonVi: string }> = [];
  const targetEntityId = entityGraph.primaryTargetEntityId ?? 'self';
  const detectedEmotionSet = new Set([
    ...emotions.primaryEmotions.map((e) => e.label),
    ...emotions.secondaryEmotions.map((e) => e.label),
  ]);

  for (const mech of PSYCHOLOGICAL_KNOWLEDGE_PACK_V7) {
    // 1. Hard-gate: Counter-evidence patterns block immediately!
    const matchedCounter: string[] = [];
    for (const ce of mech.counterEvidencePatterns) {
      if (ce && searchCorpus.includes(ce)) {
        matchedCounter.push(ce);
      }
    }
    if (matchedCounter.length > 0) {
      blocked.push({
        mechanismId: mech.mechanismId,
        reasonVi: `Bị chặn bởi counter-evidence: "${matchedCounter[0]}"`,
      });
      continue;
    }

    // 2. Hard-gate: Relationship compatibility for strict relationship mechanisms
    if (
      !mech.relationshipIndicators.includes('any') &&
      !mech.relationshipIndicators.includes(deepContext.relationshipState)
    ) {
      // Allow unmet_future_partner ONLY for future partner mechanisms
      if (
        deepContext.relationshipState === 'unmet_future_partner' ||
        mech.relationshipIndicators.includes('unmet_future_partner')
      ) {
        blocked.push({
          mechanismId: mech.mechanismId,
          reasonVi: `Không khớp trạng thái quan hệ (${deepContext.relationshipState}).`,
        });
        continue;
      }
      // Block actual_ex_partner-only mechanisms for never-dated crush / new person
      if (
        mech.relationshipIndicators.length === 1 &&
        mech.relationshipIndicators[0] === 'actual_ex_partner'
      ) {
        blocked.push({
          mechanismId: mech.mechanismId,
          reasonVi: `Cơ chế dành cho người yêu cũ không áp dụng cho trạng thái "${deepContext.relationshipState}".`,
        });
        continue;
      }
    }

    // 3. Hard-gate: Explicit user constraint violations
    if (
      deepContext.explicitConstraints.includes('no_healing_lecture') &&
      mech.mechanismId === 'MECH-EXP-07'
    ) {
      blocked.push({
        mechanismId: mech.mechanismId,
        reasonVi: 'Người dùng yêu cầu không giảng về tự hoàn thiện/chữa lành.',
      });
      continue;
    }
    if (
      deepContext.explicitConstraints.includes('no_reconciliation') &&
      mech.mechanismId === 'MECH-AMB-01'
    ) {
      blocked.push({
        mechanismId: mech.mechanismId,
        reasonVi: 'Người dùng đã khẳng định không muốn quay lại.',
      });
      continue;
    }
    if (
      deepContext.explicitConstraints.includes('focus_future_partner_traits') &&
      mech.mechanismId === 'MECH-EXP-07'
    ) {
      blocked.push({
        mechanismId: mech.mechanismId,
        reasonVi: 'Người dùng yêu cầu phân tích tính cách người yêu tương lai, không hỏi thay đổi bản thân.',
      });
      continue;
    }

    // 4. Match supporting evidence patterns against actual user clauses (producing traceable evidence spans!)
    const matchedPatterns: string[] = [];
    const supportingSpans: string[] = [];
    for (const pat of mech.supportingEvidencePatterns) {
      if (pat && searchCorpus.includes(pat)) {
        matchedPatterns.push(pat);
        const matchingClause = deepContext.clauses.find(
          (c) =>
            c.modality !== 'hypothetical' &&
            (c.expandedText.includes(pat) || c.normalizedText.includes(pat))
        );
        if (matchingClause && !supportingSpans.includes(matchingClause.originalText)) {
          supportingSpans.push(matchingClause.originalText);
        }
      }
    }

    // Also allow emotion-backed activation ONLY if relationship also matches strictly and at least 1 strong emotion hits
    let emotionHits = 0;
    for (const ind of mech.emotionalIndicators) {
      if (detectedEmotionSet.has(ind)) emotionHits += 1;
    }

    if (matchedPatterns.length === 0 && !(emotionHits >= 2 && mech.relationshipIndicators.includes(deepContext.relationshipState))) {
      continue;
    }

    if (supportingSpans.length === 0 && deepContext.confirmedFacts.length > 0) {
      supportingSpans.push(deepContext.confirmedFacts[0]);
    }

    const features = extractLtrFeaturesV7({
      mech,
      deepContext,
      entityGraph,
      timeline,
      emotions,
      drawnCards,
      matchedEvidenceCount: matchedPatterns.length,
      counterEvidenceCount: matchedCounter.length,
      alreadySelectedCategories: new Set(),
    });

    if (features.explicitConstraintCompliance === 0) {
      blocked.push({
        mechanismId: mech.mechanismId,
        reasonVi: 'Vi phạm giới hạn tường minh của người dùng.',
      });
      continue;
    }

    const confidenceCategory: ConfidenceCategoryV7 =
      matchedPatterns.length >= 2 && features.relationshipCompatibility >= 0.55
        ? 'high_grounded'
        : matchedPatterns.length >= 1
          ? 'moderate_tentative'
          : 'exploratory_low';

    candidates.push({
      hypothesisId: `HYP-${mech.mechanismId}`,
      mechanismId: mech.mechanismId,
      category: mech.category,
      targetEntityId,
      mechanismNameVi: mech.nameVi,
      mechanismNameEn: mech.nameEn,
      supportingEvidence: supportingSpans,
      counterEvidence: matchedCounter,
      missingInformation: [...deepContext.unknownFacts],
      alternativeExplanations: [...mech.alternativeExplanations],
      confidenceCategory,
      appropriateWordingVi: mech.safeExpressionRules.reflectiveTemplateVi,
      goldenInsightCandidateVi: mech.safeExpressionRules.goldenInsightSeedVi,
      openQuestionVi: mech.safeExpressionRules.openQuestionVi,
      relevantTarotSymbolism: [...mech.relevantTarotSymbols],
      sourceIds: [...mech.sourceIds],
      ltrFeatures: features,
    });
  }

  return { candidates, blocked };
}
