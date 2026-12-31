import { useEffect, useRef, useState } from 'react';

export function GoogleButton({ onCredential, disabled }) {
  const slot = useRef(null);
  const callback = useRef(onCredential);
  callback.current = onCredential;
  const [notice, setNotice] = useState('');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const script = document.createElement('script');
    async function load() {
      const response = await fetch('/api/auth/google', { signal: controller.signal });
      if (!response.ok) throw new Error();
      const client_id = await response.text();
      if (!client_id || !slot.current) return;
      if (!window.google?.accounts?.id) {
        await new Promise((resolve, reject) => {
          script.onload = resolve;
          script.onerror = reject;
          script.src = 'https://accounts.google.com/gsi/client';
          document.head.append(script);
        });
      }
      if (controller.signal.aborted) return;
      const google = window.google.accounts.id;
      google.initialize({ client_id, callback: ({credential}) => callback.current(credential) });
      google.renderButton(slot.current, {theme:'outline', size:'large', width:Math.min(400,slot.current.clientWidth)});
      setReady(true);
    }
    load().catch(() => {
      if (!controller.signal.aborted) setNotice('Google sign-in is unavailable. Use your password.');
    });
    return () => { controller.abort(); script.remove(); };
  }, []);

  return <>
    <div className="divider">or</div>
    <div ref={slot} inert={disabled} className="google-slot" />
    {!ready && <button className="google-login" type="button" disabled={disabled}
      onClick={() => setNotice('Google sign-in is not configured yet. Please use your email and password.')}>
      <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24">
        <path fill="#4285f4" d="M22.6 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.94a5.1 5.1 0 0 1-2.2 3.34v2.77h3.57c2.09-1.92 3.29-4.74 3.29-8.12"/>
        <path fill="#34a853" d="M12 23c2.97 0 5.46-.98 7.31-2.63l-3.57-2.77a6.66 6.66 0 0 1-10-3.5H2.06v2.85A11 11 0 0 0 12 23"/>
        <path fill="#fbbc05" d="M5.74 14.1a6.7 6.7 0 0 1 0-4.2V7.05H2.06a11 11 0 0 0 0 9.9z"/>
        <path fill="#ea4335" d="M12 5.37c1.62 0 3.07.56 4.21 1.65l3.16-3.16A10.6 10.6 0 0 0 12 1a11 11 0 0 0-9.94 6.05L5.74 9.9A6.6 6.6 0 0 1 12 5.37"/>
      </svg>Sign in with Google
    </button>}
    {notice && !ready && <p role="status">{notice}</p>}
  </>;
}
