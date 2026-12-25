const crypto = require('crypto');
const express = require('express');
const { body } = require('express-validator');
const { query } = require('../config/db');
const env = require('../config/env');
const { authenticate, optionalAuth } = require('../middleware/auth');
const { handleValidation } = require('../middleware/validate');

const router = express.Router();

const DEFAULT_PAYSTACK = {
  enabled: false,
  test_mode: true,
  public_key: '',
  secret_key: '',
  categories: ['Tithe', 'Offering', 'Missions', 'Building Fund', 'Welfare'],
  preset_amounts: [20, 50, 100, 200, 500]
};

const DEFAULT_CURRENCY = {
  code: 'GHS',
  symbol: '₵',
  locale: 'en-GH',
  label: 'Ghanaian Cedi'
};

async function getGivingSettings() {
  const { rows } = await query(
    `SELECT key, value FROM system_settings WHERE key IN ('paystack', 'currency')`
  );
  const map = {};
  for (const r of rows) map[r.key] = r.value;
  return {
    paystack: { ...DEFAULT_PAYSTACK, ...(map.paystack || {}) },
    currency: { ...DEFAULT_CURRENCY, ...(map.currency || {}) }
  };
}

// GET /api/giving/config (public — NEVER exposes secret_key)
router.get('/config', async (_req, res, next) => {
  try {
    const { paystack, currency } = await getGivingSettings();
    const secretConfigured = Boolean(env.paystackSecretKey || paystack.secret_key);
    const configured = Boolean(paystack.public_key && secretConfigured);
    return res.json({
      enabled: Boolean(paystack.enabled) && configured,
      configured,
      testMode: Boolean(paystack.test_mode),
      publicKey: paystack.public_key || '',
      categories: Array.isArray(paystack.categories) && paystack.categories.length
        ? paystack.categories
        : DEFAULT_PAYSTACK.categories,
      presetAmounts: Array.isArray(paystack.preset_amounts) && paystack.preset_amounts.length
        ? paystack.preset_amounts
        : DEFAULT_PAYSTACK.preset_amounts,
      currency
    });
  } catch (err) {
    return next(err);
  }
});

// POST /api/giving/initialize
router.post(
  '/initialize',
  optionalAuth,
  [
    body('donor_name').trim().isLength({ min: 2, max: 150 }).withMessage('Your name is required'),
    body('donor_email').trim().isEmail().withMessage('Valid email is required'),
    body('amount').isFloat({ gt: 0 }).withMessage('Amount must be greater than zero'),
    body('category').optional().isString().isLength({ max: 80 }),
    body('note').optional().isString().isLength({ max: 500 })
  ],
  handleValidation,
  async (req, res, next) => {
    try {
      const { paystack, currency } = await getGivingSettings();
      const secretKey = env.paystackSecretKey || paystack.secret_key;

      if (!paystack.enabled || !secretKey) {
        return res.status(503).json({
          error: 'Online giving via Paystack is not yet activated by the church admin.'
        });
      }

      const amount = Number(Number(req.body.amount).toFixed(2));
      const amountMinor = Math.round(amount * 100);
      const donorName = req.body.donor_name.trim();
      const donorEmail = req.body.donor_email.trim().toLowerCase();
      const category = (req.body.category || 'Offering').trim().slice(0, 80);
      const note = String(req.body.note || '').trim().slice(0, 500);
      const reference = `ROHI-${Date.now()}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

      const rawOrigin = String(req.get('origin') || env.clientUrl.split(',')[0] || 'https://rohiapp.pages.dev').replace(/\/$/, '');
      const callbackUrl = `${rawOrigin}/give`;

      await query(
        `INSERT INTO donations (user_id, donor_name, donor_email, amount, amount_minor, currency, category, note, reference, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'pending')`,
        [req.user ? req.user.id : null, donorName, donorEmail, amount, amountMinor, currency.code, category, note, reference]
      );

      const psRes = await fetch('https://api.paystack.co/transaction/initialize', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${secretKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          email: donorEmail,
          amount: amountMinor,
          currency: currency.code,
          reference,
          callback_url: callbackUrl,
          metadata: {
            donor_name: donorName,
            category,
            note,
            source: 'RohiApp'
          }
        })
      });

      const psData = await psRes.json().catch(() => ({}));
      if (!psRes.ok || !psData.status || !psData.data?.authorization_url) {
        await query(`UPDATE donations SET status = 'failed' WHERE reference = $1`, [reference]);
        return res.status(502).json({
          error: psData.message || 'Could not initialize Paystack payment. Please verify your Paystack keys.'
        });
      }

      return res.json({
        authorization_url: psData.data.authorization_url,
        access_code: psData.data.access_code,
        reference
      });
    } catch (err) {
      return next(err);
    }
  }
);

// GET /api/giving/verify/:reference
router.get('/verify/:reference', async (req, res, next) => {
  try {
    const reference = String(req.params.reference || '').trim();
    if (!reference) return res.status(400).json({ error: 'Reference is required' });

    const { paystack } = await getGivingSettings();
    const secretKey = env.paystackSecretKey || paystack.secret_key;

    const existingRes = await query('SELECT * FROM donations WHERE reference = $1', [reference]);
    if (!existingRes.rows[0]) {
      return res.status(404).json({ error: 'Donation record not found' });
    }
    const existing = existingRes.rows[0];
    if (existing.status === 'success') {
      return res.json({ verified: true, donation: existing });
    }

    if (!secretKey) {
      return res.status(503).json({ error: 'Paystack secret key is not configured' });
    }

    const psRes = await fetch(
      `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
      {
        headers: { Authorization: `Bearer ${secretKey}` }
      }
    );
    const psData = await psRes.json().catch(() => ({}));
    const txStatus = psData.data?.status;

    if (psRes.ok && psData.status && txStatus === 'success') {
      const channel = String(psData.data.channel || 'card').slice(0, 40);
      const { rows } = await query(
        `UPDATE donations
         SET status = 'success', channel = $1, paid_at = NOW()
         WHERE reference = $2
         RETURNING *`,
        [channel, reference]
      );
      return res.json({ verified: true, donation: rows[0] });
    }

    await query(`UPDATE donations SET status = 'failed' WHERE reference = $1`, [reference]);
    return res.json({
      verified: false,
      status: txStatus || 'failed',
      message: psData.data?.gateway_response || psData.message || 'Payment not completed'
    });
  } catch (err) {
    return next(err);
  }
});

// GET /api/giving/my-donations
router.get('/my-donations', authenticate, async (req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT id, donor_name, amount, currency, category, note, reference, status, channel, paid_at, created_at
       FROM donations
       WHERE user_id = $1
       ORDER BY created_at DESC
       LIMIT 50`,
      [req.user.id]
    );
    return res.json({ donations: rows });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
