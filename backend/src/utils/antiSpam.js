const DISPOSABLE_DOMAINS = new Set([
  'mailinator.com',
  'guerrillamail.com',
  'guerrillamail.net',
  'guerrillamail.org',
  'guerrillamailblock.com',
  '10minutemail.com',
  '10minutemail.net',
  'tempmail.com',
  'temp-mail.org',
  'temp-mail.io',
  'yopmail.com',
  'yopmail.fr',
  'trashmail.com',
  'trashmail.net',
  'getnada.com',
  'nada.email',
  'maildrop.cc',
  'sharklasers.com',
  'dispostable.com',
  'fakeinbox.com',
  'burnermail.io',
  'mohmal.com',
  'minutemail.com',
  'throwawaymail.com',
  'tempmailaddress.com',
  'emailondeck.com',
  'mailnesia.com',
  'mytemp.email',
  'dropmail.me',
  'gmial.com',
  'spamgourmet.com',
  'inboxkitten.com',
  'mailcatch.com'
]);

function isDisposableEmail(email) {
  const s = String(email || '').trim().toLowerCase();
  const at = s.lastIndexOf('@');
  if (at === -1) return false;
  const domain = s.slice(at + 1);
  return DISPOSABLE_DOMAINS.has(domain);
}

/**
 * Rejects automated bots that fill a hidden honeypot field or submit instantly.
 */
function validateHoneypotAndTiming({ website, formLoadedAt } = {}, minElapsedMs = 1200) {
  if (website !== undefined && website !== null && String(website).trim() !== '') {
    return { ok: false, error: 'Registration rejected.' };
  }
  if (formLoadedAt !== undefined && formLoadedAt !== null && formLoadedAt !== '') {
    const loadedTs = Number(formLoadedAt);
    if (Number.isFinite(loadedTs) && loadedTs > 0) {
      const elapsed = Date.now() - loadedTs;
      if (elapsed >= 0 && elapsed < minElapsedMs) {
        return { ok: false, error: 'Please take a moment to complete the form before submitting.' };
      }
    }
  }
  return { ok: true };
}

function isStrongPassword(password) {
  const s = String(password || '');
  return s.length >= 8 && /[A-Za-z]/.test(s) && /\d/.test(s);
}

module.exports = {
  DISPOSABLE_DOMAINS,
  isDisposableEmail,
  validateHoneypotAndTiming,
  isStrongPassword
};
