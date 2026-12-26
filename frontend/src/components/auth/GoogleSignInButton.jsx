import React, { useEffect, useRef, useState } from 'react';
import { useDispatch } from 'react-redux';
import api from '../../services/api';
import { socialLogin } from '../../store/slices/authSlice';
import { addToast } from '../../store/slices/uiSlice';

let gsiLoadPromise = null;
function loadGoogleScript() {
  if (typeof window === 'undefined') return Promise.reject(new Error('No window'));
  if (window.google?.accounts?.id) return Promise.resolve();
  if (gsiLoadPromise) return gsiLoadPromise;

  gsiLoadPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector('script[src="https://accounts.google.com/gsi/client"]');
    if (existing) {
      existing.addEventListener('load', resolve, { once: true });
      existing.addEventListener('error', reject, { once: true });
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = resolve;
    script.onerror = reject;
    document.head.appendChild(script);
  });
  return gsiLoadPromise;
}

/**
 * Renders the official Google Identity Services button that opens the user's
 * real verified Gmail account picker and sends the signed Google ID token to /api/auth/social.
 */
export default function GoogleSignInButton({ mode = 'signin', onSuccess }) {
  const dispatch = useDispatch();
  const btnRef = useRef(null);
  const [clientId, setClientId] = useState(
    () => (process.env.GOOGLE_CLIENT_ID || '').trim()
  );
  const [loadingConfig, setLoadingConfig] = useState(!clientId);
  const [gsiReady, setGsiReady] = useState(false);

  useEffect(() => {
    if (clientId) return;
    let active = true;
    api
      .get('/public/auth-config')
      .then((res) => {
        if (!active) return;
        const id = String(res.data?.googleClientId || '').trim();
        setClientId(id);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingConfig(false);
      });
    return () => {
      active = false;
    };
  }, [clientId]);

  useEffect(() => {
    if (!clientId || !btnRef.current) return;
    let active = true;
    loadGoogleScript()
      .then(() => {
        if (!active || !window.google?.accounts?.id || !btnRef.current) return;
        window.google.accounts.id.initialize({
          client_id: clientId,
          callback: async (response) => {
            if (!response?.credential) return;
            const res = await dispatch(
              socialLogin({ provider: 'google', idToken: response.credential })
            );
            if (socialLogin.fulfilled.match(res)) {
              dispatch(
                addToast({
                  type: 'success',
                  message: res.payload.isNewUser
                    ? `Welcome! Account created with Google (@${res.payload.user.username}).`
                    : `Signed in with Google as @${res.payload.user.username}!`
                })
              );
              if (onSuccess) onSuccess(res.payload);
            } else {
              dispatch(
                addToast({
                  type: 'error',
                  message: res.payload || 'Google sign-in failed. Please try again.'
                })
              );
            }
          }
        });
        btnRef.current.innerHTML = '';
        window.google.accounts.id.renderButton(btnRef.current, {
          type: 'standard',
          theme: 'outline',
          size: 'large',
          shape: 'pill',
          text: mode === 'signup' ? 'signup_with' : 'continue_with',
          width: 320
        });
        setGsiReady(true);
      })
      .catch(() => {
        if (active) setGsiReady(false);
      });

    return () => {
      active = false;
    };
  }, [clientId, dispatch, mode, onSuccess]);

  if (loadingConfig) {
    return (
      <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900">
        Checking Google Sign-In...
      </div>
    );
  }

  if (!clientId) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-center text-xs text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-200">
        Verified Google Sign-In will appear here once the church admin adds the Google OAuth Client ID in Admin &rarr; System Config.
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-1.5">
      <div ref={btnRef} className="flex min-h-[44px] w-full justify-center" />
      {!gsiReady && (
        <span className="text-[11px] text-slate-400">Loading Google account picker...</span>
      )}
    </div>
  );
}
