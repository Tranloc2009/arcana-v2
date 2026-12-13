import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Clock, Crown, Sparkles, WifiOff } from 'lucide-react';
import {
  formatResetCountdownVi,
  formatVietnamDateTime,
  INTELLIGENCE_BUDGET_PROFILES,
  type UsageQuotaSnapshot,
} from '../shared/usageEconomy';
import type { ConsumerUsageEvent } from '../lib/commercialClient';

interface UsageDashboardProps {
  quota: UsageQuotaSnapshot;
  usageEvents?: ConsumerUsageEvent[];
  compact?: boolean;
  onOpenPricing?: () => void;
  onSwitchOffline?: () => void;
}

/**
 * Premium AI-Service Style Usage Dashboard (§12 & §13).
 *
 * Displays:
 * - Active plan + expiry date (if paid)
 * - 5-Hour Session Limit progress bar (% + reset countdown & ICT time)
 * - Weekly Limit progress bar (% + Monday 00:00 Asia/Ho_Chi_Minh reset time)
 * - Color thresholds: 0–69% champagne gold, 70–89% deep amber, 90–100% clear alert
 * - Optional expandable breakdown without forcing users to learn token math
 */
export function UsageDashboard({
  quota,
  usageEvents = [],
  compact = false,
  onOpenPricing,
  onSwitchOffline,
}: UsageDashboardProps) {
  const [showDetails, setShowDetails] = useState(false);

  const fiveHourResetLabel = quota.fiveHour.resetAt
    ? `${formatResetCountdownVi(quota.fiveHour.resetAt)} (${formatVietnamDateTime(quota.fiveHour.resetAt)})`
    : 'Bắt đầu tính 5 giờ từ lần dùng AI đầu tiên';

  const weeklyResetLabel = `${formatResetCountdownVi(quota.weekly.resetAt)} · 00:00 Thứ Hai (${formatVietnamDateTime(quota.weekly.resetAt)})`;

  return (
    <div
      className={`arcana-usage-dashboard ${compact ? 'is-compact' : ''}`}
      data-testid="usage-dashboard"
    >
      <div className="arcana-usage-head">
        <div>
          <span className="arcana-eyebrow">GÓI ĐANG SỬ DỤNG</span>
          <div className="arcana-plan-title-row">
            <strong>{quota.planName}</strong>
            <span className={`arcana-plan-badge tier-${quota.planCode.toLowerCase()}`}>
              {quota.planCode}
            </span>
          </div>
        </div>
        <div className="arcana-plan-expiry">
          <span>Thời hạn gói</span>
          <strong>
            {quota.isPaidActive && quota.planExpiresAt
              ? `Đến ${formatVietnamDateTime(quota.planExpiresAt).split(' · ')[1]}`
              : 'Không hết hạn'}
          </strong>
        </div>
      </div>

      {/* 5-Hour Rolling Session Limit Bar */}
      <div className="arcana-quota-meter">
        <div className="arcana-quota-meter-row">
          <span className="arcana-quota-label">Giới hạn phiên 5 giờ</span>
          <strong className={`sev-${quota.fiveHour.severity}`}>
            {quota.fiveHour.percentUsed}% đã dùng
            <small>
              {' '}
              ({quota.fiveHour.used + quota.fiveHour.reserved}/{quota.fiveHour.limit} điểm)
            </small>
          </strong>
        </div>
        <div
          className="arcana-progress-track"
          role="progressbar"
          aria-label="Mức sử dụng phiên 5 giờ"
          aria-valuenow={quota.fiveHour.percentUsed}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className={`arcana-progress-fill sev-${quota.fiveHour.severity}`}
            style={{ width: `${Math.min(100, quota.fiveHour.percentUsed)}%` }}
          />
        </div>
        <span className="arcana-quota-reset">
          <Clock size={12} /> {fiveHourResetLabel}
        </span>
      </div>

      {/* Weekly Limit Bar (Monday 00:00 Asia/Ho_Chi_Minh) */}
      <div className="arcana-quota-meter">
        <div className="arcana-quota-meter-row">
          <span className="arcana-quota-label">Giới hạn hằng tuần</span>
          <strong className={`sev-${quota.weekly.severity}`}>
            {quota.weekly.percentUsed}% đã dùng
            <small>
              {' '}
              ({quota.weekly.used + quota.weekly.reserved}/{quota.weekly.limit} điểm)
            </small>
          </strong>
        </div>
        <div
          className="arcana-progress-track"
          role="progressbar"
          aria-label="Mức sử dụng hằng tuần"
          aria-valuenow={quota.weekly.percentUsed}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className={`arcana-progress-fill sev-${quota.weekly.severity}`}
            style={{ width: `${Math.min(100, quota.weekly.percentUsed)}%` }}
          />
        </div>
        <span className="arcana-quota-reset">
          <Clock size={12} /> Reset: {weeklyResetLabel}
        </span>
      </div>

      {/* Gentle near-limit or exhausted guidance (§13 — never pushy, never loses cards) */}
      {quota.exhausted ? (
        <div className="arcana-quota-exhausted-box">
          <p>
            Bạn đã dùng hết hạn mức AI trong chu kỳ hiện tại. Bạn có thể chờ reset tự động, tiếp tục
            Tarot Offline miễn phí không giới hạn, hoặc mở rộng giới hạn khi cần.
          </p>
          <div className="arcana-checkout-actions">
            {onSwitchOffline && (
              <button type="button" onClick={onSwitchOffline}>
                <WifiOff size={14} /> Tiếp tục Tarot Offline
              </button>
            )}
            {onOpenPricing && (
              <button type="button" className="gold" onClick={onOpenPricing}>
                <Crown size={14} /> Xem các gói nâng cấp
              </button>
            )}
          </div>
        </div>
      ) : quota.nearLimit ? (
        <div className="arcana-quota-gentle-note">
          <Sparkles size={14} />
          <span>
            Bạn sắp chạm hạn mức chu kỳ hiện tại (còn {quota.effectiveRemaining} điểm khả dụng). Bạn
            có thể chọn chế độ <strong>Nhanh</strong> cho câu hỏi ngắn hoặc chuyển sang Offline bất
            cứ lúc nào.
          </span>
        </div>
      ) : null}

      {/* Optional detailed usage breakdown (hidden by default so UI stays ultra-simple §12) */}
      {!compact && (
        <div className="arcana-usage-details-wrap">
          <button
            type="button"
            className="arcana-details-toggle"
            onClick={() => setShowDetails((v) => !v)}
          >
            <span>Xem chi tiết mức tiêu hao</span>
            {showDetails ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
          </button>

          {showDetails && (
            <div className="arcana-usage-details-list">
              <p className="arcana-muted-note">
                Mức tiêu hao tự động tính theo độ dài thực tế của phiên (câu hỏi ngắn dùng ít điểm
                hơn trải bài dài). Điểm sử dụng AI là đơn vị giới hạn nội bộ, không quy đổi tiền mặt.
              </p>
              {usageEvents.length === 0 ? (
                <p className="arcana-muted-note">Chưa có phiên AI nào tiêu hao quota trong tài khoản.</p>
              ) : (
                usageEvents.slice(0, 12).map((ev) => (
                  <div key={ev.id} className="arcana-history-row">
                    <span>
                      {ev.actionType === 'FOLLOWUP' ? 'Hỏi tiếp' : 'Luận giải'} ·{' '}
                      {INTELLIGENCE_BUDGET_PROFILES[ev.budgetMode]?.labelVi ?? ev.budgetMode}
                    </span>
                    <span>
                      {ev.status === 'REFUNDED'
                        ? 'Đã hoàn điểm (lỗi kỹ thuật)'
                        : ev.status === 'RESERVED'
                          ? `Đang giữ ${ev.reservedPoints} điểm`
                          : `-${ev.actualPoints} điểm${ev.usageSource === 'estimated' ? ' (ước tính)' : ''}`}
                    </span>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
