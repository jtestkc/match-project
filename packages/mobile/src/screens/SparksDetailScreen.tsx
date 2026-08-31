import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { colors, radius, fontSizes, fontWeights, spacing } from '../ui/tokens';
import { Card } from '../ui/Card';
import { PrimaryButton } from '../ui/PrimaryButton';
import {
  fetchSpark,
  submitVibe,
  submitDecision,
  VIBE_DROPS,
  type Spark,
  type SparkPhase,
  type VibeDrop,
} from '../lib/sparks';

interface Props {
  visible: boolean;
  sparkId: string | null;
  onClose: () => void;
}

const PHASE_LABEL: Record<SparkPhase, string> = {
  blindfold: 'Blindfold',
  reveal: 'Reveal',
  extension: 'Extension',
  expired: 'Expired',
  matched: 'Matched',
  rejected: 'No match',
};

const VIBE_LABEL: Record<VibeDrop, string> = {
  fire: '🔥 Fire',
  heart: '❤️ Heart',
  cold: '🧊 Cold',
  skull: '💀 Skull',
  music: '🎵 Music',
  star: '⭐ Star',
};

function formatTime(ms: number) {
  if (ms <= 0) return '0:00';
  const s = Math.ceil(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function SparksDetailScreen({ visible, sparkId, onClose }: Props) {
  const [spark, setSpark] = useState<Spark | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [acting, setActing] = useState(false);

  const load = useCallback(async () => {
    if (!sparkId) return;
    setLoading(true);
    setError(null);
    try {
      const { spark: s } = await fetchSpark(sparkId);
      setSpark(s);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load spark');
    } finally {
      setLoading(false);
    }
  }, [sparkId]);

  useEffect(() => {
    if (!visible || !sparkId) return;
    load();
    const id = setInterval(load, 2000);
    return () => clearInterval(id);
  }, [visible, sparkId, load]);

  const dropVibe = useCallback(async (emoji: VibeDrop) => {
    if (!spark) return;
    setActing(true);
    try {
      const { spark: s } = await submitVibe(spark.id, emoji);
      setSpark(s);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not drop vibe');
    } finally {
      setActing(false);
    }
  }, [spark]);

  const decide = useCallback(async (decision: 'extend' | 'reject') => {
    if (!spark) return;
    setActing(true);
    try {
      const { spark: s } = await submitDecision(spark.id, decision);
      setSpark(s);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not submit decision');
    } finally {
      setActing(false);
    }
  }, [spark]);

  const phase = spark?.phase;

  const renderCenter = () => {
    if (loading) {
      return <ActivityIndicator color={colors.mint} size="large" />;
    }
    if (!spark) {
      return <Text style={styles.muted}>No spark data.</Text>;
    }

    if (phase === 'blindfold') {
      return (
        <View style={styles.center}>
          <Text style={styles.phaseTitle}>Listening blind…</Text>
          {spark.clip ? (
            <Text style={styles.clipTitle}>{spark.clip.title}</Text>
          ) : null}
          <Text style={styles.countdown}>{formatTime(spark.remainingMs)}</Text>
          <Text style={styles.muted}>Drop your vibe when the beat drops.</Text>
        </View>
      );
    }

    const myVibe = spark.you?.vibeDrop;
    const otherVibe = spark.other?.vibeDrop;

    if (phase === 'reveal' || phase === 'extension') {
      return (
        <View style={styles.center}>
          <Text style={styles.phaseTitle}>Drop your vibe</Text>
          {otherVibe ? <Text style={styles.muted}>{spark.other?.username} sent {VIBE_LABEL[otherVibe as VibeDrop] || otherVibe}</Text> : <Text style={styles.muted}>Waiting for the other listener…</Text>}
          {myVibe ? (
            <Text style={styles.sent}>You sent {VIBE_LABEL[myVibe as VibeDrop] || myVibe}</Text>
          ) : (
            <View style={styles.vibeGrid}>
              {VIBE_DROPS.map(emoji => (
                <TouchableOpacity key={emoji} style={styles.vibeBtn} onPress={() => dropVibe(emoji)} disabled={acting}>
                  <Text style={styles.vibeBtnText}>{VIBE_LABEL[emoji]}</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
          {phase === 'extension' ? (
            <View style={{ flexDirection: 'row', gap: 16, marginTop: spacing.md }}>
              <PrimaryButton title="Extend" onPress={() => decide('extend')} disabled={acting} size="sm" />
              <PrimaryButton title="Reject" onPress={() => decide('reject')} disabled={acting} size="sm" variant="secondary" />
            </View>
          ) : null}
        </View>
      );
    }

    if (phase === 'matched') {
      return (
        <View style={styles.center}>
          <Text style={styles.matched}>It’s a match!</Text>
          <Text style={styles.muted}>{spark.other?.username} ↔ {spark.you?.username ?? 'you'}</Text>
        </View>
      );
    }

    return (
      <View style={styles.center}>
        <Text style={styles.phaseTitle}>{PHASE_LABEL[phase || 'expired']}</Text>
        <Text style={styles.muted}>This spark has ended.</Text>
      </View>
    );
  };

  return (
    <Modal visible={visible && !!sparkId} transparent animationType="fade">
      <View style={styles.overlay}>
        <Card padding="lg" style={styles.card}>
          <View style={styles.header}>
            <Text style={styles.title}>Spark</Text>
            <TouchableOpacity onPress={onClose}><Text style={styles.closeBtn}>✕</Text></TouchableOpacity>
          </View>
          {error ? <Text style={styles.fieldError}>{error}</Text> : null}
          {renderCenter()}
        </Card>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.72)', justifyContent: 'center', paddingHorizontal: 24 },
  card: { maxHeight: '72%', padding: 20 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.md },
  title: { color: colors.text, fontSize: fontSizes.title3, fontWeight: fontWeights.black },
  closeBtn: { color: colors.textSecondary, fontSize: 24 },
  center: { alignItems: 'center', justifyContent: 'center', paddingVertical: 24, gap: 12 },
  phaseTitle: { color: colors.text, fontSize: fontSizes.title2, fontWeight: fontWeights.black },
  clipTitle: { color: colors.textSecondary, fontSize: 16, fontWeight: fontWeights.semibold },
  countdown: { color: colors.mint, fontSize: 34, fontWeight: fontWeights.black, fontVariant: ['tabular-nums'] },
  muted: { color: colors.textSecondary, fontSize: 13, textAlign: 'center', paddingHorizontal: 24 },
  sent: { color: colors.mint, fontSize: 13, fontWeight: fontWeights.semibold },
  vibeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' },
  vibeBtn: { backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 12, paddingVertical: 8 },
  vibeBtnText: { color: colors.text, fontSize: 12, fontWeight: fontWeights.semibold },
  matched: { color: colors.ultraviolet, fontSize: 32, fontWeight: fontWeights.black },
  fieldError: { color: colors.danger, fontSize: 12, fontWeight: fontWeights.semibold, marginBottom: 8 },
});
