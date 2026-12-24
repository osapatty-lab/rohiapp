const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { query } = require('../config/db');

function setupSocket(httpServer) {
  const io = new Server(httpServer, {
    cors: {
      origin: env.clientUrl,
      methods: ['GET', 'POST'],
      credentials: true
    }
  });

  io.use((socket, next) => {
    try {
      const token = socket.handshake.auth?.token || socket.handshake.query?.token;
      if (!token) {
        return next(new Error('Authentication required'));
      }
      const payload = jwt.verify(token, env.jwtSecret);
      socket.user = { id: payload.id, username: payload.username, email: payload.email };
      return next();
    } catch {
      return next(new Error('Invalid token'));
    }
  });

  io.on('connection', (socket) => {
    socket.on('join_group', (groupId) => {
      if (!groupId) return;
      socket.join(`group:${groupId}`);
    });

    socket.on('leave_group', (groupId) => {
      if (!groupId) return;
      socket.leave(`group:${groupId}`);
    });

    socket.on('typing', ({ groupId, isTyping }) => {
      if (!groupId) return;
      socket.to(`group:${groupId}`).emit('user_typing', {
        groupId,
        userId: socket.user.id,
        username: socket.user.username,
        isTyping: Boolean(isTyping)
      });
    });

    socket.on('send_message', async ({ groupId, content }, callback) => {
      try {
        const trimmed = String(content || '').trim();
        if (!groupId || !trimmed) {
          if (callback) callback({ error: 'Group and message content are required' });
          return;
        }
        const { rows } = await query(
          `INSERT INTO group_messages (group_id, user_id, content)
           VALUES ($1, $2, $3)
           RETURNING id, group_id, user_id, content, created_at`,
          [groupId, socket.user.id, trimmed]
        );
        const msg = {
          ...rows[0],
          username: socket.user.username
        };
        io.to(`group:${groupId}`).emit('new_message', msg);
        if (callback) callback({ message: msg });
      } catch (err) {
        console.error('Socket send_message error:', err.message);
        if (callback) callback({ error: 'Failed to send message' });
      }
    });
  });

  return io;
}

module.exports = { setupSocket };
