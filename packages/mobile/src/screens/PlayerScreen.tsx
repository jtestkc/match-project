import React, { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, StyleSheet, Text, TouchableOpacity, View, ActivityIndicator, Modal, TextInput, PanResponder, type DimensionValue } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import { colors, radius, fontSizes, fontWeights, spacing } from '../ui/tokens';
import { Screen } from '../ui/Screen';
import { useSession } from '../components/SessionProvider';
import { ChatMessage, type User } from '../lib/session';
import { apiFetch } from '../lib/auth';
import { config } from '../config';

function formatTime(seconds: number) {
  if (!Number.isFinite(seconds)) return '0:00';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

const YOUTUBE_IFRAME_HTML = (videoId: string) => `<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <style>html,body{margin:0;padding:0;height:100%;background:#000;overflow:hidden;}</style>
</head>
<body>
  <div id="player"></div>
  <script src="https://www.youtube.com/iframe_api"></script>
  <script>
    var player;
    function onYouTubeIframeAPIReady() {
      player = new YT.Player('player', {
        height: '100%',
        width: '100%',
        videoId: '${videoId}',
        playerVars: {
          autoplay: 0,
          controls: 0,
          disablekb: 1,
          modestbranding: 1,
          playsinline: 1,
          rel: 0
        },
        events: {
          onReady: function(e) {
            e.target.mute();
            e.target.setVolume(100);
            window.ReactNativeWebView.postMessage(JSON.stringify({type:'ready'}));
            // Poll playback position + duration so the native seek bar stays in sync.
            setInterval(function(){
              window.ReactNativeWebView.postMessage(JSON.stringify({type:'position',position:player.getCurrentTime(),duration:player.getDuration()}));
            }, 500);
          },
          onStateChange: function(e) {
            window.ReactNativeWebView.postMessage(JSON.stringify({type:'state',state:e.data}));
          }
        }
      });
    }
    // Handle messages from React Native
    window.addEventListener('message', function(event) {
      var data;
      try { data = JSON.parse(event.data); } catch(e) { return; }
      if (!player) return;
      switch(data.cmd) {
        case 'play': player.playVideo(); break;
        case 'pause': player.pauseVideo(); break;
        case 'seek': if(typeof data.position === 'number') player.seekTo(data.position, true); break;
        case 'skipforward': if(typeof data.position === 'number') player.seekTo(data.position, true); break;
        case 'skipback': if(typeof data.position === 'number') player.seekTo(data.position, true); break;
        case 'load': player.cueVideoById(data.videoId); break;
        case 'load-play': player.loadVideoById(data.videoId); break;
        case 'volume': player.setVolume(data.volume); break;
        case 'mute': player.mute(); break;
        case 'unmute': player.unMute(); break;
      }
    });
  </script>
</body>
</html>`;

export interface PlayerScreenProps {
  onBack?: () => void;
}

export function PlayerScreen({}: PlayerScreenProps = {}) {
  const { session, isHost, users, mutedClients, connState, leaveRoom, syncPlay, syncPause, syncSeek, syncSkip, selectTrack, sendChat, subscribeChat, unsubscribeChat, clearPendingCommand } = useSession();
  const [chatVisible, setChatVisible] = useState(false);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [isMuted, setIsMuted] = useState(true);
  const [webviewKey, setWebviewKey] = useState(0);
  const [showParticipants, setShowParticipants] = useState(false);
  const webViewRef = useRef<any>(null);
  const playerReadyRef = useRef(false);

  // Seek bar state
  const [duration, setDuration] = useState<number | null>(null);
  const [livePosition, setLivePosition] = useState<number | null>(null);
  const [isSeeking, setIsSeeking] = useState(false);
  const [dragPosition, setDragPosition] = useState<number | null>(null);
  const trackRef = useRef<View>(null);
  const trackWidthRef = useRef(0);
  const trackPageXRef = useRef(0);
  const isHostRef = useRef(isHost);
  isHostRef.current = isHost;
  // Live refs consumed by the PanResponder handlers (avoids stale closures)
  const posRef = useRef(0);
  const durRef = useRef(0);

  // Track search for host
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<Array<{ videoId: string; title: string; channel: string }>>([]);
  const [isSearching, setIsSearching] = useState(false);

  useEffect(() => {
    const handler = (msg: ChatMessage) => {
      setChatMessages(prev => [
        ...prev,
        { type: 'chat', username: msg.username, message: msg.message, timestamp: msg.timestamp },
      ]);
    };
    subscribeChat(handler);
    return () => unsubscribeChat(handler);
  }, [subscribeChat, unsubscribeChat]);
  const internalStateRef = useRef<'idle' | 'playing' | 'paused'>(
    session?.currentState === 'playing' || session?.currentState === 'paused'
      ? session.currentState
      : 'idle'
  );

  // When videoId changes, reload the WebView with the new video queued (not playing)
  useEffect(() => {
    if (!session) return;
    playerReadyRef.current = false;
    setWebviewKey((k) => k + 1);
  }, [session?.videoId]);

  const postWebViewMessage = useCallback((msg: Record<string, unknown>) => {
    if (webViewRef.current && playerReadyRef.current) {
      webViewRef.current.postMessage(JSON.stringify(msg));
    }
  }, []);

  // Sync external state -> WebView player
  useEffect(() => {
    if (!session) return;
    const { currentState, videoId } = session;
    if (!videoId) return;

    if (playerReadyRef.current) {
      if (currentState === 'playing' && internalStateRef.current !== 'playing') {
        postWebViewMessage({ cmd: 'play' });
        internalStateRef.current = 'playing';
      } else if (currentState === 'paused' && internalStateRef.current === 'playing') {
        postWebViewMessage({ cmd: 'pause' });
        internalStateRef.current = 'paused';
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.currentState, session?.videoId]);

  useEffect(() => {
    if (session?.pendingCommand) {
      switch (session.pendingCommand) {
        case 'seek':
          postWebViewMessage({ cmd: 'seek', position: session.pendingPosition });
          break;
        case 'skipforward':
          postWebViewMessage({ cmd: 'skipforward', position: session.pendingPosition });
          break;
        case 'skipback':
          postWebViewMessage({ cmd: 'skipback', position: session.pendingPosition });
          break;
        case 'next':
          postWebViewMessage({ cmd: 'load', videoId: session.pendingVideoId });
          break;
      }
      clearPendingCommand();
    }
  }, [session?.pendingCommand, session?.pendingPosition, session?.pendingVideoId, clearPendingCommand, postWebViewMessage]);

  const handleWebViewMessage = (event: WebViewMessageEvent) => {
    let data: { type: string; state?: number; position?: number; duration?: number };
    try {
      data = JSON.parse(event.nativeEvent.data);
    } catch {
      return;
    }
    if (data.type === 'ready') {
      playerReadyRef.current = true;
      // On ready, cue the current video AND re-emit playback state.
      // Critical sync fix: a guest whose iframe finishes loading after the
      // host's play command would otherwise never receive it (the earlier
      // postWebViewMessage was a no-op because playerReadyRef was false).
      // Re-applying position + play here makes late-joining clients converge.
      if (session?.videoId) {
        postWebViewMessage({ cmd: 'load', videoId: session.videoId });
        if (session.currentState === 'playing' || session.currentState === 'paused') {
          postWebViewMessage({ cmd: 'seek', position: session.position });
          if (session.currentState === 'playing') {
            postWebViewMessage({ cmd: 'play' });
          }
        }
      }
    } else if (data.type === 'position') {
      if (typeof data.duration === 'number' && data.duration > 0) setDuration(data.duration);
      if (typeof data.position === 'number') setLivePosition(data.position);
    }
  };

  // Seek bar: only the host may scrub. The bar reflects the live iframe
  // position (smoother than waiting for WS sync) and falls back to the
  // server-synced session.position while paused/idle.
  const currentPosition = isSeeking && dragPosition !== null
    ? dragPosition
    : (livePosition ?? session?.position ?? 0);
  posRef.current = currentPosition;
  durRef.current = duration ?? 0;
  const seekRatio = duration && duration > 0 ? Math.max(0, Math.min(1, currentPosition / duration)) : 0;
  const seekFillWidth = `${seekRatio * 100}%` as DimensionValue;

  const seekPanResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => isHostRef.current,
      onMoveShouldSetPanResponder: () => isHostRef.current,
      onPanResponderGrant: () => {
        if (!isHostRef.current) return;
        setIsSeeking(true);
        setDragPosition(posRef.current);
      },
      onPanResponderMove: (_event, gesture) => {
        if (!isHostRef.current) return;
        const w = trackWidthRef.current;
        const px = trackPageXRef.current;
        const d = durRef.current;
        if (!w || !d) return;
        const rel = gesture.moveX - px;
        setDragPosition(Math.max(0, Math.min(d, (rel / w) * d)));
      },
      onPanResponderEnd: (_event, gesture) => {
        const w = trackWidthRef.current;
        const px = trackPageXRef.current;
        const d = durRef.current;
        let target = posRef.current;
        if (isHostRef.current && w && d) {
          const rel = gesture.moveX - px;
          target = Math.max(0, Math.min(d, (rel / w) * d));
        }
        setIsSeeking(false);
        setDragPosition(null);
        if (isHostRef.current) {
          postWebViewMessage({ cmd: 'seek', position: target });
          syncSeek(target);
        }
      },
    }),
  ).current;

  const measureTrack = () => {
    if (trackRef.current) {
      trackRef.current.measure((_fx, _fy, w, _h, pageX) => {
        trackWidthRef.current = w;
        trackPageXRef.current = pageX;
      });
    }
  };

  if (!session) {
    return (
      <Screen barBg={colors.canvasAlt} scroll>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 }}>
          <ActivityIndicator size="large" color={colors.mint} />
          <Text style={{ color: colors.textSecondary, marginTop: 24, fontSize: fontSizes.subhead }}>
            No active session
          </Text>
        </View>
      </Screen>
    );
  }

  const sendChatMessage = () => {
    const message = chatInput.trim();
    if (!message) return;
    const sent = sendChat(message);
    if (sent) {
      setChatInput('');
    }
  };

  const searchTrack = async () => {
    const q = searchQuery.trim();
    if (!q) return;
    setIsSearching(true);
    try {
      const resp = await fetch(`${config.apiBaseUrl}/api/youtube/music-search?q=${encodeURIComponent(q)}`);
      const data = await resp.json();
      setSearchResults(
        (data.videos || []).map((v: { id?: string; title?: string; author?: string; name?: string; channel?: string }) => ({
          videoId: v.id,
          title: v.title || v.name || 'Unknown',
          channel: v.author || v.channel || 'Unknown',
        }))
      );
    } catch {
      setSearchResults([]);
    } finally {
      setIsSearching(false);
    }
  };

  const handleSelectTrack = (videoId: string, videoTitle: string) => {
    selectTrack(videoId, videoTitle);
    setSearchQuery('');
    setSearchResults([]);
  };

  const togglePlay = () => {
    if (!isHost) return;
    if (session?.currentState === 'playing') {
      postWebViewMessage({ cmd: 'pause' });
      syncPause();
    } else {
      postWebViewMessage({ cmd: 'play' });
      syncPlay();
    }
  };

  const toggleMute = () => {
    setIsMuted(!isMuted);
    if (isHost) {
      postWebViewMessage({ cmd: isMuted ? 'unmute' : 'mute' });
    }
  };

  const handleSeek = (position: number) => {
    if (!isHost) return;
    postWebViewMessage({ cmd: 'seek', position });
    syncSeek(position);
  };

  const handleSkip = useCallback((direction: 'forward' | 'backward') => {
    if (!isHost) return;
    const delta = direction === 'forward' ? 10 : -10;
    const target = Math.max(0, (session?.position ?? 0) + delta);
    postWebViewMessage({ cmd: direction === 'forward' ? 'skipforward' : 'skipback', position: target });
    syncSkip(direction);
  }, [isHost, session?.position]);

  // Host-only: remove a participant (server enforces host check + broadcasts user_kicked).
  const kickUser = useCallback(
    async (targetClientId: string) => {
      if (!isHost || !session?.sessionId) return;
      try {
        await apiFetch(`/api/spaces/${session.sessionId}/kick`, {
          method: 'POST',
          body: JSON.stringify({ targetClientId }),
        });
      } catch (e) {
        console.error('[player] kick failed', e);
      }
    },
    [isHost, session?.sessionId],
  );

  // Host-only: mute/unmute a participant (server enforces host check + broadcasts user_muted).
  const muteUser = useCallback(
    async (targetClientId: string, muted: boolean) => {
      if (!isHost || !session?.sessionId) return;
      try {
        await apiFetch(`/api/spaces/${session.sessionId}/mute`, {
          method: 'POST',
          body: JSON.stringify({ targetClientId, muted }),
        });
      } catch (e) {
        console.error('[player] mute failed', e);
      }
    },
    [isHost, session?.sessionId],
  );

  const renderParticipant = ({ item }: { item: User }) => {
    const isMe = session?.clientId === item.clientId;
    const isMuted = mutedClients.has(item.clientId);
    return (
      <View style={styles.participantRow}>
        <View style={styles.participantDot} />
        <Text style={styles.participantName}>{item.username}</Text>
        {item.isHost && <Text style={styles.hostBadge}>HOST</Text>}
        {isHost && !isMe && isMuted && (
          <Text style={styles.mutedBadge}>🔇</Text>
        )}
        {isHost && !isMe && (
          <TouchableOpacity
            style={styles.muteUserBtn}
            onPress={() => muteUser(item.clientId, !isMuted)}
            hitSlop={8}
          >
            <Text style={styles.muteUserBtnText}>{isMuted ? 'Unmute' : 'Mute'}</Text>
          </TouchableOpacity>
        )}
        {isHost && !isMe && (
          <TouchableOpacity
            style={styles.kickBtn}
            onPress={() => kickUser(item.clientId)}
            hitSlop={8}
          >
            <Text style={styles.kickBtnText}>Kick</Text>
          </TouchableOpacity>
        )}
      </View>
    );
  };

  const renderChatMessage = ({ item }: { item: ChatMessage }) => (
    <View style={styles.chatMsg}>
      <Text style={styles.chatName}>{item.username}</Text>
      <Text style={styles.chatBody}>{item.message}</Text>
    </View>
  );

  const renderVideoContent = () => {
    if (!session.videoId) {
      if (isHost) {
        return (
          <View style={styles.videoPlaceholder}>
            <View style={styles.videoInner}>
              <Text style={styles.videoTitle}>Select a track to start</Text>
              <View style={styles.searchRow}>
                <TextInput
                  style={styles.searchInput}
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  placeholder="Search YouTube Music"
                  placeholderTextColor={colors.textSecondary}
                  onSubmitEditing={searchTrack}
                  returnKeyType="search"
                />
                <TouchableOpacity onPress={searchTrack} style={styles.searchBtn} disabled={isSearching || !searchQuery.trim()}>
                  {isSearching ? <ActivityIndicator size="small" color={colors.canvas} /> : <Text style={styles.searchBtnText}>Go</Text>}
                </TouchableOpacity>
              </View>
              {searchResults.length > 0 && (
                <FlatList
                  data={searchResults}
                  keyExtractor={item => item.videoId}
                  renderItem={({ item }) => (
                    <TouchableOpacity onPress={() => handleSelectTrack(item.videoId, item.title)} style={styles.searchResultItem}>
                      <Text style={styles.searchResultTitle}>{item.title}</Text>
                      <Text style={styles.searchResultChannel}>{item.channel}</Text>
                    </TouchableOpacity>
                  )}
                  style={styles.searchResultsList}
                  keyboardShouldPersistTaps="always"
                />
              )}
            </View>
          </View>
        );
      }
      return (
        <View style={styles.videoPlaceholder}>
          <View style={styles.videoInner}>
            <Text style={styles.videoPlaceholderText}>Waiting for the host to start a track</Text>
          </View>
        </View>
      );
    }
    return (
      <WebView
        key={webviewKey}
        ref={(ref) => { webViewRef.current = ref; }}
        source={{ html: YOUTUBE_IFRAME_HTML(session.videoId) }}
        onMessage={handleWebViewMessage}
        style={styles.webview}
        allowsInlineMediaPlayback
        mediaPlaybackRequiresUserAction={false}
      />
    );
  };

  return (
    <Screen barBg={colors.canvasAlt} scroll={false}>
      <View style={styles.container}>
        {/* Video area */}
        <View style={styles.videoWrapper}>
          {renderVideoContent()}
        </View>

        {/* Seek bar (host scrubs; guests see read-only progress) */}
        {session.videoId && (
          <View style={styles.seekSection}>
            <View style={styles.seekRow}>
              <Text style={styles.seekTime}>{formatTime(currentPosition)}</Text>
              {duration != null && <Text style={styles.seekTime}>{formatTime(duration)}</Text>}
            </View>
            <View
              ref={trackRef}
              onLayout={measureTrack}
              style={styles.seekTrack}
              pointerEvents={isHost ? 'auto' : 'box-none'}
            >
              <View style={[styles.seekFill, { width: seekFillWidth }]} />
              <View
                style={[styles.seekThumb, { left: seekFillWidth }]}
                {...(isHost ? seekPanResponder.panHandlers : {})}
              />
            </View>
          </View>
        )}

        {/* Session header */}
        <View style={styles.header}>
          <View style={styles.sessionInfo}>
            <Text style={styles.sessionCode}>{session.sessionId}</Text>
            <Text style={styles.connStatus}>
              {connState === 'connected' ? 'Connected' : connState === 'closed' ? 'Disconnected' : 'Connecting…'}
            </Text>
          </View>
          {isHost && <View style={styles.hostBadgeWrapper}><Text style={styles.hostText}>HOST</Text></View>}
          <TouchableOpacity onPress={leaveRoom} style={styles.leaveBtn}>
            <Text style={styles.leaveText}>Leave</Text>
          </TouchableOpacity>
        </View>

        {/* Now playing */}
        <View style={styles.nowPlaying}>
          <Text style={styles.nowPlayingTitle}>{session.videoTitle || 'Idle'}</Text>
          <Text style={styles.nowPlayingChannel}>{users.length} {users.length === 1 ? 'listener' : 'listeners'}</Text>
        </View>

        {/* Transport controls */}
        {isHost ? (
          <View style={styles.transport}>
            <TouchableOpacity onPress={() => handleSkip('backward')} style={styles.tBtn}>
              <Text style={styles.tBtnText}>Skip «</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={togglePlay} style={[styles.tBtn, styles.tPlay]}>
              <Text style={styles.tPlayText}>{session.currentState === 'playing' ? '❚❚' : '▶'}</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => handleSkip('forward')} style={styles.tBtn}>
              <Text style={styles.tBtnText}>Skip »</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.transport}>
            <Text style={styles.onlyHostText}>Only the host controls playback</Text>
          </View>
        )}

        {/* Bottom bar: participants + chat + mute */}
        <View style={styles.bottomBar}>
          <TouchableOpacity onPress={() => setShowParticipants(true)} style={styles.participantsBtn}>
            <Text style={styles.participantsBtnText}>Participants ({users.length})</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => setChatVisible(true)} style={styles.chatBtn}>
            <Text style={styles.chatBtnText}>Chat</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={toggleMute} style={styles.muteBtn}>
            <Text style={styles.muteText}>{isMuted ? '🔇' : '🔊'}</Text>
          </TouchableOpacity>
        </View>

        {/* Chat Modal */}
        <Modal visible={chatVisible} transparent animationType="slide">
          <View style={styles.chatModal}>
            <View style={styles.chatHeader}>
              <Text style={styles.chatTitle}>Chat</Text>
              <TouchableOpacity onPress={() => setChatVisible(false)}>
                <Text style={styles.chatClose}>✕</Text>
              </TouchableOpacity>
            </View>
            <FlatList
              data={chatMessages}
              keyExtractor={item => `${item.username}-${item.timestamp ?? 0}`}
              renderItem={renderChatMessage}
              contentContainerStyle={styles.chatList}
            />
            <View style={styles.chatInput}>
              <TextInput
                style={styles.chatInputField}
                value={chatInput}
                onChangeText={setChatInput}
                placeholder="Message the room"
                placeholderTextColor={colors.textSecondary}
                maxLength={200}
                onSubmitEditing={sendChatMessage}
              />
              <TouchableOpacity onPress={sendChatMessage} style={styles.chatSendBtn}>
                <Text style={styles.chatSendText}>Send</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>

        {/* Participants Modal */}
        <Modal visible={showParticipants} transparent animationType="slide">
          <View style={styles.participantsModal}>
            <View style={styles.participantsHeader}>
              <Text style={styles.participantsTitle}>Participants ({users.length})</Text>
              <TouchableOpacity onPress={() => setShowParticipants(false)}>
                <Text style={styles.participantsClose}>✕</Text>
              </TouchableOpacity>
            </View>
            <FlatList
              data={users}
              keyExtractor={item => item.clientId}
              renderItem={renderParticipant}
              contentContainerStyle={styles.participantsList}
              ListEmptyComponent={
                <View style={styles.participantsEmpty}>
                  <Text style={styles.participantsEmptyText}>No participants yet</Text>
                </View>
              }
            />
          </View>
        </Modal>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingBottom: 20 },
  videoWrapper: {
    aspectRatio: 16 / 9,
    backgroundColor: colors.surface,
    marginHorizontal: 24,
    borderRadius: radius.lg,
    overflow: 'hidden',
    marginTop: 16,
  },
  webview: {
    flex: 1,
    backgroundColor: colors.canvas,
  },
  videoPlaceholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  videoInner: {
    alignItems: 'center',
  },
  videoTitle: {
    color: colors.text,
    fontSize: fontSizes.callout,
    fontWeight: fontWeights.semibold,
    textAlign: 'center',
    paddingHorizontal: 24,
  },
  videoPlaceholderText: {
    color: colors.textSecondary,
    fontSize: fontSizes.body,
    textAlign: 'center',
    paddingHorizontal: 32,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 24,
    marginTop: 16,
    marginBottom: 12,
  },
  sessionInfo: { flex: 1 },
  sessionCode: {
    color: colors.text,
    fontSize: fontSizes.callout,
    fontWeight: fontWeights.black,
  },
  connStatus: {
    color: colors.textSecondary,
    fontSize: fontSizes.caption,
  },
  hostBadgeWrapper: {
    backgroundColor: colors.mint,
    borderRadius: radius.md,
    paddingHorizontal: 8,
    paddingVertical: 4,
    marginRight: 12,
  },
  hostText: {
    color: colors.canvas,
    fontSize: fontSizes.caption,
    fontWeight: fontWeights.black,
  },
  leaveBtn: {
    backgroundColor: 'rgba(255,91,106,0.15)',
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  leaveText: {
    color: colors.danger,
    fontSize: fontSizes.caption,
    fontWeight: fontWeights.semibold,
  },
  nowPlaying: {
    paddingHorizontal: 24,
    marginBottom: spacing.xl,
  },
  nowPlayingTitle: {
    color: colors.text,
    fontSize: fontSizes.title3,
    fontWeight: fontWeights.black,
  },
  nowPlayingChannel: {
    color: colors.textSecondary,
    fontSize: fontSizes.caption,
    marginTop: 2,
  },
  transport: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    paddingHorizontal: 24,
    marginBottom: spacing.xl,
  },
  tBtn: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: colors.border,
  },
  tPlay: {
    backgroundColor: colors.mint,
    paddingHorizontal: 24,
  },
  tBtnText: {
    color: colors.text,
    fontSize: fontSizes.caption,
    fontWeight: fontWeights.semibold,
  },
  tPlayText: {
    color: colors.canvasAlt,
    fontSize: fontSizes.title2,
    fontWeight: fontWeights.black,
  },
  onlyHostText: {
    color: colors.textSecondary,
    fontSize: fontSizes.body,
    textAlign: 'center',
  },
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    marginTop: 'auto',
  },
  participants: {
    flexDirection: 'row',
    gap: 6,
  },
  participantDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.mint,
  },
  participantRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    gap: 8,
  },
  participantName: {
    color: colors.text,
    fontSize: fontSizes.body,
  },
  hostBadge: {
    color: colors.mint,
    fontSize: fontSizes.caption,
    fontWeight: fontWeights.black,
  },
  chatBtn: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chatBtnText: {
    color: colors.text,
    fontSize: fontSizes.body,
    fontWeight: fontWeights.semibold,
  },
  muteBtn: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: colors.border,
  },
  muteText: {
    fontSize: 18,
  },
  chatModal: {
    flex: 1,
    backgroundColor: colors.canvas,
    padding: 24,
  },
  chatHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xl,
  },
  chatTitle: {
    color: colors.text,
    fontSize: fontSizes.title3,
    fontWeight: fontWeights.black,
  },
  chatClose: {
    color: colors.textSecondary,
    fontSize: fontSizes.title2,
  },
  chatList: {
    flexGrow: 1,
    paddingBottom: 12,
  },
  chatMsg: {
    marginBottom: 12,
    gap: 4,
  },
  chatName: {
    color: colors.mint,
    fontSize: fontSizes.caption,
    fontWeight: fontWeights.semibold,
  },
  chatBody: {
    color: colors.text,
    fontSize: fontSizes.body,
  },
  chatInput: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 'auto',
  },
  chatInputField: {
    flex: 1,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.md,
    paddingHorizontal: 16,
    paddingVertical: 12,
    color: colors.text,
    fontSize: fontSizes.body,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chatSendBtn: {
    backgroundColor: colors.mint,
    borderRadius: radius.md,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  chatSendText: {
    color: colors.canvas,
    fontSize: fontSizes.body,
    fontWeight: fontWeights.semibold,
  },
  searchRow: {
    flexDirection: 'row',
    marginTop: 16,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 8,
    color: colors.text,
    fontSize: fontSizes.body,
  },
  searchBtn: {
    backgroundColor: colors.mint,
    borderRadius: radius.md,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 50,
  },
  searchBtnText: {
    color: colors.canvas,
    fontSize: fontSizes.body,
    fontWeight: fontWeights.semibold,
  },
  searchResultsList: {
    maxHeight: 200,
    width: '100%',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    marginTop: 8,
  },
  searchResultItem: {
    padding: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.canvasAlt,
  },
  searchResultTitle: {
    color: colors.text,
    fontSize: fontSizes.body,
    fontWeight: fontWeights.semibold,
  },
  searchResultChannel: {
    color: colors.textSecondary,
    fontSize: fontSizes.caption,
  },
  participantsBtn: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: colors.border,
  },
  participantsBtnText: {
    color: colors.text,
    fontSize: fontSizes.body,
    fontWeight: fontWeights.semibold,
  },
  participantsModal: {
    flex: 1,
    backgroundColor: colors.canvas,
    padding: 24,
  },
  participantsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xl,
  },
  participantsTitle: {
    color: colors.text,
    fontSize: fontSizes.title3,
    fontWeight: fontWeights.black,
  },
  participantsClose: {
    color: colors.textSecondary,
    fontSize: fontSizes.title2,
  },
  participantsList: {
    flexGrow: 1,
    paddingBottom: 12,
  },
  participantsEmpty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 32,
  },
  participantsEmptyText: {
    color: colors.textSecondary,
    fontSize: fontSizes.body,
    textAlign: 'center',
  },
  kickBtn: {
    backgroundColor: 'rgba(255,91,106,0.15)',
    borderRadius: radius.md,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginLeft: 'auto',
  },
  kickBtnText: {
    color: colors.danger,
    fontSize: fontSizes.caption,
    fontWeight: fontWeights.semibold,
  },
  mutedBadge: {
    color: colors.textSecondary,
    fontSize: fontSizes.caption,
    marginRight: 4,
  },
  muteUserBtn: {
    backgroundColor: 'rgba(255,193,7,0.15)',
    borderRadius: radius.md,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginLeft: 8,
  },
  muteUserBtnText: {
    color: colors.warning,
    fontSize: fontSizes.caption,
    fontWeight: fontWeights.semibold,
  },
  seekSection: {
    paddingHorizontal: 24,
    marginVertical: 8,
  },
  seekRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  seekTime: {
    color: colors.textSecondary,
    fontSize: fontSizes.caption,
  },
  seekTrack: {
    height: 6,
    backgroundColor: colors.surface,
    borderRadius: 3,
    borderWidth: 1,
    borderColor: colors.border,
    position: 'relative',
    overflow: 'visible',
  },
  seekFill: {
    height: '100%',
    backgroundColor: colors.mint,
    borderRadius: 3,
  },
  seekThumb: {
    position: 'absolute',
    top: -4,
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: colors.mint,
    borderWidth: 1,
    borderColor: colors.canvas,
    marginLeft: -7,
  },
});