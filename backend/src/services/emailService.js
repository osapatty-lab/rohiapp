const nodemailer = require('nodemailer');
const env = require('../config/env');

function isSmtpConfigured() {
  return Boolean(env.smtpHost && env.smtpUser && env.smtpPass);
}

function getTransporter() {
  if (!isSmtpConfigured()) return null;
  return nodemailer.createTransport({
    host: env.smtpHost,
    port: env.smtpPort,
    secure: env.smtpPort === 465,
    auth: {
      user: env.smtpUser,
      pass: env.smtpPass
    }
  });
}

function primaryClientUrl() {
  return String(env.clientUrl || 'https://rohiapp.pages.dev').split(',')[0].trim().replace(/\/$/, '');
}

async function sendVerificationEmail(email, token) {
  const verifyUrl = `${primaryClientUrl()}/verify-email?token=${encodeURIComponent(token)}`;
  const transporter = getTransporter();
  if (transporter) {
    try {
      await transporter.sendMail({
        from: env.emailFrom,
        to: email,
        subject: 'Verify your RohiApp account',
        html: `<p>Welcome to <strong>RohiApp</strong>!</p><p><a href="${verifyUrl}">Click here to verify your email address</a>.</p>`
      });
      return { sent: true };
    } catch (err) {
      console.error('[EmailService] Verification email failed:', err.message);
    }
  }
  return { sent: false, previewUrl: env.nodeEnv !== 'production' ? verifyUrl : undefined };
}

async function sendPasswordResetEmail(email, token) {
  const resetUrl = `${primaryClientUrl()}/forgot-password?token=${encodeURIComponent(token)}`;
  const transporter = getTransporter();
  if (transporter) {
    try {
      await transporter.sendMail({
        from: env.emailFrom,
        to: email,
        subject: 'Reset your RohiApp password',
        html: `<p>You requested a password reset for your <strong>RohiApp</strong> account.</p><p><a href="${resetUrl}">Click here to choose a new password</a> (valid for 1 hour).</p><p>If you did not request this, you can safely ignore this email.</p>`
      });
      return { sent: true };
    } catch (err) {
      console.error('[EmailService] Password reset email failed:', err.message);
    }
  }
  return { sent: false, directReset: true };
}

module.exports = {
  isSmtpConfigured,
  sendVerificationEmail,
  sendPasswordResetEmail
};
