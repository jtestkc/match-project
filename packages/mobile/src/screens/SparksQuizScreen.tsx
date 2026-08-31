import React, { useCallback, useEffect, useRef, useState } from 'react';
import { PanResponder, StyleSheet, Text, View, Modal } from 'react-native';
import { colors, radius, fontSizes, fontWeights, spacing } from '../ui/tokens';
import { Card } from '../ui/Card';
import { PrimaryButton } from '../ui/PrimaryButton';
import { fetchQuizAxes, saveQuizScores, QUIZ_LABELS, type QuizShape, type QuizAxes } from '../lib/sparks';

interface Props {
  visible: boolean;
  onClose: () => void;
}

const INITIAL_SCORES: QuizShape = {
  lyrical_melodic: 0,
  curator_shuffle: 0,
  nostalgic_futuristic: 0,
  hifi_lofi: 0,
  energy_ambient: 0,
};

function AxisSlider({
  axis,
  value,
  onChange,
}: {
  axis: string;
  value: number;
  onChange: (v: number) => void;
}) {
  const labels = QUIZ_LABELS[axis] ?? { low: axis, high: axis };
  const pct = ((value + 1) / 2) * 100;
  const [trackWidth, setTrackWidth] = useState(1);

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderMove: (e) => {
        const x = e.nativeEvent.locationX;
        const ratio = Math.max(0, Math.min(trackWidth, x)) / trackWidth;
        onChange(Math.round((ratio * 2 - 1) * 10) / 10);
      },
    })
  ).current;

  return (
    <View style={styles.axisRow}>
      <Text style={styles.axisLabel}>{labels.low}</Text>
      <View
        style={styles.sliderTrack}
        onLayout={e => setTrackWidth(e.nativeEvent.layout.width)}
        {...pan.panHandlers}
      >
        <View style={[styles.sliderFill, { width: `${pct}%` }]} />
        <View style={[styles.sliderThumb, { left: `${pct}%` }]} />
      </View>
      <Text style={styles.axisLabel}>{labels.high}</Text>
      <Text style={styles.axisValue}>{value.toFixed(1)}</Text>
    </View>
  );
}

export function SparksQuizScreen({ visible, onClose }: Props) {
  const [axes, setAxes] = useState<string[]>([]);
  const [scores, setScores] = useState<QuizShape>(INITIAL_SCORES);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!visible) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const data: QuizAxes = await fetchQuizAxes();
        const list = data.axes && data.axes.length ? data.axes : Object.keys(QUIZ_LABELS);
        if (!cancelled) setAxes(list);
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Failed to load quiz');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [visible]);

  const setAxis = useCallback((axis: string, v: number) => {
    setScores(s => ({ ...s, [axis]: v }));
    setSaved(false);
  }, []);

  const handleSave = useCallback(async () => {
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      await saveQuizScores(scores);
      setSaved(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to save quiz');
    } finally {
      setSaving(false);
    }
  }, [scores]);

  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.modalOverlay}>
        <Card padding="lg" style={styles.modalCard}>
          <Text style={styles.modalTitle}>Music Taste Quiz</Text>
          <Text style={styles.modalSub}>Slide each axis to describe your vibe. Tap Save when done.</Text>

          {loading ? (
            <View style={{ paddingVertical: 24, alignItems: 'center' }}>
              <Text style={{ color: colors.textSecondary }}>Loading quiz…</Text>
            </View>
          ) : (
            <View style={{ maxHeight: 360 }}>
              {axes.map(axis => (
                <AxisSlider
                  key={axis}
                  axis={axis}
                  value={scores[axis] ?? 0}
                  onChange={v => setAxis(axis, v)}
                />
              ))}
            </View>
          )}

          {error ? <Text style={styles.fieldError}>{error}</Text> : null}
          {saved ? <Text style={styles.savedOk}>✓ Taste profile saved</Text> : null}

          <View style={styles.modalActions}>
            <PrimaryButton title="Close" onPress={onClose} variant="secondary" size="md" style={{ flex: 1, marginRight: 12 }} />
            <PrimaryButton
              title={saving ? 'Saving…' : 'Save quiz'}
              onPress={handleSave}
              loading={saving}
              disabled={saving || loading || axes.length === 0}
              size="md"
              style={{ flex: 1 }}
            />
          </View>
        </Card>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.72)', justifyContent: 'center', paddingHorizontal: 24 },
  modalCard: { maxHeight: '78%', padding: 20 },
  modalTitle: { color: colors.text, fontSize: fontSizes.title3, fontWeight: fontWeights.black, marginBottom: 4 },
  modalSub: { color: colors.textSecondary, fontSize: 13, marginBottom: spacing.xl },
  axisRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 18 },
  axisLabel: { color: colors.textSecondary, fontSize: 11, fontWeight: fontWeights.black, letterSpacing: 0.8, width: 64, textAlign: 'center' },
  sliderTrack: { flex: 1, height: 28, justifyContent: 'center', backgroundColor: colors.surface, borderRadius: radius.round, borderWidth: 1, borderColor: colors.border },
  sliderFill: { position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: colors.mint, borderRadius: radius.round },
  sliderThumb: { position: 'absolute', width: 24, height: 24, borderRadius: 12, backgroundColor: colors.mint, top: 2, transform: [{ translateX: -12 }], elevation: 2 },
  axisValue: { color: colors.mint, fontSize: 13, fontWeight: fontWeights.black, width: 40, textAlign: 'right' },
  fieldError: { color: colors.danger, fontSize: 12, fontWeight: fontWeights.semibold, marginTop: 4 },
  savedOk: { color: colors.mint, fontSize: 12, fontWeight: fontWeights.semibold, marginTop: 4 },
  modalActions: { flexDirection: 'row', marginTop: spacing.xl },
});
