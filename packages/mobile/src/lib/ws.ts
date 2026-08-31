import { config } from '../config';
import { getStoredToken } from './auth';

declare const __DEV__: boolean;

export function getAuthToken(): Promise<string | null> {
  return getStoredToken();
}

export function buildWsUrl(token: string | null): string {
  const base = config.wsUrl;
  if (!token) return base;
  const separator = base.includes('?') ? '&' : '?';
  return `${base}${separator}token=${encodeURIComponent(token)}`;
}

export interface WsCloseInfo {
  code: number;
  reason: string;
  wasClean: boolean;
}

export interface WsConnectOptions {
  token?: string | null;
  getToken?: () => Promise<string | null>;
  requireToken?: boolean;
  onOpen?: () => void;
  onClose?: (info: WsCloseInfo) => void;
  onMessage?: (data: string) => void;
  onAuthRejected?: () => void;
  reconnect?: boolean;
  socketFactory?: (url: string) => WebSocket;
}

export interface WsHandle {
  readonly readyState: number;
  send(data: string): boolean;
  close(): void;
}

const BACKOFF_BASE_MS = 1000;
const BACKOFF_MAX_MS = 30000;
const WS_CLOSING = 2;

export function wsConnect(options: WsConnectOptions = {}): WsHandle {
  const requireToken = options.requireToken ?? !__DEV__;
  const reconnect = options.reconnect !== false;
  const resolveToken = () =>
    Promise.resolve(options.token !== undefined ? options.token : (options.getToken ?? getAuthToken)());

  let opened = false;
  let authRejected = false;
  let closedByUser = false;
  let current: WebSocket | null = null;
  let retries = 0;
  let timer: ReturnType<typeof setTimeout> | null = null;

  const notifyClose = (info: WsCloseInfo) => options.onClose?.(info);

  function connect() {
    if (authRejected || closedByUser) return;
    resolveToken().then((token) => {
      if (authRejected || closedByUser) return;
      if (requireToken && !token) {
        authRejected = true;
        options.onAuthRejected?.();
        return;
      }
      const url = buildWsUrl(token);
      const socket = options.socketFactory ? options.socketFactory(url) : new WebSocket(url);
      current = socket;

      socket.addEventListener('open', () => {
        opened = true;
        retries = 0;
        options.onOpen?.();
      });

      socket.addEventListener('message', (event) => {
        if (typeof event.data === 'string') options.onMessage?.(event.data);
      });

      socket.addEventListener('close', (event) => {
        if (closedByUser) {
          notifyClose({ code: event.code, reason: event.reason || '', wasClean: event.wasClean });
          return;
        }
        const info: WsCloseInfo = {
          code: event.code,
          reason: event.reason || '',
          wasClean: event.wasClean,
        };
        const authRejectCode = event.code === 1008 || event.code === 4401;
        const preOpenReject = !opened && (requireToken || !!token);
        if (authRejectCode || preOpenReject) {
          authRejected = true;
          notifyClose(info);
          options.onAuthRejected?.();
          return;
        }
        notifyClose(info);
        if (reconnect) scheduleReconnect();
      });

      socket.addEventListener('error', () => {});
    });
  }

  function scheduleReconnect() {
    if (authRejected || closedByUser) return;
    const delay = Math.min(BACKOFF_MAX_MS, BACKOFF_BASE_MS * 2 ** retries);
    retries += 1;
    const jittered = Math.round(delay * (0.7 + Math.random() * 0.6));
    timer = setTimeout(connect, jittered);
  }

  connect();

  return {
    get readyState() {
      return current ? current.readyState : 3;
    },
    send(data: string) {
      if (current && current.readyState === 1) {
        current.send(data);
        return true;
      }
      return false;
    },
    close() {
      closedByUser = true;
      if (timer) clearTimeout(timer);
      if (current && current.readyState < WS_CLOSING) current.close();
    },
  };
}
