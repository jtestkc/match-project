import React, { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
import { wsConnect, type WsHandle } from '../lib/ws';
import { buildJoinMessage, buildCreateMessage, parseServerMessage, type ServerMessage, type User, type ChatMessage } from '../lib/session';
import { getStoredToken, getStoredUser } from '../lib/auth';
import { subscribePendingJoin, getPendingJoinLink, clearPendingJoinLink, type JoinLinkTarget } from '../lib/deepLink';
import type { SessionState } from '@beat-match/shared';

interface SessionInfo {
  sessionId: string;
  username: string;
  role: 'host' | 'guest';
  isHost: boolean;
  pin: string | null;
  maxUsers: number;
  clientId: string;
  videoId: string | null;
  videoTitle: string | null;
  currentState: SessionState;
  position: number;
  serverTimestamp?: number;
  pendingCommand: 'seek' | 'skipforward' | 'skipback' | 'next' | null;
  pendingPosition?: number;
  pendingVideoId?: string | null;
}

interface SessionContextValue {
  sessionId: string | null;
  users: User[];
  isHost: boolean;
  mutedClients: Set<string>;
  connState: 'connecting' | 'connected' | 'closed';
  session: SessionInfo | null;
  kickReason: string | null;
  createRoom: (username: string, maxUsers?: number, pin?: string) => Promise<void>;
  joinRoom: (sessionId: string, username: string, pin?: string) => Promise<void>;
  leaveRoom: () => void;
  syncPlay: () => void;
  syncPause: () => void;
  syncSeek: (position: number) => void;
  syncSkip: (direction: 'forward' | 'backward') => void;
  selectTrack: (videoId: string, videoTitle: string) => void;
  sendChat: (message: string) => boolean;
  subscribeChat: (cb: (msg: ChatMessage) => void) => void;
  unsubscribeChat: (cb: (msg: ChatMessage) => void) => void;
  clearPendingCommand: () => void;
}

const SessionContext = createContext<SessionContextValue | undefined>(undefined);

export function useSession() {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession must be used within SessionProvider');
  return ctx;
}

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [isHost, setIsHost] = useState(false);
  const [connState, setConnState] = useState<'connecting' | 'connected' | 'closed'>('closed');
  const [sessionInfo, setSessionInfo] = useState<SessionInfo | null>(null);
  const [kickReason, setKickReason] = useState<string | null>(null);
  const [mutedClients, setMutedClients] = useState<Set<string>>(new Set());
  const wsRef = useRef<WsHandle | null>(null);
  const sessionRef = useRef<SessionInfo | null>(null);
  const pendingActionsRef = useRef<((msg: ServerMessage) => void)[]>([]);
  const chatListenersRef = useRef<((msg: ChatMessage) => void)[]>([]);

  const handleMessage = useCallback((msg: ServerMessage) => {
    switch (msg.type) {
      case 'created': {
        const info: SessionInfo = {
          sessionId: msg.sessionId,
          username: msg.username,
          role: 'host',
          isHost: true,
          pin: msg.pin,
          maxUsers: msg.maxUsers,
          clientId: msg.clientId,
          videoId: null,
          videoTitle: null,
          currentState: 'idle',
          position: 0,
          pendingCommand: null,
        };
        setSessionId(msg.sessionId);
        setIsHost(true);
        setUsers(msg.users || []);
        sessionRef.current = info;
        setSessionInfo(info);
        break;
      }
      case 'joined': {
        const info: SessionInfo = {
          sessionId: msg.sessionId,
          username: msg.username,
          role: msg.isHost ? 'host' : 'guest',
          isHost: msg.isHost,
          pin: msg.pin,
          maxUsers: msg.maxUsers,
          clientId: msg.clientId,
          videoId: msg.videoId,
          videoTitle: msg.videoTitle,
          currentState: msg.currentState,
          position: msg.position,
          pendingCommand: null,
        };
        setSessionId(msg.sessionId);
        setIsHost(msg.isHost);
        setUsers(msg.users || []);
        sessionRef.current = info;
        setSessionInfo(info);
        break;
      }
      case 'state-init':
        if (sessionRef.current) {
          const elapsed = Date.now() - msg.payload.serverTimestamp;
          const adjustedPosition = msg.payload.currentState === 'playing'
            ? msg.payload.currentPosition + (elapsed / 1000)
            : msg.payload.currentPosition;
          const updated: SessionInfo = {
            ...sessionRef.current,
            videoId: msg.payload.videoId,
            videoTitle: msg.payload.videoTitle,
            currentState: msg.payload.currentState,
            position: adjustedPosition,
            serverTimestamp: msg.payload.serverTimestamp,
          };
          sessionRef.current = updated;
          setSessionInfo(updated);
        }
        break;
      case 'user_joined':
      case 'user_left':
        setUsers(msg.users || []);
        break;
      case 'sync':
        if (sessionRef.current) {
          const updated: SessionInfo = {
            ...sessionRef.current,
            videoId: msg.videoId ?? sessionRef.current.videoId,
            videoTitle: msg.videoTitle ?? sessionRef.current.videoTitle,
            currentState: msg.state ?? sessionRef.current.currentState,
            position: msg.position ?? sessionRef.current.position,
          };
          if (msg.command && (msg.command === 'seek' || msg.command === 'skipforward' || msg.command === 'skipback' || msg.command === 'next')) {
            updated.pendingCommand = msg.command;
            updated.pendingPosition = msg.position;
            updated.pendingVideoId = msg.videoId ?? null;
          }
          sessionRef.current = updated;
          setSessionInfo(updated);
        }
        break;
      case 'kicked':
        setKickReason(msg.reason);
        leaveRoom();
        break;
      case 'host_transferred':
        setIsHost(msg.newHostClientId === sessionRef.current?.clientId);
        setUsers(msg.users || []);
        break;
      case 'promoted_to_host':
        setIsHost(true);
        break;
      case 'user_kicked':
        setUsers(prev => prev.filter(u => u.clientId !== msg.targetClientId));
        break;
      case 'user_muted':
        setMutedClients(prev => {
          const next = new Set(prev);
          if (msg.muted) next.add(msg.targetClientId);
          else next.delete(msg.targetClientId);
          return next;
        });
        break;
      case 'muted':
        // Local mute confirmation — also reflects in the shared participant set.
        setMutedClients(prev => {
          const next = new Set(prev);
          if (msg.muted) next.add(sessionRef.current?.clientId ?? '');
          else next.delete(sessionRef.current?.clientId ?? '');
          return next;
        });
        break;
      case 'ready':
        break;
      case 'request_sync':
        if (isHost) {
          const s = sessionRef.current;
          if (s) {
            wsRef.current?.send(JSON.stringify({
              type: 'sync',
              command: s.currentState === 'playing' ? 'play' : 'pause',
              videoId: s.videoId,
              videoTitle: s.videoTitle,
              position: s.position,
              state: s.currentState === 'playing' ? 'playing' : 'paused',
            }));
          }
        }
        break;
      case 'new_host':
        if (sessionRef.current) {
          const updated: SessionInfo = {
            ...sessionRef.current,
            isHost: msg.hostId === sessionRef.current.clientId,
          };
          sessionRef.current = updated;
          setSessionInfo(updated);
          setIsHost(msg.hostId === sessionRef.current.clientId);
        }
        break;
      case 'error':
        // Errors handled by pending action callbacks
        break;
      case 'chat':
        chatListenersRef.current.forEach(cb => cb(msg));
        break;
      default:
        break;
    }

    // Notify any pending action listeners
    while (pendingActionsRef.current.length > 0) {
      const listener = pendingActionsRef.current.shift();
      if (listener) listener(msg);
    }
  }, []);

  const connect = useCallback(async () => {
    if (wsRef.current && sessionRef.current) {
      return;
    }
    if (wsRef.current) {
      wsRef.current.close();
    }
    const token = await getStoredToken();

    return new Promise<void>((resolve, reject) => {
      let settled = false;
      const handle = wsConnect({
        onOpen: () => {
          setConnState('connected');
          if (!settled) {
            settled = true;
            resolve();
          }
        },
        onClose: () => {
          setConnState('closed');
          if (!settled) {
            settled = true;
            reject(new Error('WebSocket connection closed before opening'));
          }
        },
        onMessage: data => {
          const msg = parseServerMessage(data);
          if (msg) handleMessage(msg);
        },
        onAuthRejected: () => {
          setConnState('closed');
          if (!settled) {
            settled = true;
            reject(new Error('WebSocket authentication rejected'));
          }
        },
        token: token || undefined,
      });
      wsRef.current = handle;
      setConnState('connecting');
    });
  }, [handleMessage]);

  const createRoom = useCallback(async (username: string, maxUsers = 8, pin?: string) => {
    if (sessionRef.current) return;

    await connect();

    return new Promise<void>((resolve, reject) => {
      let settled = false;
      const timeout = setTimeout(() => {
        if (!settled) {
          settled = true;
          pendingActionsRef.current = pendingActionsRef.current.filter(fn => fn !== listener);
          reject(new Error('Timed out waiting for room creation'));
        }
      }, 10000);

      const listener = (msg: ServerMessage) => {
        if (settled) return;
        if (msg.type === 'created') {
          settled = true;
          clearTimeout(timeout);
          pendingActionsRef.current = pendingActionsRef.current.filter(fn => fn !== listener);
          resolve();
        } else if (msg.type === 'error') {
          settled = true;
          clearTimeout(timeout);
          pendingActionsRef.current = pendingActionsRef.current.filter(fn => fn !== listener);
          reject(new Error(msg.message));
        }
      };
      pendingActionsRef.current.push(listener);

      const handle = wsRef.current;
      if (!handle) {
        clearTimeout(timeout);
        reject(new Error('WebSocket not connected'));
        return;
      }
      handle.send(JSON.stringify(buildCreateMessage({ username, pin, maxUsers })));
    });
  }, [connect]);

  const joinRoom = useCallback(async (sessionId: string, username: string, pin?: string) => {
    if (sessionRef.current) return;

    await connect();

    return new Promise<void>((resolve, reject) => {
      let settled = false;
      const timeout = setTimeout(() => {
        if (!settled) {
          settled = true;
          pendingActionsRef.current = pendingActionsRef.current.filter(fn => fn !== listener);
          reject(new Error('Timed out waiting for join response'));
        }
      }, 10000);

      const listener = (msg: ServerMessage) => {
        if (settled) return;
        if (msg.type === 'joined') {
          settled = true;
          clearTimeout(timeout);
          pendingActionsRef.current = pendingActionsRef.current.filter(fn => fn !== listener);
          resolve();
        } else if (msg.type === 'error') {
          settled = true;
          clearTimeout(timeout);
          pendingActionsRef.current = pendingActionsRef.current.filter(fn => fn !== listener);
          reject(new Error(msg.message));
        }
      };
      pendingActionsRef.current.push(listener);

      const handle = wsRef.current;
      if (!handle) {
        clearTimeout(timeout);
        reject(new Error('WebSocket not connected'));
        return;
      }
      handle.send(JSON.stringify(buildJoinMessage({ sessionId, username, pin })));
    });
  }, [connect]);

  // Join a session requested via deep link. Only acts when there's no active
  // session (a deep link must not hijack an already-running room). Resolves the
  // display name from the stored auth user when the link doesn't carry one.
  const consumePendingJoin = useCallback(
    async (target: JoinLinkTarget) => {
      if (sessionRef.current) return; // already in a room — don't hijack
      clearPendingJoinLink();
      try {
        const stored = await getStoredUser();
        const name = target.username || stored?.username || 'Guest';
        await joinRoom(target.sessionId, name, target.pin);
      } catch {
        // Join failed (room expired/full or transport error) — leave cleared.
      }
    },
    [joinRoom],
  );

  // Consume any deep link captured at cold boot before/during auth, and react
  // to foreground url events captured by App.tsx once we're mounted.
  useEffect(() => {
    const existing = getPendingJoinLink();
    if (existing) {
      consumePendingJoin(existing);
    }
    return subscribePendingJoin(consumePendingJoin);
  }, [consumePendingJoin]);

  const leaveRoom = useCallback(() => {
    wsRef.current?.send(JSON.stringify({ type: 'disconnect' }));
    wsRef.current?.close();
    wsRef.current = null;
    setSessionId(null);
    setSessionInfo(null);
    sessionRef.current = null;
    setUsers([]);
    setMutedClients(new Set());
    setIsHost(false);
    setConnState('closed');
  }, []);

  const syncPlay = useCallback(() => {
    const s = sessionRef.current;
    if (!s) return;
    wsRef.current?.send(JSON.stringify({
      type: 'sync',
      command: 'play',
      videoId: s.videoId,
      videoTitle: s.videoTitle,
      position: s.position,
      state: 'playing',
    }));
    // Optimistically update local state (server broadcast excludes sender).
    const updated: SessionInfo = { ...s, currentState: 'playing', videoId: s.videoId, videoTitle: s.videoTitle };
    sessionRef.current = updated;
    setSessionInfo(updated);
  }, []);

  const syncPause = useCallback(() => {
    const s = sessionRef.current;
    if (!s) return;
    wsRef.current?.send(JSON.stringify({
      type: 'sync',
      command: 'pause',
      videoId: s.videoId,
      videoTitle: s.videoTitle,
      position: s.position,
      state: 'paused',
    }));
    // Optimistically update local state (server broadcast excludes sender).
    const updated: SessionInfo = { ...s, currentState: 'paused' };
    sessionRef.current = updated;
    setSessionInfo(updated);
  }, []);

  const syncSeek = useCallback((position: number) => {
    const s = sessionRef.current;
    if (!s) return;
    wsRef.current?.send(JSON.stringify({
      type: 'sync',
      command: 'seek',
      videoId: s.videoId,
      videoTitle: s.videoTitle,
      position,
      state: s.currentState === 'playing' ? 'playing' : 'paused',
    }));
  }, []);

  const syncSkip = useCallback((direction: 'forward' | 'backward') => {
    const s = sessionRef.current;
    if (!s) return;
    const delta = direction === 'forward' ? 10 : -10;
    const newPosition = Math.max(0, s.position + delta);
    wsRef.current?.send(JSON.stringify({
      type: 'sync',
      command: direction === 'forward' ? 'skipforward' : 'skipback',
      videoId: s.videoId,
      videoTitle: s.videoTitle,
      position: newPosition,
      state: s.currentState === 'playing' ? 'playing' : 'paused',
    }));
  }, []);

  const selectTrack = useCallback((videoId: string, videoTitle: string) => {
    const s = sessionRef.current;
    if (!s) return;
    wsRef.current?.send(JSON.stringify({
      type: 'sync',
      command: 'play',
      videoId,
      videoTitle,
      position: 0,
      state: 'playing',
    }));
    // Optimistically update local state so the host's own player loads the
    // track immediately — the server's broadcast excludes the sender, so the
    // host would never receive the videoId update otherwise.
    const updated: SessionInfo = {
      ...s,
      videoId,
      videoTitle,
      currentState: 'playing',
      position: 0,
      pendingCommand: null,
    };
    sessionRef.current = updated;
    setSessionInfo(updated);
  }, []);

  const sendChat = useCallback((message: string) => {
    if (!wsRef.current) return false;
    return wsRef.current.send(JSON.stringify({ type: 'chat', message }));
  }, []);

  const subscribeChat = useCallback((cb: (msg: ChatMessage) => void) => {
    if (!chatListenersRef.current.includes(cb)) {
      chatListenersRef.current.push(cb);
    }
  }, []);

  const unsubscribeChat = useCallback((cb: (msg: ChatMessage) => void) => {
    chatListenersRef.current = chatListenersRef.current.filter(fn => fn !== cb);
  }, []);

  const clearPendingCommand = useCallback(() => {
    if (sessionRef.current) {
      const updated: SessionInfo = {
        ...sessionRef.current,
        pendingCommand: null,
      };
      sessionRef.current = updated;
      setSessionInfo(updated);
    }
  }, []);

  useEffect(() => {
    if (!isHost) return;
    const interval = setInterval(() => {
      const s = sessionRef.current;
      const ws = wsRef.current;
      if (s && ws && ws.readyState === 1) {
        ws.send(JSON.stringify({
          type: 'sync',
          command: 'heartbeat',
          position: s.position,
          clientId: s.clientId,
        }));
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [isHost]);

  useEffect(() => {
    return () => {
      wsRef.current?.close();
    };
  }, []);

  return (
    <SessionContext.Provider
      value={{
        sessionId,
        users,
        isHost,
        mutedClients,
        connState,
        session: sessionInfo,
        kickReason,
        createRoom,
        joinRoom,
        leaveRoom,
        syncPlay,
        syncPause,
        syncSeek,
        syncSkip,
        selectTrack,
        sendChat,
        subscribeChat,
        unsubscribeChat,
        clearPendingCommand,
      }}
    >
      {children}
    </SessionContext.Provider>
  );
}