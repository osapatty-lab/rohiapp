const { createClient } = require('redis');
const env = require('./env');

let client = null;
let isReady = false;

async function initRedis() {
  if (!env.redisUrl) {
    return null;
  }
  try {
    client = createClient({ url: env.redisUrl });
    client.on('error', (err) => {
      isReady = false;
      console.warn('Redis error (falling back to DB):', err.message);
    });
    client.on('ready', () => {
      isReady = true;
    });
    await client.connect();
    return client;
  } catch (err) {
    isReady = false;
    console.warn('Redis unavailable, continuing without cache:', err.message);
    return null;
  }
}

async function getCache(key) {
  if (!isReady || !client) return null;
  try {
    const val = await client.get(key);
    return val ? JSON.parse(val) : null;
  } catch {
    return null;
  }
}

async function setCache(key, value, ttlSeconds = 300) {
  if (!isReady || !client) return;
  try {
    await client.setEx(key, ttlSeconds, JSON.stringify(value));
  } catch {
    // Ignore cache write errors
  }
}

async function delCache(key) {
  if (!isReady || !client) return;
  try {
    await client.del(key);
  } catch {
    // Ignore cache delete errors
  }
}

module.exports = { initRedis, getCache, setCache, delCache };
