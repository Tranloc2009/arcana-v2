/**
 * THE ARCANA 5.0 — Smart Usage Economy · Product Catalog V2 (VND)
 *
 * Replaces fixed-turn packs completely with transparent 30-day non-recurring
 * AI Usage Point plans featuring dual limits (5-Hour Rolling Session + Weekly
 * Monday 00:00 Asia/Ho_Chi_Minh).
 *
 * Commercial Ethics Guarantees:
 * - Server-authoritative prices, durations, and limits (Admin-configurable, never client-chosen).
 * - Internal unit is AI Usage Points — NOT money, NOT withdrawable, NOT transferable.
 * - ARCANA PLUS is highlighted strictly on practical quota/value balance.
 * - NO fake discounts, NO fake countdown timers, NO fake buyer counts, NO auto-renewal.
 * - Paid plans expand AI usage quota and analysis capacity — NEVER claim paid readings
 *   predict the future more accurately than Free Offline or Free AI.
 */

export type ProductPackageId =
  | 'arcana_free'
  | 'arcana_mini'
  | 'arcana_plus'
  | 'arcana_premium';

export interface ProductPackageSpec {
  id: ProductPackageId;
  code: 'FREE' | 'MINI' | 'PLUS' | 'PREMIUM';
  name: string;
  taglineVi: string;
  tierRank: number;
  priceVnd: number;
  currency: 'VND';
  /** Null for FREE (never expires); 30 days for paid plans */
  durationDays: number | null;
  /** Rolling 5-hour session AI Usage Points limit */
  fiveHourLimit: number;
  /** Weekly AI Usage Points limit (resets Monday 00:00 Asia/Ho_Chi_Minh, no rollover) */
  weeklyLimit: number;
  purchasable: boolean;
  autoRenew: false;
  recommended?: boolean;
  spreadAccess: 'basic' | 'deep' | 'advanced';
  featuresVi: string[];
  honestDisclosureVi: string;
  refundPolicyShortVi: string;
}

export interface PlanOverridePatch {
  priceVnd?: number;
  durationDays?: number | null;
  fiveHourLimit?: number;
  weeklyLimit?: number;
  recommended?: boolean;
}

export const DEFAULT_PRODUCT_CATALOG: readonly ProductPackageSpec[] = [
  {
    id: 'arcana_free',
    code: 'FREE',
    name: 'ARCANA FREE',
    taglineVi: 'Trải nghiệm trọn vẹn phòng 3D, Offline không giới hạn và AI miễn phí theo quota',
    tierRank: 0,
    priceVnd: 0,
    currency: 'VND',
    durationDays: null,
    fiveHourLimit: 150,
    weeklyLimit: 200,
    purchasable: false,
    autoRenew: false,
    spreadAccess: 'basic',
    featuresVi: [
      '150 điểm sử dụng AI mỗi 5 giờ · 200 điểm mỗi tuần (tự reset thứ Hai 00:00)',
      'Trải nghiệm phòng Tarot 3D, ASMR & luận giải Offline không giới hạn',
      'Đầy đủ luận giải Hybrid AI trong quota: gạch đầu dòng, Golden Insight, hỏi tiếp',
      'Không cần nhập thẻ thanh toán, không khóa tính năng nền tảng',
    ],
    honestDisclosureVi:
      'Điểm sử dụng AI là đơn vị đo lường tài nguyên luận giải nội bộ, không phải tiền hay tài sản chuyển nhượng.',
    refundPolicyShortVi: 'Gói miễn phí không phát sinh thanh toán.',
  },
  {
    id: 'arcana_mini',
    code: 'MINI',
    name: 'ARCANA MINI',
    taglineVi: 'Mở rộng quota AI gấp 5 lần mỗi tuần cho nhu cầu hỏi đều đặn trong 30 ngày',
    tierRank: 1,
    priceVnd: 19000,
    currency: 'VND',
    durationDays: 30,
    fiveHourLimit: 400,
    weeklyLimit: 1000,
    purchasable: true,
    autoRenew: false,
    spreadAccess: 'basic',
    featuresVi: [
      '400 điểm mỗi 5 giờ · 1.000 điểm mỗi tuần (hiệu lực 30 ngày)',
      'Linh hoạt chọn chế độ Nhanh, Tiêu chuẩn hoặc Chuyên sâu theo từng câu hỏi',
      'Hoàn điểm tự động nếu API gặp lỗi kỹ thuật hoặc phản hồi bị cắt ngắn',
      'Thanh toán một lần qua VietQR — không tự động gia hạn',
    ],
    honestDisclosureVi:
      'Gói mở rộng giới hạn điểm sử dụng AI trong 30 ngày; khi hết hạn sẽ tự động trở về ARCANA FREE mà không thu thêm phí.',
    refundPolicyShortVi:
      'Hoàn điểm tự động khi lỗi kỹ thuật; hỗ trợ đối soát hoàn tiền giao dịch nếu thanh toán lỗi hoặc trùng đơn.',
  },
  {
    id: 'arcana_plus',
    code: 'PLUS',
    name: 'ARCANA PLUS',
    taglineVi: 'Cân bằng tối ưu cho người hỏi thường xuyên, trải bài dài và hỏi tiếp nhiều lượt',
    tierRank: 2,
    priceVnd: 39000,
    currency: 'VND',
    durationDays: 30,
    fiveHourLimit: 800,
    weeklyLimit: 2500,
    purchasable: true,
    autoRenew: false,
    recommended: true,
    spreadAccess: 'deep',
    featuresVi: [
      '800 điểm mỗi 5 giờ · 2.500 điểm mỗi tuần (hiệu lực 30 ngày)',
      'Thoải mái sử dụng chế độ Tiêu chuẩn & Chuyên sâu cho trải bài 3–5 lá và hỏi tiếp',
      'Lưu phiên luận giải theo lựa chọn quyền riêng tư của tài khoản',
      'Thanh toán một lần qua VietQR — không tự động gia hạn',
    ],
    honestDisclosureVi:
      'Được đề xuất dựa trên tỷ lệ quota tuần/chi phí thực tế (2.500 điểm/tuần). Không cam kết tiên đoán tương lai chính xác hơn bản miễn phí.',
    refundPolicyShortVi:
      'Hoàn điểm tự động khi API lỗi; hỗ trợ hoàn tiền đối soát nếu đơn đã trừ tiền nhưng không kích hoạt được gói.',
  },
  {
    id: 'arcana_premium',
    code: 'PREMIUM',
    name: 'ARCANA PREMIUM',
    taglineVi: 'Giới hạn cao nhất cho trải bài chuyên sâu 10 lá và hội thoại phân tích mở rộng',
    tierRank: 3,
    priceVnd: 69000,
    currency: 'VND',
    durationDays: 30,
    fiveHourLimit: 1500,
    weeklyLimit: 6000,
    purchasable: true,
    autoRenew: false,
    spreadAccess: 'advanced',
    featuresVi: [
      '1.500 điểm mỗi 5 giờ · 6.000 điểm mỗi tuần (hiệu lực 30 ngày)',
      'Phù hợp cho trải bài Celtic Cross 10 lá, chế độ Chuyên sâu và hỏi tiếp nhiều vòng',
      'Đầy đủ tùy chỉnh phong cách trình bày & nhật ký cá nhân theo quyền riêng tư',
      'Thanh toán một lần qua VietQR — không tự động gia hạn',
    ],
    honestDisclosureVi:
      'Điểm sử dụng AI giúp phân bổ tài nguyên xử lý công bằng theo độ dài thực tế của phiên; Tarot không thay thế tư vấn y tế, pháp lý hay tài chính.',
    refundPolicyShortVi:
      'Hoàn điểm tự động khi sự cố kỹ thuật; đối soát hoàn tiền giao dịch lỗi trong 3–5 ngày làm việc.',
  },
] as const;

/** Default immutable reference export for frontend SSR/initial render before /api/catalog loads */
export const PRODUCT_CATALOG: readonly ProductPackageSpec[] = DEFAULT_PRODUCT_CATALOG;

export const PRODUCT_CATALOG_MAP: Record<ProductPackageId, ProductPackageSpec> = Object.fromEntries(
  DEFAULT_PRODUCT_CATALOG.map((p) => [p.id, p])
) as Record<ProductPackageId, ProductPackageSpec>;

export function mergeProductCatalog(
  overrides?: Partial<Record<ProductPackageId, PlanOverridePatch>>
): ProductPackageSpec[] {
  return DEFAULT_PRODUCT_CATALOG.map((base) => {
    const patch = overrides?.[base.id];
    if (!patch) return { ...base, featuresVi: [...base.featuresVi] };
    const fiveHourLimit =
      typeof patch.fiveHourLimit === 'number' && patch.fiveHourLimit >= 20
        ? Math.round(patch.fiveHourLimit)
        : base.fiveHourLimit;
    const weeklyLimit =
      typeof patch.weeklyLimit === 'number' && patch.weeklyLimit >= fiveHourLimit
        ? Math.round(patch.weeklyLimit)
        : Math.max(base.weeklyLimit, fiveHourLimit);
    const priceVnd =
      base.id === 'arcana_free'
        ? 0
        : typeof patch.priceVnd === 'number' && patch.priceVnd >= 1000
          ? Math.round(patch.priceVnd)
          : base.priceVnd;
    const durationDays =
      base.id === 'arcana_free'
        ? null
        : typeof patch.durationDays === 'number' && patch.durationDays >= 1 && patch.durationDays <= 365
          ? Math.round(patch.durationDays)
          : base.durationDays;

    const updatedFeatures = [...base.featuresVi];
    updatedFeatures[0] =
      base.id === 'arcana_free'
        ? `${fiveHourLimit.toLocaleString('vi-VN')} điểm sử dụng AI mỗi 5 giờ · ${weeklyLimit.toLocaleString('vi-VN')} điểm mỗi tuần (tự reset thứ Hai 00:00)`
        : `${fiveHourLimit.toLocaleString('vi-VN')} điểm mỗi 5 giờ · ${weeklyLimit.toLocaleString('vi-VN')} điểm mỗi tuần (hiệu lực ${durationDays ?? 30} ngày)`;

    return {
      ...base,
      priceVnd,
      durationDays,
      fiveHourLimit,
      weeklyLimit,
      recommended: typeof patch.recommended === 'boolean' ? patch.recommended : base.recommended,
      featuresVi: updatedFeatures,
    };
  });
}

export function getPlanSpec(
  packageId: string,
  catalog: readonly ProductPackageSpec[] = DEFAULT_PRODUCT_CATALOG
): ProductPackageSpec | null {
  return catalog.find((p) => p.id === packageId) ?? null;
}

export function getPurchasablePackage(
  packageId: string,
  catalog: readonly ProductPackageSpec[] = DEFAULT_PRODUCT_CATALOG
): ProductPackageSpec | null {
  const pkg = getPlanSpec(packageId, catalog);
  if (!pkg || !pkg.purchasable || pkg.priceVnd <= 0 || !pkg.durationDays) {
    return null;
  }
  return pkg;
}

export function formatVnd(amount: number): string {
  if (amount <= 0) return '0đ';
  return `${amount.toLocaleString('vi-VN')}đ`;
}

export function formatDurationVi(durationDays: number | null): string {
  if (durationDays === null) return 'Không hết hạn';
  return `${durationDays} ngày · Không tự gia hạn`;
}
