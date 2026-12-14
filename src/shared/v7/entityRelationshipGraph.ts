import type { ConversationTurn } from '../types';
import { normalizeAndExpandVietnameseV7 } from './vietnameseDeepContext';
import type {
  ContradictionRecordV7,
  DeepContextV7,
  EntityKindV7,
  EntityNodeV7,
  EntityRelationshipGraphV7,
  RelationshipEdgeV7,
} from './types';

const ENTITY_LABEL_VI: Record<EntityKindV7, string> = {
  user: 'Bạn (người hỏi)',
  crush: 'Người bạn đang thích / crush',
  current_partner: 'Người yêu hiện tại',
  ex_partner: 'Người yêu cũ',
  new_person: 'Người mới quen / đang tìm hiểu',
  friend: 'Bạn bè',
  third_party: 'Người thứ ba được nhắc đến',
  family: 'Gia đình',
  colleague: 'Đồng nghiệp / cấp trên',
  future_partner_symbolic: 'Hình mẫu người yêu tương lai (chưa xuất hiện)',
};

const USER_FEELING_PATTERNS: Array<{ rx: RegExp; labelVi: string }> = [
  { rx: /\b(nho|nho nhung)\b/, labelVi: 'nhớ nhung' },
  { rx: /\b(tiec|tiec nuoi|hoi han)\b/, labelVi: 'tiếc nuối' },
  { rx: /\b(ghen|kho chiu khi thay ho)\b/, labelVi: 'ghen / nhạy cảm' },
  { rx: /\b(that vong|hut hang)\b/, labelVi: 'thất vọng / hụt hẫng' },
  { rx: /\b(hy vong|mong cho|mong doi)\b/, labelVi: 'hy vọng' },
  { rx: /\b(co don|lac long|trong rong)\b/, labelVi: 'cô đơn' },
  { rx: /\b(bat an|lo lang|lo au|so)\b/, labelVi: 'bất an / lo lắng' },
  { rx: /\b(ton thuong|dau long|tui than)\b/, labelVi: 'tổn thương / tủi thân' },
  { rx: /\b(xau ho|ngai|tu ti)\b/, labelVi: 'ngại ngùng / tự ti' },
  { rx: /\b(met moi|kiet suc|nan|chan nan)\b/, labelVi: 'mệt mỏi' },
  { rx: /\b(boi roi|phan van|khong biet|roi ren)\b/, labelVi: 'bối rối / phân vân' },
];

/**
 * Layer 3–4 of ARCANA V7 Pipeline: Session Entity & Relationship Graph (§6 & §17).
 * - Assigns stable entity IDs across conversation turns.
 * - Tracks confirmed vs unconfirmed relation state, observed behaviors, reported statements,
 *   user-confirmed feelings, unconfirmed inferences, and turn-level corrections.
 * - When a user corrects an entity (e.g., "Không, ý tôi là người mới chứ không phải người cũ"),
 *   marks the old entity as `superseded` and re-anchors primaryTargetEntityId cleanly!
 */
export function buildEntityRelationshipGraphV7(params: {
  deepContext: DeepContextV7;
  history?: ConversationTurn[];
  followUpMessage?: string;
}): EntityRelationshipGraphV7 {
  const { deepContext, history = [], followUpMessage } = params;

  const entityMap = new Map<EntityKindV7, EntityNodeV7>();
  const edges: RelationshipEdgeV7[] = [];
  const contradictions: ContradictionRecordV7[] = [];
  const supersededEntityIds: string[] = [];
  const userConfirmedFeelings: string[] = [];

  const ensureEntity = (
    kind: EntityKindV7,
    turnIndex: number,
    relationStatus: EntityNodeV7['relationStatus'] = 'confirmed'
  ): EntityNodeV7 => {
    const existing = entityMap.get(kind);
    if (existing) {
      existing.mentionCount += 1;
      existing.lastTurnIndex = Math.max(existing.lastTurnIndex, turnIndex);
      if (relationStatus === 'confirmed' && existing.relationStatus === 'unconfirmed') {
        existing.relationStatus = 'confirmed';
      }
      return existing;
    }
    const node: EntityNodeV7 = {
      entityId: kind === 'user' ? 'self' : `${kind}_1`,
      kind,
      labelVi: ENTITY_LABEL_VI[kind],
      relationStatus,
      confirmedAttributes: [],
      observedBehaviors: [],
      reportedStatements: [],
      unconfirmedInferences: [],
      mentionCount: 1,
      firstTurnIndex: turnIndex,
      lastTurnIndex: turnIndex,
    };
    entityMap.set(kind, node);
    return node;
  };

  const userNode = ensureEntity('user', 0, 'confirmed');

  // Collect all user turns in chronological order
  const userTurns: string[] = [];
  for (const h of history) {
    if (h.role === 'user' && h.content.trim()) {
      userTurns.push(h.content.trim());
    }
  }
  if (userTurns.length === 0) {
    userTurns.push(deepContext.originalText);
  } else if (followUpMessage && followUpMessage.trim()) {
    const last = userTurns[userTurns.length - 1];
    if (last !== followUpMessage.trim()) {
      userTurns.push(followUpMessage.trim());
    }
  }

  // Scan turns chronologically to build entities and handle explicit corrections/contradictions
  userTurns.forEach((turnText, turnIdx) => {
    const exp = normalizeAndExpandVietnameseV7(turnText).expandedText;

    // Confirmed feelings of the user (skip negated feelings)
    for (const fp of USER_FEELING_PATTERNS) {
      if (fp.rx.test(exp) && !new RegExp(`\\b(khong|het|chang)\\s+(?:con\\s+)?${fp.rx.source}`).test(exp)) {
        if (!userConfirmedFeelings.includes(fp.labelVi)) {
          userConfirmedFeelings.push(fp.labelVi);
        }
      }
    }

    // Register prior ex_partner mention so later correction turns cleanly supersede it
    if (
      /\b(nguoi yeu cu|tinh cu|nguoi cu)\b/.test(exp) &&
      !/\b(khong phai nguoi cu|khong phai nguoi yeu cu|chu khong phai nguoi cu)\b/.test(exp)
    ) {
      ensureEntity('ex_partner', turnIdx, 'confirmed');
    }

    // Correction: "Không, ý tôi là người mới chứ không phải người cũ"
    if (
      /\b(nguoi moi chu khong phai nguoi cu|khong phai nguoi yeu cu|khong phai nguoi cu|y toi la nguoi moi|y minh la nguoi moi)\b/.test(
        exp
      )
    ) {
      const oldEx = entityMap.get('ex_partner');
      if (oldEx) {
        oldEx.relationStatus = 'superseded';
      }
      if (!supersededEntityIds.includes('ex_partner_1')) {
        supersededEntityIds.push('ex_partner_1');
      }
      const newPerson = ensureEntity('new_person', turnIdx, 'confirmed');
      newPerson.confirmedAttributes.push('Người dùng đính chính: đối tượng là người mới, không phải người yêu cũ.');
      contradictions.push({
        turnIndex: turnIdx,
        previousStatement: 'Giả định ban đầu về người yêu cũ',
        updatedStatement: turnText,
        resolutionVi: 'Cập nhật mục tiêu phân tích sang người mới và loại bỏ giả định về người yêu cũ.',
      });
    }

    // Correction: "chúng tôi chưa từng yêu nhau" / "chỉ thích đơn phương"
    if (/\b(chua tung yeu nhau|chua chinh thuc yeu|khong phai nguoi yeu|chi thich thoi)\b/.test(exp)) {
      const oldPartner = entityMap.get('current_partner');
      if (oldPartner) {
        oldPartner.relationStatus = 'superseded';
        if (!supersededEntityIds.includes(oldPartner.entityId)) {
          supersededEntityIds.push(oldPartner.entityId);
        }
      }
      const crush = ensureEntity('crush', turnIdx, 'confirmed');
      crush.confirmedAttributes.push('Chưa từng chính thức yêu nhau.');
      if (turnIdx > 0) {
        contradictions.push({
          turnIndex: turnIdx,
          previousStatement: 'Mối quan hệ chưa rõ trạng thái chính thức',
          updatedStatement: turnText,
          resolutionVi: 'Xác nhận hai người chưa từng yêu chính thức.',
        });
      }
    }
  });

  // Populate entities & attributes from deepContext clauses
  for (const clause of deepContext.clauses) {
    for (const kind of clause.mentionedEntityKinds) {
      if (kind === 'user') continue;
      if (kind === 'ex_partner' && supersededEntityIds.includes('ex_partner_1')) {
        continue;
      }
      const status: EntityNodeV7['relationStatus'] =
        kind === 'future_partner_symbolic'
          ? 'symbolic'
          : clause.modality === 'hypothetical'
            ? 'unconfirmed'
            : 'confirmed';
      const node = ensureEntity(kind, userTurns.length - 1, status);
      if (clause.modality === 'reported_speech') {
        if (!node.reportedStatements.includes(clause.originalText)) {
          node.reportedStatements.push(clause.originalText);
        }
      }
    }
  }

  // Ensure primary entity exists according to resolved relationshipState
  let primaryTargetEntityId: string | null = null;
  const rel = deepContext.relationshipState;
  if (rel === 'unmet_future_partner') {
    primaryTargetEntityId = ensureEntity('future_partner_symbolic', 0, 'symbolic').entityId;
  } else if (rel === 'new_person_present' || rel === 'new_person_talking' || rel === 'getting_to_know') {
    primaryTargetEntityId = ensureEntity('new_person', userTurns.length - 1, 'confirmed').entityId;
  } else if (rel === 'current_crush' || rel === 'past_unrequited_crush') {
    primaryTargetEntityId = ensureEntity('crush', userTurns.length - 1, 'confirmed').entityId;
  } else if (rel === 'actual_ex_partner' && !supersededEntityIds.includes('ex_partner_1')) {
    primaryTargetEntityId = ensureEntity('ex_partner', userTurns.length - 1, 'confirmed').entityId;
  } else if (rel === 'current_partner' && !supersededEntityIds.includes('current_partner_1')) {
    primaryTargetEntityId = ensureEntity('current_partner', userTurns.length - 1, 'confirmed').entityId;
  } else {
    const firstOther = Array.from(entityMap.values()).find(
      (n) => n.kind !== 'user' && n.relationStatus !== 'superseded'
    );
    primaryTargetEntityId = firstOther?.entityId ?? null;
  }

  // Attach extracted observed behaviors cleanly to user vs primary other entity
  const primaryNode = primaryTargetEntityId
    ? Array.from(entityMap.values()).find((e) => e.entityId === primaryTargetEntityId)
    : undefined;

  for (const beh of deepContext.extractedBehaviors) {
    if (beh.actor === 'user') {
      if (!userNode.observedBehaviors.includes(beh.evidenceSpan)) {
        userNode.observedBehaviors.push(beh.evidenceSpan);
      }
    } else if (primaryNode) {
      if (!primaryNode.observedBehaviors.includes(beh.evidenceSpan)) {
        primaryNode.observedBehaviors.push(beh.evidenceSpan);
      }
    }
  }

  if (primaryNode && primaryNode.kind !== 'future_partner_symbolic') {
    primaryNode.unconfirmedInferences.push(
      'Cảm xúc thật sự và ý định dài hạn của đối phương chưa được xác nhận trực tiếp.'
    );

    const officialStatus: RelationshipEdgeV7['officialStatus'] =
      primaryNode.kind === 'current_partner'
        ? 'official'
        : primaryNode.kind === 'ex_partner'
          ? 'ended'
          : primaryNode.kind === 'crush' || primaryNode.kind === 'new_person'
            ? 'unofficial'
            : 'unknown';

    const relationLabelVi =
      officialStatus === 'official'
        ? 'Người yêu hiện tại'
        : officialStatus === 'ended'
          ? 'Đã chia tay (người yêu cũ)'
          : primaryNode.kind === 'new_person'
            ? 'Người mới đang tìm hiểu (chưa chính thức)'
            : primaryNode.kind === 'crush'
              ? 'Người đang thích / chưa chính thức yêu'
              : primaryNode.labelVi;

    edges.push({
      fromEntityId: userNode.entityId,
      toEntityId: primaryNode.entityId,
      relationLabelVi,
      confirmed: primaryNode.relationStatus === 'confirmed',
      officialStatus,
      evidenceSpans: deepContext.confirmedFacts.slice(0, 3),
    });
  } else if (primaryNode && primaryNode.kind === 'future_partner_symbolic') {
    edges.push({
      fromEntityId: userNode.entityId,
      toEntityId: primaryNode.entityId,
      relationLabelVi: 'Hình mẫu người yêu tương lai (biểu tượng, chưa xuất hiện)',
      confirmed: false,
      officialStatus: 'unmet',
      evidenceSpans: deepContext.confirmedFacts.slice(0, 2),
    });
  }

  return {
    entities: Array.from(entityMap.values()),
    edges,
    primaryTargetEntityId,
    userConfirmedFeelings,
    contradictions,
    supersededEntityIds,
  };
}
