const http = require('http');
const app = require('./app');
const env = require('./config/env');
const { initRedis } = require('./config/redis');
const { setupSocket } = require('./socket');

async function start() {
  await initRedis();
  const server = http.createServer(app);
  setupSocket(server);

  server.listen(env.port, () => {
    console.log(`FaithFlow API listening on port ${env.port} (${env.nodeEnv})`);
  });
}

start().catch((err) => {
  console.error('Failed to start FaithFlow backend:', err);
  process.exit(1);
});
