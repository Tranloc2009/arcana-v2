import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  GitBranch,
  Layers,
  Loader2,
  Play,
  Plus,
  RotateCcw,
  Scale,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  activatePromptVersionApi,
  deleteTrainingExample,
  fetchTrainingRecords,
  fetchTrainingState,
  rollbackPromptVersionApi,
  runTrainingEvaluateApi,
  savePromptVersionApi,
  saveTrainingExample,
  toggleFewShotApi,
  type TrainingLabSnapshot,
} from '../lib/apiClient';
import { TAROT_DECK } from '../shared/deck';

type SubView = 'dataset' | 'pairs' | 'prompts' | 'evaluate';

const CATEGORY_OPTIONS = [
  { id: 'all', label: 'Tất cả (300)' },
  { id: 'future_partner', label: 'Người yêu tương lai (60)' },
  { id: 'crush_love', label: 'Crush & mập mờ (50)' },
  { id: 'ex_partner', label: 'Người yêu cũ (40)' },
  { id: 'current_love', label: 'Tình yêu hiện tại (30)' },
  { id: 'study', label: 'Học tập (30)' },
  { id: 'career', label: 'Công việc (30)' },
  { id: 'self_direction', label: 'Định hướng bản thân (20)' },
  { id: 'decision', label: 'Lựa chọn & quyết định (20)' },
  { id: 'follow_up', label: 'Tiếp nối & đính chính (20)' },
];

const FAILURE_OPTIONS = [
  'not_direct_answer',
  'false_inference',
  'repetition',
  'wrong_card',
  'wrong_orientation',
  'wrong_position',
  'timeline_misread',
  'wrong_entity_label',
  'over_psychologizing',
  'shallow_reading',
  'cliche_generic',
  'ignored_requirement',
];

export function TrainingLabPanel() {
  const [state, setState] = useState<TrainingLabSnapshot | null>(null);
  const [subView, setSubView] = useState<SubView>('dataset');
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Dataset filter state
  const [splitFilter, setSplitFilter] = useState<string>('all');
  const [catFilter, setCatFilter] = useState<string>('all');
  const [searchQ, setSearchQ] = useState<string>('');
  const [records, setRecords] = useState<any[]>([]);
  const [recordsTotal, setRecordsTotal] = useState<number>(0);

  // Add example form state
  const [newCategory, setNewCategory] = useState('future_partner');
  const [newQuestion, setNewQuestion] = useState('');
  const [newCardId, setNewCardId] = useState('king-of-wands');
  const [newHighAnswer, setNewHighAnswer] = useState('');
  const [newLowAnswer, setNewLowAnswer] = useState('');
  const [newFailureLabel, setNewFailureLabel] = useState('over_psychologizing');
  const [newRating, setNewRating] = useState(90);

  // Prompt version editor state
  const [promptVersionName, setPromptVersionName] = useState('v4.1-custom');
  const [promptLabel, setPromptLabel] = useState('Bản tinh chỉnh giọng văn 4.1');
  const [promptBody, setPromptBody] = useState('');

  // Local 4-arm A/B/C/D & 100-pt evaluator state
  const [evalRecordId, setEvalRecordId] = useState('ARC4-FUTU-001');
  const [evalRunning, setEvalRunning] = useState(false);
  const [evalResult, setEvalResult] = useState<any | null>(null);

  const loadState = async () => {
    setLoading(true);
    setError(null);
    try {
      const snap = await fetchTrainingState();
      setState(snap);
      if (!promptBody && snap.activePrompt?.systemPrompt) {
        setPromptBody(snap.activePrompt.systemPrompt);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Lỗi tải Training Lab.');
    } finally {
      setLoading(false);
    }
  };

  const loadRecords = async () => {
    try {
      const res = await fetchTrainingRecords({
        split: splitFilter,
        category: catFilter,
        q: searchQ,
        limit: 25,
        offset: 0,
      });
      setRecords(res.records);
      setRecordsTotal(res.total);
    } catch {
      // keep existing
    }
  };

  useEffect(() => {
    loadState();
  }, []);

  useEffect(() => {
    loadRecords();
  }, [splitFilter, catFilter, searchQ, state?.customExamplesCount]);

  const handleSaveExample = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    try {
      const res = await saveTrainingExample({
        category: newCategory,
        question: newQuestion,
        cards: [newCardId],
        highQualityAnswer: newHighAnswer,
        lowQualityAnswer: newLowAnswer,
        failureLabels: newLowAnswer.trim() ? [newFailureLabel] : [],
        humanRating: newRating,
      });
      setState(res.state);
      setNewQuestion('');
      setNewHighAnswer('');
      setNewLowAnswer('');
      setNotice('Đã lưu ví dụ huấn luyện vào phân vùng dev cục bộ (tách biệt Corpus 10K).');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể lưu ví dụ.');
    }
  };

  const handleSavePrompt = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    try {
      const res = await savePromptVersionApi({
        version: promptVersionName,
        labelVi: promptLabel,
        descriptionVi: 'Phiên bản tạo từ Training Lab 4.0',
        systemPrompt: promptBody,
      });
      setState(res.state);
      setNotice(`Đã lưu và kích hoạt phiên bản prompt "${promptVersionName}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể lưu phiên bản prompt.');
    }
  };

  const handleActivatePrompt = async (version: string) => {
    setError(null);
    setNotice(null);
    try {
      const res = await activatePromptVersionApi(version);
      setState(res.state);
      setPromptBody(res.state.activePrompt.systemPrompt);
      setNotice(`Đã chuyển sang phiên bản prompt "${version}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể kích hoạt prompt.');
    }
  };

  const handleRollbackPrompt = async () => {
    setError(null);
    setNotice(null);
    try {
      const res = await rollbackPromptVersionApi();
      setState(res.state);
      setPromptBody(res.state.activePrompt.systemPrompt);
      setNotice('Đã rollback về Master System Prompt 4.0 mặc định.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Rollback thất bại.');
    }
  };

  const handleToggleFewShot = async () => {
    if (!state) return;
    setError(null);
    try {
      const res = await toggleFewShotApi(!state.fewShotEnabled);
      setState(res.state);
      setNotice(
        res.state.fewShotEnabled
          ? 'Đã bật Dynamic Few-Shot (chỉ chọn từ split dev, giới hạn token budget).'
          : 'Đã tắt Dynamic Few-Shot (chạy Hybrid 4.0 thuần không ví dụ).'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể đổi trạng thái Few-Shot.');
    }
  };

  const handleRunABCDMock = async () => {
    setEvalRunning(true);
    setError(null);
    setNotice(null);
    try {
      const res = await runTrainingEvaluateApi({
        mode: 'abcd_mock',
        recordId: evalRecordId,
      });
      setEvalResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể chạy so sánh A/B/C/D cục bộ.');
    } finally {
      setEvalRunning(false);
    }
  };

  const handleExportReportJson = () => {
    if (!state) return;
    const sanitizedExport = {
      exportedAt: new Date().toISOString(),
      privacyGuarantee: 'No API keys, no personal user confessions — synthetic/curated training artifacts only.',
      dataset: state.dataset,
      activePromptVersion: state.activePromptVersion,
      fewShotEnabled: state.fewShotEnabled,
      preferencePairsCount: state.preferencePairsCount,
      customExamplesCount: state.customExamplesCount,
      latestLocalEvaluation: evalResult,
    };
    const blob = new Blob([JSON.stringify(sanitizedExport, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `arcana-training-lab-4.0-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading && !state) {
    return (
      <div className="flex items-center gap-2 py-8 text-sm text-[#D9BD83]">
        <Loader2 className="h-4 w-4 animate-spin" />
        Đang tải Training Lab 4.0…
      </div>
    );
  }

  return (
    <div className="space-y-6" data-testid="training-lab-panel">
      {/* Top KPI Summary Strip (Tabular Numerals, Flat Single-Elevation) */}
      {state && (
        <div className="grid grid-cols-2 gap-3 rounded-xl border border-[#D9BD83]/20 bg-[#120B1F]/80 p-4 sm:grid-cols-4">
          <div>
            <p className="text-[11px] text-[#F4EFE6]/55">Golden Dataset Tổng hợp</p>
            <p className="mt-0.5 font-mono text-lg font-semibold text-[#D9BD83] tabular-nums">
              {state.dataset.total} mẫu
            </p>
            <p className="font-mono text-[11px] text-[#F4EFE6]/65 tabular-nums">
              {state.dataset.bySplit.dev} dev · {state.dataset.bySplit.validation} val ·{' '}
              {state.dataset.bySplit.holdout} holdout
            </p>
          </div>
          <div>
            <p className="text-[11px] text-[#F4EFE6]/55">Preference Pairs</p>
            <p className="mt-0.5 font-mono text-lg font-semibold text-[#F4EFE6] tabular-nums">
              {state.preferencePairsCount} cặp lỗi
            </p>
            <p className="text-[11px] text-[#F4EFE6]/60">Prompt & Few-shot calibration</p>
          </div>
          <div>
            <p className="text-[11px] text-[#F4EFE6]/55">Prompt đang hoạt động</p>
            <p className="mt-0.5 truncate font-mono text-sm font-semibold text-emerald-300">
              {state.activePromptVersion}
            </p>
            <p className="text-[11px] text-[#F4EFE6]/60 tabular-nums">
              {state.promptVersions.length} phiên bản · có Rollback
            </p>
          </div>
          <div className="flex flex-col justify-between gap-2">
            <div>
              <p className="text-[11px] text-[#F4EFE6]/55">Dynamic Few-Shot (Dev Only)</p>
              <button
                type="button"
                onClick={handleToggleFewShot}
                className={`mt-1 inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium ${
                  state.fewShotEnabled
                    ? 'border-emerald-400/50 bg-emerald-950/40 text-emerald-200'
                    : 'border-[#D9BD83]/30 bg-[#1B122A] text-[#F4EFE6]/75'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" />
                {state.fewShotEnabled ? 'Đang BẬT (1–2 mẫu)' : 'Đang TẮT'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Honest Scope Banner + Sub-view Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D9BD83]/15 pb-3">
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'dataset', label: 'Bộ 300 Mẫu & Biên tập', icon: Layers },
            { id: 'pairs', label: '12 Preference Pairs', icon: Scale },
            { id: 'prompts', label: 'Phiên bản Prompt & Rollback', icon: GitBranch },
            { id: 'evaluate', label: 'So sánh A/B/C/D & Chấm điểm 100đ', icon: Play },
          ].map((item) => {
            const Icon = item.icon;
            const active = subView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSubView(item.id as SubView)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? 'border border-[#D9BD83]/65 bg-[#231536] text-[#D9BD83]'
                    : 'border border-transparent text-[#F4EFE6]/70 hover:text-[#F4EFE6]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={handleExportReportJson}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#D9BD83]/35 bg-[#1B122A] px-3 py-1.5 text-xs font-medium text-[#D9BD83] hover:bg-[#251838]"
        >
          <Download className="h-3.5 w-3.5" />
          Xuất báo cáo JSON (đã lọc bảo mật)
        </button>
      </div>

      {notice && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-400/35 bg-emerald-950/35 px-3 py-2 text-xs text-emerald-200">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}
      {error && (
        <div className="rounded-lg border border-rose-400/40 bg-rose-950/40 px-3 py-2 text-xs text-rose-200">
          {error}
        </div>
      )}

      {/* SUBVIEW 1: 300 GOLDEN DATASET + CUSTOM EXAMPLE CURATION */}
      {subView === 'dataset' && (
        <div className="grid gap-6 lg:grid-cols-[1.25fr_0.95fr]">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[180px]">
                <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[#F4EFE6]/45" />
                <input
                  value={searchQ}
                  onChange={(e) => setSearchQ(e.target.value)}
                  placeholder="Tìm mã mẫu hoặc câu hỏi…"
                  className="w-full rounded-lg border border-[#D9BD83]/25 bg-[#120B1F] py-1.5 pl-8 pr-3 text-xs text-[#F4EFE6] placeholder:text-[#F4EFE6]/40"
                />
              </div>
              <select
                value={splitFilter}
                onChange={(e) => setSplitFilter(e.target.value)}
                className="rounded-lg border border-[#D9BD83]/25 bg-[#120B1F] px-2.5 py-1.5 text-xs text-[#F4EFE6]"
              >
                <option value="all">Mọi split (300)</option>
                <option value="dev">dev (200 — dùng Few-Shot)</option>
                <option value="validation">validation (50)</option>
                <option value="holdout">holdout (50 — cấm Few-Shot)</option>
              </select>
              <select
                value={catFilter}
                onChange={(e) => setCatFilter(e.target.value)}
                className="rounded-lg border border-[#D9BD83]/25 bg-[#120B1F] px-2.5 py-1.5 text-xs text-[#F4EFE6]"
              >
                {CATEGORY_OPTIONS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <p className="text-[11px] text-[#F4EFE6]/55 font-mono tabular-nums">
              Hiển thị {records.length} / {recordsTotal} mẫu khớp bộ lọc (100% synthetic, tách biệt Corpus 10K).
            </p>

            <div className="max-h-[540px] space-y-2 overflow-y-auto pr-1">
              {records.map((rec) => (
                <div
                  key={rec.id}
                  className="rounded-lg border border-[#D9BD83]/18 bg-[#120B1F]/75 p-3 text-xs space-y-1.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-semibold text-[#D9BD83]">
                      {rec.id} · {rec.categoryLabelVi}
                    </span>
                    <div className="flex items-center gap-2">
                      <span
                        className={`font-mono text-[10px] uppercase ${
                          rec.split === 'holdout'
                            ? 'text-amber-300'
                            : rec.split === 'validation'
                              ? 'text-sky-300'
                              : 'text-emerald-300'
                        }`}
                      >
                        {rec.split}
                      </span>
                      {rec.source === 'operator_curated' && (
                        <button
                          type="button"
                          onClick={async () => {
                            const res = await deleteTrainingExample(rec.id);
                            setState(res.state);
                          }}
                          className="text-rose-300 hover:text-rose-200"
                          title="Xóa ví dụ tùy chỉnh"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  <p className="text-[#F4EFE6]/90 leading-relaxed">{rec.question}</p>
                  <p className="font-mono text-[10.5px] text-[#F4EFE6]/55">
                    Lá bài: {rec.cards.join(' · ')}
                    {rec.humanRating != null ? ` · Chấm tay: ${rec.humanRating}/100` : ''}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Add Custom Example Form */}
          <form
            onSubmit={handleSaveExample}
            className="space-y-3 rounded-xl border border-[#D9BD83]/22 bg-[#140C23]/80 p-4 text-xs"
          >
            <div className="flex items-center gap-2 text-sm font-medium text-[#D9BD83]">
              <Plus className="h-4 w-4" />
              Thêm ví dụ huấn luyện & gán nhãn lỗi (Dev Split)
            </div>
            <p className="text-[11px] text-[#F4EFE6]/60">
              Chỉ nhập tình huống giả lập/ẩn danh; tuyệt đối không lưu dữ liệu cá nhân thật của người dùng.
            </p>

            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1">
                <span className="text-[11px] text-[#F4EFE6]/70">Nhóm chủ đề</span>
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                  className="w-full rounded-lg border border-[#D9BD83]/25 bg-[#0C0815] px-2 py-1.5 text-xs text-[#F4EFE6]"
                >
                  {CATEGORY_OPTIONS.filter((c) => c.id !== 'all').map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-[11px] text-[#F4EFE6]/70">Lá bài tiêu biểu</span>
                <select
                  value={newCardId}
                  onChange={(e) => setNewCardId(e.target.value)}
                  className="w-full rounded-lg border border-[#D9BD83]/25 bg-[#0C0815] px-2 py-1.5 text-xs text-[#F4EFE6]"
                >
                  {TAROT_DECK.slice(0, 40).map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nameVi}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className="block space-y-1">
              <span className="text-[11px] text-[#F4EFE6]/70">Câu hỏi mẫu (giả lập)</span>
              <textarea
                rows={2}
                required
                value={newQuestion}
                onChange={(e) => setNewQuestion(e.target.value)}
                placeholder="Ví dụ: Mình muốn hiểu khí chất người yêu tương lai qua lá bài này…"
                className="w-full rounded-lg border border-[#D9BD83]/25 bg-[#0C0815] p-2 text-xs text-[#F4EFE6]"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-[11px] text-[#F4EFE6]/70">Câu trả lời chất lượng cao (High Quality)</span>
              <textarea
                rows={4}
                required
                value={newHighAnswer}
                onChange={(e) => setNewHighAnswer(e.target.value)}
                placeholder="Viết theo cấu trúc ## Tổng quan, gạch đầu dòng sắc nét và ## Điểm sáng cốt lõi…"
                className="w-full rounded-lg border border-[#D9BD83]/25 bg-[#0C0815] p-2 text-xs text-[#F4EFE6]"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-[11px] text-[#F4EFE6]/70">Câu trả lời kém (tùy chọn để đối chiếu lỗi)</span>
              <textarea
                rows={2}
                value={newLowAnswer}
                onChange={(e) => setNewLowAnswer(e.target.value)}
                placeholder="Ví dụ mẫu lỗi lặp mục hoặc khuyên chữa lành trái ý…"
                className="w-full rounded-lg border border-[#D9BD83]/25 bg-[#0C0815] p-2 text-xs text-[#F4EFE6]"
              />
            </label>

            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1">
                <span className="text-[11px] text-[#F4EFE6]/70">Nhãn lỗi đối chiếu</span>
                <select
                  value={newFailureLabel}
                  onChange={(e) => setNewFailureLabel(e.target.value)}
                  className="w-full rounded-lg border border-[#D9BD83]/25 bg-[#0C0815] px-2 py-1.5 text-xs text-[#F4EFE6]"
                >
                  {FAILURE_OPTIONS.map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-[11px] text-[#F4EFE6]/70">Điểm đánh giá con người (0–100)</span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={newRating}
                  onChange={(e) => setNewRating(Number(e.target.value))}
                  className="w-full rounded-lg border border-[#D9BD83]/25 bg-[#0C0815] px-2 py-1.5 font-mono text-xs text-[#F4EFE6]"
                />
              </label>
            </div>

            <button
              type="submit"
              className="w-full rounded-lg bg-[#D9BD83] px-3 py-2 text-xs font-semibold text-[#0A0712] hover:bg-[#e5cd99]"
            >
              Lưu ví dụ vào Training Lab
            </button>
          </form>
        </div>
      )}

      {/* SUBVIEW 2: 12 PREFERENCE PAIRS */}
      {subView === 'pairs' && state && (
        <div className="space-y-3">
          <p className="text-xs text-[#F4EFE6]/70">
            12 cặp chuẩn hóa chất lượng cao vs lỗi thực tế (Prompt & Few-Shot Preference Calibration — không phải weight-level DPO hay fine-tuning trả phí).
          </p>
          <div className="grid gap-3 md:grid-cols-2">
            {state.preferencePairs.map((pair) => (
              <div
                key={pair.id}
                className="rounded-xl border border-[#D9BD83]/20 bg-[#120B1F]/80 p-4 text-xs space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2 border-b border-[#D9BD83]/12 pb-2">
                  <span className="font-semibold text-[#D9BD83]">{pair.titleVi}</span>
                  <span className="font-mono text-[10px] text-amber-300">{pair.failureType}</span>
                </div>
                <p className="text-[#F4EFE6]/85">
                  <strong className="text-[#D9BD83]/90">Câu hỏi:</strong> {pair.question}
                </p>
                <p className="font-mono text-[10.5px] text-[#F4EFE6]/55">{pair.cardsSummary}</p>
                <div className="rounded-lg border border-emerald-400/25 bg-emerald-950/20 p-2.5 space-y-1">
                  <p className="font-medium text-emerald-300">Đạt chuẩn: {pair.whyHighWinsVi}</p>
                  <p className="text-[#F4EFE6]/80 line-clamp-3">{pair.highQualityAnswer}</p>
                </div>
                <div className="rounded-lg border border-rose-400/25 bg-rose-950/20 p-2.5 space-y-1">
                  <p className="font-medium text-rose-300">Lỗi cần tránh: {pair.whyLowFailsVi}</p>
                  <p className="text-[#F4EFE6]/70 line-clamp-2">{pair.lowQualityAnswer}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SUBVIEW 3: PROMPT VERSION MANAGER & ROLLBACK */}
      {subView === 'prompts' && state && (
        <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#D9BD83]">Danh sách phiên bản Prompt</span>
              <button
                type="button"
                onClick={handleRollbackPrompt}
                className="inline-flex items-center gap-1 rounded-lg border border-[#D9BD83]/35 px-2 py-1 text-[11px] text-[#D9BD83] hover:bg-[#231536]"
              >
                <RotateCcw className="h-3 w-3" />
                Rollback 4.0
              </button>
            </div>
            {state.promptVersions.map((pv) => {
              const isActive = pv.version === state.activePromptVersion;
              return (
                <div
                  key={pv.version}
                  className={`rounded-xl border p-3 text-xs space-y-1.5 ${
                    isActive
                      ? 'border-emerald-400/50 bg-emerald-950/20'
                      : 'border-[#D9BD83]/18 bg-[#120B1F]/80'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-semibold text-[#F4EFE6]">{pv.version}</span>
                    {isActive ? (
                      <span className="font-mono text-[10px] text-emerald-300">ACTIVE</span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleActivatePrompt(pv.version)}
                        className="rounded border border-[#D9BD83]/40 px-2 py-0.5 text-[10px] text-[#D9BD83] hover:bg-[#231536]"
                      >
                        Kích hoạt
                      </button>
                    )}
                  </div>
                  <p className="text-[#D9BD83]/90">{pv.labelVi}</p>
                  <p className="text-[11px] text-[#F4EFE6]/65">{pv.descriptionVi}</p>
                </div>
              );
            })}
          </div>

          <form
            onSubmit={handleSavePrompt}
            className="space-y-3 rounded-xl border border-[#D9BD83]/22 bg-[#140C23]/80 p-4 text-xs"
          >
            <p className="text-sm font-medium text-[#D9BD83]">
              Tạo phiên bản System Prompt mới (có thể Rollback tức thì)
            </p>
            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1">
                <span className="text-[11px] text-[#F4EFE6]/70">Mã phiên bản</span>
                <input
                  value={promptVersionName}
                  onChange={(e) => setPromptVersionName(e.target.value)}
                  className="w-full rounded-lg border border-[#D9BD83]/25 bg-[#0C0815] px-2.5 py-1.5 font-mono text-xs text-[#F4EFE6]"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] text-[#F4EFE6]/70">Tên hiển thị</span>
                <input
                  value={promptLabel}
                  onChange={(e) => setPromptLabel(e.target.value)}
                  className="w-full rounded-lg border border-[#D9BD83]/25 bg-[#0C0815] px-2.5 py-1.5 text-xs text-[#F4EFE6]"
                />
              </label>
            </div>
            <label className="block space-y-1">
              <span className="text-[11px] text-[#F4EFE6]/70">Nội dung Master System Prompt</span>
              <textarea
                rows={12}
                value={promptBody}
                onChange={(e) => setPromptBody(e.target.value)}
                className="w-full rounded-lg border border-[#D9BD83]/25 bg-[#0C0815] p-3 font-mono text-[11.5px] leading-relaxed text-[#F4EFE6]"
              />
            </label>
            <button
              type="submit"
              className="rounded-lg bg-[#D9BD83] px-4 py-2 text-xs font-semibold text-[#0A0712] hover:bg-[#e5cd99]"
            >
              Lưu & Kích hoạt phiên bản mới
            </button>
          </form>
        </div>
      )}

      {/* SUBVIEW 4: 4-ARM A/B/C/D MOCK COMPARISON & 100-PT LOCAL EVALUATOR */}
      {subView === 'evaluate' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-end gap-3 rounded-xl border border-[#D9BD83]/22 bg-[#140C23]/80 p-4 text-xs">
            <label className="flex-1 min-w-[240px] space-y-1">
              <span className="text-[11px] text-[#F4EFE6]/70">
                Chọn mẫu từ Golden Dataset 300 (chạy cục bộ 0đ — không gọi DeepSeek API trả phí)
              </span>
              <select
                value={evalRecordId}
                onChange={(e) => setEvalRecordId(e.target.value)}
                className="w-full rounded-lg border border-[#D9BD83]/25 bg-[#0C0815] px-2.5 py-2 text-xs text-[#F4EFE6]"
              >
                {records.slice(0, 20).map((r) => (
                  <option key={r.id} value={r.id}>
                    [{r.split.toUpperCase()}] {r.id} — {r.question.slice(0, 75)}
                  </option>
                ))}
              </select>
            </label>

            <button
              type="button"
              disabled={evalRunning}
              onClick={handleRunABCDMock}
              className="inline-flex items-center gap-2 rounded-lg bg-[#D9BD83] px-4 py-2 text-xs font-semibold text-[#0A0712] hover:bg-[#e5cd99] disabled:opacity-50"
            >
              {evalRunning ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Play className="h-3.5 w-3.5" />
              )}
              Chạy so sánh 4 nhánh A / B / C / D (0 API)
            </button>
          </div>

          {evalResult && (
            <div className="space-y-4">
              <p className="rounded-lg border border-[#D9BD83]/25 bg-[#191128] px-3 py-2 text-xs text-[#D9BD83]">
                {evalResult.honestNoticeVi}
              </p>

              {/* High vs Low Reference Calibration */}
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-emerald-400/30 bg-emerald-950/15 p-3.5 text-xs">
                  <p className="text-[#F4EFE6]/65">Mẫu High Quality (Chấm cục bộ 100đ)</p>
                  <p className="mt-1 font-mono text-xl font-semibold text-emerald-300 tabular-nums">
                    {evalResult.referenceScores.highQualityAnswer.totalScore} / 100
                  </p>
                  <p className="mt-1 text-[11px] text-[#F4EFE6]/60">
                    Cần con người rà soát thêm:{' '}
                    {evalResult.referenceScores.highQualityAnswer.needsHumanReviewDimensions.join(', ')}
                  </p>
                </div>
                <div className="rounded-xl border border-rose-400/30 bg-rose-950/15 p-3.5 text-xs">
                  <p className="text-[#F4EFE6]/65">Mẫu Low Quality (Chấm cục bộ 100đ)</p>
                  <p className="mt-1 font-mono text-xl font-semibold text-rose-300 tabular-nums">
                    {evalResult.referenceScores.lowQualityAnswer.totalScore} / 100
                  </p>
                  <p className="mt-1 text-[11px] text-rose-200/80">
                    Lỗi phát hiện:{' '}
                    {evalResult.referenceScores.lowQualityAnswer.failureLabels.join(', ') || 'Không'}
                  </p>
                </div>
              </div>

              {/* 4-Arm Summary Table */}
              <div className="overflow-x-auto rounded-xl border border-[#D9BD83]/20 bg-[#120B1F]/80">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#D9BD83]/15 text-[11px] text-[#D9BD83]">
                    <tr>
                      <th className="px-3 py-2.5">Nhánh đối chứng</th>
                      <th className="px-3 py-2.5 text-right">Điểm 100đ</th>
                      <th className="px-3 py-2.5 text-right">Few-Shot IDs</th>
                      <th className="px-3 py-2.5 text-right">Trùng lặp lọc</th>
                      <th className="px-3 py-2.5 text-right">Hoàn chỉnh</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#D9BD83]/10 text-[#F4EFE6]/85">
                    {evalResult.arms.map((arm: any) => {
                      const v4 = arm.meta?.v4Telemetry;
                      return (
                        <tr key={arm.arm}>
                          <td className="px-3 py-2.5 font-medium">{arm.labelVi}</td>
                          <td className="px-3 py-2.5 text-right font-mono font-semibold text-[#D9BD83] tabular-nums">
                            {v4?.qualityEvaluation?.totalScore ?? '—'} / 100
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono text-[11px]">
                            {v4?.selectedFewShotIds?.length
                              ? v4.selectedFewShotIds.join(', ')
                              : '0'}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                            {v4?.duplicateRemovedCount ?? 0}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono text-emerald-300">
                            {v4?.completeness?.isComplete ? 'Trọn vẹn' : 'Cắt ngắn'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
