import { io } from 'socket.io-client';
import { getApiOrigin } from './api';

let socketInstance = null;

export function getSocket() {
  const token =
    localStorage.getItem('faithflow_token') || sessionStorage.getItem('faithflow_token');
  if (!token) return null;

  if (socketInstance && socketInstance.connected) {
    return socketInstance;
  }

  const url = getApiOrigin() || window.location.origin;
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
