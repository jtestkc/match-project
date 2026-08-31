import type { SessionState, User } from '@beat-match/shared';

export type { SessionState, User };
import { getClientId } from './clientId';

export interface JoinPayload {
  sessionId: string;
  username: string;
  pin?: string;
  clientId?: string;
}

export interface JoinMessage {
  type: 'join';
  sessionId: string;
  username: string;
  pin: string | null;
  clientId: string;
}

export interface CreatePayload {
  username: string;
  pin?: string;
  maxUsers?: number;
  clientId?: string;
}

export interface CreateMessage {
  type: 'create';
  username: string;
  pin: string | null;
  maxUsers: number;
  clientId: string;
}

export function buildCreateMessage({ username, pin, maxUsers, clientId }: CreatePayload): CreateMessage {
  return {
    type: 'create',
    username: username.trim(),
    pin: pin || null,
    maxUsers: maxUsers || 8,
    clientId: clientId || getClientId(),
  };
}

export interface CreatedMessage {
  type: 'created';
  sessionId: string;
  clientId: string;
  role: 'host';
  username: string;
  pin: string | null;
  maxUsers: number;
  users: User[];
}

export function buildJoinMessage({ sessionId, username, pin, clientId }: JoinPayload): JoinMessage {
  return {
    type: 'join',
    sessionId: sessionId.trim().toUpperCase(),
    username: username.trim(),
    pin: pin || null,
    clientId: clientId || getClientId(),
  };
}

export interface JoinedMessage {
  type: 'joined';
  sessionId: string;
  username: string;
  role: 'host' | 'guest';
  isHost: boolean;
  users: User[];
  videoId: string | null;
  videoTitle: string | null;
  currentState: SessionState;
  position: number;
  pin: string | null;
  maxUsers: number;
  clientId: string;
}

export interface StateInitMessage {
  type: 'state-init';
  payload: {
    videoId: string | null;
    videoTitle: string | null;
    currentState: SessionState;
    currentPosition: number;
    host: string;
    serverTimestamp: number;
  };
}

export interface ErrorMessage {
  type: 'error';
  message: string;
}

export interface UserJoinedMessage {
  type: 'user_joined';
  username: string;
  users: User[];
}

export interface UserLeftMessage {
  type: 'user_left';
  clientId: string;
  username?: string;
  users: User[];
}

export interface SyncMessage {
  type: 'sync';
  command?: 'play' | 'pause' | 'seek' | 'next' | 'heartbeat' | 'skipforward' | 'skipback';
  videoId?: string | null;
  videoTitle?: string | null;
  position?: number;
  state?: SessionState;
  timestamp?: number;
}

export interface HostTransferredMessage {
  type: 'host_transferred';
  newHost: string;
  newHostClientId: string;
  users: User[];
}

export interface ChatMessage {
  type: 'chat';
  username: string;
  message: string;
  timestamp?: number;
}

export interface KickedMessage {
  type: 'kicked';
  reason: string;
}

export interface PromotedToHostMessage {
  type: 'promoted_to_host';
  sessionId: string;
}

export interface UserKickedMessage {
  type: 'user_kicked';
  targetClientId: string;
  username: string;
  users: User[];
}

export interface MutedMessage {
  type: 'muted';
  muted: boolean;
}

export interface UserMutedMessage {
  type: 'user_muted';
  targetClientId: string;
  muted: boolean;
}

export interface ReadyMessage {
  type: 'ready';
  userId: string;
  username: string;
}

export interface RequestSyncMessage {
  type: 'request_sync';
  targetClientId?: string;
  sender: string;
}

export interface NewHostMessage {
  type: 'new_host';
  hostId: string;
}

export type ServerMessage =
  | CreatedMessage
  | JoinedMessage
  | StateInitMessage
  | UserJoinedMessage
  | UserLeftMessage
  | ErrorMessage
  | SyncMessage
  | HostTransferredMessage
  | ChatMessage
  | KickedMessage
  | PromotedToHostMessage
  | UserKickedMessage
  | MutedMessage
  | UserMutedMessage
  | ReadyMessage
  | RequestSyncMessage
  | NewHostMessage;

export function parseServerMessage(raw: string): ServerMessage | null {
  try {
    const data = JSON.parse(raw) as ServerMessage;
    if (data && typeof data === 'object' && typeof data.type === 'string') return data;
    return null;
  } catch {
    return null;
  }
}
