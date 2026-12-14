import fs from 'node:fs';
import path from 'node:path';
import type { LtrScorerFamily } from '../../src/shared/v7/ltrRankerV7';

export type VoluntaryFeedbackTagV7 =
  | 'understood_context'
  | 'misunderstood_context'
  | 'too_generic'
  | 'not_deep_enough'
  | 'helpful_perspective';

export const ALLOWED_FEEDBACK_TAGS_V7: ReadonlySet<VoluntaryFeedbackTagV7> = new Set([
  'understood_context',
  'misunderstood_context',
  'too_generic',
  'not_deep_enough',
  'helpful_perspective',
]);

export interface VoluntaryFeedbackEntryV7 {
  id: string;
  createdAt: string;
  readingMode: 'offline' | 'hybrid';
  intentCategory?: string;
  tags: VoluntaryFeedbackTagV7[];
  misunderstoodNoteVi?: string;
  /** Strictly requires human operator curation before entering regression/training sets (§18) */
  moderationStatus: 'pending_review' | 'curated_regression' | 'dismissed';
}

interface PersistedV7LabState {
  activeLtrFamily: LtrScorerFamily;
  feedbackEntries: VoluntaryFeedbackEntryV7[];
  updatedAt: string;
}

/**
 * Feedback Learning Engine & V7 Model Weight Version Store (§18 & §19).
 * Safeguards:
 * - Strictly voluntary, anonymized feedback tags (no unconsented PII or confession dumps).
 * - Never auto-trains weights from unmoderated user interactions.
 * - Never used for conversion/monetization targeting or vulnerability profiling.
 * - Supports instant LTR model family switching & rollback.
 */
export class FeedbackAndV7LabStore {
  private readonly filePath: string;
  private state: PersistedV7LabState;

  constructor(dataDir = path.resolve(process.cwd(), 'data')) {
    this.filePath = path.resolve(dataDir, '.arcana-v7-feedback-lab.json');
    this.state = this.load();
  }

  private defaultState(): PersistedV7LabState {
    return {
      activeLtrFamily: 'default_validation_selected',
      feedbackEntries: [],
      updatedAt: new Date().toISOString(),
    };
  }

  private load(): PersistedV7LabState {
    const def = this.defaultState();
    if (!fs.existsSync(this.filePath)) return def;
    try {
      const parsed = JSON.parse(fs.readFileSync(this.filePath, 'utf8')) as Partial<PersistedV7LabState>;
      return {
        activeLtrFamily: parsed.activeLtrFamily ?? def.activeLtrFamily,
        feedbackEntries: Array.isArray(parsed.feedbackEntries) ? parsed.feedbackEntries.slice(-500) : [],
        updatedAt: parsed.updatedAt ?? def.updatedAt,
      };
    } catch {
      return def;
    }
  }

  private save() {
    try {
      const dir = path.dirname(this.filePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
      }
      this.state.updatedAt = new Date().toISOString();
      fs.writeFileSync(this.filePath, JSON.stringify(this.state, null, 2), { mode: 0o600 });
    } catch {
      // Non-fatal on read-only containers
    }
  }

  getActiveLtrFamily(): LtrScorerFamily {
    return this.state.activeLtrFamily;
  }

  setActiveLtrFamily(family: LtrScorerFamily): LtrScorerFamily {
    const allowed: LtrScorerFamily[] = [
      'default_validation_selected',
      'pointwise_ridge_linear_v7',
      'gbdt_stumps_18_v7',
      'rule_baseline',
    ];
    if (allowed.includes(family)) {
      this.state.activeLtrFamily = family;
      this.save();
    }
    return this.state.activeLtrFamily;
  }

  rollbackLtrFamily(): LtrScorerFamily {
    this.state.activeLtrFamily = 'default_validation_selected';
    this.save();
    return this.state.activeLtrFamily;
  }

  recordVoluntaryFeedback(input: {
    readingMode: 'offline' | 'hybrid';
    intentCategory?: string;
    tags: string[];
    misunderstoodNoteVi?: string;
  }): { ok: true; entry: VoluntaryFeedbackEntryV7 } | { ok: false; error: string } {
    const validTags = Array.from(
      new Set(
        (input.tags ?? []).filter((t): t is VoluntaryFeedbackTagV7 =>
          ALLOWED_FEEDBACK_TAGS_V7.has(t as VoluntaryFeedbackTagV7)
        )
      )
    );
    if (validTags.length === 0) {
      return { ok: false, error: 'Cần chọn ít nhất một nhãn phản hồi hợp lệ.' };
    }

    const note =
      typeof input.misunderstoodNoteVi === 'string'
        ? input.misunderstoodNoteVi.trim().slice(0, 400)
        : undefined;

    const entry: VoluntaryFeedbackEntryV7 = {
      id: `FB7-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: new Date().toISOString(),
      readingMode: input.readingMode === 'hybrid' ? 'hybrid' : 'offline',
      intentCategory: input.intentCategory?.slice(0, 40),
      tags: validTags,
      misunderstoodNoteVi: note || undefined,
      moderationStatus: 'pending_review',
    };

    this.state.feedbackEntries.unshift(entry);
    if (this.state.feedbackEntries.length > 500) {
      this.state.feedbackEntries = this.state.feedbackEntries.slice(0, 500);
    }
    this.save();
    return { ok: true, entry };
  }

  getFeedbackSummary() {
    const tagCounts: Record<VoluntaryFeedbackTagV7, number> = {
      understood_context: 0,
      misunderstood_context: 0,
      too_generic: 0,
      not_deep_enough: 0,
      helpful_perspective: 0,
    };
    let pendingReview = 0;
    for (const e of this.state.feedbackEntries) {
      if (e.moderationStatus === 'pending_review') pendingReview += 1;
      for (const t of e.tags) tagCounts[t] += 1;
    }
    return {
      totalFeedback: this.state.feedbackEntries.length,
      pendingReview,
      tagCounts,
      recentEntries: this.state.feedbackEntries.slice(0, 30),
    };
  }
}

export const feedbackAndV7LabStore = new FeedbackAndV7LabStore();
