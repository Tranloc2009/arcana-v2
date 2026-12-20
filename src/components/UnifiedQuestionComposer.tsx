import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  ChevronDown,
  Layers,
  LockKeyhole,
  Sparkles,
  WifiOff,
} from 'lucide-react';
import {
  countUnicodeChars,
  MAX_QUESTION_LENGTH,
} from '../shared/inputLimits';
import {
  INTELLIGENCE_BUDGET_PROFILES,
  type IntelligenceBudgetMode,
  type UsageQuotaSnapshot,
} from '../shared/usageEconomy';
import type { EngineMode } from '../hybrid/readingEngineAdapter';

const EFFORT_ORDER: readonly IntelligenceBudgetMode[] = ['fast', 'standard', 'deep'];

interface UnifiedQuestionComposerProps {
  value: string;
  onChange: (next: string) => void;
  onSubmit: () => void;
  spreadLabel: string;
  onOpenSpreadPicker: () => void;
  engineMode: EngineMode;
  onSelectEngineMode: (mode: 'offline' | 'hybrid_ai') => void;
  budgetMode: IntelligenceBudgetMode;
  onSelectBudgetMode: (mode: IntelligenceBudgetMode) => void;
  privateMode: boolean;
  authenticated: boolean;
  welcomeAvailable: boolean;
  guestTrialEnabled?: boolean;
  quota: UsageQuotaSnapshot | null;
  onOpenAccount?: () => void;
}

/**
 * ChatGPT-inspired Unified Question Composer fused with THE ARCANA's obsidian-glass
 * & champagne-gold aesthetic.
 *
 * All input tools live inside ONE single rounded (24px) obsidian-glass frame:
 * - Auto-expanding textarea (up to 2,500 Unicode NFC chars, zero silent truncation)
 * - Bottom-left: Spread Selector + Thinking Effort / Mode Popover trigger
 * - Bottom-right: Character Counter + Circular Champagne-Gold Arrow submit button
 */
export function UnifiedQuestionComposer({
  value,
  onChange,
  onSubmit,
  spreadLabel,
  onOpenSpreadPicker,
  engineMode,
  onSelectEngineMode,
  budgetMode,
  onSelectBudgetMode,
  privateMode,
  authenticated,
  welcomeAvailable,
  guestTrialEnabled,
  quota,
  onOpenAccount,
}: UnifiedQuestionComposerProps) {
  const [popoverOpen, setPopoverOpen] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const popoverAnchorRef = useRef<HTMLDivElement | null>(null);

  const charCount = countUnicodeChars(value);
  const isOverflow = charCount > MAX_QUESTION_LENGTH;
  const isOffline = privateMode || engineMode === 'offline';
  const activeMode: IntelligenceBudgetMode =
    budgetMode === 'fast' || budgetMode === 'deep' ? budgetMode : 'standard';
  const effortIndex = EFFORT_ORDER.indexOf(activeMode);
  const activeProfile = INTELLIGENCE_BUDGET_PROFILES[activeMode];

  // Auto-expand textarea height smoothly with content (up to 188px then scroll)
  useLayoutEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    const nextHeight = Math.min(Math.max(el.scrollHeight, 52), 188);
    el.style.height = `${nextHeight}px`;
  }, [value]);

  // Close popover on outside click or Escape key
  useEffect(() => {
    if (!popoverOpen) return;
    function handlePointerDown(e: MouseEvent | TouchEvent) {
      const target = e.target as Node | null;
      if (popoverAnchorRef.current && target && !popoverAnchorRef.current.contains(target)) {
        setPopoverOpen(false);
      }
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setPopoverOpen(false);
    }
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown, { passive: true });
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [popoverOpen]);

  const effortTriggerLabel = isOffline ? 'Offline' : activeProfile.labelVi;
  const sliderFillPercent = effortIndex * 50;

  return (
    <div
      className={`arcana-composer ${isOverflow ? 'is-overflow' : ''}`}
      data-testid="unified-question-composer"
    >
      <textarea
        ref={textareaRef}
        rows={2}
        className="arcana-composer-input"
        aria-label="Câu hỏi"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Kể cho ARCANA điều bạn đang trăn trở…"
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            setPopoverOpen(false);
            onSubmit();
          }
        }}
      />

      <div className="arcana-composer-bar">
        <div className="arcana-composer-left">
          {/* Spread Selector inside composer (bottom-left) */}
          <button
            type="button"
            className="arcana-composer-trigger"
            onClick={() => {
              setPopoverOpen(false);
              onOpenSpreadPicker();
            }}
            aria-label={`Kiểu trải bài: ${spreadLabel}`}
            data-testid="composer-spread-btn"
          >
            <Layers size={15} />
            <span>{spreadLabel}</span>
            <ChevronDown size={13} className="arcana-caret" />
          </button>

          {/* Thinking Effort & Intelligent Mode Popover Trigger */}
          <div className="arcana-effort-anchor" ref={popoverAnchorRef}>
            <button
              type="button"
              className={`arcana-composer-trigger ${popoverOpen ? 'is-open' : ''} ${
                !isOffline ? 'is-ai' : ''
              }`}
              aria-expanded={popoverOpen}
              aria-haspopup="dialog"
              aria-label={`Chế độ & mức độ suy nghĩ: ${effortTriggerLabel}`}
              data-testid="thinking-effort-trigger"
              onClick={() => setPopoverOpen((v) => !v)}
            >
              {isOffline ? <WifiOff size={14} /> : <Sparkles size={14} />}
              <span>{effortTriggerLabel}</span>
              <ChevronDown
                size={13}
                className={`arcana-caret ${popoverOpen ? 'is-rotated' : ''}`}
              />
            </button>

            {popoverOpen && (
              <div
                className="arcana-effort-popover"
                role="dialog"
                aria-label="Cấu hình chế độ và mức độ suy nghĩ"
                data-testid="thinking-effort-popover"
              >
                {/* Integrated Intelligent Mode Selector (§3) */}
                <div className="arcana-popover-section">
                  <div className="arcana-popover-head">
                    <span>Chế độ luận giải</span>
                    {privateMode && (
                      <span className="arcana-popover-badge">
                        <LockKeyhole size={11} /> Riêng tư
                      </span>
                    )}
                  </div>
                  <div
                    className="arcana-mode-segment"
                    role="radiogroup"
                    aria-label="Chọn chế độ AI hoặc Offline"
                  >
                    <button
                      type="button"
                      role="radio"
                      aria-checked={!isOffline}
                      disabled={privateMode}
                      className={!isOffline ? 'is-selected' : ''}
                      onClick={() => onSelectEngineMode('hybrid_ai')}
                      data-testid="popover-mode-hybrid"
                    >
                      <Sparkles size={13} />
                      <span>Hybrid AI</span>
                    </button>
                    <button
                      type="button"
                      role="radio"
                      aria-checked={isOffline}
                      className={isOffline ? 'is-selected' : ''}
                      onClick={() => onSelectEngineMode('offline')}
                      data-testid="popover-mode-offline"
                    >
                      <WifiOff size={13} />
                      <span>Offline miễn phí</span>
                    </button>
                  </div>
                </div>

                {/* Champagne Thinking Effort 3-Step Slider (§2) */}
                {!isOffline ? (
                  <div className="arcana-popover-section">
                    <div className="arcana-popover-head">
                      <span>Mức độ suy nghĩ</span>
                      <strong className="arcana-effort-active-label">
                        {activeProfile.labelVi}
                      </strong>
                    </div>

                    <div className="arcana-slider-wrap">
                      <div className="arcana-slider-track-bg" aria-hidden="true">
                        <div
                          className="arcana-slider-track-fill"
                          style={{ width: `${sliderFillPercent}%` }}
                        />
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={2}
                        step={1}
                        value={effortIndex}
                        aria-label="Thanh kéo mức độ suy nghĩ"
                        aria-valuetext={`${activeProfile.labelVi} — ${activeProfile.consumptionHintVi}`}
                        data-testid="thinking-effort-slider"
                        className="arcana-effort-range"
                        onChange={(e) => {
                          const nextMode = EFFORT_ORDER[Number(e.target.value)] ?? 'standard';
                          onSelectBudgetMode(nextMode);
                        }}
                      />
                    </div>

                    <div className="arcana-slider-stops" role="group" aria-label="Các mức suy nghĩ">
                      {EFFORT_ORDER.map((modeKey) => {
                        const prof = INTELLIGENCE_BUDGET_PROFILES[modeKey];
                        const isSelected = activeMode === modeKey;
                        return (
                          <button
                            key={modeKey}
                            type="button"
                            className={`arcana-slider-stop ${isSelected ? 'is-selected' : ''}`}
                            onClick={() => onSelectBudgetMode(modeKey)}
                            data-testid={`effort-stop-${modeKey}`}
                          >
                            {prof.labelVi}
                          </button>
                        );
                      })}
                    </div>

                    <div className="arcana-effort-meta" data-testid="thinking-effort-desc">
                      <p>{activeProfile.shortDescVi}</p>
                      <span className="arcana-effort-quota-pill">
                        {activeProfile.consumptionHintVi}
                      </span>
                    </div>

                    <div className="arcana-popover-foot">
                      {!authenticated ? (
                        <p>
                          {welcomeAvailable
                            ? guestTrialEnabled
                              ? 'Dùng thử một lượt Hybrid AI Chuyên sâu miễn phí, đọc toàn bộ không cần đăng nhập.'
                              : 'Xem trước lời giải AI miễn phí. Đăng nhập miễn phí để đọc toàn bộ.'
                            : guestTrialEnabled
                              ? 'Đã dùng lượt thử Hybrid. Tiếp tục Offline miễn phí hoặc đăng nhập để hỏi thêm.'
                              : 'Đăng nhập miễn phí để dùng gói Free (150đ/5 giờ · 200đ/tuần).'}
                        </p>
                      ) : quota ? (
                        <div className="arcana-popover-quota-line">
                          <span>
                            Gói <strong>{quota.planCode}</strong> · Còn{' '}
                            <strong>{quota.effectiveRemaining}</strong> điểm khả dụng
                          </span>
                          {onOpenAccount && (
                            <button
                              type="button"
                              className="arcana-popover-account-link"
                              onClick={() => {
                                setPopoverOpen(false);
                                onOpenAccount();
                              }}
                            >
                              Chi tiết
                            </button>
                          )}
                        </div>
                      ) : null}
                      <small>
                        Chỉ câu hỏi và lá bài phiên này được gửi tới cổng AI đám mây.
                      </small>
                    </div>
                  </div>
                ) : (
                  <div className="arcana-popover-section">
                    <p className="arcana-offline-popover-note">
                      {privateMode
                        ? 'Phiên riêng tư đang bật — toàn bộ trải bài xử lý 100% cục bộ trên thiết bị, 0 kết nối mạng.'
                        : 'Chế độ Offline miễn phí không giới hạn — xử lý biểu tượng ngay trên thiết bị, 0 kết nối API.'}
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="arcana-composer-right">
          {/* Compact Character Counter (bottom-right) */}
          <span
            className={`arcana-composer-counter ${isOverflow ? 'is-overflow' : ''}`}
            data-testid="question-char-counter"
          >
            {charCount.toLocaleString('vi-VN')}/{MAX_QUESTION_LENGTH.toLocaleString('vi-VN')}
            {isOverflow ? ` (+${(charCount - MAX_QUESTION_LENGTH).toLocaleString('vi-VN')})` : ''}
          </span>

          {/* Circular Champagne-Gold Arrow Submit Button (far right) */}
          <button
            type="button"
            className="arcana-composer-submit"
            onClick={() => {
              setPopoverOpen(false);
              onSubmit();
            }}
            disabled={isOverflow}
            aria-label="Bắt đầu trải bài"
            title="Bắt đầu trải bài"
            data-testid="composer-submit-btn"
          >
            <ArrowUp size={18} strokeWidth={2.2} />
          </button>
        </div>
      </div>
    </div>
  );
}
