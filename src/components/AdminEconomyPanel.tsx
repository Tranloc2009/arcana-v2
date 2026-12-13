import React, { useEffect, useState } from 'react';
import {
  fetchAdminEconomyOverview,
  updateAdminEconomyConfig,
} from '../lib/commercialClient';
import { formatVnd, type ProductPackageId, type ProductPackageSpec } from '../shared/productCatalog';
import type { AdminEconomyOverview } from '../shared/usageEconomy';

/**
 * Admin Revenue & Cost Control Dashboard (§15).
 * Strictly rendered inside Admin-only DeveloperLab — NEVER visible to regular consumers.
 * Privacy invariant: NEVER displays personal user question content.
 */
export function AdminEconomyPanel({
  adminToken,
  csrfToken,
}: {
  adminToken?: string | null;
  csrfToken?: string | null;
}) {
  const [overview, setOverview] = useState<AdminEconomyOverview | null>(null);
  const [catalog, setCatalog] = useState<ProductPackageSpec[]>([]);
  const [killSwitch, setKillSwitch] = useState(false);
  const [loading, setLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [dailyCapUsd, setDailyCapUsd] = useState('5');
  const [monthlyCapUsd, setMonthlyCapUsd] = useState('100');
  const [welcomeCapUsd, setWelcomeCapUsd] = useState('2');

  async function refresh() {
    setLoading(true);
    setStatusMsg('');
    try {
      const res = await fetchAdminEconomyOverview(adminToken);
      setOverview(res.overview);
      setCatalog(res.catalog);
      const cp = res.costProtection as {
        killSwitchActive?: boolean;
        config?: { globalDailyUsdCap?: number; globalMonthlyUsdCap?: number };
      };
      setKillSwitch(Boolean(cp.killSwitchActive));
      if (cp.config?.globalDailyUsdCap !== undefined) {
        setDailyCapUsd(String(cp.config.globalDailyUsdCap));
      }
      if (cp.config?.globalMonthlyUsdCap !== undefined) {
        setMonthlyCapUsd(String(cp.config.globalMonthlyUsdCap));
      }
      setWelcomeCapUsd(String(res.overview.config.welcomeDailyBudgetUsd));
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Không thể tải báo cáo kinh tế AI.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function applyToggle(patch: Parameters<typeof updateAdminEconomyConfig>[0], label: string) {
    setLoading(true);
    try {
      await updateAdminEconomyConfig(patch, csrfToken, adminToken);
      setStatusMsg(`Đã cập nhật: ${label}`);
      await refresh();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Cập nhật thất bại.');
      setLoading(false);
    }
  }

  async function updatePlanField(
    planId: ProductPackageId,
    field: 'priceVnd' | 'fiveHourLimit' | 'weeklyLimit',
    rawVal: string
  ) {
    const num = Number(rawVal);
    if (!Number.isFinite(num) || num <= 0) return;
    await applyToggle(
      { planOverrides: { [planId]: { [field]: num } } },
      `${planId}.${field} = ${num}`
    );
  }

  return (
    <div className="space-y-4 text-xs text-[#f4efe6]" data-testid="admin-economy-panel">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-[#e8ca92]">
            Admin Revenue &amp; Cost Control (Smart Usage Economy)
          </h3>
          <p className="text-[#b8ab97]">
            Dữ liệu tổng hợp bảo vệ quyền riêng tư — không ghi nhận nội dung câu hỏi cá nhân. Thay
            đổi giá/quota chỉ áp dụng cho chu kỳ mới, không cắt quyền lợi gói 30 ngày đang hoạt động.
          </p>
        </div>
        <button
          type="button"
          onClick={refresh}
          disabled={loading}
          className="rounded-lg border border-[#e8ca92]/40 bg-[#1a1228] px-3 py-1.5 text-[#e8ca92]"
        >
          {loading ? 'Đang tải…' : 'Làm mới số liệu'}
        </button>
      </div>

      {statusMsg && (
        <div className="rounded-lg border border-[#e8ca92]/40 bg-[#1c132b] px-3 py-2 text-[#f4d89e]">
          {statusMsg}
        </div>
      )}

      {overview && (
        <>
          {/* Funnel & Revenue KPIs */}
          <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
            <div className="rounded-lg border border-white/10 bg-[#140e21] p-2.5">
              <div className="text-[#a89cb8]">Tổng khách / Đăng nhập</div>
              <div className="mt-1 text-base font-semibold text-[#e8ca92]">
                {overview.totalVisitors} · {overview.loginRate}%
              </div>
            </div>
            <div className="rounded-lg border border-white/10 bg-[#140e21] p-2.5">
              <div className="text-[#a89cb8]">Welcome Reading / Conv.</div>
              <div className="mt-1 text-base font-semibold text-[#e8ca92]">
                {overview.welcomeRequests} · {overview.guestPreviewConversionRate}%
              </div>
            </div>
            <div className="rounded-lg border border-white/10 bg-[#140e21] p-2.5">
              <div className="text-[#a89cb8]">Doanh thu / Phí dự kiến</div>
              <div className="mt-1 text-base font-semibold text-emerald-300">
                {formatVnd(overview.revenueVnd)} / {formatVnd(overview.estimatedPaymentFeesVnd)}
              </div>
            </div>
            <div className="rounded-lg border border-white/10 bg-[#140e21] p-2.5">
              <div className="text-[#a89cb8]">Tỷ lệ chạm Quota</div>
              <div className="mt-1 text-base font-semibold text-amber-300">
                {overview.quotaHitRate}%
              </div>
            </div>
          </div>

          {/* Token & Cost KPIs */}
          <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
            <div className="rounded-lg border border-white/10 bg-[#140e21] p-2.5">
              <div className="text-[#a89cb8]">Avg Input / Output Tokens</div>
              <div className="mt-1 font-semibold">
                {overview.avgInputTokens} / {overview.avgOutputTokens}
              </div>
            </div>
            <div className="rounded-lg border border-white/10 bg-[#140e21] p-2.5">
              <div className="text-[#a89cb8]">Avg Cost / Reading</div>
              <div className="mt-1 font-semibold">USD {overview.avgCostUsdPerReading}</div>
            </div>
            <div className="rounded-lg border border-white/10 bg-[#140e21] p-2.5">
              <div className="text-[#a89cb8]">Ngân sách Ngày / Tháng còn</div>
              <div className="mt-1 font-semibold text-emerald-300">
                USD {overview.remainingDailyBudgetUsd} / {overview.remainingMonthlyBudgetUsd}
              </div>
            </div>
            <div className="rounded-lg border border-white/10 bg-[#140e21] p-2.5">
              <div className="text-[#a89cb8]">Welcome Budget còn / Lỗi API</div>
              <div className="mt-1 font-semibold">
                USD {overview.remainingWelcomeDailyBudgetUsd} / {overview.failedAiReadingsCostUsd}
              </div>
            </div>
          </div>

          {/* Users & AI Cost by Plan + Usage Distribution */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div className="rounded-lg border border-white/10 bg-[#140e21] p-3">
              <div className="mb-1.5 font-semibold text-[#e8ca92]">
                Người dùng &amp; Chi phí AI theo nhóm
              </div>
              <div className="space-y-1">
                <div>Welcome Guests: USD {overview.aiCostUsdByGroup.welcome}</div>
                <div>
                  FREE: {overview.usersByPlan.arcana_free} users · USD{' '}
                  {overview.aiCostUsdByGroup.arcana_free}
                </div>
                <div>
                  MINI: {overview.usersByPlan.arcana_mini} users · USD{' '}
                  {overview.aiCostUsdByGroup.arcana_mini}
                </div>
                <div>
                  PLUS: {overview.usersByPlan.arcana_plus} users · USD{' '}
                  {overview.aiCostUsdByGroup.arcana_plus}
                </div>
                <div>
                  PREMIUM: {overview.usersByPlan.arcana_premium} users · USD{' '}
                  {overview.aiCostUsdByGroup.arcana_premium}
                </div>
              </div>
            </div>

            <div className="rounded-lg border border-white/10 bg-[#140e21] p-3">
              <div className="mb-1.5 font-semibold text-[#e8ca92]">
                Phân bổ mức dùng Quota (5H / Tuần)
              </div>
              <div className="space-y-1">
                <div>
                  0–39%: {overview.fiveHourUsageDistribution.bucket0to39} (5H) /{' '}
                  {overview.weeklyUsageDistribution.bucket0to39} (Tuần)
                </div>
                <div>
                  40–69%: {overview.fiveHourUsageDistribution.bucket40to69} (5H) /{' '}
                  {overview.weeklyUsageDistribution.bucket40to69} (Tuần)
                </div>
                <div>
                  70–89%: {overview.fiveHourUsageDistribution.bucket70to89} (5H) /{' '}
                  {overview.weeklyUsageDistribution.bucket70to89} (Tuần)
                </div>
                <div>
                  90–100%: {overview.fiveHourUsageDistribution.bucket90to100} (5H) /{' '}
                  {overview.weeklyUsageDistribution.bucket90to100} (Tuần)
                </div>
              </div>
            </div>
          </div>

          {/* Emergency & Operational Toggles */}
          <div className="rounded-lg border border-[#e8ca92]/30 bg-[#181126] p-3 space-y-2.5">
            <div className="font-semibold text-[#e8ca92]">Điều khiển vận hành &amp; Ngân sách</div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() =>
                  applyToggle(
                    { welcomeReadingPaused: !overview.config.welcomeReadingPaused },
                    overview.config.welcomeReadingPaused
                      ? 'Mở lại Welcome Reading'
                      : 'Tạm dừng Welcome Reading'
                  )
                }
                className="rounded-md border border-amber-400/40 bg-[#221833] px-2.5 py-1.5"
              >
                {overview.config.welcomeReadingPaused
                  ? '▶ Mở lại Welcome Reading'
                  : '⏸ Tạm dừng Welcome Reading'}
              </button>

              <button
                type="button"
                onClick={() =>
                  applyToggle(
                    { freeCloudAiPaused: !overview.config.freeCloudAiPaused },
                    overview.config.freeCloudAiPaused
                      ? 'Mở lại Free Cloud AI'
                      : 'Tạm dừng Free Cloud AI'
                  )
                }
                className="rounded-md border border-amber-400/40 bg-[#221833] px-2.5 py-1.5"
              >
                {overview.config.freeCloudAiPaused
                  ? '▶ Mở lại Free Cloud AI'
                  : '⏸ Tạm dừng Free Cloud AI'}
              </button>

              <button
                type="button"
                onClick={() =>
                  applyToggle(
                    { killSwitchActive: !killSwitch },
                    killSwitch ? 'Tắt Emergency Kill Switch' : 'KÍCH HOẠT Emergency Kill Switch'
                  )
                }
                className={`rounded-md border px-2.5 py-1.5 font-semibold ${
                  killSwitch
                    ? 'border-emerald-400 bg-emerald-950/60 text-emerald-200'
                    : 'border-rose-400 bg-rose-950/60 text-rose-200'
                }`}
              >
                {killSwitch ? 'Khôi phục Cloud AI (Tắt Kill Switch)' : '⚠ Emergency Kill Switch'}
              </button>
            </div>

            <div className="flex flex-wrap items-end gap-2 pt-1">
              <label className="flex flex-col gap-1">
                <span>Daily Cap (USD)</span>
                <input
                  type="number"
                  step="0.5"
                  value={dailyCapUsd}
                  onChange={(e) => setDailyCapUsd(e.target.value)}
                  className="w-24 rounded border border-white/20 bg-[#100b1a] px-2 py-1"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span>Monthly Cap (USD)</span>
                <input
                  type="number"
                  step="5"
                  value={monthlyCapUsd}
                  onChange={(e) => setMonthlyCapUsd(e.target.value)}
                  className="w-24 rounded border border-white/20 bg-[#100b1a] px-2 py-1"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span>Welcome Daily (USD)</span>
                <input
                  type="number"
                  step="0.5"
                  value={welcomeCapUsd}
                  onChange={(e) => setWelcomeCapUsd(e.target.value)}
                  className="w-24 rounded border border-white/20 bg-[#100b1a] px-2 py-1"
                />
              </label>
              <button
                type="button"
                onClick={() =>
                  applyToggle(
                    {
                      globalDailyUsdCap: Number(dailyCapUsd),
                      globalMonthlyUsdCap: Number(monthlyCapUsd),
                      welcomeDailyBudgetUsd: Number(welcomeCapUsd),
                    },
                    'Hạn mức ngân sách USD'
                  )
                }
                className="rounded-md bg-[#e8ca92] px-3 py-1.5 font-semibold text-[#231522]"
              >
                Lưu ngân sách
              </button>
            </div>
          </div>

          {/* Live Plan Price & Quota Editor */}
          <div className="rounded-lg border border-white/10 bg-[#140e21] p-3">
            <div className="mb-2 font-semibold text-[#e8ca92]">
              Cấu hình Gói dịch vụ (Áp dụng tức thì cho đơn mới)
            </div>
            <div className="space-y-2">
              {catalog.map((plan) => (
                <div
                  key={plan.id}
                  className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2"
                >
                  <span className="w-28 font-semibold">{plan.name}</span>
                  <div className="flex flex-wrap items-center gap-2">
                    {plan.id !== 'arcana_free' && (
                      <label className="flex items-center gap-1">
                        <span>Giá:</span>
                        <input
                          type="number"
                          defaultValue={plan.priceVnd}
                          onBlur={(e) => updatePlanField(plan.id, 'priceVnd', e.target.value)}
                          className="w-24 rounded border border-white/20 bg-[#100b1a] px-1.5 py-0.5"
                        />
                      </label>
                    )}
                    <label className="flex items-center gap-1">
                      <span>5H:</span>
                      <input
                        type="number"
                        defaultValue={plan.fiveHourLimit}
                        onBlur={(e) => updatePlanField(plan.id, 'fiveHourLimit', e.target.value)}
                        className="w-20 rounded border border-white/20 bg-[#100b1a] px-1.5 py-0.5"
                      />
                    </label>
                    <label className="flex items-center gap-1">
                      <span>Tuần:</span>
                      <input
                        type="number"
                        defaultValue={plan.weeklyLimit}
                        onBlur={(e) => updatePlanField(plan.id, 'weeklyLimit', e.target.value)}
                        className="w-20 rounded border border-white/20 bg-[#100b1a] px-1.5 py-0.5"
                      />
                    </label>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
