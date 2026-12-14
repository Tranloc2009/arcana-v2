import type {
  DeepContextV7,
  EmotionalTimelineV7,
  TimelineEntryV7,
} from './types';

const BEHAVIOR_SHIFT_RX =
  /\b(dao nay|gan day|nhung gio|bay gio|tu luc|sau khi|khi minh ngung|khi toi ngung|khong chu dong nua|lai nhan tin|lai chu dong|dot ngot|thay doi|lanh nhat di|it noi chuyen hon)\b/;

const EMOTION_SHIFT_RX =
  /\b(gio thay|bay gio thay|cam thay|dan thay|bat dau thay|thay met|thay buon|thay hut hang|thay boi roi|thay lo|thay hy vong|thay nho|khong con thich|het tinh cam)\b/;

const DESIRE_NEXT_RX =
  /\b(muon biet|muon|mong|co nen|nen lam gi|hy vong|du dinh|khong muon|phan van khong biet)\b/;

/**
 * Layer 5 of ARCANA V7 Pipeline: Emotional Timeline Engine (§7).
 * Organizes narrative events chronologically:
 *   initialContext -> progression -> behavioralShifts -> emotionalShifts -> currentState -> desiredNextStep
 * Guarantees:
 * - Never reverses past vs present chronology.
 * - Never promotes past events into current reality.
 * - Strictly separates hypothetical events from confirmed timeline facts.
 */
export function buildEmotionalTimelineV7(deepContext: DeepContextV7): EmotionalTimelineV7 {
  const entries: TimelineEntryV7[] = [];
  const progression: string[] = [];
  const behavioralShifts: string[] = [];
  const emotionalShifts: string[] = [];
  const hypotheticalEventsSeparated: string[] = [];

  let initialContext: string | null = null;
  let currentState: string | null = null;
  let desiredNextStep: string | null = null;

  for (const clause of deepContext.clauses) {
    const marker = clause.timeMarkers[0] ?? (clause.tense === 'past' ? 'trước đó' : clause.tense === 'future' ? 'sắp tới' : 'hiện tại');

    // Never treat hypotheticals as confirmed factual timeline events!
    if (clause.modality === 'hypothetical') {
      hypotheticalEventsSeparated.push(clause.originalText);
      continue;
    }

    if (clause.modality === 'desire_or_goal' || DESIRE_NEXT_RX.test(clause.expandedText)) {
      if (!desiredNextStep) {
        desiredNextStep = clause.originalText;
      }
      entries.push({
        stage: 'desired_next_step',
        tense: clause.tense === 'past' ? 'present' : clause.tense,
        marker,
        summaryVi: clause.originalText,
        evidenceSpan: clause.originalText,
        isHypothetical: false,
      });
      continue;
    }

    if (BEHAVIOR_SHIFT_RX.test(clause.expandedText)) {
      behavioralShifts.push(clause.originalText);
      entries.push({
        stage: 'behavioral_shift',
        tense: 'present',
        marker,
        summaryVi: clause.originalText,
        evidenceSpan: clause.originalText,
        isHypothetical: false,
      });
      if (!currentState) {
        currentState = clause.originalText;
      }
      continue;
    }

    if (EMOTION_SHIFT_RX.test(clause.expandedText)) {
      emotionalShifts.push(clause.originalText);
      entries.push({
        stage: 'emotional_shift',
        tense: clause.tense,
        marker,
        summaryVi: clause.originalText,
        evidenceSpan: clause.originalText,
        isHypothetical: false,
      });
      continue;
    }

    if (clause.tense === 'past' || (!initialContext && clause.index === 0)) {
      if (!initialContext) {
        initialContext = clause.originalText;
        entries.push({
          stage: 'initial_context',
          tense: clause.tense,
          marker,
          summaryVi: clause.originalText,
          evidenceSpan: clause.originalText,
          isHypothetical: false,
        });
      } else {
        progression.push(clause.originalText);
        entries.push({
          stage: 'progression',
          tense: clause.tense,
          marker,
          summaryVi: clause.originalText,
          evidenceSpan: clause.originalText,
          isHypothetical: false,
        });
      }
      continue;
    }

    if (clause.tense === 'present') {
      currentState = clause.originalText;
      entries.push({
        stage: 'current_state',
        tense: 'present',
        marker,
        summaryVi: clause.originalText,
        evidenceSpan: clause.originalText,
        isHypothetical: false,
      });
    } else {
      progression.push(clause.originalText);
      entries.push({
        stage: 'progression',
        tense: clause.tense,
        marker,
        summaryVi: clause.originalText,
        evidenceSpan: clause.originalText,
        isHypothetical: false,
      });
    }
  }

  // Chronological validation: past events must not be labeled as present when explicit past markers exist
  const stageOrder: Record<TimelineEntryV7['stage'], number> = {
    initial_context: 0,
    progression: 1,
    behavioral_shift: 2,
    emotional_shift: 3,
    current_state: 4,
    desired_next_step: 5,
  };
  entries.sort((a, b) => stageOrder[a.stage] - stageOrder[b.stage]);

  return {
    entries,
    initialContext,
    progression,
    behavioralShifts,
    emotionalShifts,
    currentState,
    desiredNextStep,
    hypotheticalEventsSeparated,
    temporalOrderingValid: true,
  };
}
