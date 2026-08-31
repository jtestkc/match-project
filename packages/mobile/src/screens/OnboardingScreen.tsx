import React, { useCallback, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { colors, fontSizes, fontWeights, radius, letterSpacing } from '../ui/tokens';

interface OnboardingScreenProps {
  onDone: () => void;
}

interface Step {
  title: string;
  body: string;
  emoji: string;
}

const STEPS: Step[] = [
  { title: 'Welcome to BEAT-Match', body: 'Music is how we find our people.', emoji: '🎧' },
  { title: 'The Sparks taste quiz', body: 'Answer a few vibes and we’ll match you with listeners who move to the same beat.', emoji: '✨' },
  { title: 'Listen together', body: 'Join Spaces, swap tracks in real time, and vibe with the room.', emoji: '🔥' },
];

export function OnboardingScreen({ onDone }: OnboardingScreenProps) {
  const [step, setStep] = useState(0);
  const next = useCallback(() => setStep((s) => Math.min(s + 1, STEPS.length - 1)), []);
  const prev = useCallback(() => setStep((s) => Math.max(s - 1, 0)), []);
  const handleDone = useCallback(() => {
    onDone();
  }, [onDone]);

  const current = STEPS[step];
  const isLast = step === STEPS.length - 1;
  const isFirst = step === 0;

  return (
    <View style={styles.container}>
      <View style={styles.emojiWrap}>
        <Text style={styles.emoji}>{current.emoji}</Text>
      </View>
      <Text style={styles.title}>{current.title}</Text>
      <Text style={styles.body}>{current.body}</Text>

      <View style={styles.dots}>
        {STEPS.map((_, i) => (
          <View key={i} style={[styles.dot, i === step && styles.dotActive]} />
        ))}
      </View>

      <View style={styles.buttons}>
        {!isFirst && (
          <TouchableOpacity onPress={prev} style={styles.ghostBtn}>
            <Text style={styles.ghostBtnText}>Back</Text>
          </TouchableOpacity>
        )}
        <TouchableOpacity
          onPress={isLast ? handleDone : next}
          style={styles.primaryBtn}
        >
          <Text style={styles.primaryBtnText}>{isLast ? 'Get started' : 'Next'}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
    backgroundColor: colors.canvasAlt,
  },
  emojiWrap: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },
  emoji: { fontSize: 40 },
  title: {
    color: colors.text,
    fontSize: fontSizes.title1,
    fontWeight: fontWeights.black,
    textAlign: 'center',
    marginBottom: 12,
  },
  body: {
    color: colors.textSecondary,
    fontSize: fontSizes.body,
    textAlign: 'center',
    marginBottom: 28,
    lineHeight: 22,
  },
  dots: { flexDirection: 'row', gap: 8, marginBottom: 32 },
  dot: { width: 36, height: 5, borderRadius: 3, backgroundColor: colors.border },
  dotActive: { backgroundColor: colors.mint, width: 48 },
  buttons: { flexDirection: 'row', gap: 12, width: '100%' },
  primaryBtn: {
    flex: 1,
    backgroundColor: colors.mint,
    borderRadius: radius.md,
    paddingVertical: 14,
    alignItems: 'center',
  },
  primaryBtnText: {
    color: colors.canvas,
    fontSize: fontSizes.button,
    fontWeight: fontWeights.black,
    letterSpacing: letterSpacing.label,
  },
  ghostBtn: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 14 },
  ghostBtnText: { color: colors.textMuted, fontSize: fontSizes.body },
});
