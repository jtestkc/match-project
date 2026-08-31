export interface User {
  clientId: string;
  username: string;
  isHost: boolean;
}

export type SessionState = 'idle' | 'playing' | 'paused' | 'buffering';

export interface Session {
  id: string;
  pin: string;
  host: string;
  users: User[];
  maxUsers: number;
  videoId: string | null;
  videoTitle: string | null;
  currentState: SessionState;
  currentPosition: number;
  createdAt: number;
}

export type WSMessage = ClientMessage | ServerMessage;

export type ClientMessage =
  | { type: 'create'; username: string; pin?: string; maxUsers?: number; clientId?: string }
  | { type: 'join'; sessionId: string; username: string; pin?: string; clientId: string }
  | { type: 'rejoin'; sessionId: string; username: string; clientId: string }
  | { type: 'sync'; command: 'play' | 'pause' | 'seek' | 'next' | 'heartbeat' | 'skipforward' | 'skipback'; position?: number; videoId?: string; clientId: string }
  | { type: 'offer'; sdp: any; clientId: string }
  | { type: 'answer'; sdp: any; clientId: string }
  | { type: 'ice-candidate'; candidate: any; clientId: string }
  | { type: 'chat'; message: string; username: string }
  | { type: 'transfer_host'; newHostClientId: string }
  | { type: 'kick'; targetClientId: string }
  | { type: 'mute'; targetClientId: string; muted: boolean }
  | { type: 'ready'; username: string }
  | { type: 'disconnect' }
  | { type: 'request_sync'; targetClientId?: string };

export type ServerMessage =
  | { type: 'created'; sessionId: string; clientId: string; role: 'host' | 'guest'; username: string; pin: string | null; maxUsers: number; users: User[] }
  | { type: 'joined'; sessionId: string; clientId: string; role: 'host' | 'guest'; username: string; isHost: boolean; users: User[]; videoId: string | null; videoTitle: string | null; currentState: 'idle' | 'playing' | 'paused'; position: number; pin: string | null; maxUsers: number }
  | { type: 'state-init'; payload: { videoId: string | null; videoTitle: string | null; currentState: 'idle' | 'playing' | 'paused'; currentPosition: number; host: string; serverTimestamp: number } }
  | { type: 'sync'; command: 'play' | 'pause' | 'seek' | 'next' | 'heartbeat' | 'skipforward' | 'skipback'; videoId?: string | null; videoTitle?: string | null; position: number; state: 'playing' | 'paused'; timestamp: number }
  | { type: 'user_joined'; username: string; users: User[] }
  | { type: 'user_left'; clientId: string; username: string; users: User[] }
  | { type: 'host_transferred'; newHost: string; newHostClientId: string; users: User[] }
  | { type: 'promoted_to_host'; sessionId: string }
  | { type: 'user_kicked'; targetClientId: string; username: string; users: User[] }
  | { type: 'kicked'; reason: string }
  | { type: 'muted'; muted: boolean }
  | { type: 'user_muted'; targetClientId: string; muted: boolean }
  | { type: 'ready'; userId: string; username: string }
  | { type: 'request_sync'; targetClientId?: string; sender: string }
  | { type: 'error'; message: string };
