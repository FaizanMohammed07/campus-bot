import { io } from 'socket.io-client';

const WS_URL = import.meta.env.VITE_WS_URL || '';

/**
 * Thin wrapper around socket.io-client that:
 *   - exposes a promise-based `connect()` (so UI can await readiness)
 *   - binds event handlers through a single `on()` that auto-unsubscribes
 *     when the caller calls the returned dispose function
 *   - handles reconnect silently; the kiosk should recover from network
 *     blips without user intervention
 */
class SocketClient {
  constructor() {
    this.socket = null;
    this.listeners = new Map();
  }

  connect() {
    if (this.socket?.connected) return Promise.resolve();
    return new Promise((resolve, reject) => {
      this.socket = io(WS_URL || undefined, {
        path: '/socket.io',
        transports: ['websocket'],
        reconnection: true,
        reconnectionAttempts: Infinity,
        reconnectionDelay: 1000,
        reconnectionDelayMax: 5000,
        timeout: 10_000,
      });
      this.socket.once('connect', () => resolve());
      this.socket.once('connect_error', (err) => reject(err));
    });
  }

  disconnect() {
    this.socket?.disconnect();
    this.socket = null;
  }

  emit(event, payload) {
    this.socket?.emit(event, payload);
  }

  emitAck(event, payload) {
    return new Promise((resolve) => {
      this.socket?.emit(event, payload, (ack) => resolve(ack));
    });
  }

  // binary-safe emit for audio chunks
  emitBinary(event, buffer) {
    this.socket?.emit(event, buffer);
  }

  on(event, handler) {
    this.socket?.on(event, handler);
    return () => this.socket?.off(event, handler);
  }

  off(event, handler) {
    this.socket?.off(event, handler);
  }

  isConnected() {
    return Boolean(this.socket?.connected);
  }
}

export const socketClient = new SocketClient();
