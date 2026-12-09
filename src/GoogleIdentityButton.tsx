import { useEffect, useRef } from 'react';
import { api } from './api';

type GoogleIdentity = {
  initialize: (settings: { client_id: string; nonce: string; callback: (result: { credential: string }) => void }) => void;
  renderButton: (container: HTMLElement, options: { theme: 'filled_blue'; size: 'large'; shape: 'pill'; text: 'signup_with' | 'continue_with'; width: number }) => void;
};

let scriptLoad: Promise<GoogleIdentity> | undefined;
function loadGoogle() {
  const googleWindow = window as Window & { google?: { accounts: { id: GoogleIdentity } } };
  const identity = googleWindow.google?.accounts.id;
  if (identity) return Promise.resolve(identity);
  return scriptLoad ??= new Promise<GoogleIdentity>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    const fail = () => { script.remove(); scriptLoad = undefined; reject(new Error('Google sign-in could not load.')); };
    script.onerror = fail;
    script.onload = () => {
      const loaded = googleWindow.google?.accounts.id;
      if (loaded) resolve(loaded);
      else fail();
    };
    document.head.appendChild(script);
  });
}

export default function GoogleIdentityButton({ register, onCredential, onError }: {
  register: boolean;
  onCredential: (credential: string) => void;
  onError: (message: string) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const handlers = useRef({ onCredential, onError });
  useEffect(() => { handlers.current = { onCredential, onError }; }, [onCredential, onError]);
  useEffect(() => {
    let active = true;
    const container = ref.current;
    let observer: ResizeObserver | undefined;
    async function render() {
      try {
        const { clientId, nonce } = await api<{ clientId: string; nonce: string }>('/auth/google/identity');
        if (!active || !container) return;
        const identity = await loadGoogle();
        if (!active) return;
        identity.initialize({ client_id: clientId, nonce, callback: ({ credential }) => {
          if (active) handlers.current.onCredential(credential);
        } });
        let renderedWidth = 0;
        const alignButton = () => {
          if (!active) return;
          const width = Math.min(400, container.clientWidth);
          if (width === 0 || width === renderedWidth) return;
          renderedWidth = width;
          container.replaceChildren();
          identity.renderButton(container, {
            theme: 'filled_blue',
            size: 'large',
            shape: 'pill',
            text: register ? 'signup_with' : 'continue_with',
            width,
          });
        };
        alignButton();
        observer = new ResizeObserver(alignButton);
        observer.observe(container);
      } catch (error) {
        if (active) handlers.current.onError(error instanceof Error ? error.message : 'Google sign-in is unavailable.');
      }
    }
    const start = window.setTimeout(() => void render(), 0);
    return () => {
      active = false;
      window.clearTimeout(start);
      observer?.disconnect();
      container?.replaceChildren();
    };
  }, [register]);
  return <div className="account-google-frame"><div ref={ref} className="account-google-button" /></div>;
}
