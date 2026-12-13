import fs from 'node:fs';
import path from 'node:path';
import {
  BUILTIN_PROMPT_VERSIONS,
  DEFAULT_PROMPT_VERSION_4,
} from '../../src/shared/promptRegistry4';
import type {
  CardOrientation,
  FailureLabel4,
  IntentCategory4,
  PromptVersionEntry,
  TrainingCategory4,
  TrainingRecord4,
} from '../../src/shared/types';
import {
  getMegaDatasetSummary1200,
  MEGA_DATASET_V5_VERSION,
  MEGA_TRAINING_DATASET_1200,
} from './megaDataset1200';
import {
  getPreferencePairs240Summary,
  PREFERENCE_PAIRS_V5_240,
} from './preferencePairs240';

interface PersistedTrainingLabState {
  activePromptVersion: string;
  fewShotEnabled: boolean;
  customPrompts: PromptVersionEntry[];
  customExamples: TrainingRecord4[];
  updatedAt: string;
}

/**
 * Server-side Training Lab 4.0 persistence store.
 * - Completely separate from ARCANA Corpus 10K (never touches corpus files).
 * - Never stores API keys or unconsented real user confessions.
 */
export class TrainingLabStore {
  private readonly filePath: string;
  private state: PersistedTrainingLabState;

  constructor(dataDir = path.resolve(process.cwd(), 'data')) {
    this.filePath = path.resolve(dataDir, '.arcana-training-lab.json');
    this.state = this.load();
  }

  private createDefaultState(): PersistedTrainingLabState {
    return {
      activePromptVersion: DEFAULT_PROMPT_VERSION_4,
      fewShotEnabled: true,
      customPrompts: [],
      customExamples: [],
      updatedAt: new Date().toISOString(),
    };
  }

  private load(): PersistedTrainingLabState {
    const defaults = this.createDefaultState();
    if (!fs.existsSync(this.filePath)) return defaults;
    try {
      const parsed = JSON.parse(
        fs.readFileSync(this.filePath, 'utf8')
      ) as Partial<PersistedTrainingLabState>;
      return {
        activePromptVersion:
          typeof parsed.activePromptVersion === 'string' && parsed.activePromptVersion.trim()
            ? parsed.activePromptVersion.trim()
            : defaults.activePromptVersion,
        fewShotEnabled:
          typeof parsed.fewShotEnabled === 'boolean' ? parsed.fewShotEnabled : true,
        customPrompts: Array.isArray(parsed.customPrompts) ? parsed.customPrompts : [],
        customExamples: Array.isArray(parsed.customExamples) ? parsed.customExamples : [],
        updatedAt: parsed.updatedAt ?? defaults.updatedAt,
      };
    } catch {
      return defaults;
    }
  }

  private save() {
    const dir = path.dirname(this.filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
    }
    this.state.updatedAt = new Date().toISOString();
    fs.writeFileSync(this.filePath, JSON.stringify(this.state, null, 2), { mode: 0o600 });
  }

  getAllPromptVersions(): PromptVersionEntry[] {
    return [...BUILTIN_PROMPT_VERSIONS, ...this.state.customPrompts];
  }

  getActivePrompt(): PromptVersionEntry {
    const all = this.getAllPromptVersions();
    return (
      all.find((p) => p.version === this.state.activePromptVersion) ??
      BUILTIN_PROMPT_VERSIONS[0]
    );
  }

  isFewShotEnabled(): boolean {
    return this.state.fewShotEnabled;
  }

  setFewShotEnabled(enabled: boolean) {
    this.state.fewShotEnabled = enabled;
    this.save();
  }

  saveCustomPromptVersion(input: {
    version: string;
    labelVi: string;
    descriptionVi: string;
    systemPrompt: string;
    activate?: boolean;
  }): { ok: true; entry: PromptVersionEntry } | { ok: false; error: string } {
    const version = input.version.trim().replace(/[^a-zA-Z0-9._-]/g, '-');
    if (version.length < 2 || version.length > 48) {
      return { ok: false, error: 'Tên phiên bản prompt cần từ 2 đến 48 ký tự.' };
    }
    if (!input.systemPrompt.trim() || input.systemPrompt.trim().length < 40) {
      return { ok: false, error: 'Nội dung system prompt quá ngắn (tối thiểu 40 ký tự).' };
    }
    if (BUILTIN_PROMPT_VERSIONS.some((b) => b.version === version)) {
      return { ok: false, error: 'Không thể ghi đè phiên bản hệ thống mặc định — hãy đặt tên phiên bản mới.' };
    }

    const entry: PromptVersionEntry = {
      version,
      labelVi: input.labelVi.trim() || version,
      descriptionVi: input.descriptionVi.trim() || 'Phiên bản prompt tùy chỉnh trong Training Lab.',
      systemPrompt: input.systemPrompt.trim(),
      createdAt: new Date().toISOString(),
    };

    const existingIdx = this.state.customPrompts.findIndex((p) => p.version === version);
    if (existingIdx >= 0) {
      this.state.customPrompts[existingIdx] = entry;
    } else {
      this.state.customPrompts.push(entry);
    }

    if (input.activate !== false) {
      this.state.activePromptVersion = version;
    }
    this.save();
    return { ok: true, entry };
  }

  activatePromptVersion(
    version: string
  ): { ok: true; active: PromptVersionEntry } | { ok: false; error: string } {
    const found = this.getAllPromptVersions().find((p) => p.version === version);
    if (!found) {
      return { ok: false, error: `Không tìm thấy phiên bản prompt "${version}".` };
    }
    this.state.activePromptVersion = found.version;
    this.save();
    return { ok: true, active: found };
  }

  rollbackToDefaultPrompt(): PromptVersionEntry {
    this.state.activePromptVersion = DEFAULT_PROMPT_VERSION_4;
    this.save();
    return this.getActivePrompt();
  }

  getAllTrainingRecords(): TrainingRecord4[] {
    return [...this.state.customExamples, ...MEGA_TRAINING_DATASET_1200];
  }

  addOrUpdateCustomExample(input: {
    id?: string;
    category: TrainingCategory4;
    question: string;
    cards: string[];
    orientations?: CardOrientation[];
    highQualityAnswer: string;
    lowQualityAnswer?: string;
    failureLabels?: FailureLabel4[];
    humanRating?: number;
    notesVi?: string;
  }): { ok: true; record: TrainingRecord4 } | { ok: false; error: string } {
    const q = input.question.trim();
    const high = input.highQualityAnswer.trim();
    if (q.length < 8) return { ok: false, error: 'Câu hỏi ví dụ cần ít nhất 8 ký tự.' };
    if (high.length < 30) return { ok: false, error: 'Câu trả lời chất lượng cao cần ít nhất 30 ký tự.' };

    const cards = input.cards.filter(Boolean).slice(0, 5);
    if (cards.length === 0) return { ok: false, error: 'Cần chọn ít nhất 1 lá bài cho ví dụ.' };

    const id = input.id?.trim() || `CUSTOM-${Date.now().toString(36).toUpperCase()}`;
    const record: TrainingRecord4 = {
      id,
      split: 'dev',
      category: input.category,
      categoryLabelVi: input.category,
      question: q,
      conversationContext: ['Ví dụ biên tập trực tiếp trong Training Lab 4.0 (synthetic/curated)'],
      cards,
      orientations:
        input.orientations && input.orientations.length === cards.length
          ? input.orientations
          : cards.map(() => 'upright'),
      spreadPositions: cards.map((_, i) => `Vị trí ${i + 1}`),
      expectedIntent: input.category as IntentCategory4,
      requiredFacts: ['Dữ kiện biên tập chủ động trong Training Lab'],
      answerRequirements: ['Trả lời trực diện và bám đúng lá bài đã rút'],
      suitableCorpusRefs: [`topic:${input.category}`],
      expectedReasoningPropositions: [
        'Bám sát ý định câu hỏi, nối mạch các lá bài đúng chiều xuôi/ngược và trình bày gọn không lặp.',
      ],
      highQualityAnswer: high,
      lowQualityAnswer: (input.lowQualityAnswer ?? '').trim(),
      failureLabels: input.failureLabels ?? [],
      evaluationRubric: ['Trả lời trực diện', 'Đúng lá bài', 'Trình bày sạch'],
      source: 'operator_curated',
      humanRating:
        typeof input.humanRating === 'number'
          ? Math.max(0, Math.min(100, Math.round(input.humanRating)))
          : undefined,
      notesVi: input.notesVi?.trim() || undefined,
    };

    const idx = this.state.customExamples.findIndex((e) => e.id === id);
    if (idx >= 0) this.state.customExamples[idx] = record;
    else this.state.customExamples.unshift(record);

    this.save();
    return { ok: true, record };
  }

  deleteCustomExample(id: string): boolean {
    const before = this.state.customExamples.length;
    this.state.customExamples = this.state.customExamples.filter((e) => e.id !== id);
    if (this.state.customExamples.length !== before) {
      this.save();
      return true;
    }
    return false;
  }

  /**
   * Returns a sanitized snapshot safe for Developer Lab UI and JSON export
   * (zero API keys, zero private user confessions).
   */
  getSnapshot() {
    return {
      dataset: getMegaDatasetSummary1200(),
      datasetVersion: MEGA_DATASET_V5_VERSION,
      preferencePairsCount: PREFERENCE_PAIRS_V5_240.length,
      preferencePairsSummary: getPreferencePairs240Summary(),
      preferencePairs: PREFERENCE_PAIRS_V5_240.slice(0, 48),
      activePromptVersion: this.getActivePrompt().version,
      activePrompt: this.getActivePrompt(),
      promptVersions: this.getAllPromptVersions(),
      fewShotEnabled: this.state.fewShotEnabled,
      customExamplesCount: this.state.customExamples.length,
      customExamples: this.state.customExamples,
      updatedAt: this.state.updatedAt,
    };
  }
}

export const trainingLabStore = new TrainingLabStore();
