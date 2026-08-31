import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, Text, View, TouchableOpacity, ActivityIndicator, TouchableWithoutFeedback, Keyboard } from 'react-native';
import { radius, fontSizes, fontWeights, spacing, letterSpacing } from '../ui/tokens';
import { PrimaryButton } from '../ui/PrimaryButton';
import { Caption } from '../ui/Caption';
import { fetchEnergy, fetchStreakData, rechargeEnergy, dropSong, type EnergyState, type StreakData, MAX_ENERGY, DROP_SONG_COST, isInactivityWarningState, isEnergyDecayed } from '../lib/energy';
import { useSettings } from '../components/SettingsProvider';
import { ApiError } from '../lib/auth';

interface VibeEnergyBarProps {
  /** Optional callback when a song drop is successfully created. */
  onDropCreated?: (result: { token: string; videoId: string; title: string }) => void;
  /** Optional callback when energy is insufficient for a drop. */
  onInsufficientEnergy?: (state: EnergyState) => void;
}

function formatTime(ms: number): string {
  if (ms <= 0) return '—';
  const totalSec = Math.ceil(ms / 1000);
  const minutes = Math.floor(totalSec / 60);
  const seconds = totalSec % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

export function VibeEnergyBar({ onDropCreated, onInsufficientEnergy }: VibeEnergyBarProps) {
  const { colors: themedColors } = useSettings();
  const [energy, setEnergy] = useState<EnergyState | null>(null);
  const [streakData, setStreakData] = useState<StreakData | null>(null);
  const [loading, setLoading] = useState(true);
  const [dropping, setDropping] = useState(false);
  const [dropError, setDropError] = useState<string | null>(null);

  // Animated values for smooth bar transitions
  const barWidth = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const decayPulse = useRef(new Animated.Value(1)).current;

  const loadEnergy = useCallback(async () => {
    setLoading(true);
    try {
      const state = await fetchEnergy();
      setEnergy(state);
      Animated.timing(barWidth, {
        toValue: state.fraction,
        duration: 600,
        useNativeDriver: false,
      }).start();
      
      // Dark Psychology: Animate decay warning
      if (isInactivityWarningState(state)) {
        Animated.sequence([
          Animated.timing(decayPulse, { toValue: 1.05, duration: 300, useNativeDriver: true }),
          Animated.timing(decayPulse, { toValue: 1, duration: 300, useNativeDriver: true }),
        ]).start();
      }
      
      // Load streak data
      const streak = await fetchStreakData();
      setStreakData(streak);
      
      // Trigger reward notification for streak milestones
      if (streak?.milestoneMessage) {
        setDropError(streak.milestoneMessage);
        setTimeout(() => setDropError(null), 5000);
      }
    } catch (e) {
      // Auth error — let parent handle
      if (e instanceof ApiError && e.status === 401) throw e;
      setEnergy(null);
    } finally {
      setLoading(false);
    }
  }, [barWidth, decayPulse]);

  useEffect(() => {
    loadEnergy();
    // Poll more frequently (every 15s) to catch decay notifications
    const interval = setInterval(loadEnergy, 15000);
    return () => clearInterval(interval);
  }, [loadEnergy]);

  const handleDropSong = useCallback(async () => {
    if (!energy) return;
    if (energy.energy < DROP_SONG_COST) {
      setDropError(`Need ${DROP_SONG_COST} Vibe Energy — ${energy.energy} available. Recharges over time.`);
      onInsufficientEnergy?.(energy);
      return;
    }

    setDropping(true);
    setDropError(null);
    try {
      const result = await dropSong('dQw4w9WgXcQ', 'Never Gonna Give You Up', 'Dropped via Vibe Energy');
      // Update energy state (server returns 402 if it dropped between the check and the call)
      const refreshed = await fetchEnergy();
      setEnergy(refreshed);
      Animated.timing(barWidth, { toValue: refreshed.fraction, duration: 400, useNativeDriver: false }).start();
      // Pulse animation for feedback
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.1, duration: 100, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 200, useNativeDriver: true }),
      ]).start();
      onDropCreated?.(result.drop);
    } catch (e) {
      if (e instanceof ApiError && e.status === 402) {
        // Insufficient energy — refresh state and surface the message
        setDropError(e.message || 'Insufficient Vibe Energy — please wait for recharge.');
        try {
          const refreshed = await fetchEnergy();
          setEnergy(refreshed);
          Animated.timing(barWidth, { toValue: refreshed.fraction, duration: 400, useNativeDriver: false }).start();
        } catch {}
      } else if (e instanceof ApiError && e.status === 401) {
        throw e;
      } else {
        setDropError(e instanceof Error ? e.message : 'Failed to drop song.');
      }
    } finally {
      setDropping(false);
    }
  }, [energy, barWidth, pulseAnim, onDropCreated, onInsufficientEnergy]);

  const handleRecharge = useCallback(async () => {
    try {
      const state = await rechargeEnergy();
      setEnergy(state);
      Animated.timing(barWidth, { toValue: state.fraction, duration: 400, useNativeDriver: false }).start();
      
      // Dark Psychology: Trigger streak update on manual recharge
      const streak = await fetchStreakData();
      setStreakData(streak);
      
      if (streak?.milestoneMessage) {
        setDropError(streak.milestoneMessage);
        setTimeout(() => setDropError(null), 5000);
      }
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) throw e;
    }
  }, [barWidth]);

  if (loading) {
    return (
      <View style={[styles.container, { backgroundColor: themedColors.surface, borderColor: themedColors.border }]}>
        <View style={styles.row}>
          <ActivityIndicator color={themedColors.mint} size="small" />
          <Caption variant="caption" color={themedColors.textMuted}>Loading Vibe Energy…</Caption>
        </View>
        <View style={[styles.barTrack, { backgroundColor: themedColors.surfaceAlt }]}>
          <View style={[styles.barFillPlaceholder, { backgroundColor: themedColors.surfaceAlt }]} />
        </View>
      </View>
    );
  }

  if (!energy) return null;

  const canDrop = energy.energy >= DROP_SONG_COST;
  const isWarning = isInactivityWarningState(energy);
  const isDecayed = isEnergyDecayed(energy);

  return (
    <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
      <Animated.View style={[
        styles.container, 
        { 
          backgroundColor: themedColors.surface, 
          borderColor: isWarning ? themedColors.danger : themedColors.border,
          transform: [{ scale: isWarning ? decayPulse : 1 }]
        }
      ]}>
        {/* Energy bar + label row */}
        <View style={styles.row}>
          <View style={styles.labelColumn}>
            <Text style={[
              styles.energyText, 
              { 
                color: themedColors.text,
                color: isDecayed ? themedColors.danger : themedColors.text
              }
            ]}>
              {energy.energy} / {MAX_ENERGY}
            </Text>
            <Caption variant="caption" color={themedColors.textMuted}>Vibe Energy</Caption>
          </View>

          {!energy.isFull && (
            <Caption variant="caption" color={themedColors.mint} align="right">
              {`+${formatTime(energy.remainingMs)}`}
            </Caption>
          )}
        </View>

        {/* Dark Psychology: Decay Notice */}
        {energy.decayNotice && (
          <Animated.Text style={[
            styles.decayNotice,
            { 
              color: isDecayed ? themedColors.danger : themedColors.warning,
              opacity: decayPulse
            }
          ]}>
            {energy.decayNotice}
          </Animated.Text>
        )}

        {/* Dark Psychology: Streak Display */}
        {streakData && streakData.consecutiveDays > 0 && (
          <View style={styles.streakContainer}>
            <Text style={[styles.streakText, { color: themedColors.textMuted }]}>
              🔥 {streakData.consecutiveDays}-Day Streak
              {streakData.streakBonus > 0 && ` (+${streakData.streakBonus} bonus)`}
            </Text>
          </View>
        )}

        {/* Animated progress bar */}
        <View style={[styles.barTrack, { backgroundColor: themedColors.surfaceAlt, borderColor: themedColors.borderDark }]}>
          <Animated.View
            style={[
              styles.barFill,
              {
                width: barWidth.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }),
                backgroundColor: isDecayed ? themedColors.danger : themedColors.mint,
                opacity: barWidth.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.6, 0.8, 1] }),
              },
            ]}
          />
        </View>

        {/* Drop Song button */}
        <View style={styles.buttonRow}>
          <Animated.View style={{ transform: [{ scale: pulseAnim }] }}>
            <PrimaryButton
              title="Drop Song"
              onPress={handleDropSong}
              loading={dropping}
              disabled={!canDrop || dropping}
              variant={canDrop ? 'primary' : 'outline'}
              size="md"
              leftIcon={<Text style={{ fontSize: 18 }}>🎵</Text>}
              style={styles.dropButton}
            />
          </Animated.View>

          {!energy.isFull && (
            <TouchableOpacity
              onPress={handleRecharge}
              activeOpacity={0.7}
              style={[styles.rechargeBtn, { borderColor: themedColors.border }]}
            >
              <Caption variant="eyebrow" color={themedColors.textMuted}>Recharge</Caption>
            </TouchableOpacity>
          )}
        </View>

        {dropError ? (
          <Text style={[
            styles.errorText, 
            { color: energy.decayNotice ? themedColors.danger : themedColors.mint }
          ]}>{dropError}</Text>
        ) : null}
      </Animated.View>
    </TouchableWithoutFeedback>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: spacing.md,
    marginHorizontal: 24,
    marginTop: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  labelColumn: {
    flex: 1,
  },
  energyText: {
    fontSize: fontSizes.callout,
    fontWeight: fontWeights.black,
    letterSpacing: letterSpacing.tight,
  },
  decayNotice: {
    fontSize: fontSizes.caption,
    fontWeight: fontWeights.semibold,
    textAlign: 'center',
    marginVertical: spacing.xs,
  },
  streakContainer: {
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  streakText: {
    fontSize: fontSizes.caption,
    fontWeight: fontWeights.medium,
  },
  barTrack: {
    height: 8,
    borderRadius: radius.round,
    borderWidth: 1,
    overflow: 'hidden',
    marginBottom: spacing.sm,
  },
  barFill: {
    height: '100%',
    borderRadius: radius.round,
  },
  barFillPlaceholder: {
    height: '100%',
    borderRadius: radius.round,
    width: '100%',
  },
  buttonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  dropButton: {
    flex: 1,
  },
  rechargeBtn: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderWidth: 1,
    borderRadius: radius.md,
  },
  errorText: {
    fontSize: fontSizes.caption,
    fontWeight: fontWeights.semibold,
    textAlign: 'center',
    marginTop: spacing.xs,
  },
});

export default VibeEnergyBar;
