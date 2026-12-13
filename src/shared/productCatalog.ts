/**
 * THE ARCANA 5.0 — Server-Authoritative Product Catalog (VND)
 *
 * Commercial Ethics Guarantees (§23 & §24):
 * - Single source of truth for prices and entitlements (frontend NEVER chooses price).
 * - Non-recurring one-time service packs in v5.0 (NO auto-renewal).
 * - NO fake countdown timers, NO fake discounts, NO fake purchase counters.
 * - Paid packages provide deeper Hybrid AI analysis turns & spread features —
 *   NEVER claim paid readings predict the future more accurately than Free Offline.
 * - Service entitlements are non-transferable and non-withdrawable reading credits.
 */

export type ProductPackageId =
  | 'arcana_free'
  | 'arcana_mini'
  | 'arcana_plus'
  | 'arcana_premium';

export interface ProductPackageSpec {
  id: ProductPackageId;
  name: string;
  taglineVi: string;
  priceVnd: number;
  currency: 'VND';
  hybridAiTurns: number;
  purchasable: boolean;
  autoRenew: false;
  recommended?: boolean;
  spreadAccess: 'basic' | 'deep' | 'advanced';
  featuresVi: string[];
  honestDisclosureVi: string;
}

export const PRODUCT_CATALOG: readonly ProductPackageSpec[] = [
  {
    id: 'arcana_free',
    name: 'ARCANA FREE',
    taglineVi: 'Trải nghiệm trọn vẹn phòng Tarot 3D và luận giải Offline miễn phí',
    priceVnd: 0,
    currency: 'VND',
    hybridAiTurns: 0,
    purchasable: false,
    autoRenew: false,
    spreadAccess: 'basic',
    featuresVi: [
      'Trải nghiệm phòng Tarot 3D & không gian ASMR đầy đủ',
      'Luận giải Offline trên thiết bị miễn phí không giới hạn (0 kết nối API)',
      'Nhật ký trải bài lưu cục bộ trên thiết bị',
      'Các kiểu trải bài cơ bản (1 lá, 3 lá, Tình yêu, Học tập, Sự nghiệp)',
    ],
    honestDisclosureVi:
      'Bản miễn phí cung cấp đầy đủ trải nghiệm Tarot 3D và luận giải biểu tượng Offline mà không cần thanh toán.',
  },
  {
    id: 'arcana_mini',
    name: 'ARCANA MINI',
    taglineVi: 'Gói khởi đầu gọn nhẹ cho 3 lượt phân tích Hybrid AI',
    priceVnd: 9000,
    currency: 'VND',
    hybridAiTurns: 3,
    purchasable: true,
    autoRenew: false,
    spreadAccess: 'basic',
    featuresVi: [
      '3 lượt luận giải Hybrid AI (dùng cho luận giải chính hoặc hỏi tiếp nối)',
      'Phân tích sâu ngữ cảnh tiếng Việt, 10.960+ tri thức Tarot & Golden Insight',
      'Hoàn lượt tự động nếu phát sinh lỗi kỹ thuật hoặc phản hồi chưa hoàn chỉnh',
      'Thanh toán một lần qua VietQR — không tự động gia hạn',
    ],
    honestDisclosureVi:
      'Gói trả phí cung cấp số lượt và độ sâu phân tích AI cao hơn; không cam kết tiên đoán tương lai chính xác hơn bản miễn phí.',
  },
  {
    id: 'arcana_plus',
    name: 'ARCANA PLUS',
    taglineVi: 'Cân bằng tối ưu cho người xem thường xuyên và trải bài chuyên sâu',
    priceVnd: 29000,
    currency: 'VND',
    hybridAiTurns: 12,
    purchasable: true,
    autoRenew: false,
    recommended: true,
    spreadAccess: 'deep',
    featuresVi: [
      '12 lượt luận giải Hybrid AI & hỏi tiếp nối trên cùng trải bài',
      'Mở rộng trải bài chuyên sâu (4 lá, 5 lá chuyên sâu)',
      'Lưu phiên luận giải vào tài khoản theo lựa chọn quyền riêng tư của bạn',
      'Thanh toán một lần qua VietQR — không tự động gia hạn',
    ],
    honestDisclosureVi:
      'Lượt sử dụng là quyền dùng dịch vụ luận giải trên THE ARCANA, không quy đổi tiền mặt và không tự gia hạn.',
  },
  {
    id: 'arcana_premium',
    name: 'ARCANA PREMIUM',
    taglineVi: 'Trọn vẹn chiều sâu phân tích với 30 lượt Hybrid AI và tùy chỉnh chuyên sâu',
    priceVnd: 59000,
    currency: 'VND',
    hybridAiTurns: 30,
    purchasable: true,
    autoRenew: false,
    spreadAccess: 'advanced',
    featuresVi: [
      '30 lượt luận giải Hybrid AI & hội thoại nối tiếp chuyên sâu',
      'Đầy đủ trải bài nâng cao (Celtic Cross 10 lá & trải bài tùy chỉnh)',
      'Tùy chỉnh phong cách luận giải & độ sâu trình bày chuyên sâu',
      'Thanh toán một lần qua VietQR — không tự động gia hạn',
    ],
    honestDisclosureVi:
      'Bản trả phí nâng cao trải nghiệm phân tích biểu tượng và ngữ cảnh; Tarot không thay thế quyết định cá nhân, y tế hay tài chính.',
  },
] as const;

export const PRODUCT_CATALOG_MAP: Record<ProductPackageId, ProductPackageSpec> = Object.fromEntries(
  PRODUCT_CATALOG.map((p) => [p.id, p])
) as Record<ProductPackageId, ProductPackageSpec>;

export function getPurchasablePackage(packageId: string): ProductPackageSpec | null {
  const pkg = PRODUCT_CATALOG_MAP[packageId as ProductPackageId];
  if (!pkg || !pkg.purchasable || pkg.priceVnd <= 0 || pkg.hybridAiTurns <= 0) {
    return null;
  }
  return pkg;
}

export function formatVnd(amount: number): string {
  if (amount <= 0) return '0đ';
  return `${amount.toLocaleString('vi-VN')}đ`;
}
