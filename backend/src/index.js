const http = require('http');
const app = require('./app');
const env = require('./config/env');
const { pool } = require('./config/db');
const { initRedis } = require('./config/redis');
const { setupSocket } = require('./socket');

async function start() {
  await initRedis();
  const server = http.createServer(app);
  // Keep alive slightly longer than typical Render/Cloudflare proxy idle timeouts
  server.keepAliveTimeout = 65000;
  server.headersTimeout = 66000;
  setupSocket(server);

  server.listen(env.port, () => {
    console.log(`FaithFlow API listening on port ${env.port} (${env.nodeEnv})`);
  });

  const shutdown = (signal) => {
    console.log(`Received ${signal}, shutting down gracefully...`);
    server.close(async () => {
      await pool.end().catch(() => {});
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000).unref();
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

start().catch((err) => {
  console.error('Failed to start FaithFlow backend:', err);
  process.exit(1);
});
