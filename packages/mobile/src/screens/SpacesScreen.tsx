import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, FlatList, StyleSheet, Text, TouchableOpacity, View, ActivityIndicator, Modal } from 'react-native';
import { colors, radius, fontSizes, fontWeights, spacing } from '../ui/tokens';
import { Card } from '../ui/Card';
import { Screen } from '../ui/Screen';
import { PrimaryButton } from '../ui/PrimaryButton';
import { Input } from '../ui/Input';
import { useSession } from '../components/SessionProvider';
import { useSettings } from '../components/SettingsProvider';
import { PlayerScreen } from './PlayerScreen';
import { config } from '../config';
import { getLastSession, saveLastSession, clearLastSession, type LastSession } from '../lib/auth';

interface Space {
  id: string;
  videoTitle: string | null;
  userCount: number;
  maxUsers: number;
}

interface SpacesScreenProps {
  currentUser?: string | null;
}

const NUM_BARS = 6;

export function SpacesScreen({ currentUser }: SpacesScreenProps) {
  const { createRoom, joinRoom, connState, session, sessionId, leaveRoom } = useSession();
  const { reducedMotion } = useSettings();
  const [spaces, setSpaces] = useState<Space[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [joinCode, setJoinCode] = useState('');
  const [joinPin, setJoinPin] = useState('');
  const [username, setUsername] = useState(currentUser ?? 'Guest');
  const [joinState, setJoinState] = useState<'idle' | 'joining' | 'joined'>('idle');
  const [joinError, setJoinError] = useState<string | null>(null);
  const [lastSession, setLastSession] = useState<LastSession | null>(null);
  const [rejoining, setRejoining] = useState(false);

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createUsername, setCreateUsername] = useState(currentUser ?? 'Guest');
  const [createPin, setCreatePin] = useState('');
  const [maxUsers, setMaxUsers] = useState('8');
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const itemAnims = useRef<Record<string, Animated.Value>>({});
  const itemRun = useRef<Set<string>>(new Set());

  const loadSpaces = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${config.apiBaseUrl}/api/spaces`);
      if (!res.ok) throw new Error(`Request failed (${res.status})`);
      const data = (await res.json()) as { spaces?: Space[] };
      setSpaces(data.spaces || []);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load spaces');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSpaces();
  }, [loadSpaces]);

  // Load the last-joined session so we can offer a one-tap "rejoin".
  useEffect(() => {
    let cancelled = false;
    getLastSession().then(s => {
      if (!cancelled) setLastSession(s);
    });
    return () => { cancelled = true; };
  }, []);

  const rejoinLastSession = useCallback(async () => {
    if (!lastSession) return;
    setRejoining(true);
    try {
      await joinRoom(
        lastSession.sessionId,
        lastSession.username || 'Guest',
        lastSession.pin || undefined,
      );
    } catch {
      // Session likely expired (host gone / full) — drop the stale resume target.
      await clearLastSession();
      setLastSession(null);
    } finally {
      setRejoining(false);
    }
  }, [lastSession, joinRoom]);

  const handleCreateRoom = useCallback(async () => {
    const name = createUsername.trim();
    if (!name) {
      setCreateError('Enter a display name');
      return;
    }
    const pinVal = createPin.trim();
    if (pinVal && pinVal.length < 3) {
      setCreateError('PIN must be at least 3 digits');
      return;
    }
    const count = parseInt(maxUsers, 10);
    if (isNaN(count) || count < 2 || count > 12) {
      setCreateError('Max users must be between 2 and 12');
      return;
    }
    setCreating(true);
    setCreateError(null);
    try {
      await createRoom(name, count, pinVal || undefined);
      setShowCreateModal(false);
      // PlayerScreen auto-renders when session && sessionId is set
      // (handled by the conditional render above).
    } catch (e) {
      setCreateError(e instanceof Error ? e.message : 'Failed to create room');
    } finally {
      setCreating(false);
    }
  }, [createRoom, createUsername, createPin, maxUsers]);

  const handleJoinRoom = useCallback(async () => {
    const code = joinCode.trim().toUpperCase();
    if (code.length < 4) {
      setJoinError('Enter the session code to continue');
      return;
    }
    const name = username.trim();
    if (!name) {
      setJoinError('Enter a display name to continue');
      return;
    }
    setJoinError(null);
    setJoinState('joining');
    try {
      await joinRoom(code, name, joinPin.trim() || undefined);
      // Remember the last joined session so the host/guest can rejoin it
      // after a cold boot (spaces don't survive app restart, so this is a
      // resume affordance, not a live-state restore).
      await saveLastSession({ sessionId: code, username: name, pin: joinPin.trim() });
      setJoinState('joined');
    } catch (e) {
      setJoinError(e instanceof Error ? e.message : 'Failed to join session');
    } finally {
      setJoinState('idle');
    }
  }, [joinRoom, joinCode, username, joinPin]);

  const handleJoinSpace = useCallback((sessionId: string) => {
    const name = username.trim() || 'Guest';
    joinRoom(sessionId, name, joinPin.trim() || undefined);
  }, [joinRoom, username, joinPin]);

  const renderSpace = ({ item, index }: { item: Space; index: number }) => {
    const k = item.id;
    const anim = itemAnims.current[k] ?? new Animated.Value(0);
    itemAnims.current[k] = anim;
    if (!itemRun.current.has(k)) {
      itemRun.current.add(k);
      if (reducedMotion) {
        anim.setValue(1);
      } else {
        Animated.timing(anim, { toValue: 1, duration: 280, delay: index * 60, useNativeDriver: true }).start();
      }
    }
    const opacity = anim;
    const translateY = anim.interpolate({ inputRange: [0, 1], outputRange: [20, 0] });
    return (
      <Animated.View style={[styles.spaceCardWrap, { opacity, transform: [{ translateY }] }]}>
        <Card padding="md" style={{ borderWidth: 1, borderColor: colors.border }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <View>
              <Text style={styles.spaceCode}>{item.videoTitle || 'No track'}</Text>
              <Text style={styles.spaceSub}>
                {item.userCount}/{item.maxUsers} listening
              </Text>
            </View>
            <PrimaryButton title="Join" onPress={() => handleJoinSpace(item.id)} variant="outline" size="sm" />
          </View>
        </Card>
      </Animated.View>
    );
  };

  const connLabel =
    connState === 'connected' ? 'Connected' : connState === 'closed' ? 'Disconnected' : 'Connecting…';

  return (
    <Screen barBg={colors.canvasAlt} scroll>
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.screenTitle}>Spaces</Text>
          <Text style={styles.connBadge}>{connLabel}</Text>
        </View>

        <TouchableOpacity
          style={[styles.createBtn, { marginHorizontal: 24, marginBottom: spacing.xl }]}
          onPress={() => setShowCreateModal(true)}
        >
          <Text style={styles.createBtnText}>+ Create a Space</Text>
        </TouchableOpacity>

        {/* Resume last session */}
        {!session && lastSession ? (
          <Card padding="md" style={{ marginHorizontal: 24, marginBottom: spacing.xl }}>
            <Text style={styles.lastSessionTitle}>Last session</Text>
            <Text style={styles.lastSessionCode}>{lastSession.sessionId}</Text>
            <View style={{ flexDirection: 'row', marginTop: spacing.sm, gap: 12 }}>
              <PrimaryButton
                title={rejoining ? 'Rejoining…' : 'Rejoin last room'}
                onPress={rejoinLastSession}
                loading={rejoining}
                disabled={rejoining}
                variant="outline"
                size="md"
                style={{ flex: 1 }}
              />
              <PrimaryButton
                title="Forget"
                onPress={async () => { await clearLastSession(); setLastSession(null); }}
                variant="ghost"
                size="md"
                style={{ flex: 1 }}
              />
            </View>
          </Card>
        ) : null}

        {/* When a session is active, show the player inline */}
        {session && sessionId ? (
          <PlayerScreen onBack={() => leaveRoom()} />
        ) : (
          <Card padding="lg" style={{ marginHorizontal: 24, marginBottom: spacing.xl }}>
            <Text style={styles.joinTitle}>Join a session</Text>
            <Input
              label="SESSION CODE"
              value={joinCode}
              onChangeText={setJoinCode}
              placeholder="e.g. ABCD12"
              maxLength={8}
              autoCapitalize="characters"
              returnKeyType="next"
            />
            <Input
              label="PIN (optional)"
              value={joinPin}
              onChangeText={setJoinPin}
              placeholder="4-digit pin"
              keyboardType="number-pad"
              maxLength={8}
              returnKeyType="next"
            />
            <Input
              label="DISPLAY NAME"
              value={username}
              onChangeText={setUsername}
              placeholder={currentUser ?? 'Guest'}
              maxLength={30}
              returnKeyType="done"
              onSubmitEditing={handleJoinRoom}
            />
            {joinError ? <Text style={styles.fieldError}>{joinError}</Text> : null}
            <PrimaryButton
              title={joinState === 'joining' ? 'Joining…' : 'Join session'}
              onPress={handleJoinRoom}
              loading={joinState === 'joining'}
              disabled={joinState === 'joining'}
            />
          </Card>
        )}

        <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 24, marginBottom: 12 }}>
          <Text style={styles.sectionTitle}>Recent spaces</Text>
          <ActivityIndicator color={colors.mint} size="small" style={{ display: loading ? 'flex' : 'none' }} />
        </View>

        {loading ? (
          <View>
            {Array.from({ length: NUM_BARS }).map((_, i) => (
              <View key={`skeleton-${i}`} style={styles.skeletonBar} />
            ))}
          </View>
        ) : error ? (
          <View style={{ alignItems: 'center', paddingVertical: 24, paddingHorizontal: 24 }}>
            <Text style={{ color: colors.danger, fontSize: 14, marginBottom: 12, textAlign: 'center' }}>{error}</Text>
            <PrimaryButton title="Retry" onPress={loadSpaces} variant="secondary" size="md" />
          </View>
        ) : spaces.length === 0 ? (
          <View style={{ alignItems: 'center', paddingVertical: 28, paddingHorizontal: 24 }}>
            <Text style={{ color: colors.textSecondary, fontSize: 15, marginBottom: 8 }}>No spaces active right now.</Text>
          </View>
        ) : (
          <FlatList
            data={spaces}
            keyExtractor={item => item.id}
            renderItem={renderSpace}
            scrollEnabled={false}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 60 }}
          />
        )}
      </View>

      <Modal visible={showCreateModal} transparent animationType="fade">
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.7)' }}>
          <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: 24 }}>
            <Card padding="lg">
              <Text style={styles.modalTitle}>Create a Space</Text>
              <Input
                label="YOUR NAME"
                value={createUsername}
                onChangeText={setCreateUsername}
                placeholder="Display name"
                maxLength={30}
              />
              <Input
                label="PIN (optional)"
                value={createPin}
                onChangeText={setCreatePin}
                placeholder="4-digit pin"
                keyboardType="number-pad"
                maxLength={8}
              />
              <Input
                label="MAX USERS"
                value={maxUsers}
                onChangeText={setMaxUsers}
                placeholder="8"
                keyboardType="number-pad"
                maxLength={2}
              />
              {createError ? <Text style={styles.fieldError}>{createError}</Text> : null}
              <View style={{ flexDirection: 'row', marginTop: spacing.xl }}>
                <PrimaryButton
                  title="Cancel"
                  onPress={() => { setShowCreateModal(false); setCreateError(null); }}
                  variant="secondary"
                  size="md"
                  style={{ flex: 1, marginRight: 12 }}
                />
                <PrimaryButton
                  title={creating ? 'Creating…' : 'Create'}
                  onPress={handleCreateRoom}
                  loading={creating}
                  disabled={creating}
                  size="md"
                  style={{ flex: 1 }}
                />
              </View>
            </Card>
          </View>
        </View>
      </Modal>
      </Screen>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingVertical: 20 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 24, marginBottom: spacing.xl },
  screenTitle: { color: colors.text, fontSize: fontSizes.title2, fontWeight: fontWeights.black },
  connBadge: { color: colors.textSecondary, fontSize: fontSizes.caption, fontWeight: fontWeights.semibold },
  createBtn: { backgroundColor: colors.surface, borderRadius: radius.md, paddingVertical: 16, alignItems: 'center', borderWidth: 1, borderColor: colors.border },
  createBtnText: { color: colors.mint, fontSize: fontSizes.body, fontWeight: fontWeights.semibold },
  modalTitle: { color: colors.text, fontSize: fontSizes.title3, fontWeight: fontWeights.black, marginBottom: spacing.xl },
  sectionTitle: { color: colors.text, fontSize: fontSizes.subhead, fontWeight: fontWeights.bold },
  spaceCardWrap: { marginBottom: 8, paddingHorizontal: 24 },
  spaceCode: { color: colors.text, fontSize: fontSizes.callout, fontWeight: fontWeights.semibold },
  spaceSub: { color: colors.textSecondary, fontSize: fontSizes.caption, marginTop: 2 },
  sessionTitle: { color: colors.text, fontSize: fontSizes.title3, fontWeight: fontWeights.black, marginBottom: 8 },
  sessionSub: { color: colors.textSecondary, fontSize: fontSizes.caption, marginTop: 2 },
  sessionUsers: { color: colors.text, fontSize: fontSizes.body, marginTop: 8 },
  joinTitle: { color: colors.text, fontSize: fontSizes.title3, fontWeight: fontWeights.black, marginBottom: spacing.xl },
  leaveBtn: { backgroundColor: colors.surfaceAlt, borderRadius: radius.md, paddingVertical: 12, alignItems: 'center', marginTop: 16, borderWidth: 1 },
  leaveText: { color: colors.text, fontSize: 15, fontWeight: fontWeights.semibold },
  fieldError: { color: colors.danger, fontSize: 12, fontWeight: fontWeights.semibold, marginBottom: 4 },
  lastSessionTitle: { color: colors.textSecondary, fontSize: fontSizes.caption, fontWeight: fontWeights.semibold, marginBottom: 2 },
  lastSessionCode: { color: colors.text, fontSize: fontSizes.callout, fontWeight: fontWeights.black },
  skeletonBar: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    height: 92,
    marginBottom: 12,
    marginHorizontal: 24,
    padding: 16,
  },
});

export default SpacesScreen;