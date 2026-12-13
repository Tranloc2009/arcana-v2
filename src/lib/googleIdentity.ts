/**
 * Official Google Identity Services (GIS) Client Loader (§2 & §6).
 *
 * Security Guarantees:
 * - Loads official `https://accounts.google.com/gsi/client` lazily ONLY when a server-side
 *   `GOOGLE_CLIENT_ID` is configured.
 * - Requests ONLY standard Google ID Token identity claims (handled natively by GIS — NEVER
 *   requests Gmail, Drive, or Contacts scopes).
 * - NEVER persists Google credentials, ID tokens, or access tokens in `localStorage` or
 *   `sessionStorage`. The transient JWT credential is sent directly to `POST /api/auth/google/verify`
 *   which sets a server-side 30-day `HttpOnly` cookie.
 */

const GIS_SCRIPT_URL = 'https://accounts.google.com/gsi/client';

export interface GisCredentialResponse {
  credential?: string;
  select_by?: string;
}

export interface GisPromptMomentNotification {
  isNotDisplayed?: () => boolean;
  isSkippedMoment?: () => boolean;
  isDismissedMoment?: () => boolean;
  getNotDisplayedReason?: () => string;
  getSkippedReason?: () => string;
}

interface GoogleAccountsIdApi {
  initialize: (config: {
    client_id: string;
    callback: (response: GisCredentialResponse) => void;
    auto_select?: boolean;
    cancel_on_tap_outside?: boolean;
    context?: 'signin' | 'signup' | 'use';
    use_fedcm_for_prompt?: boolean;
    itp_support?: boolean;
  }) => void;
  renderButton: (
    parent: HTMLElement,
    options: {
      type?: 'standard' | 'icon';
      theme?: 'outline' | 'filled_blue' | 'filled_black';
      size?: 'large' | 'medium' | 'small';
      text?: 'signin_with' | 'signup_with' | 'continue_with' | 'signin';
      shape?: 'rectangular' | 'pill' | 'circle' | 'square';
      logo_alignment?: 'left' | 'center';
      width?: number | string;
      locale?: string;
    }
  ) => void;
  prompt: (momentListener?: (notification: GisPromptMomentNotification) => void) => void;
  cancel: () => void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: GoogleAccountsIdApi;
      };
    };
  }
}

let scriptLoadPromise: Promise<boolean> | null = null;
let initializedClientId: string | null = null;
let activeCredentialCallback: ((credential: string) => void) | null = null;

export function loadGoogleIdentityScript(): Promise<boolean> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.resolve(false);
  }
  if (window.google?.accounts?.id) {
    return Promise.resolve(true);
  }
  if (scriptLoadPromise) {
    return scriptLoadPromise;
  }

  scriptLoadPromise = new Promise<boolean>((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${GIS_SCRIPT_URL}"]`
    );
    if (existing) {
      existing.addEventListener('load', () => resolve(Boolean(window.google?.accounts?.id)), {
        once: true,
      });
      existing.addEventListener('error', () => resolve(false), { once: true });
      return;
    }

    const script = document.createElement('script');
    script.src = GIS_SCRIPT_URL;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve(Boolean(window.google?.accounts?.id));
    script.onerror = () => {
      scriptLoadPromise = null;
      resolve(false);
    };
    document.head.appendChild(script);
  });

  return scriptLoadPromise;
}

export async function initializeGoogleIdentity(params: {
  clientId: string;
  onCredential: (credential: string) => void;
  triggerOneTap?: boolean;
}): Promise<boolean> {
  const loaded = await loadGoogleIdentityScript();
  const idApi = window.google?.accounts?.id;
  if (!loaded || !idApi) return false;

  activeCredentialCallback = params.onCredential;

  if (initializedClientId !== params.clientId) {
    idApi.initialize({
      client_id: params.clientId,
      callback: (response) => {
        if (response?.credential && activeCredentialCallback) {
          activeCredentialCallback(response.credential);
        }
      },
      auto_select: false,
      cancel_on_tap_outside: true,
      context: 'signin',
      use_fedcm_for_prompt: true,
      itp_support: true,
    });
    initializedClientId = params.clientId;
  }

  if (params.triggerOneTap) {
    try {
      idApi.prompt();
    } catch {
      // Fallback gracefully to the rendered standard Google button (§2)
    }
  }

  return true;
}

export function renderOfficialGoogleButton(
  container: HTMLElement,
  options?: { width?: number }
): boolean {
  const idApi = window.google?.accounts?.id;
  if (!idApi) return false;
  container.innerHTML = '';
  idApi.renderButton(container, {
    type: 'standard',
    theme: 'filled_black',
    size: 'large',
    text: 'continue_with',
    shape: 'pill',
    logo_alignment: 'left',
    locale: 'vi',
    width: options?.width ?? 310,
  });
  return true;
}

export function cancelGoogleOneTap(): void {
  try {
    window.google?.accounts?.id?.cancel();
  } catch {
    // ignore cleanup errors
  }
}
