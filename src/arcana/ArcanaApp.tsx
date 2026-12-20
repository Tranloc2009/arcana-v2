import { MemoryPanel } from "./memory/Panel";
import { manage } from "./memory/store";
import React, { useState as S, useEffect as E, useRef } from "react";
import {
  MoonStar,
  Sun,
  BookOpen,
  Library,
  Volume2,
  VolumeX,
  Settings2,
  Feather,
  ChevronDown,
  ArrowRight,
  Headphones,
  LockKeyhole,
  X,
  Shuffle,
  RotateCcw,
  Send,
  Share2,
  Bookmark,
  ChevronRight,
  Layers,
  PanelRightClose,
  Search,
  Stars,
  Check,
  Trash2,
  FlaskConical,
  Sparkles,
  WifiOff,
  AlertTriangle,
  Crown,
  User,
  Scale,
  Home,
} from "lucide-react";
import "@fontsource/cormorant-garamond/latin-500.css";
import "@fontsource/cormorant-garamond/vietnamese-500.css";
import "@fontsource/be-vietnam-pro/latin-400.css";
import "@fontsource/be-vietnam-pro/vietnamese-400.css";
import "./style.css";
import { Scene } from "./Scene";
import {
  schema,
  analyze,
  interpretSession,
  topicNames,
  norm,
  spreads,
  info,
  type Draw,
  type Session,
} from "./engine";
import { fragments } from "./knowledge";
import { cards, suits } from "./cards";
import { fresh, shuffle, cut } from "./deck";
import {
  audio,
  paper,
  save,
  db,
  clearAll,
  setPrivateSession,
  date,
  download,
  share,
} from "./services";
import { fetchApiStatus, fetchCkeyConfig } from "../lib/apiClient";
import { AdminPortalModal } from "../components/AdminPortalModal";
import {
  fetchConsumerPublicConfig,
  fetchCurrentAuth,
  initGuestSession,
  requestWelcomeReading,
  type ConsumerAuthState,
  type ConsumerPublicConfig,
  type WelcomeUnlockApiResponse,
} from "../lib/commercialClient";
import {
  AccountPanel,
  LegalPanel,
  PricingPanel,
  type LegalTopicId,
} from "../components/CommercialPanels";
import { PremiumReadingView } from "../components/PremiumReadingView";
import { UnifiedQuestionComposer } from "../components/UnifiedQuestionComposer";
import { WelcomePreviewCard } from "../components/WelcomePreviewCard";
import { OneTapLoginModal } from "../components/OneTapLoginModal";
import { PerfDebugPanel } from "../components/PerfDebugPanel";
import { CardInspectViewer } from "../components/CardInspectViewer";
import { HybridDeveloperLabModal } from "../hybrid/HybridDeveloperLabModal";
import type { QualityMode } from "./three/types";
import {
  DEFAULT_HYBRID_ENGINE_SETTINGS,
  executeAdaptedReading,
  formatStructuredReadingForArcana,
  mapArcanaDrawToDrawnCards,
  mapArcanaSpreadToSpreadType,
  mapArcanaStyleToReadingStyle,
  resolveEffectiveEngineMode,
  type AdaptedTurnMetadata,
  type EngineMode,
  type HybridEngineSettings,
} from "../hybrid/readingEngineAdapter";
import {
  formatResetCountdownVi,
  INTELLIGENCE_BUDGET_PROFILES,
  type IntelligenceBudgetMode,
  type WelcomePreviewPayload,
} from "../shared/usageEconomy";
import {
  countUnicodeChars,
  MAX_FOLLOWUP_LENGTH,
  MAX_QUESTION_LENGTH,
  normalizeUnicodeInput,
  validateFollowUpInput,
  validateQuestionInput,
} from "../shared/inputLimits";
import type {
  CkeyProviderConfigSnapshot,
  ConnectionTelemetry,
  CorpusImportReport,
  ModelOption,
} from "../shared/types";
const styles = ["Dịu dàng", "Huyền bí", "Trực tiếp", "Lạc quan", "Phân tích"],
  depths = ["Ngắn gọn", "Tiêu chuẩn", "Chuyên sâu"];
const defaults = {
  style: 0,
  depth: 1,
  reverse: true,
  // §3.1: Never disable 3D by default just because mobile has <=4 cores or small screen.
  light: false,
  qualityMode: "auto" as QualityMode,
  vol: [34, 12, 0, 48],
};

const QUICK_TOPIC_STARTERS: Array<{
  label: string;
  spread: string;
  prompt: string;
}> = [
  {
    label: "Người mới & Tìm hiểu",
    spread: "Tình yêu",
    prompt: "Mình đang nhắn tin và tìm hiểu một người mới quen gần đây, kết nối này có dấu hiệu chân thành không?",
  },
  {
    label: "Người yêu tương lai",
    spread: "Người yêu tương lai",
    prompt: "Người yêu tương lai của mình mang năng lượng, tính cách và bối cảnh gặp gỡ như thế nào?",
  },
  {
    label: "Học tập & Thi cử",
    spread: "Học tập",
    prompt: "Bức tranh học tập hiện tại của mình đang có điểm mạnh và rào cản nào cần điều chỉnh?",
  },
  {
    label: "Công việc",
    spread: "Sự nghiệp",
    prompt: "Trạng thái công việc hiện tại của mình có cơ hội và rủi ro nào cần kiểm chứng trước khi quyết định?",
  },
  {
    label: "Định hướng bản thân",
    spread: "Ba lá",
    prompt: "Giai đoạn sắp tới mình nên ưu tiên điều gì để giữ sự rõ ràng và vững vàng hơn?",
  },
];
async function installContent() {
  const d = await db;
  for (const [i, suit] of suits.entries()) {
    const values = fragments.filter((f) => cards[f.cardIds[0]].s === i);
    const checksum = Array.from(
      new Uint8Array(
        await crypto.subtle.digest(
          "SHA-256",
          new TextEncoder().encode(JSON.stringify(values)),
        ),
      ),
    )
      .map((x) => x.toString(16).padStart(2, "0"))
      .join("");
    if ((await d.get("contentMetadata", suit))?.checksum !== checksum) {
      let t = d.transaction(["contentMetadata", "contentPacks"], "readwrite");
      await t.objectStore("contentPacks").put(values, suit);
      await t
        .objectStore("contentMetadata")
        .put({ version: 1, checksum }, suit);
      await t.done;
    }
  }
}
const storeError =
  "Không thể lưu trên thiết bị này. Hãy xuất bản sao nếu có thể.";

const INITIAL_TELEMETRY: ConnectionTelemetry = {
  provider: "deepseek_ckey",
  model: "deepseek-v4.1-flash",
  connectionStatus: "KEY_MISSING",
  apiVerified: false,
  apiKeyConfigured: false,
  requestCount: 0,
  inputTokens: 0,
  outputTokens: 0,
  responseTimeMs: 0,
  errorStatus: null,
  availableModels: [
    {
      id: "deepseek-v4.1-flash",
      label: "DeepSeek V4.1 Flash (CKEY / XAH.IO)",
      tier: "low-cost-fast",
      provider: "deepseek_ckey",
      descriptionVi: "Model DeepSeek V4.1 Flash qua cổng OpenAI-compatible CKEY / XAH.IO.",
      available: true,
    },
    {
      id: "gemini-4-hydrogen",
      label: "Gemini 4 Hydrogen (Nhanh & Tối ưu)",
      tier: "low-cost-fast",
      provider: "gemini",
      descriptionVi: "Model cân bằng tối ưu giữa chất lượng tiếng Việt, phân tích tâm lý và tốc độ.",
      available: true,
    },
    {
      id: "gemini-3.5-flash-lite",
      label: "Gemini 3.5 Flash Lite (Siêu tiết kiệm)",
      tier: "lite-fast",
      provider: "gemini",
      descriptionVi: "Phiên bản nhẹ tốc độ cao, tối ưu chi phí cho kiểm thử nhanh.",
      available: true,
    },
  ],
  lastUpdatedAt: new Date().toISOString(),
};

function loadSavedHybridSettings(): HybridEngineSettings {
  try {
    const raw = localStorage.getItem("arcana-hybrid-engine-v2");
    if (!raw) {
      // Guest-first onboarding (§6): start ready for free AI Welcome Preview (easy 1-click switch to Offline)
      return {
        ...DEFAULT_HYBRID_ENGINE_SETTINGS,
        engineMode: "hybrid_ai",
        budgetMode: "deep",
      };
    }
    const parsed = JSON.parse(raw) as Partial<HybridEngineSettings>;
    return {
      engineMode:
        parsed.engineMode === "hybrid_ai" ||
        parsed.engineMode === "ai_only" ||
        parsed.engineMode === "offline"
          ? parsed.engineMode
          : "hybrid_ai",
      provider:
        parsed.provider === "deepseek_ckey" ||
        parsed.provider === "gemini" ||
        parsed.provider === "mock"
          ? parsed.provider
          : DEFAULT_HYBRID_ENGINE_SETTINGS.provider,
      model:
        typeof parsed.model === "string" && parsed.model.trim()
          ? parsed.model
          : DEFAULT_HYBRID_ENGINE_SETTINGS.model,
      hybridDepth:
        parsed.hybridDepth === "deep" || parsed.hybridDepth === "fast"
          ? parsed.hybridDepth
          : DEFAULT_HYBRID_ENGINE_SETTINGS.hybridDepth,
      // Default to deep on entry; users may change effort during the visit.
      budgetMode: "deep",
    };
  } catch {
    return { ...DEFAULT_HYBRID_ENGINE_SETTINGS, engineMode: "hybrid_ai", budgetMode: "deep" };
  }
}

export function ArcanaApp() {
  const [packName, setPackName] = S(""),
    [importing, setImporting] = S(false);
  const packLoader = useRef<Worker | null>(null);
  E(() => {
    db.then((d) => d.get("contentMetadata", "external"))
      .then((m) => {
        if (m) setPackName(m.version + " · " + m.count + " đoạn");
      })
      .catch(() => {});
    return () => packLoader.current?.terminate();
  }, []);
  function importPack(file: File) {
    if (importing) return;
    const job = new Worker(new URL("./pack.worker.ts", import.meta.url), {
      type: "module",
    });
    packLoader.current = job;
    setImporting(true);
    function done() {
      job.terminate();
      setImporting(false);
      packLoader.current = null;
    }
    job.onmessage = (e) => {
      done();
      if (!e.data.ok) return tell(e.data.message);
      const m = e.data.meta;
      setPackName(m.version + " · " + m.count + " đoạn");
      tell("Đã kiểm tra và nhập " + m.count + " đoạn");
    };
    job.onerror = () => {
      done();
      tell("Không thể nhập gói. Gói đang dùng vẫn được giữ nguyên.");
    };
    job.postMessage(file);
  }
  const [chosen, setChosen] = S("");
  const [phase, P] = S("home"),
    [panel, B] = S(""),
    [q, Q] = S(""),
    [spread, A] = S("Ba lá"),
    [deck, D] = S(() => fresh()),
    [picked, K] = S<Draw[]>([]),
    [shown, H] = S(0),
    [revealed, Reveal] = S<number[]>([]),
    [piles, L] = S(3),
    [roles, R] = S<string[]>([]),
    [session, T] = S<Session>(),
    [follow, F] = S(""),
    [busy, Y] = S(false),
    [history, J] = S<Session[]>([]),
    [search, U] = S(""),
    [filter, G] = S(""),
    [inspect, I] = S<Draw>(),
    [settings, V] = S(defaults),
    [privateMode, M] = S(() => {
      try {
        const value = sessionStorage.getItem("arcana-private") === "1";
        setPrivateSession(value);
        return value;
      } catch {
        return false;
      }
    }),
    [sound, Z] = S(false),
    [daily, Day] = S(false),
    [asmr, Relax] = S(false),
    [hide, Hide] = S(false),
    [fold, Fold] = S(false),
    [notice, N] = S(""),
    [offline, O] = S("Đang kiểm tra…"),
    [preview, Preview] = S(""),
    [free, Free] = S(4),
    [height, Height] = S(1920);
  const [hybridSettings, setHybridSettings] = S<HybridEngineSettings>(() =>
    loadSavedHybridSettings(),
  );
  const [telemetry, setTelemetry] = S<ConnectionTelemetry>(INITIAL_TELEMETRY);
  const [publicConfig, setPublicConfig] = S<ConsumerPublicConfig | null>(null);
  const [auth, setAuth] = S<ConsumerAuthState>({
    authenticated: false,
    user: null,
    csrfToken: null,
    quota: null,
    isAdmin: false,
  });
  const [guestState, setGuestState] = S<{
    welcomeAvailable: boolean;
    welcomeUsed: boolean;
  }>({ welcomeAvailable: true, welcomeUsed: false });
  const [welcomePreview, setWelcomePreview] = S<WelcomePreviewPayload | null>(null);
  const [legalTopic, setLegalTopic] = S<LegalTopicId>("limits");
  const [corpusReport, setCorpusReport] = S<CorpusImportReport | null>(null);
  const [availableModels, setAvailableModels] = S<ModelOption[]>(
    INITIAL_TELEMETRY.availableModels,
  );
  const [geminiConsent, setGeminiConsent] = S(true);
  const [labOpen, setLabOpen] = S(false);
  const [adminToken, setAdminToken] = S<string | null>(null);
  const [ckeyConfig, setCkeyConfig] = S<CkeyProviderConfigSnapshot | null>(null);
  const [adminRouteOpen, setAdminRouteOpen] = S<boolean>(() => {
    if (typeof window === "undefined") return false;
    return window.location.pathname === "/admin" || window.location.hash === "#admin";
  });
  const isEffectiveAdmin = auth.isAdmin || Boolean(adminToken);

  E(() => {
    const syncAdminRoute = () => {
      const hit =
        window.location.pathname === "/admin" || window.location.hash === "#admin";
      if (hit) setAdminRouteOpen(true);
    };
    window.addEventListener("popstate", syncAdminRoute);
    window.addEventListener("hashchange", syncAdminRoute);
    return () => {
      window.removeEventListener("popstate", syncAdminRoute);
      window.removeEventListener("hashchange", syncAdminRoute);
    };
  }, []);

  E(() => {
    if (!isEffectiveAdmin || !(labOpen || adminRouteOpen)) return;
    fetchCkeyConfig(adminToken)
      .then((res) => {
        setCkeyConfig(res.config);
        if (res.telemetry) setTelemetry(res.telemetry);
      })
      .catch(() => {});
  }, [isEffectiveAdmin, labOpen, adminRouteOpen, adminToken]);

  function closeAdminConsole() {
    setLabOpen(false);
    setAdminRouteOpen(false);
    if (
      typeof window !== "undefined" &&
      (window.location.pathname === "/admin" || window.location.hash === "#admin")
    ) {
      window.history.replaceState(null, "", "/");
    }
  }
  const [turnMetaMap, setTurnMetaMap] = S<Record<number, AdaptedTurnMetadata>>({});
  const [readingError, setReadingError] = S<{
    message: string;
    pendingText: string;
    canFallbackOffline: boolean;
    errorCode?: string;
    resetAt?: string | null;
    suggestedModes?: Array<{ mode: IntelligenceBudgetMode; labelVi: string; estimatedPoints: number }>;
  } | null>(null);
  const [confirmPurge, setConfirmPurge] = S(false);
  const [confirmDeleteId, setConfirmDeleteId] = S<string | null>(null);

  function updateHybridSettings(patch: Partial<HybridEngineSettings>) {
    setHybridSettings((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem("arcana-hybrid-engine-v2", JSON.stringify(next));
      } catch {
        // ignore storage quota
      }
      return next;
    });
  }

  E(() => {
    if (privateMode) return;
    let active = true;
    fetchConsumerPublicConfig()
      .then((cfg) => {
        if (active) setPublicConfig(cfg);
      })
      .catch(() => {});
    fetchCurrentAuth()
      .then((st) => {
        if (!active) return;
        setAuth(st);
        if (!st.authenticated) {
          initGuestSession()
            .then((g) => {
              if (active) {
                setGuestState({
                  welcomeAvailable: g.welcomeAvailable,
                  welcomeUsed: g.welcomeUsed,
                });
              }
            })
            .catch(() => {});
        }
        if (st.isAdmin) {
          fetchApiStatus()
            .then((res) => {
              if (!active || !res.telemetry) return;
              setTelemetry(res.telemetry);
              if (res.corpusReport) setCorpusReport(res.corpusReport);
              if (res.telemetry.availableModels?.length) {
                setAvailableModels(res.telemetry.availableModels);
              }
            })
            .catch(() => {});
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [privateMode]);

  const worker = useRef<Worker | null>(null),
    abortController = useRef<AbortController | null>(null),
    timer = useRef(0),
    toast = useRef(0),
    chat = useRef<HTMLDivElement>(null);
  const home = phase === "home",
    read = phase === "read",
    fan = phase === "fan",
    flip = phase === "flip",
    mix = ["over", "riffle"].includes(phase);
  function tell(t: string) {
    N(t);
    clearTimeout(toast.current);
    toast.current = window.setTimeout(() => N(""), 4200);
  }
  function cancel() {
    abortController.current?.abort();
    abortController.current = null;
    worker.current?.terminate();
    worker.current = null;
    Y(false);
    clearTimeout(timer.current);
  }
  // A draft never crosses a privacy boundary and is never serialized.
  function snapshot() {
    return {
      phase: mix ? "cut" : phase,
      deck,
      picked,
      shown,
      revealed,
      piles,
      roles,
      session,
      follow,
      daily,
      spread,
      chosen,
      q,
      free,
      privateMode,
    };
  }
  const [drafts, setDrafts] = S<ReturnType<typeof snapshot>[]>([]);
  const previousDraft = drafts
    .map((d) => d.privateMode)
    .lastIndexOf(privateMode);
  const privacy = useRef(privateMode),
    pending = useRef(0),
    latestNote = useRef("");
  latestNote.current = session?.note ?? "";
  function protect(v: boolean) {
    pending.current++;
    privacy.current = v;
    setPrivateSession(v);
    try {
      if (v) sessionStorage.setItem("arcana-private", "1");
      else sessionStorage.removeItem("arcana-private");
    } catch {
      tell("Trình duyệt không giữ được lựa chọn riêng tư khi tải lại.");
    }
    M(v);
    if (!v) {
      Q("");
      setDrafts((a) => a.filter((d) => !d.privateMode));
    }
  }
  function park() {
    if (asmr || (!q && !picked.length && !session)) return;
    const d = snapshot();
    if (busy && !d.session?.messages.length) d.phase = "flip";
    setDrafts((a) => [
      ...a.filter((x) => !d.session || x.session?.id !== d.session.id),
      d,
    ]);
  }
  function restore() {
    const d = drafts[previousDraft];
    if (!d || d.privateMode !== privateMode) return;
    if (q) park();
    setDrafts((a) => a.filter((x) => x !== d));
    cancel();
    pending.current++;
    P(d.phase);
    D(d.deck);
    K(d.picked);
    H(d.shown);
    Reveal(d.revealed);
    L(d.piles);
    R(d.roles);
    T(d.session);
    F(d.follow);
    Day(d.daily);
    A(d.spread);
    setChosen(d.chosen);
    Q(d.q);
    Free(d.free);
    Fold(false);
  }
  E(() => {
    if (!q && !drafts.length && !session) return;
    function prevent(e: BeforeUnloadEvent) {
      e.preventDefault();
      e.returnValue = true;
    }
    window.addEventListener("beforeunload", prevent);
    return () => window.removeEventListener("beforeunload", prevent);
  }, [q, drafts, session]);
  E(() => {
    if (!panel && !inspect) return;
    const dialog =
      document.querySelector<HTMLElement>(".veil:last-of-type section") ??
      Array.from(document.querySelectorAll<HTMLElement>(".veil section")).at(
        -1,
      );
    if (!dialog) return;
    const old = document.activeElement as HTMLElement | null;
    const targets = () =>
      Array.from(
        dialog.querySelectorAll<HTMLElement>(
          "button:not(:disabled),select,input:not([hidden]):not(:disabled),textarea",
        ),
      );
    targets()[0]?.focus({ preventScroll: true });
    function trap(e: KeyboardEvent) {
      if (e.key !== "Tab") return;
      let a = targets(),
        i = a.indexOf(document.activeElement as HTMLElement);
      if (i < 0 || (e.shiftKey ? i === 0 : i === a.length - 1)) {
        e.preventDefault();
        a[e.shiftKey ? a.length - 1 : 0]?.focus();
      }
    }
    document.addEventListener("keydown", trap);
    return () => {
      document.removeEventListener("keydown", trap);
      old?.focus({ preventScroll: true });
    };
  }, [panel, inspect]);
  function reset(preserve = true) {
    if (preserve) park();
    pending.current++;
    cancel();
    A("Ba lá");
    P("home");
    D(fresh(settings.reverse));
    K([]);
    H(0);
    Reveal([]);
    T(undefined);
    R([]);
    Day(false);
    Relax(false);
    Hide(false);
    Fold(false);
    B("");
    F("");
    Q("");
    I(undefined);
    setTurnMetaMap({});
    setReadingError(null);
    setConfirmPurge(false);
    setConfirmDeleteId(null);
  }
  function open(s: string) {
    if (s === "Nhật ký" && privacy.current)
      return tell(
        "Phiên riêng tư đang bật. Hãy tắt trong Cài đặt trước khi mở nhật ký.",
      );
    if (s === "Cài đặt") status();
    setConfirmPurge(false);
    setConfirmDeleteId(null);
    B(s);
    U("");
    G("");
    if (s === "Nhật ký")
      db.then((d) => d.getAll("sessions"))
        .then((a) => J(a.map((x) => schema.parse(x)).reverse()))
        .catch(() => tell(storeError));
  }
  function update(v: Partial<typeof defaults>) {
    let next = { ...settings, ...v };
    V(next);
    db.then((d) => d.put("preferences", next, "options")).catch(() =>
      tell(storeError),
    );
    if (sound) audio(next.vol);
  }
  function toggle() {
    audio(sound ? [0, 0, 0] : settings.vol);
    Z(!sound);
  }
  function play(n = 1) {
    if (sound) paper(settings.vol[3], n);
  }
  async function status() {
    try {
      let names = await caches.keys(),
        name = names.find((k) => k.includes("precache"));
      if (!name) return O("Chưa tải gói ngoại tuyến");
      let c = await caches.open(name),
        paths = new Set((await c.keys()).map((r) => new URL(r.url).pathname)),
        list: string[] = await (await fetch("/required.json")).json();
      let n = list.filter((k) => paths.has(k)).length;
      O(
        (n === list.length && navigator.serviceWorker.controller
          ? "Sẵn sàng sử dụng offline"
          : "Đang chuẩn bị") +
          " · " +
          n +
          "/" +
          list.length +
          " tệp",
      );
    } catch {
      O("Chưa xác minh được gói ngoại tuyến");
    }
  }
  E(() => {
    installContent().catch(() => tell(storeError));
    db.then((d) => d.get("preferences", "options"))
      .then((v) => {
        if (v) V(v);
      })
      .catch(() => tell(storeError));
    status();
    let t = setInterval(status, 2000);
    const stop = setTimeout(() => clearInterval(t), 30000);
    navigator.serviceWorker?.ready.then(status);
    return () => {
      clearTimeout(stop);
      clearInterval(t);
    };
  }, []);
  E(() => {
    if (chat.current)
      chat.current.scrollTop =
        (session?.messages.length || 0) <= 1 ? 0 : chat.current.scrollHeight;
  }, [session?.messages.length, fold, busy]);
  E(() => {
    function key(e: KeyboardEvent) {
      if (e.key === "Escape") {
        if (inspect) I(undefined);
        else if (panel) B("");
        else if (hide) Hide(false);
        else if (read) Fold(!fold);
        else if (!home)
          tell("Đã giữ nguyên phiên. Dùng nút về đầu để tạm dừng.");
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  function start(mode = "", topic = "") {
    pending.current++;
    if (mode) park();
    let daily = mode === "daily",
      relax = mode === "asmr",
      normalizedQ = normalizeUnicodeInput(q).trim(),
      question = daily
        ? "Thông điệp hôm nay"
        : normalizedQ ||
          (topicNames.includes(spread)
            ? spread
            : "Thông điệp dành cho tôi hôm nay");
    if (!relax && !daily && normalizedQ) {
      const inputCheck = validateQuestionInput(normalizedQ);
      if (!inputCheck.valid) {
        return tell(inputCheck.errorVi || "Câu hỏi vượt giới hạn cho phép.");
      }
      question = inputCheck.normalized;
      const a = analyze(question);
      if (a.boundary) return tell(a.boundary);
      if (!topic && !a.topic && !topicNames.includes(spread))
        return open("Chọn chủ đề");
    }
    cancel();
    B("");
    Day(daily);
    setChosen(topic);
    Relax(relax);
    T(undefined);
    Fold(false);
    H(0);
    Reveal([]);
    K([]);
    D(fresh(settings.reverse));
    Q(question);
    R(
      daily
        ? ["Hôm nay"]
        : spread === "Tự do"
          ? Array.from({ length: free }, (_, i) => "Vị trí " + (i + 1))
          : spreads[spread],
    );
    P("shuffle");
    if (relax && !sound) toggle();
  }
  function resume(s: Session) {
    if (privacy.current) return;
    if (s.id === session?.id) {
      B("");
      Fold(false);
      return;
    }
    reset();
    if (!s.messages.length) {
      P("flip");
      D(s.deck);
      K(s.picked);
      R(s.roles);
      A(s.spread);
      Q(s.question);
      Day(s.daily);
      T(s);

      return;
    }
    T(s);
    D(s.deck);
    K(s.picked);
    H(s.picked.length);
    Reveal(s.picked.map((d) => d.id));
    R(s.roles);
    A(s.spread);
    Q(s.question);
    P("read");
    Day(s.daily);
  }
  async function today() {
    if (privacy.current)
      return tell("Hãy tắt phiên riêng tư để giữ lá bài theo ngày.");
    if (daily) return Fold(false);
    const ticket = ++pending.current;
    try {
      let s = await (await db).get("sessions", "day-" + date());
      if (ticket !== pending.current || privacy.current) return;
      if (s) return resume(schema.parse(s));
      if (privateMode)
        return tell("Hãy tắt phiên riêng tư để giữ lá bài theo ngày.");
      start("daily");
    } catch {
      tell(storeError);
    }
  }
  function shuffleNow(method: string) {
    D(shuffle(deck));
    play(18);
    P(method);
    timer.current = window.setTimeout(() => P("cut"), 1200);
  }
  function choosePile(i: number) {
    D(cut(deck, piles, i));
    P("gather");
    play(3);
  }
  async function keep(s = session) {
    if (!s || privateMode) return;
    try {
      await save(s);
      tell("Đã lưu vào nhật ký");
    } catch {
      tell(storeError);
    }
  }
  async function interpret(
    text = "",
    overrideSettings?: Partial<HybridEngineSettings>,
  ) {
    if (busy) return;
    setReadingError(null);
    const data: Session = {
      id: daily ? "day-" + date() : crypto.randomUUID(),
      date: date(),
      question: q,
      spread: daily ? "Một lá" : spread,
      topic:
        chosen ||
        analyze(q).topic ||
        (topicNames.includes(spread) ? spread : ""),
      style: settings.style,
      depth: settings.depth,
      note: "",
      messages: [],
      used: [],
      daily,
      ...session,
      deck,
      picked,
      roles,
    };
    const isClarifierUpdate = !text && data.messages.length > 0;
    const isFreshSession = !session || session.id !== data.id;
    if (isFreshSession) {
      setTurnMetaMap({});
      setWelcomePreview(null);
    }
    P("read");
    Fold(false);
    Y(true);
    F("");
    T(data);

    const requestId = ++pending.current;
    abortController.current?.abort();
    const controller = new AbortController();
    abortController.current = controller;

    const effectiveEngineSettings: HybridEngineSettings = {
      ...hybridSettings,
      ...overrideSettings,
    };

    const isGuestWelcomeFlow =
      !auth.authenticated &&
      !isEffectiveAdmin &&
      !privacy.current &&
      !privateMode &&
      !text &&
      !isClarifierUpdate &&
      effectiveEngineSettings.engineMode === "hybrid_ai";

    if (isGuestWelcomeFlow) {
      try {
        const drawnCards = mapArcanaDrawToDrawnCards(data.picked, data.roles);
        const spreadType = mapArcanaSpreadToSpreadType(data.spread, drawnCards.length);
        const style = mapArcanaStyleToReadingStyle(data.style, data.depth);
        const normalizedQuestion =
          normalizeUnicodeInput(data.question).trim().length >= 4
            ? normalizeUnicodeInput(data.question).trim()
            : "Thông điệp dành cho tôi hôm nay";
        const wRes = await requestWelcomeReading({
          question: normalizedQuestion,
          spreadType,
          drawnCards,
          style,
          idempotencyKey: `wlc_${data.id}`,
        });
        if (pending.current !== requestId) return;
        if (wRes.blockedBySafety && wRes.safety) {
          const hotlines = wRes.safety.hotlinesVi?.length
            ? `\n\nNguồn hỗ trợ khẩn cấp: ${wRes.safety.hotlinesVi.join(" · ")}`
            : "";
          const safetyText = `${wRes.safety.reasonVi}\n\n${wRes.safety.guidanceVi}${hotlines}`;
          T({ ...data, messages: [safetyText] });
          Y(false);
          return;
        }
        if (wRes.trialReading?.structured && wRes.trialReading.meta.apiVerified === true) {
          const structured = wRes.trialReading.structured;
          setWelcomePreview(null);
          setGuestState((prev) => ({ ...prev, welcomeUsed: true, welcomeAvailable: false }));
          const meta: AdaptedTurnMetadata = {
            effectiveMode: "hybrid_ai",
            requestedMode: "hybrid_ai",
            forcedByPrivacy: false,
            providerLabel: "Hybrid AI · Chuyên sâu · Dùng thử miễn phí",
            isOffline: false,
            isMock: false,
            apiVerified: true,
            model: effectiveEngineSettings.model,
            responseTimeMs: wRes.trialReading.meta.responseTimeMs,
            structured,
          };
          const next: Session = { ...data, messages: [formatStructuredReadingForArcana(structured, false)] };
          setTurnMetaMap({ 0: meta });
          T(next);
          Y(false);
          return;
        }
        if (wRes.preview) {
          setWelcomePreview(wRes.preview);
          setGuestState((prev) => ({ ...prev, welcomeUsed: true, welcomeAvailable: false }));
          Y(false);
          return;
        }
        throw new Error(wRes.error || "Không thể tạo bản xem trước AI lúc này.");
      } catch (err) {
        if (pending.current !== requestId) return;
        const msg =
          err instanceof Error
            ? err.message
            : "Cổng Hybrid AI tạm gián đoạn. Câu hỏi và các lá bài của bạn vẫn được giữ nguyên — bạn có thể thử lại hoặc chủ động chuyển sang chế độ Offline miễn phí.";
        setGuestState((prev) => ({ ...prev, welcomeAvailable: false }));
        // §3.4: Never silently switch to Offline to hide a Hybrid error — surface error honestly & preserve cards
        setReadingError({
          message: msg,
          pendingText: "",
          canFallbackOffline: true,
          errorCode: "WELCOME_HYBRID_ERROR",
        });
        tell(msg);
        Y(false);
        return;
      }
    }

    const runOfflineMainThreadFallback = (offlineReq: {
      session: Session;
      followUpText: string;
    }) =>
      new Promise<{ text: string; used: string[]; memoryError?: boolean }>(
        (resolve, reject) => {
          // Yield to browser paint/3D frame before bounded synchronous interpretation (§3.4)
          setTimeout(() => {
            if (controller.signal.aborted) {
              reject(new DOMException("Aborted", "AbortError"));
              return;
            }
            try {
              const boundedSession: Session = {
                ...offlineReq.session,
                messages: offlineReq.session.messages.slice(-12),
                used: offlineReq.session.used.slice(-48),
              };
              const res = interpretSession(boundedSession, offlineReq.followUpText);
              resolve({
                text: res.text,
                used: Array.isArray(res.used) ? res.used : [],
                memoryError: true,
              });
            } catch {
              reject(new Error("Không thể diễn giải bằng bộ máy Offline. Hãy thử lại."));
            }
          }, 0);
        },
      );

    const runOfflineWorker = (offlineReq: {
      session: Session;
      followUpText: string;
      allowMemory: boolean;
    }) =>
      new Promise<{ text: string; used: string[]; memoryError?: boolean }>(
        (resolve, reject) => {
          if (controller.signal.aborted) {
            reject(new DOMException("Aborted", "AbortError"));
            return;
          }

          const workerReqId = `off_${requestId}_${Date.now()}`;
          let settled = false;
          let timeoutHandle: ReturnType<typeof setTimeout> | null = null;

          let w: Worker | null = null;
          try {
            if (!worker.current) {
              worker.current = new Worker(
                new URL("./worker.ts", import.meta.url),
                { type: "module" },
              );
              worker.current.postMessage({ type: "INITIALIZE" });
            }
            w = worker.current;
          } catch {
            // Browser blocked or failed to construct Worker — fall back cleanly on main thread
            runOfflineMainThreadFallback(offlineReq).then(resolve, reject);
            return;
          }

          const cleanupWorkerListeners = (terminateBroken: boolean) => {
            if (timeoutHandle !== null) {
              clearTimeout(timeoutHandle);
              timeoutHandle = null;
            }
            controller.signal.removeEventListener("abort", onAbort);
            if (w) {
              w.onmessage = null;
              w.onerror = null;
              w.onmessageerror = null;
              if (terminateBroken) {
                try {
                  w.terminate();
                } catch {
                  // ignore terminate errors
                }
                if (worker.current === w) worker.current = null;
              }
            }
          };

          const fallbackFromBrokenWorker = () => {
            if (settled) return;
            settled = true;
            cleanupWorkerListeners(true);
            runOfflineMainThreadFallback(offlineReq).then(resolve, reject);
          };

          const onAbort = () => {
            if (settled) return;
            settled = true;
            cleanupWorkerListeners(true);
            reject(new DOMException("Aborted", "AbortError"));
          };

          controller.signal.addEventListener("abort", onAbort, { once: true });

          timeoutHandle = setTimeout(() => {
            fallbackFromBrokenWorker();
          }, 12_000);

          w.onerror = () => {
            fallbackFromBrokenWorker();
          };
          w.onmessageerror = () => {
            fallbackFromBrokenWorker();
          };
          w.onmessage = (e) => {
            if (settled || worker.current !== w) return;
            const msg = e.data;
            if (!msg || typeof msg !== "object") return;
            if (msg.type === "READY") return;
            if (msg.requestId && msg.requestId !== workerReqId) return;

            if (msg.type === "RESULT" && typeof msg.value === "string") {
              settled = true;
              cleanupWorkerListeners(false);
              resolve({
                text: msg.value,
                used: Array.isArray(msg.used) ? msg.used : [],
                memoryError: Boolean(msg.memoryError),
              });
              return;
            }

            // Worker returned explicit ERROR or malformed message -> reset worker & fallback safely
            fallbackFromBrokenWorker();
          };

          try {
            w.postMessage({
              type: offlineReq.followUpText
                ? "PROCESS_FOLLOW_UP"
                : "INTERPRET_SPREAD",
              requestId: workerReqId,
              session: offlineReq.session,
              allowMemory: offlineReq.allowMemory,
              text: offlineReq.followUpText,
            });
          } catch {
            fallbackFromBrokenWorker();
          }
        },
      );

    const idempotencyKey = `arc_${crypto.randomUUID()}`;
    const outcome = await executeAdaptedReading(
      {
        session: data,
        followUpText: text,
        isClarifierUpdate,
        privateMode: privacy.current || privateMode,
        engineSettings: effectiveEngineSettings,
        adminToken,
        csrfToken: auth.csrfToken,
        idempotencyKey,
        signal: controller.signal,
      },
      {
        runOffline: ({ followUpText, allowMemory }) =>
          runOfflineWorker({
            session: data,
            followUpText,
            allowMemory,
          }),
      },
    );

    if (pending.current !== requestId) return;
    if (abortController.current === controller) {
      abortController.current = null;
    }

    if (!outcome.ok) {
      if (outcome.telemetry) setTelemetry(outcome.telemetry);
      if (outcome.quota) {
        setAuth((prev) => ({ ...prev, quota: outcome.quota ?? prev.quota }));
      }
      Y(false);
      if (outcome.aborted) return;
      setReadingError({
        message: outcome.error,
        pendingText: text,
        canFallbackOffline: outcome.canFallbackOffline,
        errorCode: outcome.errorCode,
        resetAt: outcome.resetAt,
        suggestedModes: outcome.suggestedModes,
      });
      tell(outcome.error);
      return;
    }

    if (outcome.telemetry) setTelemetry(outcome.telemetry);
    if (outcome.quota) {
      setAuth((prev) => ({ ...prev, quota: outcome.quota ?? prev.quota }));
    }
    if (outcome.turnRefundedNoticeVi) {
      tell(outcome.turnRefundedNoticeVi);
    }
    if (outcome.memoryError) {
      tell("Bộ nhớ không khả dụng. Lượt này chỉ dùng thông tin trong phiên.");
    }

    const appendedMessages = [
      ...data.messages,
      ...(text ? [text] : data.messages.length ? ["Lá bổ sung"] : []),
      outcome.text,
    ];
    const readerMessageIndex = appendedMessages.length - 1;

    const next: Session = {
      ...data,
      note: latestNote.current,
      messages: appendedMessages,
      used: [
        ...new Set([
          ...data.used,
          ...(outcome.used || []),
          ...picked.map((d) => "rws-" + d.id + "-" + Number(d.rev)),
        ]),
      ],
    };

    setTurnMetaMap((prev) => ({
      ...prev,
      [readerMessageIndex]: outcome.turnMeta,
    }));
    T(next);
    Y(false);
    if (daily && !privacy.current) save(next).catch(() => tell(storeError));
  }

  function handleWelcomeUnlocked(
    nextAuth: ConsumerAuthState,
    unlocked: NonNullable<WelcomeUnlockApiResponse["reading"]>,
  ) {
    const savedScrollTop = chat.current?.scrollTop ?? 0;
    setAuth(nextAuth);
    setWelcomePreview(null);
    const structured = unlocked.fullResponse?.structured;
    if (!session || !structured) return;
    const formatted = formatStructuredReadingForArcana(structured, false);
    const isStaging = unlocked.providerMode === "staging_symbolic_preview";
    const meta: AdaptedTurnMetadata = {
      effectiveMode: "hybrid_ai",
      requestedMode: "hybrid_ai",
      forcedByPrivacy: false,
      providerLabel: isStaging
        ? "Welcome Reading · Bản xem trước Corpus V5 (Staging)"
        : "Welcome Reading · ARCANA Hybrid AI",
      isOffline: false,
      isMock: isStaging,
      apiVerified: !isStaging,
      model: isStaging ? "corpus-v5-staging" : hybridSettings.model,
      responseTimeMs: 0,
      structured,
    };
    const nextSession: Session = {
      ...session,
      messages: [formatted],
    };
    setTurnMetaMap({ 0: meta });
    T(nextSession);
    // Preserve reading pane scroll position smoothly without reloading 3D scene (§4)
    requestAnimationFrame(() => {
      if (chat.current) {
        chat.current.scrollTop = savedScrollTop;
      }
    });
  }
  function act(id: number) {
    if (home) return start();
    if (phase === "shuffle") return shuffleNow("over");
    if (phase === "cut")
      return choosePile(
        Math.floor((deck.findIndex((d) => d.id === id) * piles) / deck.length),
      );
    if (phase === "gather") return P("fan");
    if (asmr && fan) {
      P("shuffle");
      play(7);
      return;
    }
    if (fan) {
      let d = deck.find((d) => d.id === id);
      if (!d) return;
      D(deck.filter((x) => x !== d));
      K([...picked, d]);
      play();
      if (picked.length + 1 === roles.length) {
        P("flip");
        if (daily && !privacy.current) {
          let data: Session = {
            date: date(),
            id: "day-" + date(),
            deck: deck.filter((x) => x !== d),
            picked: [d],
            roles,
            question: q,
            spread: "Một lá",
            daily: true,
            topic: "Hằng ngày",
            style: settings.style,
            depth: settings.depth,
            note: "",
            messages: [],
            used: [],
          };
          save(data).catch(() => tell(storeError));
        }
      }
      return;
    }
    let i = picked.findIndex((x) => x.id === id);
    if (i < 0) return;
    if (revealed.includes(id)) return I(picked[i]);
    if (flip) {
      Reveal([...revealed, id]);
      H(shown + 1);
      play();
    }
  }
  function extra() {
    if (picked.length >= 12)
      return tell("Phiên này đã có đủ 12 lá. Hãy dành thời gian suy ngẫm.");
    if (!deck.length || busy) return;
    R([...roles, "Làm rõ"]);
    P("fan");
  }
  function ask(text: string) {
    if (!text.trim() || busy || !session) return;
    const check = validateFollowUpInput(text);
    if (!check.valid) {
      return tell(check.errorVi || "Tin nhắn tiếp nối chưa hợp lệ.");
    }
    if (
      analyze(check.normalized).intent === "AddClarifierCard" &&
      !analyze(check.normalized).boundary &&
      !daily
    )
      return extra();
    interpret(check.normalized);
  }
  function popup(title: string, content: React.ReactNode) {
    return (
      <div className="veil" onClick={() => B("")}>
        <section
          role="dialog"
          aria-label={title}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="row">
            <h2>{title}</h2>
            <button aria-label="Đóng" onClick={() => B("")}>
              <X />
            </button>
          </div>
          {content}
        </section>
      </div>
    );
  }
  const step =
    phase === "shuffle"
      ? "Xào bộ bài"
      : mix
        ? "Đang xào bài…"
        : phase === "cut"
          ? "Chọn chồng bài đặt lên trên"
          : phase === "gather"
            ? "Bộ bài đã sẵn sàng"
            : fan
              ? asmr
                ? "Trải bài tự do"
                : "Chọn lá cho “" + roles[picked.length] + "”"
              : shown < picked.length
                ? "Chạm vào từng lá để lật"
                : "Những lá bài của bạn";
  return (
    <>
    <main
      className={"arcana-shell " + phase + (hide ? " ui-hidden" : "")}
      style={labOpen ? { visibility: "hidden" } : undefined}
    >
      <div className="room" />
      <div className="shade" />
      {!settings.light && settings.qualityMode !== "performance" && (
        <div className="dust">
          {Array.from({ length: 18 }, (_, i) => (
            <i
              key={i}
              style={{
                left: ((i * 37) % 100) + "%",
                top: ((i * 53) % 96) + "%",
                animationDelay: -i * 0.9 + "s",
              }}
            />
          ))}
        </div>
      )}
      <Scene
        {...{
          phase,
          deck,
          picked,
          shown,
          revealed,
          piles,
          act,
          spread,
          light: settings.light,
          qualityMode: settings.qualityMode ?? "auto",
        }}
      />
      {!hide && (
        <>
          <header>
            <button className="brand" onClick={() => reset()}>
              <MoonStar />
              THE ARCANA
            </button>
            <nav aria-label="Điều hướng chính">
              {[
                ["Trang chủ", Home],
                ["Xem Tarot", Layers],
                ["Nhật ký", BookOpen],
                ["Gói dịch vụ", Crown],
                [
                  auth.authenticated && auth.quota
                    ? `Tài khoản · ${auth.quota.planCode}`
                    : "Tài khoản",
                  User,
                ],
              ].map(([label, Icon], i) => {
                const isActive =
                  (i === 0 && home && !panel) ||
                  (i === 1 && !home && !panel) ||
                  (i === 2 && panel === "Nhật ký") ||
                  (i === 3 && panel === "Gói dịch vụ") ||
                  (i === 4 && panel === "Tài khoản");
                return (
                  <button
                    key={i}
                    className={isActive ? "active" : ""}
                    onClick={() => {
                      if (i === 0) reset();
                      else if (i === 1) {
                        if (home) open("Kiểu trải bài");
                        else B("");
                      } else if (i === 2) open("Nhật ký");
                      else if (i === 3) open("Gói dịch vụ");
                      else open("Tài khoản");
                    }}
                  >
                    <Icon />
                    {String(label)}
                  </button>
                );
              })}
            </nav>
            <div className="tools">
              <button aria-label="Lá bài hôm nay" title="Lá bài hôm nay" onClick={() => today()}>
                <Sun />
              </button>
              <button aria-label="Thư viện 78 lá" title="Thư viện 78 lá" onClick={() => open("Thư viện")}>
                <Library />
              </button>
              <button aria-label="Âm thanh" title="Âm thanh" onClick={toggle}>
                {sound ? <Volume2 /> : <VolumeX />}
              </button>
              <button aria-label="Cài đặt" title="Cài đặt" onClick={() => open("Cài đặt")}>
                <Settings2 />
              </button>
            </div>
          </header>
          {home ? (
            <article className="arcana-home-stage">
              <div className="orn">
                <span />✦<span />
              </div>
              <h1>Bạn muốn hỏi điều gì?</h1>
              <div className="arcana-quick-topics" aria-label="Gợi ý chủ đề nhanh">
                {QUICK_TOPIC_STARTERS.map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    className="arcana-topic-chip"
                    onClick={() => {
                      A(item.spread);
                      if (!q.trim()) Q(item.prompt);
                    }}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              <UnifiedQuestionComposer
                value={q}
                onChange={(next) => Q(next)}
                onSubmit={() => start()}
                spreadLabel={spread}
                onOpenSpreadPicker={() => open("Kiểu trải bài")}
                engineMode={hybridSettings.engineMode}
                onSelectEngineMode={(nextMode) => {
                  if (nextMode === "hybrid_ai" && privateMode) {
                    tell("Phiên riêng tư luôn chạy Offline trên thiết bị.");
                    return;
                  }
                  updateHybridSettings({
                    engineMode: nextMode,
                    ...(nextMode === "hybrid_ai" ? { provider: "deepseek_ckey" } : {}),
                  });
                }}
                budgetMode={hybridSettings.budgetMode ?? "deep"}
                onSelectBudgetMode={(nextBudget) =>
                  updateHybridSettings({ budgetMode: nextBudget })
                }
                privateMode={privateMode}
                authenticated={auth.authenticated}
                welcomeAvailable={guestState.welcomeAvailable}
                guestTrialEnabled={publicConfig?.guestTrialEnabled === true}
                quota={auth.quota}
                onOpenAccount={() => open("Tài khoản")}
              />
            </article>
          ) : (
            !read && (
              <>
                <div className="prompt">
                  <small>
                    {asmr ? "ASMR" : daily ? "HÔM NAY" : spread.toUpperCase()}
                    　✦　
                    {fan && !asmr
                      ? picked.length + " / " + roles.length
                      : deck.length + " LÁ"}
                  </small>
                  <h2>{step}</h2>
                </div>
                <div className="actions">
                  {phase === "shuffle" ? (
                    <>
                      <button
                        className="gold"
                        onClick={() => shuffleNow("over")}
                      >
                        <Shuffle />
                        Xào tay
                      </button>
                      <button onClick={() => shuffleNow("riffle")}>
                        Xào xen kẽ
                      </button>
                    </>
                  ) : phase === "cut" ? (
                    <>
                      <button onClick={() => L(5 - piles)}>
                        Chia {5 - piles} chồng
                      </button>
                      <button onClick={() => choosePile(1)}>Cắt bài</button>
                    </>
                  ) : phase === "gather" ? (
                    <button className="gold" onClick={() => P("fan")}>
                      Trải ra bàn <ArrowRight />
                    </button>
                  ) : fan ? (
                    asmr ? (
                      <button onClick={() => P("shuffle")}>Gom bài</button>
                    ) : (
                      <p>Chạm hoặc kéo lá vào ô vàng</p>
                    )
                  ) : flip ? (
                    <button
                      className="gold"
                      onClick={() =>
                        shown === picked.length
                          ? interpret()
                          : act(
                              picked.find((d) => !revealed.includes(d.id))!.id,
                            )
                      }
                    >
                      {shown === picked.length
                        ? "Xem luận giải"
                        : "Lật lá tiếp theo"}
                      <ArrowRight />
                    </button>
                  ) : null}
                </div>
              </>
            )
          )}
          {read &&
            session &&
            (fold ? (
              <button className="unfold gold" onClick={() => Fold(false)}>
                Luận giải
              </button>
            ) : (
              <aside>
                <div className="row">
                  <h2>{daily ? "Lá bài hôm nay" : "Luận giải"}</h2>
                  <button aria-label="Thu gọn" onClick={() => Fold(true)}>
                    <PanelRightClose />
                  </button>
                </div>
                {(() => {
                  const latestReaderIdx = [...session.messages.keys()]
                    .reverse()
                    .find((idx) => idx % 2 === 0);
                  const latestMeta =
                    latestReaderIdx !== undefined
                      ? turnMetaMap[latestReaderIdx]
                      : undefined;
                  const resolved = resolveEffectiveEngineMode(
                    hybridSettings.engineMode,
                    privateMode,
                  );
                  const badgeText = resolved.forcedByPrivacy
                    ? "Riêng tư · Offline trên thiết bị"
                    : resolved.effectiveMode === "offline" || latestMeta?.isOffline
                      ? "Chế độ Offline · Miễn phí trên thiết bị"
                      : "ARCANA Hybrid AI";
                  return (
                    <div className="hybrid-badge">
                      <span className="hybrid-badge-left">
                        {resolved.forcedByPrivacy ||
                        resolved.effectiveMode === "offline" ||
                        latestMeta?.isOffline ? (
                          <WifiOff />
                        ) : (
                          <Sparkles />
                        )}
                        <span className="hybrid-badge-text">{badgeText}</span>
                      </span>
                      {auth.authenticated && auth.quota ? (
                        <small>
                          {auth.quota.planCode} · 5h {auth.quota.fiveHour.percentUsed}% · Tuần{" "}
                          {auth.quota.weekly.percentUsed}%
                        </small>
                      ) : null}
                    </div>
                  );
                })()}
                <div className="chat" ref={chat}>
                  <p className="question">{session.question}</p>
                  {welcomePreview && !auth.authenticated ? (
                    <WelcomePreviewCard
                      preview={welcomePreview}
                      publicConfig={publicConfig}
                      onUnlocked={handleWelcomeUnlocked}
                      onSwitchOffline={() => {
                        setWelcomePreview(null);
                        interpret("", { engineMode: "offline" });
                      }}
                      onNotify={tell}
                    />
                  ) : (
                    (() => {
                      const drawnForView = mapArcanaDrawToDrawnCards(
                        session.picked,
                        session.roles,
                      );
                      const lastReaderIdx =
                        session.messages.length % 2 === 1
                          ? session.messages.length - 1
                          : session.messages.length - 2;
                      return session.messages.map((m, i) => {
                        const isUserTurn = i % 2 === 1;
                        const tMeta = !isUserTurn ? turnMetaMap[i] : undefined;
                        return (
                          <React.Fragment key={i}>
                            {isUserTurn ? (
                              <p className="question">{m}</p>
                            ) : (
                              <PremiumReadingView
                                structured={tMeta?.structured}
                                fallbackText={m}
                                drawnCards={drawnForView}
                                question={session.question}
                                isLatestTurn={i === lastReaderIdx}
                                busy={busy}
                                onSelectFollowUp={(suggestion) => ask(suggestion)}
                                compact
                              />
                            )}
                          </React.Fragment>
                        );
                      });
                    })()
                  )}
                  {busy && (
                    <button
                      onClick={() => {
                        cancel();
                        if (!session.messages.length) P("flip");
                      }}
                    >
                      Đang đọc bài · Hủy
                    </button>
                  )}
                  {readingError && !busy && (
                    <div role="alert" className="hybrid-error-box">
                      <div className="hybrid-error-head">
                        <AlertTriangle />
                        <div>
                          <span>{readingError.message}</span>
                          {readingError.resetAt && (
                            <div className="arcana-muted-note" style={{ marginTop: 4 }}>
                              Thời điểm reset gần nhất: {formatResetCountdownVi(readingError.resetAt)}
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="hybrid-error-actions">
                        {readingError.suggestedModes && readingError.suggestedModes.length > 0 ? (
                          readingError.suggestedModes.map((sm) => (
                            <button
                              key={sm.mode}
                              className="gold"
                              onClick={() => {
                                updateHybridSettings({ budgetMode: sm.mode });
                                interpret(readingError.pendingText, { budgetMode: sm.mode });
                              }}
                            >
                              Dùng chế độ {sm.labelVi} (~{sm.estimatedPoints}đ)
                            </button>
                          ))
                        ) : (
                          <button
                            className="gold"
                            onClick={() => interpret(readingError.pendingText)}
                          >
                            Thử lại
                          </button>
                        )}
                        {readingError.canFallbackOffline && (
                          <>
                            <button
                              onClick={() =>
                                interpret(readingError.pendingText, {
                                  engineMode: "offline",
                                })
                              }
                            >
                              Tiếp tục Tarot Offline miễn phí
                            </button>
                            <button onClick={() => open("Gói dịch vụ")}>
                              Xem các gói nâng cấp
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  )}
                  <textarea
                    placeholder="Ghi chú riêng…"
                    value={session.note}
                    onChange={(e) => {
                      const next = { ...session, note: e.target.value };
                      latestNote.current = next.note;
                      T(next);
                      if (daily && !privacy.current)
                        save(next).catch(() => tell(storeError));
                    }}
                  />
                </div>
                <div className="mini">
                  {!daily && deck.length > 0 && (
                    <button onClick={extra}>+ Rút thêm</button>
                  )}
                  {!privateMode && (
                    <button disabled={busy} onClick={() => keep()}>
                      <Bookmark />
                      Lưu
                    </button>
                  )}
                  <button
                    onClick={() => {
                      open("Chia sẻ");
                      share(session, height).then(Preview);
                    }}
                  >
                    <Share2 />
                    Chia sẻ
                  </button>
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    ask(follow);
                  }}
                >
                  <input
                    placeholder="Hỏi thêm về trải bài…"
                    value={follow}
                    onChange={(e) => F(e.target.value)}
                    aria-label="Hỏi thêm về trải bài"
                  />
                  {follow.length > 0 && (
                    <small
                      style={{
                        fontSize: "11px",
                        opacity: 0.8,
                        marginRight: "6px",
                        color:
                          countUnicodeChars(follow) > MAX_FOLLOWUP_LENGTH
                            ? "#f87171"
                            : undefined,
                      }}
                      data-testid="followup-char-counter"
                    >
                      {countUnicodeChars(follow)}/{MAX_FOLLOWUP_LENGTH}
                    </small>
                  )}
                  <button
                    disabled={
                      busy || countUnicodeChars(follow) > MAX_FOLLOWUP_LENGTH
                    }
                    aria-label="Gửi"
                  >
                    <Send />
                  </button>
                </form>
              </aside>
            ))}
          {home && previousDraft >= 0 && (
            <button className="resume" onClick={restore}>
              <RotateCcw />
              Tiếp tục phiên
            </button>
          )}
          <footer>
            {home ? (
              <button onClick={() => start("asmr")}>
                <Headphones />
                Không gian ASMR
              </button>
            ) : (
              <button aria-label="Gom bài và về đầu" onClick={() => reset()}>
                <RotateCcw />
                <span>Gom bài & về đầu</span>
              </button>
            )}
            {asmr ? (
              <button onClick={() => Hide(true)}>Ẩn giao diện</button>
            ) : (
              home && (
                <div className="arcana-footer-links">
                  <button
                    onClick={() => {
                      setLegalTopic("limits");
                      open("Pháp lý & Hỗ trợ");
                    }}
                  >
                    <Scale />
                    Giới hạn &amp; Pháp lý
                  </button>
                  <button onClick={() => open("Cài đặt")}>
                    <LockKeyhole />
                    {privateMode ? "Phiên riêng tư" : "Dữ liệu lưu trên thiết bị"}
                  </button>
                </div>
              )
            )}
          </footer>
        </>
      )}
      {hide && (
        <button className="show" onClick={() => Hide(false)}>
          ✧ Hiện giao diện
        </button>
      )}
      {panel === "Chọn chủ đề" &&
        popup(
          panel,
          <>
            <p>
              Mình chưa rõ bạn muốn suy ngẫm về khía cạnh nào. Chọn một chủ đề
              để giữ nguyên câu hỏi và tiếp tục.
            </p>
            {topicNames.map((t) => (
              <button className="line" key={t} onClick={() => start("", t)}>
                {t}
                <ChevronRight />
              </button>
            ))}
          </>,
        )}
      {panel === "Kiểu trải bài" &&
        popup(
          panel,
          <>
            {Object.keys(spreads).map((k) => (
              <button
                className="line"
                key={k}
                onClick={() => {
                  A(k);
                  if (k !== "Tự do") B("");
                }}
              >
                {k}
                <small>
                  {k === "Tự do" ? free : spreads[k].length} lá{" "}
                  {k === spread ? "✓" : ""}
                </small>
              </button>
            ))}
            {spread === "Tự do" && (
              <label>
                Số lá
                <input
                  type="range"
                  min={1}
                  max={10}
                  value={free}
                  onChange={(e) => Free(+e.target.value)}
                />
                <button onClick={() => B("")}>Chọn</button>
              </label>
            )}
          </>,
        )}
      {panel === "Gói dịch vụ" &&
        popup(
          "Gói dịch vụ THE ARCANA",
          <PricingPanel
            publicConfig={publicConfig}
            auth={auth}
            onRequireAuth={() => open("Tài khoản")}
            onQuotaUpdated={(quota) =>
              setAuth((prev) => ({ ...prev, quota }))
            }
            onOpenLegal={(topic) => {
              setLegalTopic(topic);
              open("Pháp lý & Hỗ trợ");
            }}
            onNotify={tell}
          />,
        )}
      {panel === "Tài khoản" && !auth.authenticated && (
        <OneTapLoginModal
          open
          publicConfig={publicConfig}
          onClose={() => B("")}
          onAuthenticated={(next) => setAuth(next)}
          onOpenLegal={(topic) => {
            setLegalTopic(topic);
            open("Pháp lý & Hỗ trợ");
          }}
          onNotify={tell}
        />
      )}
      {panel === "Tài khoản" &&
        auth.authenticated &&
        popup(
          "Tài khoản & Quota sử dụng",
          <AccountPanel
            auth={auth}
            publicConfig={publicConfig}
            onAuthChange={(next) => setAuth(next)}
            onOpenPricing={() => open("Gói dịch vụ")}
            onOpenLegal={(topic) => {
              setLegalTopic(topic);
              open("Pháp lý & Hỗ trợ");
            }}
            onOpenAdminLab={
              auth.isAdmin
                ? () => {
                    B("");
                    setLabOpen(true);
                  }
                : undefined
            }
            onNotify={tell}
          />,
        )}
      {panel === "Pháp lý & Hỗ trợ" &&
        popup(
          "Thông tin pháp lý & Hỗ trợ",
          <LegalPanel initialTopic={legalTopic} />,
        )}
      {panel === "Cài đặt" &&
        popup(
          panel,
          <>
            <p>
              THE ARCANA kết hợp phòng trải bài Tarot 3D với chế độ Offline miễn
              phí trên thiết bị và tùy chọn luận giải Hybrid AI. Bài Tarot dùng
              để suy ngẫm biểu tượng, không tiên tri hay đọc suy nghĩ.
            </p>
            <div className="arcana-settings-mode-box">
              <strong>Chế độ luận giải mặc định</strong>
              <div className="arcana-mode-bar">
                <button
                  type="button"
                  className={
                    privateMode || hybridSettings.engineMode === "offline"
                      ? "arcana-mode-pill is-active"
                      : "arcana-mode-pill"
                  }
                  onClick={() => updateHybridSettings({ engineMode: "offline" })}
                >
                  <WifiOff size={14} /> Offline miễn phí
                </button>
                <button
                  type="button"
                  disabled={privateMode}
                  className={
                    !privateMode && hybridSettings.engineMode === "hybrid_ai"
                      ? "arcana-mode-pill is-active"
                      : "arcana-mode-pill"
                  }
                  onClick={() =>
                    updateHybridSettings({
                      engineMode: "hybrid_ai",
                      provider: "deepseek_ckey",
                    })
                  }
                >
                  <Sparkles size={14} /> Hybrid AI
                </button>
              </div>
              {privateMode && (
                <small className="arcana-muted-note">
                  Phiên riêng tư đang bật: mọi lượt đọc chạy 100% Offline trên thiết bị.
                </small>
              )}
            </div>
            {["Phong cách", "Độ dài"].map((n, i) => (
              <label key={n}>
                {n}
                <select
                  value={i ? settings.depth : settings.style}
                  onChange={(e) =>
                    update({ [i ? "depth" : "style"]: +e.target.value })
                  }
                >
                  {(i ? depths : styles).map((k, j) => (
                    <option key={j} value={j}>
                      {k}
                    </option>
                  ))}
                </select>
              </label>
            ))}
            <label>
              Cho phép bài ngược từ phiên sau
              <input
                type="checkbox"
                checked={settings.reverse}
                onChange={() => update({ reverse: !settings.reverse })}
              />
            </label>
            <label>
              Chất lượng đồ họa 3D
              <select
                value={settings.qualityMode ?? "auto"}
                disabled={settings.light}
                onChange={(e) =>
                  update({ qualityMode: e.target.value as QualityMode })
                }
              >
                <option value="auto">Tự động (Auto · Khuyên dùng)</option>
                <option value="performance">Hiệu năng (Performance)</option>
                <option value="high">Cao (High)</option>
                <option value="ultra">Siêu nét (Ultra · PC mạnh)</option>
              </select>
            </label>
            <label>
              Chế độ tương thích 2D (tắt 3D)
              <input
                type="checkbox"
                checked={settings.light}
                onChange={() => update({ light: !settings.light })}
              />
            </label>
            <label>
              Phiên riêng tư (chọn ở màn hình đầu)
              <input
                type="checkbox"
                disabled={!home}
                checked={privateMode}
                onChange={() => protect(!privateMode)}
              />
            </label>
            <button className="line" onClick={toggle}>
              Âm thanh {sound ? "đang bật" : "đang tắt"}
              <Headphones />
            </button>
            {["Gió đêm", "Nến", "Mưa", "Giấy"].map((k, i) => (
              <label key={k}>
                {k}
                <input
                  type="range"
                  value={settings.vol[i]}
                  onChange={(e) => {
                    let vol = settings.vol.slice();
                    vol[i] = +e.target.value;
                    update({ vol });
                  }}
                />
              </label>
            ))}
            <MemoryPanel
              key={String(privateMode)}
              privateMode={privateMode}
              busy={busy}
            />
            <button
              className="line"
              onClick={() => {
                setLegalTopic("terms");
                open("Pháp lý & Hỗ trợ");
              }}
            >
              Điều khoản, Bảo mật &amp; Giới hạn Tarot/AI
              <ChevronRight />
            </button>
            <p>{offline}</p>
            <button
              className="line"
              onClick={async () => {
                await status();
                let a = await navigator.storage.estimate();
                let b = await navigator.storage.persist();
                tell(
                  "Đã dùng " +
                    Math.round((a.usage || 0) / 1e6) +
                    " MB · " +
                    (b ? "Đã cấp" : "Chưa cấp") +
                    " quyền lưu bền vững",
                );
              }}
            >
              Kiểm tra và xin lưu bền vững
              <ChevronRight />
            </button>
            <p>
              Dữ liệu trình duyệt có thể bị xóa và không được ứng dụng mã hóa.
              Hãy sao lưu nhật ký.
            </p>
            <button
              onClick={async () => {
                if (privacy.current)
                  return tell(
                    "Tắt phiên riêng tư trước khi xóa toàn bộ dữ liệu.",
                  );
                if (!confirmPurge) {
                  setConfirmPurge(true);
                  tell(
                    "Nhấn thêm lần nữa để xác nhận xóa toàn bộ nhật ký, bộ nhớ dài hạn và tùy chọn.",
                  );
                  return;
                }
                if (importing) return tell("Hãy đợi nhập gói xong.");
                cancel();
                pending.current++;
                try {
                  await manage("purge");
                  await clearAll();
                } catch {
                  return tell(storeError);
                }
                setConfirmPurge(false);
                setPackName("");
                setDrafts([]);
                reset(false);
                J([]);
                V(defaults);
                tell("Đã xóa toàn bộ dữ liệu cá nhân trên thiết bị.");
              }}
            >
              {confirmPurge ? "Xác nhận xóa toàn bộ dữ liệu" : "Xóa dữ liệu cá nhân"}
            </button>
          </>,
        )}
      {["Thư viện", "Nhật ký"].includes(panel) &&
        popup(
          panel,
          <>
            <div className="row">
              <Search />
              <input
                value={search}
                onChange={(e) => U(e.target.value)}
                placeholder="Tìm kiếm…"
              />
              <select value={filter} onChange={(e) => G(e.target.value)}>
                <option value="">Tất cả</option>
                {(panel === "Thư viện" ? suits : topicNames).map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
            </div>
            {panel === "Thư viện" ? (
              <div className="grid">
                {cards
                  .filter(
                    (c) =>
                      (!filter || filter === suits[c.s]) &&
                      norm(
                        c.name + " " + c.en + " " + c.light + " " + c.shade,
                      ).includes(norm(search)),
                  )
                  .map((c) => (
                    <button
                      key={c.id}
                      onClick={() => I({ id: c.id, rev: false })}
                    >
                      {c.image ? <img loading="lazy" src={c.image} alt={c.name} /> : null}
                      {c.name}
                    </button>
                  ))}
              </div>
            ) : (
              <>
                <div className="mini">
                  <button
                    onClick={() =>
                      download(
                        URL.createObjectURL(
                          new Blob([JSON.stringify(history)], {
                            type: "application/json",
                          }),
                        ),
                        "arcana.json",
                      )
                    }
                  >
                    Xuất JSON
                  </button>
                  <label>
                    Nhập JSON
                    <input
                      type="file"
                      accept=".json"
                      hidden
                      onChange={async (e) => {
                        try {
                          let list = schema
                            .array()
                            .parse(JSON.parse(await e.target.files![0].text()));
                          for (let s of list)
                            if (!(await (await db).get("sessions", s.id)))
                              await save(s);
                          open("Nhật ký");
                        } catch {
                          tell("Không thể nhập bản sao này.");
                        }
                      }}
                    />
                  </label>
                </div>
                {!history.length && <p>Chưa có phiên nào được lưu.</p>}
                {history
                  .filter(
                    (s) =>
                      (!filter || s.topic === filter) &&
                      norm(
                        s.question + " " + s.note + " " + s.messages.join(" "),
                      ).includes(norm(search)),
                  )
                  .map((s) => (
                    <div className="line" key={s.id}>
                      <button onClick={() => resume(s)}>
                        {s.date} · {s.question}
                      </button>
                      <button
                        aria-label="Xóa"
                        onClick={async () => {
                          if (confirmDeleteId !== s.id) {
                            setConfirmDeleteId(s.id);
                            tell("Nhấn biểu tượng xóa lần nữa để xác nhận xóa phiên này.");
                            return;
                          }
                          setConfirmDeleteId(null);
                          await save(s, true);
                          open("Nhật ký");
                        }}
                      >
                        {confirmDeleteId === s.id ? <Check /> : <Trash2 />}
                      </button>
                    </div>
                  ))}
              </>
            )}
          </>,
        )}
      {panel === "Chia sẻ" &&
        session &&
        popup(
          panel,
          <>
            <select
              value={height}
              onChange={(e) => {
                Height(+e.target.value);
                share(session, +e.target.value).then(Preview);
              }}
            >
              {[1920, 1080, 1350].map((h) => (
                <option key={h} value={h}>
                  1080 × {h}
                </option>
              ))}
            </select>
            {preview ? (
              <img className="preview" src={preview} alt="Xem trước ảnh chia sẻ trải bài" />
            ) : (
              <p>Đang tạo ảnh xem trước…</p>
            )}
            <button
              className="gold"
              disabled={!preview}
              onClick={() => preview && download(preview, "Arcana.png")}
            >
              Lưu ảnh PNG
            </button>
          </>,
        )}
      {inspect && (
        <div className="veil" onClick={() => I(undefined)}>
          <section className="inspect" onClick={(e) => e.stopPropagation()}>
            <div className="row">
              <h2>{cards[inspect.id].name}</h2>
              <button aria-label="Đóng lá" onClick={() => I(undefined)}>
                <X />
              </button>
            </div>
            <div className="viewer">
              <CardInspectViewer card={inspect} />
            </div>
            {[cards[inspect.id]].map((c) => (
              <div key={c.id}>
                <small>
                  {c.en} · {c.symbol} · {suits[c.s]} {c.element}
                </small>
                <p>Xuôi · {c.up}</p>
                <p>Ngược · {c.down}</p>
                <p>{c.tip}</p>
                <small>
                  Chủ đề · {c.light} / {c.shade}
                </small>
              </div>
            ))}
          </section>
        </div>
      )}
      {notice && <div role="status">{notice}</div>}
      <PerfDebugPanel
        qualityMode={settings.qualityMode ?? "auto"}
        onChangeQuality={(mode) => update({ qualityMode: mode })}
      />
    </main>
    <AdminPortalModal
      open={adminRouteOpen && !isEffectiveAdmin}
      adminToken={adminToken}
      onClose={closeAdminConsole}
      onAdminTokenChange={(tok) => setAdminToken(tok)}
      onAuthRefreshed={(nextAuth) => setAuth(nextAuth)}
      onCkeyConfigLoaded={(cfg) => {
        setCkeyConfig(cfg);
        fetchConsumerPublicConfig().then((c) => setPublicConfig(c)).catch(() => {});
      }}
      onTelemetryLoaded={(t) => setTelemetry(t)}
      onNotify={tell}
    />
    {isEffectiveAdmin && (labOpen || adminRouteOpen) && (
      <HybridDeveloperLabModal
        open
        onClose={closeAdminConsole}
        privateMode={privateMode}
        hybridSettings={hybridSettings}
        ckeyConfig={ckeyConfig}
        adminToken={adminToken}
        adminAuthenticated={isEffectiveAdmin}
        onAdminTokenChange={(tok) => {
          setAdminToken(tok);
          if (!tok && !auth.isAdmin) setLabOpen(false);
        }}
        onUpdateHybridSettings={updateHybridSettings}
        onCkeyConfigChange={(cfg) => {
          setCkeyConfig(cfg);
          fetchConsumerPublicConfig().then((c) => setPublicConfig(c)).catch(() => {});
        }}
        onNotify={tell}
        engineMode={hybridSettings.engineMode}
        provider={hybridSettings.provider}
        model={hybridSettings.model}
        hybridDepth={hybridSettings.hybridDepth}
        telemetry={telemetry}
        corpusReport={corpusReport}
        availableModels={availableModels}
        geminiConsentGranted={geminiConsent}
        onSelectEngineMode={(mode) => updateHybridSettings({ engineMode: mode })}
        onSelectProvider={(provider) => updateHybridSettings({ provider })}
        onSelectModel={(model) => updateHybridSettings({ model })}
        onSelectHybridDepth={(hybridDepth) =>
          updateHybridSettings({ hybridDepth })
        }
        onToggleGeminiConsent={(granted) => setGeminiConsent(granted)}
        onCorpusReportUpdate={(report) => setCorpusReport(report)}
        onTelemetryUpdate={(next) => setTelemetry(next)}
        onModelsUpdate={(models) => setAvailableModels(models)}
      />
    )}
    </>
  );
}

