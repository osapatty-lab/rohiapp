import { io } from 'socket.io-client';

let socketInstance = null;

export function getSocket() {
  const token = localStorage.getItem('faithflow_token');
  if (!token) return null;

  if (socketInstance && socketInstance.connected) {
    return socketInstance;
  }

  const url = process.env.API_BASE_URL || window.location.origin;
  socketInstance = io(url, {
    auth: { token },
    transports: ['websocket', 'polling']
  });

  return socketInstance;
}

export function disconnectSocket() {
  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
  }
}
