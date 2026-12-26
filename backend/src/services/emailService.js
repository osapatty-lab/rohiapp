const nodemailer = require('nodemailer');
const env = require('../config/env');
const { query } = require('../config/db');

function escapeHtml(val = '') {
  return String(val)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function primaryClientUrl() {
  return String(env.clientUrl || 'https://rohiapp.pages.dev')
    .split(',')[0]
    .trim()
    .replace(/\/$/, '');
}

function parseFromAddress(from, fallbackName) {
  const str = String(from || '').trim();
  const match = str.match(/^(.*?)\s*<([^>]+)>$/);
  if (match) {
    return {
      name: match[1].trim().replace(/^"|"$/g, '') || fallbackName,
      email: match[2].trim()
    };
  }
  return { name: fallbackName, email: str };
}

async function getChurchAndEmailConfig() {
  let church = {
    name: 'The Rohi Church',
    tagline: 'Loving God, making disciples',
    address: '',
    service_times: '',
    phone: '',
    email: 'hello@therohichurch.org'
  };
  let appName = 'RohiApp';
  let smtpDb = {};

  try {
    const { rows } = await query(
      `SELECT key, value FROM system_settings WHERE key IN ('church_info', 'branding', 'smtp')`
    );
    for (const row of rows) {
      if (row.key === 'church_info' && row.value) church = { ...church, ...row.value };
      if (row.key === 'branding' && row.value?.app_name) appName = row.value.app_name;
      if (row.key === 'smtp' && row.value) smtpDb = row.value;
    }
  } catch {
    // Fall back safely to defaults and env vars when DB is unreachable in unit tests
  }

  const host = (env.smtpHost || smtpDb.host || '').trim();
  const port = Number(env.smtpPort || smtpDb.port || 587) || 587;
  const user = (env.smtpUser || smtpDb.user || '').trim();
  const pass = String(env.smtpPass || smtpDb.pass || '').replace(/\s+/g, '');
  const apiKey = String(
    smtpDb.api_key || env.brevoApiKey || env.resendApiKey || ''
  ).trim();
  const provider = String(
    smtpDb.provider ||
      (env.brevoApiKey ? 'brevo' : env.resendApiKey ? 'resend' : host ? 'smtp' : 'brevo')
  ).toLowerCase();

  const fromAddress = (
    smtpDb.from ||
    (env.emailFrom && env.emailFrom !== 'noreply@faithflow.app' ? env.emailFrom : '') ||
    user ||
    church.email ||
    'noreply@rohiapp.pages.dev'
  ).trim();
  const from = fromAddress.includes('<') ? fromAddress : `${church.name} <${fromAddress}>`;

  return {
    church,
    appName,
    smtp: { provider, apiKey, host, port, user, pass, from }
  };
}

function isSmtpConfiguredSync() {
  return Boolean(
    env.brevoApiKey || env.resendApiKey || (env.smtpHost && env.smtpUser && env.smtpPass)
  );
}

function formatMailError(err, smtp = {}) {
  const code = String(err?.code || '').toUpperCase();
  const msg = String(err?.message || 'Unknown email error');
  if (
    code === 'ETIMEDOUT' ||
    code === 'ESOCKET' ||
    code === 'ECONNREFUSED' ||
    /timeout|timed out/i.test(msg)
  ) {
    return `SMTP connection timed out on port ${smtp.port || 587}. Free cloud hosts like Render block outbound SMTP ports (25/465/587). Switch Email Method to Brevo (Free HTTPS API) or Resend above to send emails reliably over HTTPS.`;
  }
  if (code === 'EAUTH' || /535|invalid login|username and password not accepted/i.test(msg)) {
    return 'SMTP authentication failed — check your church email and 16-character Gmail App Password.';
  }
  return msg;
}

async function dispatchMail({ smtp, church, to, subject, text, html }) {
  const sender = parseFromAddress(smtp.from, church.name || 'The Rohi Church');

  // 1. Brevo HTTPS API (works on Render Free Tier — port 443, 300 free emails/day)
  if ((smtp.provider === 'brevo' || env.brevoApiKey) && smtp.apiKey) {
    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      signal: AbortSignal.timeout(12000),
      headers: {
        'api-key': smtp.apiKey,
        'Content-Type': 'application/json',
        Accept: 'application/json'
      },
      body: JSON.stringify({
        sender: { name: sender.name, email: sender.email },
        to: [{ email: to }],
        subject,
        htmlContent: html,
        textContent: text
      })
    });
    if (!res.ok) {
      const body = await res.text().catch(() => '');
      throw new Error(`Brevo API error (${res.status}): ${body.slice(0, 220)}`);
    }
    return { sent: true, provider: 'brevo' };
  }

  // 2. Resend HTTPS API (works on Render Free Tier — port 443)
  if ((smtp.provider === 'resend' || env.resendApiKey) && smtp.apiKey) {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      signal: AbortSignal.timeout(12000),
      headers: {
        Authorization: `Bearer ${smtp.apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        from: smtp.from,
        to: [to],
        subject,
        html,
        text
      })
    });
    if (!res.ok) {
      const body = await res.text().catch(() => '');
      throw new Error(`Resend API error (${res.status}): ${body.slice(0, 220)}`);
    }
    return { sent: true, provider: 'resend' };
  }

  // 3. Standard SMTP (local dev / paid servers that allow outbound SMTP)
  if (!smtp.host || !smtp.user || !smtp.pass) {
    return {
      sent: false,
      error:
        'Email delivery is not configured yet. Choose Brevo (Free HTTPS API) and paste your API key, or configure SMTP.'
    };
  }

  const transporter = nodemailer.createTransport({
    host: smtp.host,
    port: smtp.port,
    secure: smtp.port === 465,
    family: 4,
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
    auth: {
      user: smtp.user,
      pass: smtp.pass
    }
  });
  await transporter.sendMail({
    from: smtp.from,
    to,
    subject,
    text,
    html
  });
  return { sent: true, provider: 'smtp' };
}

function buildChurchEmailLayout({ church, appName, heading, bodyHtml, ctaLabel, ctaUrl, footerNote }) {
  const safeChurch = escapeHtml(church.name || 'The Rohi Church');
  const safeTagline = escapeHtml(church.tagline || '');
  const safeApp = escapeHtml(appName || 'RohiApp');
  const details = [
    church.address ? escapeHtml(church.address) : '',
    church.service_times ? escapeHtml(church.service_times) : '',
    church.phone ? escapeHtml(church.phone) : '',
    church.email ? escapeHtml(church.email) : ''
  ]
    .filter(Boolean)
    .join(' &middot; ');

  return `<!doctype html>
<html lang="en">
<body style="margin:0;padding:24px;background:#F7FAF7;font-family:Inter,Segoe UI,Arial,sans-serif;color:#111A14;">
  <div style="max-width:560px;margin:0 auto;background:#FFFFFF;border:1px solid #D7E6DC;border-radius:16px;overflow:hidden;">
    <div style="background:#009833;padding:20px 28px;color:#FFFFFF;">
      <p style="margin:0;font-size:20px;font-weight:800;letter-spacing:-0.01em;">${safeApp}</p>
      <p style="margin:4px 0 0;font-size:13px;opacity:0.92;">${safeChurch}${safeTagline ? ` — ${safeTagline}` : ''}</p>
    </div>
    <div style="padding:28px;">
      <h1 style="margin:0 0 12px;font-size:20px;font-weight:800;color:#111A14;">${heading}</h1>
      <div style="font-size:14px;line-height:1.6;color:#334155;">${bodyHtml}</div>
      ${
        ctaUrl && ctaLabel
          ? `<p style="margin:24px 0;">
               <a href="${escapeHtml(ctaUrl)}" style="display:inline-block;background:#009833;color:#FFFFFF;text-decoration:none;font-weight:700;font-size:14px;padding:12px 24px;border-radius:10px;">
                 ${escapeHtml(ctaLabel)}
               </a>
             </p>
             <p style="margin:0 0 16px;font-size:12px;color:#64748B;">Or copy this link into your browser:<br/><a href="${escapeHtml(ctaUrl)}" style="color:#006B24;word-break:break-all;">${escapeHtml(ctaUrl)}</a></p>`
          : ''
      }
      <div style="margin-top:24px;padding-top:18px;border-top:1px solid #E2ECE5;font-size:14px;color:#111A14;">
        <p style="margin:0;">Grace &amp; Peace,</p>
        <p style="margin:4px 0 0;font-weight:800;color:#006B24;">${safeChurch}</p>
      </div>
      ${footerNote ? `<p style="margin:14px 0 0;font-size:11px;color:#64748B;">${escapeHtml(footerNote)}</p>` : ''}
    </div>
    ${details ? `<div style="background:#F1F7F3;padding:14px 28px;font-size:11px;color:#475569;text-align:center;">${details}</div>` : ''}
  </div>
</body>
</html>`;
}

async function sendVerificationEmail(email, token, { username = '' } = {}) {
  const verifyUrl = `${primaryClientUrl()}/verify-email?token=${encodeURIComponent(token)}`;
  const { church, appName, smtp } = await getChurchAndEmailConfig();
  const greeting = username ? `Hello ${escapeHtml(username)},` : 'Hello friend,';
  const subject = `Welcome to ${appName} — Verify your email (${church.name})`;
  const html = buildChurchEmailLayout({
    church,
    appName,
    heading: `Welcome to ${escapeHtml(church.name)}!`,
    bodyHtml: `<p style="margin:0 0 12px;">${greeting}</p><p style="margin:0 0 12px;">Thank you for creating your <strong>${escapeHtml(appName)}</strong> account. Please confirm your email address so we can keep your account secure and connect you with daily devotionals, prayer groups, and church updates.</p>`,
    ctaLabel: 'Verify My Email',
    ctaUrl: verifyUrl,
    footerNote: `If you did not create an account on ${appName}, you can safely ignore this email.`
  });
  const text = `Welcome to ${church.name} (${appName})!\n\nPlease verify your email address:\n${verifyUrl}\n\nGrace & Peace,\n${church.name}`;

  try {
    const result = await dispatchMail({ smtp, church, to: email, subject, text, html });
    if (result.sent) {
      return { sent: true, provider: result.provider, html, text, subject, churchName: church.name };
    }
  } catch (err) {
    console.error('[EmailService] Verification email failed:', formatMailError(err, smtp));
  }

  return {
    sent: false,
    html: env.nodeEnv !== 'production' ? html : undefined,
    text: env.nodeEnv !== 'production' ? text : undefined,
    subject,
    churchName: church.name,
    previewUrl: env.nodeEnv !== 'production' ? verifyUrl : undefined
  };
}

async function sendPasswordResetEmail(email, token) {
  const resetUrl = `${primaryClientUrl()}/forgot-password?token=${encodeURIComponent(token)}`;
  const { church, appName, smtp } = await getChurchAndEmailConfig();
  const subject = `Reset your ${appName} password (${church.name})`;
  const html = buildChurchEmailLayout({
    church,
    appName,
    heading: 'Password Reset Request',
    bodyHtml: `<p style="margin:0 0 12px;">We received a request to reset the password for your <strong>${escapeHtml(appName)}</strong> account. Click the button below to choose a new password (this link is valid for 1 hour).</p>`,
    ctaLabel: 'Reset Password',
    ctaUrl: resetUrl,
    footerNote: 'If you did not request a password reset, you can safely ignore this email.'
  });
  const text = `Reset your ${appName} password (valid for 1 hour):\n${resetUrl}\n\nGrace & Peace,\n${church.name}`;

  try {
    const result = await dispatchMail({ smtp, church, to: email, subject, text, html });
    if (result.sent) {
      return { sent: true, provider: result.provider, subject, churchName: church.name };
    }
  } catch (err) {
    console.error('[EmailService] Password reset email failed:', formatMailError(err, smtp));
  }
  return { sent: false, directReset: true, subject, churchName: church.name };
}

async function sendTestEmail(toEmail) {
  const { church, appName, smtp } = await getChurchAndEmailConfig();
  const html = buildChurchEmailLayout({
    church,
    appName,
    heading: 'Email Delivery Test Successful',
    bodyHtml: `<p style="margin:0;">Your church email settings are configured correctly. New members who sign up on <strong>${escapeHtml(appName)}</strong> will receive verification emails signed by <strong>${escapeHtml(church.name)}</strong>.</p>`,
    footerNote: 'Sent from RohiApp Admin → System Config.'
  });
  try {
    const result = await dispatchMail({
      smtp,
      church,
      to: toEmail,
      subject: `${church.name} — ${appName} Email Test`,
      text: `Email delivery test successful from ${church.name} (${appName}).`,
      html
    });
    if (!result.sent) {
      return { sent: false, error: result.error || 'Email delivery is not configured yet.' };
    }
    return { sent: true, provider: result.provider, churchName: church.name };
  } catch (err) {
    const friendly = formatMailError(err, smtp);
    console.error('[EmailService] Test email failed:', friendly);
    return { sent: false, error: friendly };
  }
}

module.exports = {
  isSmtpConfigured: isSmtpConfiguredSync,
  getChurchAndEmailConfig,
  sendVerificationEmail,
  sendPasswordResetEmail,
  sendTestEmail
};
