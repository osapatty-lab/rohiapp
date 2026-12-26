import React, { useEffect, useState } from 'react';
import { useDispatch } from 'react-redux';
import { socialLogin } from '../../store/slices/authSlice';
import { addToast } from '../../store/slices/uiSlice';
import Modal from '../common/Modal';

export default function SocialAuthModal({
  provider,
  defaultEmail = '',
  mode = 'signin',
  onClose,
  onSuccess
}) {
  const dispatch = useDispatch();
  const [email, setEmail] = useState(defaultEmail);
  const [name, setName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [localError, setLocalError] = useState('');

  useEffect(() => {
    setEmail(defaultEmail || '');
    setName('');
    setLocalError('');
  }, [provider, defaultEmail]);

  const providerLabel = provider === 'facebook' ? 'Facebook' : 'Google';
  const actionVerb = mode === 'signup' ? 'sign up' : 'sign in';

  const handleSubmit = async (e) => {
    e.preventDefault();
    const cleanedEmail = email.trim().toLowerCase();
    if (!cleanedEmail || !provider) return;

    setLocalError('');
    setSubmitting(true);
    const res = await dispatch(
      socialLogin({
        provider,
        email: cleanedEmail,
        username: name.trim() || cleanedEmail.split('@')[0]
      })
    );
    setSubmitting(false);

    if (socialLogin.fulfilled.match(res)) {
      const msg = res.payload.isNewUser
        ? `Account created with ${providerLabel}!`
        : `Signed in with ${providerLabel}!`;
      dispatch(addToast({ type: 'success', message: msg }));
      onClose();
      if (onSuccess) onSuccess(res.payload);
    } else {
      const message = res.payload || `${providerLabel} authentication failed. Please try again.`;
      setLocalError(message);
      dispatch(addToast({ type: 'error', message }));
    }
  };

  return (
    <Modal
      isOpen={Boolean(provider)}
      onClose={onClose}
      title={`Continue with ${providerLabel}`}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <p className="text-xs text-slate-500">
          Enter your {providerLabel} email to {actionVerb} and save your RohiApp account securely.
        </p>
        {localError && (
          <div
            role="alert"
            className="rounded-xl bg-rose-50 p-3 text-xs font-semibold text-rose-700 dark:bg-rose-950/50 dark:text-rose-200"
          >
            {localError}
          </div>
        )}
        <div>
          <label htmlFor="social-auth-email" className="mb-1 block text-xs font-bold">
            {providerLabel} Email
          </label>
          <input
            id="social-auth-email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={provider === 'google' ? 'you@gmail.com' : 'you@example.com'}
            className="input"
          />
        </div>
        <div>
          <label htmlFor="social-auth-name" className="mb-1 block text-xs font-bold">
            Full Name {mode === 'signin' ? '(optional for returning users)' : ''}
          </label>
          <input
            id="social-auth-name"
            type="text"
            autoComplete="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., Grace Mensah"
            className="input"
          />
        </div>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="btn-secondary">
            Cancel
          </button>
          <button type="submit" disabled={submitting} className="btn-primary">
            {submitting ? 'Connecting...' : 'Continue'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
