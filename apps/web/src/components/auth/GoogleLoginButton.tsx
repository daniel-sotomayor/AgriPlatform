import { useEffect, useRef, useState } from 'react';

const CLIENT_ID = (import.meta.env.VITE_GOOGLE_CLIENT_ID || '').trim();
const GSI_SRC = 'https://accounts.google.com/gsi/client';

interface GoogleCredentialResponse {
  credential?: string;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: {
          initialize: (config: {
            client_id: string;
            callback: (response: GoogleCredentialResponse) => void;
          }) => void;
          renderButton: (
            element: HTMLElement,
            options: {
              theme?: string;
              size?: string;
              width?: number;
              text?: string;
              shape?: string;
            },
          ) => void;
        };
      };
    };
  }
}

let gsiPromise: Promise<void> | null = null;

function loadGsiScript(): Promise<void> {
  if (window.google?.accounts?.id) return Promise.resolve();
  if (!gsiPromise) {
    gsiPromise = new Promise<void>((resolve, reject) => {
      const existing = document.getElementById('gsi-script');
      if (existing) {
        existing.addEventListener('load', () => resolve());
        existing.addEventListener('error', () => reject(new Error('GSI script failed')));
        return;
      }
      const script = document.createElement('script');
      script.id = 'gsi-script';
      script.src = GSI_SRC;
      script.async = true;
      script.defer = true;
      script.onload = () => resolve();
      script.onerror = () => reject(new Error('GSI script failed'));
      document.head.appendChild(script);
    });
  }
  return gsiPromise;
}

interface GoogleLoginButtonProps {
  onSuccess: (credential: string) => void | Promise<void>;
  mode?: 'continue' | 'signup';
}

export default function GoogleLoginButton({ onSuccess, mode = 'continue' }: GoogleLoginButtonProps) {
  const buttonRef = useRef<HTMLDivElement>(null);
  const callbackRef = useRef(onSuccess);
  callbackRef.current = onSuccess;

  const enabled = Boolean(CLIENT_ID);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!enabled || failed) return;
    let cancelled = false;

    loadGsiScript()
      .then(() => {
        if (cancelled || !buttonRef.current || !window.google?.accounts?.id) return;
        window.google.accounts.id.initialize({
          client_id: CLIENT_ID,
          callback: (response) => {
            if (response?.credential) {
              void callbackRef.current(response.credential);
            }
          },
        });
        window.google.accounts.id.renderButton(buttonRef.current, {
          theme: 'outline',
          size: 'large',
          width: 320,
          text: mode === 'signup' ? 'signup_with' : 'continue_with',
          shape: 'rectangular',
        });
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });

    return () => {
      cancelled = true;
    };
  }, [enabled, failed, mode]);

  if (!enabled || failed) return null;

  return (
    <div className="my-5" data-testid="google-login-button">
      <div className="relative flex items-center mb-4">
        <div className="flex-1 border-t border-gray-200 dark:border-gray-700" />
        <span className="px-3 text-sm text-gray-500 dark:text-gray-400">o continúa con</span>
        <div className="flex-1 border-t border-gray-200 dark:border-gray-700" />
      </div>
      <div className="flex justify-center">
        <div ref={buttonRef} />
      </div>
    </div>
  );
}
