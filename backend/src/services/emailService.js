const env = require('../config/env');

async function sendVerificationEmail(email, token) {
  const verifyUrl = `${env.clientUrl}/verify-email?token=${encodeURIComponent(token)}`;
  console.log(`[EmailService] Verification email queued for ${email}: ${verifyUrl}`);
  return { queued: true, previewUrl: env.nodeEnv !== 'production' ? verifyUrl : undefined };
}

async function sendPasswordResetEmail(email, token) {
  const resetUrl = `${env.clientUrl}/forgot-password?token=${encodeURIComponent(token)}`;
  console.log(`[EmailService] Password reset email queued for ${email}: ${resetUrl}`);
  return { queued: true, previewUrl: env.nodeEnv !== 'production' ? resetUrl : undefined };
}

module.exports = { sendVerificationEmail, sendPasswordResetEmail };
