import { io, Socket } from 'socket.io-client';

const BASE = import.meta.env.VITE_API_URL || 'http://localhost:4000';

let socket: Socket | null = null;

/**
 * Returns a shared Socket.IO connection to the backend.
 * Creates it on first call; subsequent calls return the same instance.
 */
export function getSocket(): Socket {
  if (!socket) {
    socket = io(BASE, {
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
    });
  }
  return socket;
}
