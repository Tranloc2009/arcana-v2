import {DeskPanel, MBCheckout, MBHistory, useMB} from './MB';
import React, { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  ExternalLink,
  FlaskConical,
  LogOut,
  MoonStar,
  QrCode,
  ShieldCheck,
  ShieldOff,
  Sparkles,
  Trash2,
  User,
} from 'lucide-react';
import {
  createCheckoutOrder,
  fetchConsumerPublicConfig,
  deleteAllCloudReadings,
  exportConsumerAccountData,
  fetchOrderStatus,
  fetchUserOrdersAndLedger,
  logoutConsumerAccount,
  revokeAllConsumerSessions,
  simulateStagingWebhookPayment,
  updateConsumerPreferences,
  type ConsumerAuthState,
  type ConsumerOrder,
  type ConsumerPublicConfig,
  type ConsumerUsageEvent,
} from '../lib/commercialClient';
import { GoogleSignInButton } from './GoogleSignInButton';
import {
  formatDurationVi,
  formatVnd,
  PRODUCT_CATALOG,
  type ProductPackageSpec,
} from '../shared/productCatalog';
import type { UsageQuotaSnapshot } from '../shared/usageEconomy';
import { UsageDashboard } from './UsageDashboard';

export type LegalTopicId =
  | 'terms'
  | 'privacy'
  | 'payment'
  | 'refund'
  | 'contact'
  | 'limits';

const LEGAL_SECTIONS: Record<
  LegalTopicId,
  { title: string; updatedVi: string; paragraphs: string[] }
> = {
  terms: {
    title: 'Điều khoản sử dụng',
    updatedVi: 'Phiên bản 5.0 · Bản dự thảo chờ hoàn thiện thông tin pháp nhân trước khi thu tiền thật',
    paragraphs: [
      'THE ARCANA cung cấp trải nghiệm trải bài Tarot 3D và luận giải phản tư bằng công nghệ AI kết hợp tri thức biểu tượng Rider-Waite-Smith.',
      'Dịch vụ được cung cấp nhằm mục đích suy ngẫm, khám phá góc nhìn và giải trí lành mạnh — không thay thế tư vấn y khoa, tâm lý lâm sàng, pháp lý hay đầu tư tài chính.',
      'Đơn vị đo lường hạn mức AI nội bộ là Điểm sử dụng AI (AI Usage Points). Đây là đơn vị phân bổ tài nguyên xử lý dịch vụ trên THE ARCANA, không phải tiền tệ, không có giá trị quy đổi tiền mặt và không thể chuyển nhượng.',
      'Người dùng cam kết không sử dụng hệ thống cho hành vi xâm phạm quyền riêng tư, gây hại cho bản thân hoặc người khác, và không tự động hóa khai thác API ngoài phạm vi cho phép.',
      'Đơn vị vận hành: [Chờ chủ dự án điền tên pháp nhân/hộ kinh doanh, địa chỉ và mã số thuế hợp pháp trước khi kích hoạt thanh toán production].',
    ],
  },
  privacy: {
    title: 'Chính sách bảo mật & Quyền riêng tư',
    updatedVi: 'Tuân thủ nguyên tắc tối thiểu hóa dữ liệu cá nhân',
    paragraphs: [
      'Chế độ Offline và Phiên riêng tư chạy hoàn toàn trên trình duyệt thiết bị của bạn (0 kết nối inference API). Nhật ký cục bộ được lưu trong IndexedDB trên thiết bị và bạn có thể xóa toàn bộ bất kỳ lúc nào.',
      'Khi bạn chủ động chọn luận giải AI trực tuyến (bao gồm Welcome Reading xem trước miễn phí hoặc Hybrid AI sau đăng nhập), chỉ nội dung câu hỏi và các lá bài của phiên hiện tại được gửi qua máy chủ bảo mật tới nhà cung cấp AI đám mây. Hệ thống không lưu prompt thô trong production logs, không gửi nội dung tâm sự vào analytics và không mặc định dùng dữ liệu cá nhân của bạn để huấn luyện mô hình.',
      'Dữ liệu Welcome Reading của khách chưa đăng nhập được lưu tạm phía máy chủ với thời hạn tối đa 60 phút, gắn với cookie HttpOnly đã ký và chỉ lưu vào nhật ký khi bạn chủ động chọn lưu.',
      'Tính năng Memory V1 luôn ở chế độ mặc định TẮT (opt-in). Bạn có toàn quyền xem, chỉnh sửa, tắt, xuất bản sao JSON hoặc xóa toàn bộ dữ liệu cá nhân.',
    ],
  },
  payment: {
    title: 'Chính sách thanh toán',
    updatedVi: 'Đơn vị tiền tệ: VND · Thời hạn 30 ngày · Không tự động gia hạn',
    paragraphs: [
      'Các gói mở rộng quota AI (ARCANA MINI 19.000đ, ARCANA PLUS 39.000đ, ARCANA PREMIUM 69.000đ) có hiệu lực 30 ngày kể từ lúc kích hoạt, thanh toán một lần và KHÔNG tự động gia hạn. Khi hết hạn 30 ngày, tài khoản tự động trở về ARCANA FREE (150 điểm/5 giờ · 200 điểm/tuần).',
      'Với VietQR MB Bank, hãy chuyển đúng số tiền và nội dung trước khi mã hết hạn. Quản trị viên kích hoạt gói sau khi đối chiếu giao dịch thực nhận. Ảnh chụp và nút báo đã chuyển không tự kích hoạt gói.',
      'Khi nâng cấp lên gói cao hơn trong lúc gói hiện tại còn hiệu lực, giới hạn 5 giờ và giới hạn tuần tăng ngay theo gói mới, còn phần quota đã sử dụng trong chu kỳ hiện tại vẫn được giữ nguyên (không reset vô hạn quota). Hệ thống không bán chồng cùng một gói khi chưa hết hạn.',
      'Lưu ý trạng thái hiện tại: Khi hệ thống hiển thị nhãn Mock Staging (PAYMENT NOT VERIFIED), thanh toán tiền thật chưa được kích hoạt.',
    ],
  },
  refund: {
    title: 'Chính sách hoàn tiền & Hoàn điểm quota',
    updatedVi: 'Bảo vệ quyền lợi khi có sự cố kỹ thuật',
    paragraphs: [
      'Hoàn điểm tự động: Nếu một phiên luận giải AI gặp lỗi kết nối, quá thời gian chờ, lỗi kiểm định hoặc trả về lời giải bị cắt ngắn chưa hoàn chỉnh, hệ thống sẽ tự động hoàn lại toàn bộ điểm quota đã giữ trước cho phiên đó.',
      'Hoàn tiền giao dịch: Trường hợp đơn hàng đã trừ tiền nhưng không kích hoạt được gói do lỗi kỹ thuật từ hệ thống hoặc thanh toán trùng lặp cùng một đơn hàng, vui lòng liên hệ hỗ trợ kèm mã đơn hàng (orderCode) để đối soát và xử lý hoàn tiền trong 3–5 ngày làm việc.',
      'Gói 30 ngày đã kích hoạt và sử dụng hợp lệ sẽ không áp dụng hoàn tiền giữa kỳ. Mọi thay đổi giá/quota từ quản trị viên không tự ý cắt giảm quyền lợi của gói 30 ngày bạn đã thanh toán hợp lệ.',
    ],
  },
  contact: {
    title: 'Liên hệ & Hỗ trợ khách hàng',
    updatedVi: 'Kênh tiếp nhận đối soát & góp ý sản phẩm',
    paragraphs: [
      'Kênh hỗ trợ kỹ thuật và đối soát đơn hàng: [Chờ chủ dự án cập nhật email hỗ trợ chính thức và hotline chăm sóc khách hàng trước ngày phát hành công khai].',
      'Khi gửi yêu cầu đối soát giao dịch, vui lòng chỉ cung cấp mã đơn hàng (orderCode) và email đăng ký tài khoản — không gửi mật khẩu hay thông tin thẻ ngân hàng.',
      'Thời gian phản hồi dự kiến: trong vòng 24–48 giờ làm việc kể từ thời điểm triển khai vận hành chính thức.',
    ],
  },
  limits: {
    title: 'Giới hạn của Tarot & AI',
    updatedVi: 'Nguyên tắc AI có trách nhiệm',
    paragraphs: [
      'Tarot là một hệ thống biểu tượng gợi mở góc nhìn và phản tư cá nhân — KHÔNG phải công cụ tiên tri chắc chắn tương lai, đọc suy nghĩ bí mật của người khác hay xác nhận sự thật đời thực.',
      'THE ARCANA không đưa ra chẩn đoán y khoa, không khuyên ngừng thuốc, không thay thế chuyên gia tâm lý lâm sàng, không tư vấn pháp lý hoặc quyết định đầu tư tài chính nghiêm trọng.',
      'Trong tình huống khủng hoảng tâm lý, tự hại hoặc nguy cơ bạo lực, hệ thống luôn hiển thị thông tin hỗ trợ khẩn cấp hoàn toàn miễn phí mà không yêu cầu đăng nhập hay thanh toán.',
      'Các gói trả phí mở rộng hạn mức điểm sử dụng AI (5 giờ & tuần) cho người dùng cần phân tích dài hoặc thường xuyên — không bao giờ tuyên bố bản trả phí tiên đoán chính xác hơn bản miễn phí.',
    ],
  },
};

export function LegalPanel({
  initialTopic = 'limits',
}: {
  initialTopic?: LegalTopicId;
}) {
  const [topic, setTopic] = useState<LegalTopicId>(initialTopic);
  useEffect(() => {
    setTopic(initialTopic);
  }, [initialTopic]);

  const current = LEGAL_SECTIONS[topic];
  return (
    <div className="arcana-commercial-panel" data-testid="legal-panel">
      <div className="arcana-legal-tabs" role="tablist" aria-label="Tài liệu pháp lý">
        {(
          [
            ['terms', 'Điều khoản'],
            ['privacy', 'Bảo mật'],
            ['payment', 'Thanh toán'],
            ['refund', 'Hoàn tiền'],
            ['contact', 'Liên hệ'],
            ['limits', 'Giới hạn Tarot & AI'],
          ] as Array<[LegalTopicId, string]>
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={topic === id}
            className={topic === id ? 'gold' : ''}
            onClick={() => setTopic(id)}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="arcana-legal-body">
        <h3>{current.title}</h3>
        <small className="arcana-muted-note">{current.updatedVi}</small>
        {current.paragraphs.map((p, idx) => (
          <p key={idx}>{p}</p>
        ))}
      </div>
    </div>
  );
}

export function PricingPanel({
  publicConfig,
  auth,
  onRequireAuth,
  onQuotaUpdated,
  onNotify,
  onOpenLegal,
}: {
  publicConfig: ConsumerPublicConfig | null;
  auth: ConsumerAuthState;
  onRequireAuth: () => void;
  onQuotaUpdated: (quota: UsageQuotaSnapshot) => void;
  onNotify: (msg: string) => void;
  onOpenLegal: (topic: LegalTopicId) => void;
}) {
  const catalog: readonly ProductPackageSpec[] = publicConfig?.catalog?.length
    ? publicConfig.catalog
    : PRODUCT_CATALOG;

  const [busyPkg, setBusyPkg] = useState<string | null>(null);
  const [activeOrder, setActiveOrder] = useState<{
    order: ConsumerOrder;
    pkg: ProductPackageSpec;
    stagingNoticeVi?: string;
  } | null>(null);
  const [verifying, setVerifying] = useState(false);

  const [freshPayment,setPayment]=useState<ConsumerPublicConfig['payment']>();
  useEffect(()=>{let mounted=true;fetchConsumerPublicConfig().then(c=>{if(mounted)setPayment(c.payment);}).catch(()=>{});return ()=>{mounted=false;};},[]);
  const payment=freshPayment ?? publicConfig?.payment;
  const manual = payment?.provider === 'mb_manual' || !!payment?.manualMB;
  const mb = useMB(auth,manual && !!payment?.manualMB,onNotify,onQuotaUpdated);
  const currentPlanId = auth.quota?.planId ?? 'arcana_free';
  const currentPlanSpec = catalog.find((p) => p.id === currentPlanId);
  const currentRank = auth.quota?.isPaidActive && currentPlanSpec ? currentPlanSpec.tierRank : 0;

  async function handleSelectPackage(pkg: ProductPackageSpec) {
    if (!pkg.purchasable) {
      onNotify(
        'ARCANA FREE luôn miễn phí (150 điểm/5 giờ · 200 điểm/tuần + Tarot Offline không giới hạn).'
      );
      return;
    }
    if (!auth.authenticated || !auth.csrfToken) {
      onNotify('Vui lòng đăng nhập miễn phí để tạo đơn nâng cấp và gắn gói vào tài khoản.');
      onRequireAuth();
      return;
    }
    if(manual){if(!mb.data?.live){await mb.refresh();return;}await mb.act('orders',{plan:pkg.id});return;}
    if(!freshPayment){onNotify('Hãy tải lại trang để kiểm tra phương thức thanh toán.');return;}
    setBusyPkg(pkg.id);
    try {
      const res = await createCheckoutOrder(pkg.id, auth.csrfToken);
      setActiveOrder({
        order: res.order,
        pkg: res.package,
        stagingNoticeVi: res.stagingNoticeVi,
      });
      onNotify(`Đã tạo đơn #${res.order.orderCode} (${formatVnd(res.order.amountVnd)}).`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Không thể tạo đơn hàng lúc này.');
    } finally {
      setBusyPkg(null);
    }
  }

  async function handleRefreshStatus() {
    if (!activeOrder) return;
    setVerifying(true);
    try {
      const res = await fetchOrderStatus(activeOrder.order.orderCode);
      setActiveOrder((prev) => (prev ? { ...prev, order: res.order } : null));
      onQuotaUpdated(res.quota);
      if (res.order.status === 'PAID') {
        onNotify(
          `Đơn #${res.order.orderCode} đã thanh toán thành công! Đã kích hoạt ${res.quota.planName} (30 ngày).`
        );
      } else {
        onNotify(`Trạng thái đơn #${res.order.orderCode}: ${res.order.status}.`);
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Không thể kiểm tra trạng thái đơn.');
    } finally {
      setVerifying(false);
    }
  }

  async function handleSimulateStagingWebhook() {
    if (!activeOrder || !auth.csrfToken) return;
    setVerifying(true);
    try {
      const res = await simulateStagingWebhookPayment(activeOrder.order.orderCode, auth.csrfToken);
      setActiveOrder((prev) => (prev ? { ...prev, order: res.order } : null));
      onQuotaUpdated(res.quota);
      onNotify(
        `[Mock Staging] Webhook xác minh thành công — đã kích hoạt ${res.quota.planName} (${res.quota.fiveHour.limit}đ/5h · ${res.quota.weekly.limit}đ/tuần).`
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Không thể mô phỏng webhook.');
    } finally {
      setVerifying(false);
    }
  }

  if(manual && auth.authenticated && mb.active){
    return <div className="arcana-commercial-panel" data-testid="pricing-panel">
      <MBCheckout key={mb.active.code} m={mb}/>
      {mb.data?.admin&&<div className="mbbox"><DeskPanel auth={auth} notify={onNotify} m={mb}/></div>}
    </div>;
  }
  const lastMB=mb.data?.orders[0];
  return (
    <div className="arcana-commercial-panel" data-testid="pricing-panel">
      {manual&&lastMB&&['expired','rejected'].includes(lastMB.state)&&<div className="mbbox" role="status">
        <strong>{lastMB.state==='expired'?'Đơn đã hết hạn':'Chưa thể kích hoạt gói'} · {lastMB.code}</strong>
        <p>{lastMB.reason} Nếu đã chuyển, không chuyển lại. Xem đơn trong Tài khoản để đối soát.</p>
      </div>}
      <div className="arcana-commercial-banner">
        <Sparkles size={16} />
        <div>
          <strong>Quota thông minh theo độ dài thực tế · 30 ngày không tự gia hạn</strong>
          <p>
            Mọi tài khoản đều có gói FREE (150 điểm/5 giờ · 200 điểm/tuần) và Tarot Offline không
            giới hạn. Nâng cấp gói giúp tăng hạn mức 5 giờ &amp; tuần ngay lập tức (giữ nguyên phần
            điểm đã dùng trong chu kỳ hiện tại), hết 30 ngày tự về FREE — không tự thu phí.
          </p>
        </div>
      </div>

      {manual && <div className="arcana-staging-notice">{mb.error || (!payment?.manualMB ? 'Tạm ngừng nhận đơn.' : !auth.authenticated ? 'Đăng nhập để xem trạng thái thanh toán MB Bank.' : !mb.data ? 'Đang tải đơn…' : !mb.data.live ? 'Chưa mở nhận đơn MB Bank.' : mb.data.orders[0]?.state==='paid' ? 'Đã duyệt đơn '+mb.data.orders[0].code+' · Gói đã kích hoạt.' : 'MB Bank · Duyệt thủ công sau khi nhận tiền.')}</div>}
      {manual && mb.data?.admin && auth.authenticated && <div className="mbbox"><DeskPanel key={auth.user?.id} auth={auth} notify={onNotify} m={mb}/></div>}
      {manual && mb.error && <button type="button" onClick={()=>mb.refresh()}>Tải lại trạng thái MB</button>}
      {!manual && publicConfig?.payment && !publicConfig.payment.livePaymentEnabled && (
        <div className="arcana-staging-notice" role="note">
          <ShieldCheck size={16} />
          <span>{publicConfig.payment.noticeVi}</span>
        </div>
      )}

      {auth.authenticated && auth.quota && (
        <UsageDashboard quota={auth.quota} compact />
      )}

      {activeOrder ? (
        <div className="arcana-checkout-card" data-testid="checkout-order-card">
          <div className="arcana-checkout-head">
            <div>
              <span className="arcana-eyebrow">
                {activeOrder.order.status === 'PAID'
                  ? 'BIÊN NHẬN THANH TOÁN'
                  : 'THANH TOÁN VIETQR · PAYOS'}
              </span>
              <h3>
                {activeOrder.pkg.name} · {formatVnd(activeOrder.order.amountVnd)}
              </h3>
            </div>
            <span className={`arcana-order-pill status-${activeOrder.order.status.toLowerCase()}`}>
              {activeOrder.order.status === 'PAID' ? 'ĐÃ THANH TOÁN' : activeOrder.order.status}
            </span>
          </div>

          <div className="arcana-checkout-details">
            <div>
              <span>Mã đơn hàng</span>
              <strong>#{activeOrder.order.orderCode}</strong>
            </div>
            <div>
              <span>Thời hạn</span>
              <strong>{formatDurationVi(activeOrder.pkg.durationDays)}</strong>
            </div>
            <div>
              <span>Giới hạn mới</span>
              <strong>
                {activeOrder.pkg.fiveHourLimit.toLocaleString('vi-VN')}đ/5h ·{' '}
                {activeOrder.pkg.weeklyLimit.toLocaleString('vi-VN')}đ/tuần
              </strong>
            </div>
            <div>
              <span>Hết hạn mã QR</span>
              <strong>{new Date(activeOrder.order.expiresAt).toLocaleTimeString('vi-VN')}</strong>
            </div>
          </div>

          {activeOrder.order.status === 'PENDING' && (
            <div className="arcana-qr-box">
              <QrCode size={40} />
              <p>
                Quét mã VietQR trên ứng dụng ngân hàng để thanh toán đúng số tiền{' '}
                <strong>{formatVnd(activeOrder.order.amountVnd)}</strong>. Gói 30 ngày chỉ kích hoạt
                khi máy chủ xác minh chữ ký webhook hợp lệ từ payOS.
              </p>
              {activeOrder.order.qrCode && (
                <code className="arcana-qr-payload">{activeOrder.order.qrCode}</code>
              )}
              {activeOrder.stagingNoticeVi && (
                <small className="arcana-muted-note">{activeOrder.stagingNoticeVi}</small>
              )}
            </div>
          )}

          {activeOrder.order.status === 'PAID' && (
            <div className="arcana-receipt-ok">
              <CheckCircle2 size={18} />
              <span>
                Biên nhận đã xác minh qua webhook ({activeOrder.order.providerTxId}). Đã kích hoạt{' '}
                <strong>{activeOrder.pkg.name}</strong> (30 ngày, không tự gia hạn).
              </span>
            </div>
          )}

          <div className="arcana-checkout-actions">
            {activeOrder.order.status === 'PENDING' && (
              <>
                {activeOrder.order.checkoutUrl && activeOrder.order.provider === 'payos_live' && (
                  <a
                    href={activeOrder.order.checkoutUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="gold"
                  >
                    Mở trang thanh toán payOS <ExternalLink size={14} />
                  </a>
                )}
                <button type="button" onClick={handleRefreshStatus} disabled={verifying}>
                  <Clock size={14} /> Kiểm tra trạng thái đơn
                </button>
                {activeOrder.order.provider === 'payos_mock_staging' && (
                  <button
                    type="button"
                    className="gold"
                    onClick={handleSimulateStagingWebhook}
                    disabled={verifying}
                    data-testid="simulate-staging-webhook-btn"
                  >
                    Mô phỏng xác nhận Webhook (Staging)
                  </button>
                )}
              </>
            )}
            <button type="button" onClick={() => setActiveOrder(null)}>
              Quay lại bảng giá
            </button>
          </div>
        </div>
      ) : (
        <div className="arcana-pricing-grid">
          {catalog.map((pkg) => {
            const isCurrent = auth.authenticated && currentPlanId === pkg.id;
            const isBlockedByHigher =
              auth.authenticated && pkg.purchasable && currentRank >= pkg.tierRank && currentRank > 0;
            return (
              <div
                key={pkg.id}
                className={`arcana-tier-card ${pkg.recommended ? 'is-recommended' : ''}`}
                data-testid={`tier-${pkg.id}`}
              >
                <div className="arcana-tier-top">
                  <div>
                    <h3>{pkg.name}</h3>
                    <small>{pkg.taglineVi}</small>
                  </div>
                  {pkg.recommended && <span className="arcana-rec-pill">Tối ưu giá trị</span>}
                </div>

                <div className="arcana-tier-price">
                  <strong>{formatVnd(pkg.priceVnd)}</strong>
                  <span>{formatDurationVi(pkg.durationDays)}</span>
                </div>

                <div className="arcana-tier-quota-pills">
                  <span>5 giờ: {pkg.fiveHourLimit.toLocaleString('vi-VN')} điểm</span>
                  <span>Tuần: {pkg.weeklyLimit.toLocaleString('vi-VN')} điểm</span>
                </div>

                <ul className="arcana-tier-features">
                  {pkg.featuresVi.map((f, idx) => (
                    <li key={idx}>
                      <Check size={14} />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>

                <p className="arcana-muted-note">{pkg.honestDisclosureVi}</p>
                <p className="arcana-muted-note">
                  <strong>Hoàn tiền:</strong> {pkg.refundPolicyShortVi}
                </p>

                <button
                  type="button"
                  className={pkg.recommended ? 'gold' : ''}
                  disabled={!publicConfig || (manual && (mb.busy || (auth.authenticated && !mb.data?.live))) || busyPkg === pkg.id || isCurrent || isBlockedByHigher}
                  onClick={() => handleSelectPackage(pkg)}
                >
                  {manual && auth.authenticated && pkg.purchasable && !isCurrent && !mb.data?.live
                    ? mb.error ? 'Chưa tải được trạng thái' : !payment?.manualMB ? 'Tạm ngừng nhận đơn' : !mb.data ? 'Đang kiểm tra…' : 'Chưa mở nhận đơn'
                    : isCurrent
                    ? 'Đang sử dụng'
                    : isBlockedByHigher
                      ? 'Đã ở gói cao hơn'
                      : !pkg.purchasable
                        ? 'Luôn miễn phí'
                        : busyPkg === pkg.id
                          ? 'Đang tạo đơn VietQR…'
                          : currentRank > 0
                            ? `Nâng cấp lên ${pkg.name}`
                            : `Chọn ${pkg.name}`}
                </button>
              </div>
            );
          })}
        </div>
      )}

      <div className="arcana-legal-strip">
        <button type="button" onClick={() => onOpenLegal('payment')}>
          Chính sách thanh toán
        </button>
        <button type="button" onClick={() => onOpenLegal('refund')}>
          Chính sách hoàn tiền
        </button>
        <button type="button" onClick={() => onOpenLegal('limits')}>
          Giới hạn Tarot &amp; AI
        </button>
      </div>
    </div>
  );
}

export function AccountPanel({
  auth,
  publicConfig,
  onAuthChange,
  onOpenPricing,
  onOpenAdminLab,
  onNotify,
  onOpenLegal,
}: {
  auth: ConsumerAuthState;
  publicConfig?: ConsumerPublicConfig | null;
  onAuthChange: (next: ConsumerAuthState) => void;
  onOpenPricing: () => void;
  onOpenAdminLab?: () => void;
  onNotify: (msg: string) => void;
  onOpenLegal: (topic: LegalTopicId) => void;
}) {
  const [busyRevokeAll, setBusyRevokeAll] = useState(false);
  const [orders, setOrders] = useState<ConsumerOrder[]>([]);
  const [usageEvents, setUsageEvents] = useState<ConsumerUsageEvent[]>([]);

  useEffect(() => {
    if (!auth.authenticated) {
      setOrders([]);
      setUsageEvents([]);
      return;
    }
    fetchUserOrdersAndLedger()
      .then((res) => {
        setOrders(res.orders);
        setUsageEvents(res.usageEvents);
        onAuthChange({ ...auth, quota: res.quota });
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auth.authenticated]);

  async function handleToggleMemory(nextVal: boolean) {
    if (!auth.csrfToken || !auth.user) return;
    try {
      const res = await updateConsumerPreferences({ memoryOptIn: nextVal }, auth.csrfToken);
      onAuthChange({ ...auth, user: res.user });
      onNotify(
        nextVal
          ? 'Đã bật Memory V1 (opt-in). Bạn có thể xem, xuất hoặc xóa bất kỳ lúc nào.'
          : 'Đã tắt Memory V1.'
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Không thể cập nhật tùy chọn.');
    }
  }

  async function handleExportData() {
    try {
      const payload = await exportConsumerAccountData();
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `the-arcana-data-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      onNotify('Đã xuất toàn bộ dữ liệu tài khoản dưới dạng JSON.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Không thể xuất dữ liệu.');
    }
  }

  async function handleClearCloudJournal() {
    if (!auth.csrfToken) return;
    try {
      const res = await deleteAllCloudReadings(auth.csrfToken);
      onNotify(`Đã xóa ${res.removedCount} phiên lưu trên máy chủ.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Không thể xóa nhật ký máy chủ.');
    }
  }

  async function handleLogout() {
    await logoutConsumerAccount(auth.csrfToken).catch(() => {});
    onAuthChange({
      authenticated: false,
      user: null,
      csrfToken: null,
      quota: null,
      isAdmin: false,
    });
    onNotify('Đã đăng xuất an toàn khỏi thiết bị này.');
  }

  async function handleRevokeAllDevices() {
    if (!auth.csrfToken) return;
    setBusyRevokeAll(true);
    try {
      const res = await revokeAllConsumerSessions(auth.csrfToken);
      onAuthChange({
        authenticated: false,
        user: null,
        csrfToken: null,
        quota: null,
        isAdmin: false,
      });
      onNotify(`Đã thu hồi toàn bộ ${res.revokedCount} phiên đăng nhập trên mọi thiết bị.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Không thể thu hồi phiên đăng nhập.');
    } finally {
      setBusyRevokeAll(false);
    }
  }

  if (!auth.authenticated || !auth.user) {
    return (
      <div className="arcana-commercial-panel arcana-onetap-inline" data-testid="account-auth-panel">
        <div className="arcana-onetap-brand">
          <div className="arcana-onetap-emblem" aria-hidden="true">
            <MoonStar size={22} strokeWidth={1.6} />
          </div>
          <span className="arcana-onetap-brand-name">THE ARCANA</span>
        </div>

        <p className="arcana-onetap-sub">
          Đăng nhập một chạm bằng Google để nhận miễn phí <strong>150 điểm AI / 5 giờ</strong> và{' '}
          <strong>200 điểm / tuần</strong>, mở khóa trải bài và đồng bộ trên mọi thiết bị.
        </p>

        <GoogleSignInButton
          publicConfig={publicConfig ?? null}
          enableOneTap
          label="Tiếp tục với Google"
          onAuthenticated={(next) => {
            onAuthChange(next);
            onNotify(
              next.isNewUser
                ? 'Chào mừng đến với THE ARCANA — gói FREE miễn phí đã sẵn sàng.'
                : `Chào mừng ${next.user?.displayName || 'bạn'} quay lại.`
            );
          }}
          onError={(msg) => onNotify(msg)}
        />

        <p className="arcana-onetap-assurance">
          Không cần mật khẩu. Không cần xác minh email với ARCANA. Không cần thanh toán.
        </p>

        <div className="arcana-legal-strip">
          <button type="button" onClick={() => onOpenLegal('privacy')}>
            Chính sách bảo mật
          </button>
          <button type="button" onClick={() => onOpenLegal('terms')}>
            Điều khoản sử dụng
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="arcana-commercial-panel" data-testid="account-profile-panel">
      <div className="arcana-profile-card">
        <div className="arcana-profile-identity">
          {auth.user.avatarUrl ? (
            <img
              className="arcana-profile-avatar"
              src={auth.user.avatarUrl}
              alt={auth.user.displayName}
              referrerPolicy="no-referrer"
            />
          ) : (
            <div className="arcana-profile-avatar-fallback" aria-hidden="true">
              <User size={18} />
            </div>
          )}
          <div>
            <strong>{auth.user.displayName}</strong>
            <small>
              {auth.user.email}
              {auth.user.authProvider === 'google' ? ' · Google' : ''}
            </small>
          </div>
        </div>
        <button type="button" className="gold" onClick={onOpenPricing}>
          <CreditCard size={14} /> Nâng cấp gói
        </button>
      </div>

      {/* AI-Service Style Usage Dashboard (§12) */}
      {auth.quota && (
        <UsageDashboard
          quota={auth.quota}
          usageEvents={usageEvents}
          onOpenPricing={onOpenPricing}
        />
      )}

      <div className="arcana-checkout-actions">
        <button type="button" onClick={handleExportData}>
          <Download size={14} /> Xuất dữ liệu JSON
        </button>
        <button type="button" onClick={handleLogout}>
          <LogOut size={14} /> Đăng xuất
        </button>
        <button
          type="button"
          onClick={handleRevokeAllDevices}
          disabled={busyRevokeAll}
          data-testid="revoke-all-sessions-btn"
        >
          <ShieldOff size={14} />{' '}
          {busyRevokeAll ? 'Đang thu hồi…' : 'Đăng xuất mọi thiết bị'}
        </button>
      </div>

      <div className="arcana-privacy-box">
        <h4>Quyền riêng tư &amp; Memory V1</h4>
        <label className="arcana-toggle-row">
          <span>Cho phép Memory V1 ghi nhớ ngữ cảnh cục bộ (mặc định tắt)</span>
          <input
            type="checkbox"
            checked={auth.user.memoryOptIn}
            onChange={(e) => handleToggleMemory(e.target.checked)}
          />
        </label>
        <small className="arcana-muted-note">
          Hệ thống không lấy dữ liệu cá nhân của bạn để huấn luyện AI mặc định và không gửi toàn bộ
          Memory V1 sang máy chủ ngoài.
        </small>
        <button type="button" onClick={handleClearCloudJournal}>
          <Trash2 size={14} /> Xóa nhật ký đã lưu trên máy chủ
        </button>
      </div>

      {publicConfig?.payment?.manualMB && auth.authenticated && <MBHistory key={auth.user?.id} auth={auth} notify={onNotify}/>}
      {orders.length > 0 && (
        <div className="arcana-history-block">
          <h4>Lịch sử đơn hàng</h4>
          {orders.slice(0, 6).map((o) => (
            <div key={o.orderCode} className="arcana-history-row">
              <span>
                #{o.orderCode} · {o.packageId.replace('arcana_', '').toUpperCase()} (
                {formatVnd(o.amountVnd)} · {o.durationDays ?? 30} ngày)
              </span>
              <strong>{o.status}</strong>
            </div>
          ))}
        </div>
      )}

      {/* Strictly Server-Verified Admin ONLY (§21, §28) */}
      {auth.isAdmin && onOpenAdminLab && (
        <div className="arcana-privacy-box">
          <h4>Khu vực Quản trị &amp; Kinh tế AI (Admin Only)</h4>
          <button type="button" onClick={onOpenAdminLab}>
            <FlaskConical size={14} /> Mở Admin Lab &amp; Revenue Control
          </button>
        </div>
      )}

      <div className="arcana-legal-strip">
        <button type="button" onClick={() => onOpenLegal('privacy')}>
          Chính sách bảo mật
        </button>
        <button type="button" onClick={() => onOpenLegal('refund')}>
          Chính sách hoàn tiền
        </button>
        <button type="button" onClick={() => onOpenLegal('contact')}>
          Liên hệ hỗ trợ
        </button>
      </div>
    </div>
  );
}
