import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Database,
  FileArchive,
  Loader2,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import {
  fetchCorpusReport,
  reloadCorpusFromDisk,
  uploadCorpusZipFile,
} from '../lib/apiClient';
import type { CorpusImportReport, CorpusModuleAudit } from '../shared/types';

interface CorpusStatusPanelProps {
  initialReport?: CorpusImportReport | null;
  onReportUpdated?: (report: CorpusImportReport) => void;
}

function LifecycleCell({ mod }: { mod: CorpusModuleAudit }) {
  const stages: Array<{ key: string; label: string; ok: boolean }> = [
    { key: 'file', label: 'File', ok: mod.lifecycle?.fileExists ?? mod.existingFiles > 0 },
    { key: 'read', label: 'Đọc', ok: mod.lifecycle?.fileReadable ?? mod.readableFiles > 0 },
    { key: 'schema', label: 'Schema', ok: mod.lifecycle?.schemaValid ?? mod.schemaErrorCount === 0 },
    { key: 'index', label: 'Index', ok: mod.lifecycle?.indexed ?? mod.loadedCount > 0 },
    {
      key: 'retrievable',
      label: 'Truy xuất',
      ok: mod.lifecycle?.retrievable ?? (mod.retrievableRecordsCount ?? mod.loadedCount) > 0,
    },
  ];

  return (
    <div className="flex flex-wrap items-center gap-1 font-mono text-[10px]">
      {stages.map((st) => (
        <span
          key={st.key}
          className={`rounded border px-1.5 py-0.5 ${
            st.ok
              ? 'border-emerald-400/35 bg-emerald-950/35 text-emerald-300'
              : 'border-[#D9BD83]/20 bg-[#0A0712]/60 text-[#F4EFE6]/45'
          }`}
        >
          {st.ok ? '✓' : '·'} {st.label}
        </span>
      ))}
    </div>
  );
}

export function CorpusStatusPanel({
  initialReport = null,
  onReportUpdated,
}: CorpusStatusPanelProps) {
  const [report, setReport] = useState<CorpusImportReport | null>(initialReport);
  const [baselineSnapshot, setBaselineSnapshot] = useState<Record<string, unknown> | null>(null);
  const [isLoading, setIsLoading] = useState(!initialReport);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadFeedback, setUploadFeedback] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [showSchemaDetails, setShowSchemaDetails] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadReport = async () => {
    setIsLoading(true);
    try {
      const data = await fetchCorpusReport();
      setReport(data.report);
      setBaselineSnapshot(data.baselineSnapshot);
      onReportUpdated?.(data.report);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Không thể tải báo cáo Corpus.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadReport();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleReload = async () => {
    setIsLoading(true);
    setUploadError(null);
    setUploadFeedback(null);
    try {
      const data = await reloadCorpusFromDisk();
      setReport(data.report);
      onReportUpdated?.(data.report);
      setUploadFeedback('Đã quét lại thư mục Corpus và đối chiếu lại SHA-256 theo manifest.');
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Không thể nạp lại Corpus.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleZipSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploading(true);
    setUploadError(null);
    setUploadFeedback(null);
    try {
      const res = await uploadCorpusZipFile(file);
      setReport(res.report);
      onReportUpdated?.(res.report);
      setUploadFeedback(
        `Đã giải nén an toàn ${res.extractedFiles ?? 0} tệp (${Math.round(
          (res.totalBytes ?? 0) / 1024
        ).toLocaleString('vi-VN')} KB) và đối chiếu manifest. Trạng thái hiện tại: ${res.report.status}.`
      );
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Tải lên tệp ZIP thất bại.');
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  if (isLoading && !report) {
    return (
      <div className="flex items-center justify-center rounded-2xl border border-[#D9BD83]/18 bg-[#150D22]/70 py-14">
        <Loader2 className="h-5 w-5 animate-spin text-[#D9BD83]" aria-hidden="true" />
        <span className="ml-2.5 text-sm text-[#F4EFE6]/75">
          Đang kiểm tra tính toàn vẹn manifest & Corpus 10K...
        </span>
      </div>
    );
  }

  if (!report) return null;

  const isReady = report.status === 'CORPUS_READY';
  const schemaIssues = report.schemaDiagnostics ?? [];
  const aux = report.auxiliaryRecordsValidated;

  return (
    <div className="space-y-6">
      {/* Honest Status Header Card */}
      <div className="rounded-2xl border border-[#D9BD83]/25 bg-[#150D22]/85 p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              {isReady ? (
                <CheckCircle2 className="h-5 w-5 text-emerald-300" aria-hidden="true" />
              ) : (
                <AlertTriangle className="h-5 w-5 text-[#D9BD83]" aria-hidden="true" />
              )}
              <h2 className="font-serif text-2xl font-semibold text-[#F4EFE6]">
                {report.status} — {report.manifestName}
              </h2>
            </div>
            <p className="max-w-3xl text-xs leading-relaxed text-[#F4EFE6]/80">
              {report.honestNoticeVi}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".zip,application/zip"
              onChange={handleZipSelect}
              className="sr-only"
              id="corpus-zip-upload-input"
            />
            <label
              htmlFor="corpus-zip-upload-input"
              className={`inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#D9BD83] px-4 py-2.5 text-xs font-semibold text-[#0A0712] transition-colors hover:bg-[#e4cc9a] ${
                isUploading ? 'pointer-events-none opacity-55' : ''
              }`}
            >
              {isUploading ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <FileArchive className="h-4 w-4" aria-hidden="true" />
              )}
              {isUploading ? 'Đang giải nén & kiểm SHA-256...' : 'Nhập tệp Corpus 10K (.zip)'}
            </label>
            <button
              type="button"
              onClick={handleReload}
              disabled={isLoading || isUploading}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#D9BD83]/35 px-3.5 py-2.5 text-xs text-[#F4EFE6] hover:border-[#D9BD83] disabled:opacity-45"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 text-[#D9BD83] ${isLoading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              Quét lại
            </button>
          </div>
        </div>

        {uploadFeedback && (
          <p className="rounded-lg border border-emerald-400/35 bg-emerald-950/35 px-3.5 py-2 text-xs text-emerald-200">
            {uploadFeedback}
          </p>
        )}
        {uploadError && (
          <p
            role="alert"
            className="rounded-lg border border-rose-400/35 bg-[#1E0F1D] px-3.5 py-2 text-xs text-rose-200"
          >
            {uploadError}
          </p>
        )}

        {/* Summary Counters */}
        <div className="grid grid-cols-2 gap-3 border-t border-[#D9BD83]/15 pt-4 sm:grid-cols-4">
          <div>
            <p className="text-[11px] text-[#F4EFE6]/55">Tri thức lõi đã index</p>
            <p className="mt-0.5 font-mono text-lg font-semibold text-[#F4EFE6] tabular-nums">
              {report.loadedCoreEntries.toLocaleString('vi-VN')} /{' '}
              {report.expectedCoreEntries.toLocaleString('vi-VN')}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-[#F4EFE6]/55">Tệp khớp SHA-256 Manifest</p>
            <p className="mt-0.5 font-mono text-lg font-semibold text-[#D9BD83] tabular-nums">
              {report.verifiedManifestFiles} / {report.totalManifestFiles}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-[#F4EFE6]/55">Tệp dữ liệu còn thiếu</p>
            <p className="mt-0.5 font-mono text-lg font-semibold text-[#F4EFE6] tabular-nums">
              {report.missingManifestFilesCount}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-[#F4EFE6]/55">ID trùng lặp / Lỗi schema</p>
            <p
              className={`mt-0.5 font-mono text-lg font-semibold tabular-nums ${
                report.schemaErrorsCount > 0 || report.duplicateIdsCount > 0
                  ? 'text-rose-300'
                  : 'text-emerald-300'
              }`}
            >
              {report.duplicateIdsCount} / {report.schemaErrorsCount}
            </p>
          </div>
        </div>
      </div>

      {/* Dedicated Emotional Granularity Compatibility Adapter Audit */}
      {report.emotionalGranularityAudit && (
        <div className="rounded-2xl border border-[#D9BD83]/22 bg-[#150D22]/80 p-5 sm:p-6 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-serif text-lg font-semibold text-[#F4EFE6]">
              Kiểm toán Emotional Granularity ({report.emotionalGranularityAudit.sourceFile})
            </h3>
            <span className="font-mono text-[11px] text-[#D9BD83]">
              Schema: {report.emotionalGranularityAudit.schemaUsed}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-6">
            <div className="rounded-lg border border-[#D9BD83]/15 bg-[#0A0712]/65 px-3 py-2">
              <p className="text-[10px] text-[#F4EFE6]/55">Source records</p>
              <p className="mt-0.5 font-mono text-base font-semibold text-[#F4EFE6] tabular-nums">
                {report.emotionalGranularityAudit.sourceRecordsCount}
              </p>
            </div>
            <div className="rounded-lg border border-[#D9BD83]/15 bg-[#0A0712]/65 px-3 py-2">
              <p className="text-[10px] text-[#F4EFE6]/55">Validated records</p>
              <p className="mt-0.5 font-mono text-base font-semibold text-emerald-300 tabular-nums">
                {report.emotionalGranularityAudit.validatedRecordsCount}
              </p>
            </div>
            <div className="rounded-lg border border-[#D9BD83]/15 bg-[#0A0712]/65 px-3 py-2">
              <p className="text-[10px] text-[#F4EFE6]/55">Adapted records</p>
              <p className="mt-0.5 font-mono text-base font-semibold text-[#D9BD83] tabular-nums">
                {report.emotionalGranularityAudit.adaptedRecordsCount}
              </p>
            </div>
            <div className="rounded-lg border border-[#D9BD83]/15 bg-[#0A0712]/65 px-3 py-2">
              <p className="text-[10px] text-[#F4EFE6]/55">Indexed records</p>
              <p className="mt-0.5 font-mono text-base font-semibold text-[#F4EFE6] tabular-nums">
                {report.emotionalGranularityAudit.indexedRecordsCount}
              </p>
            </div>
            <div className="rounded-lg border border-[#D9BD83]/15 bg-[#0A0712]/65 px-3 py-2">
              <p className="text-[10px] text-[#F4EFE6]/55">Retrievable records</p>
              <p className="mt-0.5 font-mono text-base font-semibold text-emerald-300 tabular-nums">
                {report.emotionalGranularityAudit.retrievableRecordsCount}
              </p>
            </div>
            <div className="rounded-lg border border-[#D9BD83]/15 bg-[#0A0712]/65 px-3 py-2">
              <p className="text-[10px] text-[#F4EFE6]/55">Schema errors</p>
              <p
                className={`mt-0.5 font-mono text-base font-semibold tabular-nums ${
                  report.emotionalGranularityAudit.schemaErrorsCount === 0
                    ? 'text-emerald-300'
                    : 'text-rose-300'
                }`}
              >
                {report.emotionalGranularityAudit.schemaErrorsCount}
              </p>
            </div>
          </div>

          <div className="space-y-1 text-[11px] text-[#F4EFE6]/70">
            <p className="font-mono text-[10px] text-[#D9BD83]/90">
              Ánh xạ truy ngược trường nguồn:{' '}
              {Object.entries(report.emotionalGranularityAudit.fieldMapping)
                .map(([runtimeField, sourcePath]) => `${runtimeField} ← ${sourcePath}`)
                .join(' · ')}
            </p>
            <p className="text-[11px] text-[#F4EFE6]/60">
              Lưu ý kiểm định trung thực: <span className="font-mono text-[#D9BD83]">LOADED / INDEXED / RETRIEVABLE</span> chỉ xác nhận bản ghi đã hợp lệ và sẵn sàng truy xuất — không tự đồng nghĩa đã được kích hoạt trong lời giải cuối. Xem <span className="font-mono text-[#F4EFE6]">Eligible rules</span>, <span className="font-mono text-[#F4EFE6]">Selected rules</span> và <span className="font-mono text-[#F4EFE6]">Used</span> trong Bảng trí tuệ Hybrid từng lượt xem.
            </p>
          </div>
        </div>
      )}

      {/* Per-Module Audit Table (Files vs Records & 5-stage Lifecycle separated clearly) */}
      <div className="rounded-2xl border border-[#D9BD83]/20 bg-[#150D22]/80 p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Database className="h-4 w-4 text-[#D9BD83]" aria-hidden="true" />
            <h3 className="font-serif text-xl font-semibold text-[#F4EFE6]">
              Kiểm toán từng phân hệ (Source · Validated · Adapted · Indexed · Retrievable · Schema Errors)
            </h3>
          </div>
          <span className="font-mono text-[11px] text-[#F4EFE6]/55">
            File → Đọc → Schema → Index → Truy xuất (tách biệt với mức dùng thực tế theo từng lượt)
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#D9BD83]/15 text-[#F4EFE6]/55">
                <th className="py-2 pr-3 font-medium">Phân hệ tri thức</th>
                <th className="py-2 pr-3 font-medium">Tệp (Manifest)</th>
                <th className="py-2 pr-3 font-medium">Source / Valid / Adapt / Index / Retr</th>
                <th className="py-2 pr-3 font-medium">Schema Errors</th>
                <th className="py-2 pr-3 font-medium">Vòng đời nạp</th>
                <th className="py-2 pr-3 font-medium">Trạng thái</th>
                <th className="py-2 font-medium">Ghi chú kiểm toán</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D9BD83]/10">
              {report.modules.map((mod) => {
                const srcCount = mod.sourceRecordsCount ?? mod.loadedCount + mod.schemaErrorCount;
                const valCount = mod.validatedRecordsCount ?? mod.schemaValidCount;
                const adaptCount = mod.adaptedRecordsCount ?? 0;
                const idxCount = mod.indexedRecordsCount ?? mod.loadedCount;
                const retrCount = mod.retrievableRecordsCount ?? idxCount;
                return (
                  <tr key={mod.key}>
                    <td className="py-2.5 pr-3 font-medium text-[#F4EFE6]">{mod.labelVi}</td>
                    <td className="py-2.5 pr-3 font-mono text-[#F4EFE6]/80 tabular-nums whitespace-nowrap">
                      {mod.existingFiles} / {mod.expectedFiles} tệp
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-[#D9BD83] tabular-nums whitespace-nowrap">
                      <span>
                        {srcCount.toLocaleString('vi-VN')} / {valCount.toLocaleString('vi-VN')} /{' '}
                        {adaptCount.toLocaleString('vi-VN')} / {idxCount.toLocaleString('vi-VN')} /{' '}
                        {retrCount.toLocaleString('vi-VN')}
                      </span>
                      <span className="ml-1.5 text-[10px] text-[#F4EFE6]/55">{mod.unitLabelVi}</span>
                    </td>
                    <td className="py-2.5 pr-3 font-mono tabular-nums whitespace-nowrap">
                      <span className={mod.schemaErrorCount > 0 ? 'text-rose-300' : 'text-emerald-300'}>
                        {mod.schemaErrorCount}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3">
                      <LifecycleCell mod={mod} />
                    </td>
                    <td className="py-2.5 pr-3 font-mono whitespace-nowrap">
                      <span
                        className={
                          mod.status === 'LOADED'
                            ? 'text-emerald-300'
                            : mod.status === 'PARTIAL'
                              ? 'text-[#D9BD83]'
                              : 'text-rose-300'
                        }
                      >
                        {mod.status}
                      </span>
                    </td>
                    <td className="py-2.5 text-[#F4EFE6]/70">{mod.notes}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Auxiliary Validated Datasets Summary */}
        {aux && (
          <div className="border-t border-[#D9BD83]/15 pt-3 space-y-1.5">
            <p className="text-[11px] font-medium text-[#D9BD83]">
              Dữ liệu phụ trợ & tâm lý đã xác thực theo schema riêng (bảo toàn 100%, không trộn vào Core 10K):
            </p>
            <div className="flex flex-wrap gap-x-4 gap-y-1 font-mono text-[11px] text-[#F4EFE6]/75 tabular-nums">
              <span>
                Hội thoại: {aux.conversationExamples} ({aux.conversationHoldoutCount} holdout)
              </span>
              <span>Làm rõ: {aux.clarificationRules}</span>
              <span>Gen Z NLP: {aux.nlpLexiconTerms} thuật ngữ</span>
              <span>Atomic Facts: {aux.atomicFactRules} quy tắc</span>
              <span>Emotional Granularity: {aux.emotionalGranularityRecords ?? 0} nhóm</span>
              <span>Từ vựng cảm xúc: {aux.emotionalExpressions}</span>
              <span>Biểu tượng lá bài: {aux.symbolicCards}/78</span>
              <span>Cơ chế tâm lý: {aux.psychologicalMechanisms}</span>
              <span>Suy luận bối cảnh: {aux.reasoningRules}</span>
              <span>Chiến lược kể chuyện: {aux.narrativeStrategies}</span>
              <span>Trạng thái quan hệ: {aux.relationshipStates}</span>
            </div>
          </div>
        )}

        {/* Schema Validation Diagnostics */}
        <div className="border-t border-[#D9BD83]/15 pt-3 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-medium text-[#F4EFE6]">
              Kiểm định Schema:{' '}
              {report.schemaErrorsCount === 0 ? (
                <span className="font-mono text-emerald-300">
                  0 lỗi schema (áp đúng schema cho Core, Conversation, Signature, WOW & Psychology)
                </span>
              ) : (
                <span className="font-mono text-rose-300">
                  {report.schemaErrorsCount} lỗi schema cần rà soát
                </span>
              )}
            </p>
            {schemaIssues.length > 0 && (
              <button
                type="button"
                onClick={() => setShowSchemaDetails((v) => !v)}
                className="inline-flex items-center gap-1 text-xs text-[#D9BD83] hover:underline"
              >
                {showSchemaDetails ? 'Ẩn chi tiết lỗi' : `Xem chi tiết (${schemaIssues.length})`}
                {showSchemaDetails ? (
                  <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>
            )}
          </div>

          {showSchemaDetails && schemaIssues.length > 0 && (
            <div className="max-h-64 overflow-auto rounded-lg border border-rose-400/25 bg-[#0A0712]/85 p-3">
              <table className="w-full text-left text-[11px]">
                <thead>
                  <tr className="border-b border-[#D9BD83]/15 text-[#F4EFE6]/55">
                    <th className="py-1.5 pr-2 font-medium">Tệp</th>
                    <th className="py-1.5 pr-2 font-medium">Record ID</th>
                    <th className="py-1.5 pr-2 font-medium">Schema</th>
                    <th className="py-1.5 pr-2 font-medium">Trường lỗi</th>
                    <th className="py-1.5 pr-2 font-medium">Thực tế / Mong đợi</th>
                    <th className="py-1.5 pr-2 font-medium">Nguyên nhân</th>
                    <th className="py-1.5 font-medium">Xử lý</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#D9BD83]/10 font-mono">
                  {schemaIssues.slice(0, 40).map((issue, idx) => (
                    <tr key={`${issue.filePath}-${issue.recordId}-${idx}`}>
                      <td className="py-1.5 pr-2 text-[#D9BD83]">{issue.filePath}</td>
                      <td className="py-1.5 pr-2 text-[#F4EFE6]/85">{issue.recordId}</td>
                      <td className="py-1.5 pr-2 text-[#F4EFE6]/70">{issue.schemaUsed}</td>
                      <td className="py-1.5 pr-2 text-rose-300">{issue.field}</td>
                      <td className="py-1.5 pr-2 text-[#F4EFE6]/75">
                        {issue.actualType} / {issue.expectedType}
                      </td>
                      <td className="py-1.5 pr-2 font-sans text-[#F4EFE6]/75">{issue.reason}</td>
                      <td className="py-1.5 font-sans text-[#F4EFE6]/75">{issue.resolution}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {report.missingDirectories.length > 0 && (
          <div className="border-t border-[#D9BD83]/15 pt-3 text-xs text-[#F4EFE6]/70 space-y-1">
            <p className="font-medium text-[#D9BD83]">
              Thư mục dữ liệu chưa có trên ổ đĩa hiện tại ({report.missingDirectories.length}):
            </p>
            <p className="font-mono text-[11px] leading-relaxed text-[#F4EFE6]/65">
              {report.missingDirectories.join(', ')}
            </p>
          </div>
        )}
      </div>

      {/* Preserved V1.0 Baseline Snapshot + Security & Honest Known Issues */}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-[#D9BD83]/18 bg-[#150D22]/75 p-5 space-y-2.5">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#D9BD83]" aria-hidden="true" />
            <h3 className="font-serif text-lg font-semibold text-[#F4EFE6]">
              Bảo toàn V1.0 Baseline & Bảo mật
            </h3>
          </div>
          <ul className="space-y-1.5 text-xs leading-relaxed text-[#F4EFE6]/75 list-disc pl-4">
            <li>
              Snapshot V1.0 được bảo toàn tại{' '}
              <code className="font-mono text-[#D9BD83]">data/baseline-v1.json</code>{' '}
              {baselineSnapshot ? `(v${String(baselineSnapshot.version ?? '1.0.0')})` : ''}; nhánh{' '}
              <span className="font-mono text-[#D9BD83]">AI_ONLY</span> giữ nguyên prompt và luồng đối chứng gốc.
            </li>
            <li>
              API key (<code className="font-mono">GEMINI_API_KEY</code>) nằm hoàn toàn ở server-side, không bao giờ xuất hiện trong client bundle hay log lỗi.
            </li>
            <li>
              Trình nhập ZIP viết thuần Node (<code className="font-mono">node:zlib</code>), chặn đường dẫn vượt thư mục (Zip-Slip), giới hạn dung lượng và không gọi shell.
            </li>
          </ul>
        </div>

        <div className="rounded-2xl border border-[#D9BD83]/18 bg-[#150D22]/75 p-5 space-y-2.5">
          <h3 className="font-serif text-lg font-semibold text-[#F4EFE6]">
            Trạng thái kiểm chứng trung thực
          </h3>
          <ul className="space-y-1.5 text-xs leading-relaxed text-[#F4EFE6]/75 list-disc pl-4">
            {isReady ? (
              <li>
                Đã xác thực <span className="font-mono text-emerald-300">{report.verifiedManifestFiles}/{report.totalManifestFiles}</span> tệp SHA-256 theo manifest, nạp đủ{' '}
                <span className="font-mono text-emerald-300">{report.loadedCoreEntries.toLocaleString('vi-VN')}</span> mục tri thức lõi với{' '}
                <span className="font-mono text-emerald-300">{report.schemaErrorsCount}</span> lỗi schema.
              </li>
            ) : (
              <li>
                Môi trường hiện tại mới có {report.verifiedManifestFiles}/{report.totalManifestFiles} tệp theo manifest ({report.missingManifestFilesCount} tệp chưa tải lên) nên hệ thống báo trung thực{' '}
                <span className="font-mono text-[#D9BD83]">CORPUS_NOT_AVAILABLE</span>.
              </li>
            )}
            <li>
              Dữ liệu hội thoại nhiều lượt (<code className="font-mono">conversation_examples.jsonl</code>) được tách sang schema hội thoại riêng và giữ nguyên thẻ holdout để không áp nhầm schema tri thức lõi.
            </li>
            <li>
              Chưa thực hiện đánh giá người dùng thật (human evaluation = 0); kiểm thử A/B/C và 6 bước WOW Pipeline chạy trực tiếp trên tình huống mô phỏng và Holdout.
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}
