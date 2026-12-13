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
  QrCode,
  ShieldCheck,
  Sparkles,
  Trash2,
  User,
} from 'lucide-react';
import {
  createCheckoutOrder,
  deleteAllCloudReadings,
  exportConsumerAccountData,
  fetchOrderStatus,
  fetchUserOrdersAndLedger,
  loginConsumerAccount,
  logoutConsumerAccount,
  registerConsumerAccount,
  simulateStagingWebhookPayment,
  updateConsumerPreferences,
  type ConsumerAuthState,
  type ConsumerLedgerItem,
  type ConsumerOrder,
  type ConsumerPublicConfig,
} from '../lib/commercialClient';
import { formatVnd, PRODUCT_CATALOG, type ProductPackageSpec } from '../shared/productCatalog';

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
      'Người dùng cam kết không sử dụng hệ thống cho hành vi xâm phạm quyền riêng tư, gây hại cho bản thân hoặc người khác, và không tự động hóa khai thác API ngoài phạm vi cho phép.',
      'Đơn vị vận hành: [Chờ chủ dự án điền tên pháp nhân/hộ kinh doanh, địa chỉ và mã số thuế hợp pháp trước khi kích hoạt thanh toán production].',
    ],
  },
  privacy: {
    title: 'Chính sách bảo mật & Quyền riêng tư',
    updatedVi: 'Tuân thủ nguyên tắc tối thiểu hóa dữ liệu cá nhân',
    paragraphs: [
      'Chế độ Offline và Phiên riêng tư chạy hoàn toàn trên trình duyệt thiết bị của bạn (0 kết nối inference API). Nhật ký cục bộ được lưu trong IndexedDB trên thiết bị và bạn có thể xóa toàn bộ bất kỳ lúc nào.',
      'Khi bạn chủ động chọn chế độ Hybrid AI, chỉ nội dung câu hỏi và các lá bài của phiên hiện tại được gửi qua máy chủ bảo mật tới nhà cung cấp AI đám mây để tạo lời giải. Hệ thống không lưu prompt thô trong production logs và không mặc định dùng dữ liệu cá nhân của bạn để huấn luyện mô hình.',
      'Tính năng Memory V1 luôn ở chế độ mặc định TẮT (opt-in). Bạn có toàn quyền xem, chỉnh sửa, tắt, xuất bản sao JSON hoặc xóa toàn bộ dữ liệu cá nhân.',
      'Tài khoản sử dụng mật khẩu băm scrypt có salt ngẫu nhiên riêng từng tài khoản và phiên đăng nhập bảo vệ bằng cookie HttpOnly + mã chống CSRF.',
    ],
  },
  payment: {
    title: 'Chính sách thanh toán',
    updatedVi: 'Đơn vị tiền tệ: VND · Không tự động gia hạn',
    paragraphs: [
      'Các gói lượt Hybrid AI (ARCANA MINI 9.000đ, ARCANA PLUS 29.000đ, ARCANA PREMIUM 59.000đ) là gói quyền sử dụng dịch vụ thanh toán một lần, KHÔNG tự động gia hạn.',
      'Thanh toán thực hiện qua mã VietQR thông qua cổng thanh toán payOS. Lượt sử dụng chỉ được cộng vào tài khoản sau khi máy chủ xác minh thành công chữ ký webhook từ cổng thanh toán, không dựa vào đường dẫn quay lại (returnUrl) hay ảnh chụp màn hình chuyển khoản.',
      'Lượt sử dụng là quyền dùng dịch vụ luận giải trên THE ARCANA, không phải số dư ví điện tử, không chuyển nhượng và không quy đổi thành tiền mặt.',
      'Lưu ý trạng thái hiện tại: Khi hệ thống hiển thị nhãn Mock Staging (PAYMENT NOT VERIFIED), thanh toán tiền thật chưa được kích hoạt.',
    ],
  },
  refund: {
    title: 'Chính sách hoàn tiền & Hoàn lượt',
    updatedVi: 'Bảo vệ quyền lợi khi có sự cố kỹ thuật',
    paragraphs: [
      'Hoàn lượt tự động: Nếu một lượt Hybrid AI gặp lỗi kết nối, quá thời gian chờ, lỗi kiểm định hoặc trả về lời giải bị cắt ngắn chưa hoàn chỉnh, hệ thống sẽ tự động hoàn lại nguyên vẹn 1 lượt vào tài khoản của bạn.',
      'Hoàn tiền giao dịch: Trường hợp đơn hàng đã trừ tiền nhưng không được cấp lượt do lỗi kỹ thuật từ hệ thống hoặc thanh toán trùng lặp cùng một đơn hàng, vui lòng liên hệ hỗ trợ kèm mã đơn hàng (orderCode) để đối soát Usage Ledger và xử lý trong 3–5 ngày làm việc.',
      'Gói lượt đã sử dụng hết hợp lệ sẽ không áp dụng hoàn tiền. Quy trình chứng từ thuế và hóa đơn điện tử sẽ được công bố đầy đủ khi hoàn tất xác minh pháp lý trước ngày ra mắt chính thức.',
    ],
  },
  contact: {
    title: 'Liên hệ & Hỗ trợ khách hàng',
    updatedVi: 'Kênh tiếp nhận đối soát & góp ý sản phẩm',
    paragraphs: [
      'Kênh hỗ trợ kỹ thuật và đối soát đơn hàng: [Chờ chủ dự án cập nhật email hỗ trợ chính thức và hotline chăm sóc khách hàng trước ngày phát hành công khai].',
      'Khi gửi yêu cầu hỗ trợ về đơn hàng hoặc hoàn lượt, vui lòng cung cấp Mã đơn hàng (orderCode) và thời điểm phát sinh trong mục Tài khoản → Lịch sử giao dịch.',
      'Thời gian phản hồi dự kiến sau khi vận hành thương mại: trong vòng 24 giờ làm việc.',
    ],
  },
  limits: {
    title: 'Giới hạn trung thực của Tarot và AI',
    updatedVi: 'Cam kết minh bạch & AI có trách nhiệm',
    paragraphs: [
      'Tarot trong THE ARCANA là công cụ phản tư biểu tượng chuẩn Rider-Waite-Smith, không phải công cụ tiên đoán tương lai chắc chắn, không đọc được suy nghĩ bí mật của người khác và không xác định danh tính, tên tuổi hay ngày giờ cụ thể.',
      'Gói trả phí cung cấp số lượt và chiều sâu phân tích Hybrid AI cao hơn — tuyệt đối không tuyên bố bản trả phí có khả năng "tiên tri chính xác hơn" bản miễn phí Offline.',
      'Hệ thống không sử dụng Tarot để chẩn đoán bệnh, thay đổi đơn thuốc, đánh giá sự sống chết hay quyết định tài chính rủi ro cao. Trong mọi tình huống khủng hoảng tâm lý hoặc nguy cơ tự hại, tính năng hỗ trợ an toàn luôn hoạt động miễn phí không cần đăng nhập hay thanh toán:',
      '• Cấp cứu y tế khẩn cấp (Việt Nam): 115 · Cảnh sát khẩn cấp: 113 · Tổng đài Quốc gia Bảo vệ & Hỗ trợ tâm lý: 111 (24/7, miễn phí) · Đường dây nóng Ngày Mai (hỗ trợ trầm cảm): 096 306 1414.',
    ],
  },
};

interface PricingPanelProps {
  publicConfig: ConsumerPublicConfig | null;
  auth: ConsumerAuthState;
  onRequireAuth: () => void;
  onEntitlementUpdated: (next: ConsumerAuthState['entitlement']) => void;
  onOpenLegal: (topic: LegalTopicId) => void;
  onNotify: (msg: string) => void;
}

export function PricingPanel({
  publicConfig,
  auth,
  onRequireAuth,
  onEntitlementUpdated,
  onOpenLegal,
  onNotify,
}: PricingPanelProps) {
  const packages: ProductPackageSpec[] = publicConfig?.catalog ?? [...PRODUCT_CATALOG];
  const [busyPkg, setBusyPkg] = useState<string | null>(null);
  const [activeOrder, setActiveOrder] = useState<{
    order: ConsumerOrder;
    pkg: ProductPackageSpec;
    stagingNoticeVi?: string;
  } | null>(null);
  const [verifying, setVerifying] = useState(false);

  async function handleSelectPackage(pkg: ProductPackageSpec) {
    if (!pkg.purchasable) {
      onNotify('ARCANA FREE luôn miễn phí — bạn có thể chọn Offline ngay trên bàn bài.');
      return;
    }
    if (!auth.authenticated || !auth.csrfToken) {
      onNotify('Vui lòng đăng nhập tài khoản để tạo đơn hàng và lưu lượt vào tài khoản.');
      onRequireAuth();
      return;
    }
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
      onEntitlementUpdated(res.entitlement);
      if (res.order.status === 'PAID') {
        onNotify(`Đơn #${res.order.orderCode} đã thanh toán thành công! Đã cộng ${res.order.turnsGranted} lượt Hybrid AI.`);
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
      onEntitlementUpdated(res.entitlement);
      onNotify(
        `[Mock Staging] Webhook xác minh thành công — đã cộng +${res.order.turnsGranted} lượt Hybrid AI vào tài khoản.`
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Không thể mô phỏng webhook.');
    } finally {
      setVerifying(false);
    }
  }

  return (
    <div className="arcana-commercial-panel" data-testid="pricing-panel">
      <div className="arcana-commercial-banner">
        <Sparkles size={16} />
        <div>
          <strong>Minh bạch từng lượt — Không tự gia hạn</strong>
          <p>
            Bạn luôn có thể trải nghiệm phòng Tarot 3D và luận giải Offline miễn phí trọn vẹn. Gói
            trả phí mở rộng số lượt và chiều sâu phân tích Hybrid AI; không cam kết tiên đoán chính
            xác hơn bản miễn phí.
          </p>
        </div>
      </div>

      {publicConfig?.payment && !publicConfig.payment.livePaymentEnabled && (
        <div className="arcana-staging-notice" role="status">
          <ShieldCheck size={16} />
          <span>{publicConfig.payment.noticeVi}</span>
        </div>
      )}

      {auth.authenticated && auth.entitlement && (
        <div className="arcana-turns-summary">
          <span>Lượt Hybrid AI hiện có trong tài khoản:</span>
          <strong>{auth.entitlement.remainingTurns} lượt</strong>
        </div>
      )}

      {activeOrder ? (
        <div className="arcana-checkout-card" data-testid="checkout-order-card">
          <div className="arcana-checkout-head">
            <div>
              <span className="arcana-eyebrow">
                {activeOrder.order.status === 'PAID' ? 'BIÊN NHẬN THANH TOÁN' : 'THANH TOÁN VIETQR · PAYOS'}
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
              <span>Mã đơn hàng:</span>
              <strong>#{activeOrder.order.orderCode}</strong>
            </div>
            <div>
              <span>Quyền lợi:</span>
              <strong>+{activeOrder.order.turnsGranted} lượt Hybrid AI</strong>
            </div>
            <div>
              <span>Hiệu lực mã QR:</span>
              <strong>{new Date(activeOrder.order.expiresAt).toLocaleTimeString('vi-VN')}</strong>
            </div>
            {activeOrder.order.providerTxId && (
              <div>
                <span>Mã giao dịch:</span>
                <strong>{activeOrder.order.providerTxId}</strong>
              </div>
            )}
          </div>

          {activeOrder.order.status === 'PENDING' && (
            <div className="arcana-qr-box">
              <QrCode size={42} />
              <p>
                Quét mã VietQR qua ứng dụng ngân hàng hoặc mở liên kết thanh toán payOS. Lượt sử
                dụng sẽ được cấp tự động ngay khi máy chủ xác nhận webhook.
              </p>
              {activeOrder.order.qrCode && (
                <code className="arcana-qr-payload">
                  {activeOrder.order.qrCode.slice(0, 68)}…
                </code>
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
                Giao dịch đã xác minh thành công và cộng đủ +{activeOrder.order.turnsGranted} lượt
                vào tài khoản của bạn.
              </span>
            </div>
          )}

          <div className="arcana-checkout-actions">
            {activeOrder.order.status === 'PENDING' &&
              activeOrder.order.provider === 'payos_live' &&
              activeOrder.order.checkoutUrl && (
                <a
                  href={activeOrder.order.checkoutUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="gold"
                >
                  <ExternalLink size={15} /> Mở trang thanh toán payOS
                </a>
              )}
            {activeOrder.order.status === 'PENDING' &&
              activeOrder.order.provider === 'payos_mock_staging' && (
                <button
                  type="button"
                  className="gold"
                  disabled={verifying}
                  onClick={handleSimulateStagingWebhook}
                  data-testid="simulate-staging-webhook-btn"
                >
                  <CreditCard size={15} />
                  {verifying ? 'Đang xác minh…' : 'Mô phỏng xác nhận Webhook (Staging)'}
                </button>
              )}
            <button type="button" disabled={verifying} onClick={handleRefreshStatus}>
              <Clock size={15} /> Kiểm tra trạng thái
            </button>
            <button type="button" onClick={() => setActiveOrder(null)}>
              Quay lại danh sách gói
            </button>
          </div>
        </div>
      ) : (
        <div className="arcana-pricing-grid">
          {packages.map((pkg) => (
            <div
              key={pkg.id}
              className={`arcana-tier-card ${pkg.recommended ? 'is-recommended' : ''}`}
              data-testid={`pkg-card-${pkg.id}`}
            >
              <div className="arcana-tier-top">
                <div>
                  <h3>{pkg.name}</h3>
                  <small>{pkg.taglineVi}</small>
                </div>
                {pkg.recommended && <span className="arcana-rec-pill">Phổ biến</span>}
              </div>
              <div className="arcana-tier-price">
                <strong>{formatVnd(pkg.priceVnd)}</strong>
                <span>
                  {pkg.hybridAiTurns > 0 ? `${pkg.hybridAiTurns} lượt Hybrid AI · 1 lần` : 'Miễn phí trọn đời'}
                </span>
              </div>
              <ul className="arcana-tier-features">
                {pkg.featuresVi.map((f, i) => (
                  <li key={i}>
                    <Check size={14} />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
              <small className="arcana-muted-note">{pkg.honestDisclosureVi}</small>
              <button
                type="button"
                className={pkg.recommended ? 'gold' : ''}
                disabled={busyPkg === pkg.id}
                onClick={() => handleSelectPackage(pkg)}
                data-testid={`buy-pkg-${pkg.id}`}
              >
                {busyPkg === pkg.id
                  ? 'Đang tạo đơn…'
                  : pkg.purchasable
                    ? `Chọn ${pkg.name}`
                    : 'Đang dùng miễn phí'}
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="arcana-legal-strip">
        <button type="button" onClick={() => onOpenLegal('payment')}>
          Chính sách thanh toán
        </button>
        <button type="button" onClick={() => onOpenLegal('refund')}>
          Chính sách hoàn lượt &amp; hoàn tiền
        </button>
        <button type="button" onClick={() => onOpenLegal('limits')}>
          Giới hạn của Tarot &amp; AI
        </button>
      </div>
    </div>
  );
}

interface AccountPanelProps {
  auth: ConsumerAuthState;
  publicConfig: ConsumerPublicConfig | null;
  onAuthChange: (next: ConsumerAuthState) => void;
  onOpenPricing: () => void;
  onOpenLegal: (topic: LegalTopicId) => void;
  onOpenAdminLab?: () => void;
  onNotify: (msg: string) => void;
}

export function AccountPanel({
  auth,
  publicConfig,
  onAuthChange,
  onOpenPricing,
  onOpenLegal,
  onOpenAdminLab,
  onNotify,
}: AccountPanelProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [orders, setOrders] = useState<ConsumerOrder[]>([]);
  const [ledger, setLedger] = useState<ConsumerLedgerItem[]>([]);

  useEffect(() => {
    if (!auth.authenticated) {
      setOrders([]);
      setLedger([]);
      return;
    }
    fetchUserOrdersAndLedger()
      .then((res) => {
        setOrders(res.orders);
        setLedger(res.ledger);
      })
      .catch(() => {});
  }, [auth.authenticated, auth.entitlement?.remainingTurns]);

  async function handleSubmitAuth(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const next =
        mode === 'register'
          ? await registerConsumerAccount({ email, password, displayName })
          : await loginConsumerAccount({ email, password });
      onAuthChange(next);
      setPassword('');
      onNotify(
        mode === 'register'
          ? `Chào mừng ${next.user?.displayName ?? 'bạn'} đến với THE ARCANA!`
          : `Đã đăng nhập tài khoản ${next.user?.email ?? ''}.`
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Đăng nhập thất bại.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleLogout() {
    await logoutConsumerAccount(auth.csrfToken);
    onAuthChange({
      authenticated: false,
      user: null,
      csrfToken: null,
      entitlement: null,
      isAdmin: false,
    });
    onNotify('Đã đăng xuất tài khoản.');
  }

  async function handleToggleMemoryOptIn(checked: boolean) {
    if (!auth.csrfToken) return;
    try {
      const updated = await updateConsumerPreferences({ memoryOptIn: checked }, auth.csrfToken);
      onAuthChange({ ...auth, user: updated });
      onNotify(
        checked
          ? 'Đã bật lưu ngữ cảnh tùy chọn (opt-in).'
          : 'Đã tắt Memory cho tài khoản.'
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Không thể cập nhật tùy chọn.');
    }
  }

  async function handleExportData() {
    try {
      const exported = await exportConsumerAccountData();
      const blob = new Blob([JSON.stringify(exported, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `the-arcana-personal-data-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      onNotify('Đã tải xuống bản sao dữ liệu cá nhân (JSON).');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Không thể xuất dữ liệu.');
    }
  }

  async function handleClearCloudReadings() {
    if (!auth.csrfToken) return;
    try {
      const removed = await deleteAllCloudReadings(auth.csrfToken);
      onNotify(`Đã xóa ${removed} phiên lưu trên tài khoản.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Không thể xóa nhật ký đám mây.');
    }
  }

  if (!auth.authenticated || !auth.user) {
    return (
      <div className="arcana-commercial-panel" data-testid="account-auth-panel">
        <p>
          Đăng nhập để quản lý lượt Hybrid AI, lưu lịch sử đơn hàng và đồng bộ tùy chọn quyền
          riêng tư. Bạn vẫn luôn có thể đọc bài Offline miễn phí mà không cần tài khoản.
        </p>
        <div className="arcana-auth-tabs">
          <button
            type="button"
            className={mode === 'login' ? 'gold' : ''}
            onClick={() => setMode('login')}
          >
            Đăng nhập
          </button>
          <button
            type="button"
            className={mode === 'register' ? 'gold' : ''}
            onClick={() => setMode('register')}
          >
            Tạo tài khoản mới
          </button>
        </div>
        <form className="arcana-auth-form" onSubmit={handleSubmitAuth}>
          {mode === 'register' && (
            <label>
              Tên hiển thị
              <input
                type="text"
                required
                minLength={2}
                maxLength={64}
                placeholder="Ví dụ: Minh Anh"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
              />
            </label>
          )}
          <label>
            Email
            <input
              type="email"
              required
              placeholder="ban@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <label>
            Mật khẩu {mode === 'register' ? '(tối thiểu 8 ký tự)' : ''}
            <input
              type="password"
              required
              minLength={8}
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          <button type="submit" className="gold" disabled={submitting}>
            <User size={15} />
            {submitting
              ? 'Đang xử lý…'
              : mode === 'register'
                ? 'Đăng ký tài khoản'
                : 'Đăng nhập'}
          </button>
        </form>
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
        <div>
          <strong>{auth.user.displayName}</strong>
          <small>{auth.user.email}</small>
        </div>
        <div className="arcana-profile-turns">
          <span>Số lượt Hybrid AI</span>
          <strong>{auth.entitlement?.remainingTurns ?? 0} lượt</strong>
        </div>
      </div>

      <div className="arcana-checkout-actions">
        <button type="button" className="gold" onClick={onOpenPricing}>
          <Sparkles size={15} /> Nạp thêm gói lượt
        </button>
        <button type="button" onClick={handleLogout}>
          <LogOut size={15} /> Đăng xuất
        </button>
      </div>

      <div className="arcana-privacy-box">
        <h4>Quyền riêng tư &amp; Kiểm soát dữ liệu</h4>
        <label className="arcana-toggle-row">
          <span>Cho phép lưu ngữ cảnh trải bài (Memory opt-in — mặc định tắt)</span>
          <input
            type="checkbox"
            checked={auth.user.memoryOptIn}
            onChange={(e) => handleToggleMemoryOptIn(e.target.checked)}
          />
        </label>
        <small className="arcana-muted-note">
          {publicConfig?.privacyDisclosureVi ||
            'Hệ thống không tự lấy dữ liệu cá nhân của bạn để huấn luyện AI.'}
        </small>
        <div className="arcana-checkout-actions">
          <button type="button" onClick={handleExportData}>
            <Download size={14} /> Xuất dữ liệu cá nhân (JSON)
          </button>
          <button type="button" onClick={handleClearCloudReadings}>
            <Trash2 size={14} /> Xóa nhật ký đã lưu trên tài khoản
          </button>
        </div>
      </div>

      {orders.length > 0 && (
        <div className="arcana-history-block">
          <h4>Lịch sử đơn hàng ({orders.length})</h4>
          {orders.slice(0, 8).map((o) => (
            <div key={o.orderCode} className="arcana-history-row">
              <span>
                #{o.orderCode} · {o.packageId.replace('arcana_', '').toUpperCase()} ({formatVnd(o.amountVnd)})
              </span>
              <strong>{o.status}</strong>
            </div>
          ))}
        </div>
      )}

      {ledger.length > 0 && (
        <div className="arcana-history-block">
          <h4>Sổ đối soát lượt sử dụng ({ledger.length})</h4>
          {ledger.slice(0, 10).map((l) => (
            <div key={l.id} className="arcana-history-row">
              <span>
                {l.actionType} · {l.status}
              </span>
              <strong>{l.deltaTurns >= 0 ? `+${l.deltaTurns}` : l.deltaTurns} lượt</strong>
            </div>
          ))}
        </div>
      )}

      {/* Server-verified Admin Lab link — NEVER rendered for regular consumers! */}
      {auth.isAdmin && onOpenAdminLab && (
        <div className="arcana-admin-gate-box">
          <button type="button" className="line" onClick={onOpenAdminLab}>
            <span className="inline-flex items-center gap-2">
              <FlaskConical size={15} /> Khu vực Quản trị &amp; Training Lab (Admin Verified)
            </span>
          </button>
        </div>
      )}

      <div className="arcana-legal-strip">
        <button type="button" onClick={() => onOpenLegal('terms')}>
          Điều khoản
        </button>
        <button type="button" onClick={() => onOpenLegal('privacy')}>
          Bảo mật
        </button>
        <button type="button" onClick={() => onOpenLegal('refund')}>
          Hoàn lượt
        </button>
        <button type="button" onClick={() => onOpenLegal('contact')}>
          Hỗ trợ
        </button>
        <button type="button" onClick={() => onOpenLegal('limits')}>
          Giới hạn Tarot &amp; AI
        </button>
      </div>
    </div>
  );
}

interface LegalPanelProps {
  topic: LegalTopicId;
  onSelectTopic: (topic: LegalTopicId) => void;
}

export function LegalPanel({ topic, onSelectTopic }: LegalPanelProps) {
  const doc = LEGAL_SECTIONS[topic];
  const tabs: Array<[LegalTopicId, string]> = [
    ['terms', 'Điều khoản'],
    ['privacy', 'Bảo mật'],
    ['payment', 'Thanh toán'],
    ['refund', 'Hoàn tiền'],
    ['contact', 'Liên hệ'],
    ['limits', 'Giới hạn Tarot & AI'],
  ];

  return (
    <div className="arcana-commercial-panel" data-testid="legal-panel">
      <div className="arcana-legal-tabs">
        {tabs.map(([id, label]) => (
          <button
            key={id}
            type="button"
            className={topic === id ? 'gold' : ''}
            onClick={() => onSelectTopic(id)}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="arcana-legal-body">
        <h3>{doc.title}</h3>
        <small className="arcana-muted-note">{doc.updatedVi}</small>
        {doc.paragraphs.map((p, idx) => (
          <p key={idx}>{p}</p>
        ))}
      </div>
    </div>
  );
}
