const { query } = require('./db');

const CACHE_TTL_MS = 5000;
let cache = { enabled: false, message: '', expiresAt: 0 };

function clearMaintenanceCache() {
  cache = { enabled: false, message: '', expiresAt: 0 };
}

async function getMaintenanceState() {
  const now = Date.now();
  if (now > cache.expiresAt) {
    try {
      const { rows } = await query(`SELECT value FROM system_settings WHERE key = 'maintenance'`);
      const val = rows[0]?.value || {};
      cache = {
        enabled: Boolean(val.enabled),
        message: val.message || 'RohiApp is undergoing scheduled maintenance. Please check back shortly.',
        expiresAt: now + CACHE_TTL_MS
      };
    } catch {
      cache = { enabled: false, message: '', expiresAt: now + CACHE_TTL_MS };
    }
  }
  return cache;
}

module.exports = { clearMaintenanceCache, getMaintenanceState };
