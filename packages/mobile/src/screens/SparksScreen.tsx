import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, Text, TouchableOpacity, View, FlatList, ActivityIndicator } from 'react-native';
import { colors, radius, fontSizes, fontWeights, spacing, letterSpacing } from '../ui/tokens';
import { Card } from '../ui/Card';
import { PrimaryButton } from '../ui/PrimaryButton';
import { Screen } from '../ui/Screen';
import { SparksQuizScreen } from './SparksQuizScreen';
import { SparksDetailScreen } from './SparksDetailScreen';
import { findMatch, createSpark, fetchMatches } from '../lib/sparks';
import { ApiError } from '../lib/auth';

interface MatchResult {
  userId: string;
  username: string;
  similarity: number;
}

interface SparksScreenProps {
  onTab?: (tab: string) => void;
  onLogout?: () => void;
}

export function SparksScreen({}: SparksScreenProps) {
  const [matches, setMatches] = useState<MatchResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [finding, setFinding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showQuiz, setShowQuiz] = useState(false);
  const [sparkDetailId, setSparkDetailId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(30)).current;
  const itemAnims = useRef<Record<string, Animated.Value>>({});
  const itemRun = useRef<Set<string>>(new Set());

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 1, duration: 360, useNativeDriver: true }),
      Animated.timing(slideAnim, { toValue: 0, duration: 420, useNativeDriver: true }),
    ]).start();
  }, [fadeAnim, slideAnim]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchMatches();
      setMatches(data.matches || []);
    } catch (e) {
      if (e instanceof ApiError && (e.status === 401 || e.status === 403)) {
        setMatches([]);
        setError('You need to sign in to see your matches.');
      } else {
        setError(e instanceof Error ? e.message : 'Failed to load matches');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Tap a match → check mutual spark, create a spark session, open detail.
  const handleSpark = useCallback(async (match: MatchResult) => {
    setFinding(true);
    setActionError(null);
    try {
      const res = await findMatch(match.userId);
      if (res.isMutual) {
        const created = await createSpark(match.userId);
        setSparkDetailId(created.spark.id);
      } else {
        setActionError(`${match.username} isn't a match yet. Keep tuning your taste quiz!`);
      }
    } catch (e) {
      setActionError(e instanceof Error ? e.message : 'Could not create spark');
    } finally {
      setFinding(false);
    }
  }, []);

  const renderMatch = ({ item, index }: { item: MatchResult; index: number }) => {
    const key = item.userId;
    const anim = itemAnims.current[key] ?? new Animated.Value(0);
    itemAnims.current[key] = anim;

    if (!itemRun.current.has(key)) {
      itemRun.current.add(key);
      Animated.timing(anim, { toValue: 1, duration: 320, delay: index * 55, useNativeDriver: true }).start();
    }

    const initials = item.username.charAt(0).toUpperCase() || '?';
    const percent = Math.round(item.similarity * 100);

    return (
      <Animated.View style={{ opacity: anim, transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [20, 0] }) }] }}>
        <Card padding="md" style={{ marginBottom: spacing.md, borderWidth: 1, borderColor: colors.border }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <View
              style={{
                width: 56,
                height: 56,
                borderRadius: 28,
                backgroundColor: colors.surface,
                borderWidth: 2,
                borderColor: colors.mint,
                alignItems: 'center',
                justifyContent: 'center',
                marginRight: 14,
              }}
            >
              <Text style={{ color: colors.mint, fontSize: 22, fontWeight: fontWeights.black }}>{initials}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.matchName}>{item.username}</Text>
              <Text style={styles.matchSub}>{percent}% compatibility</Text>
            </View>
            <TouchableOpacity
              style={{
                backgroundColor: colors.mint,
                borderRadius: radius.md,
                paddingHorizontal: 18,
                paddingVertical: 10,
                borderWidth: 1,
                borderColor: colors.mint,
              }}
              activeOpacity={0.8}
              onPress={() => handleSpark(item)}
              disabled={finding}
            >
              <Text style={styles.matchAction}>{finding ? 'Sparking…' : 'Spark'}</Text>
            </TouchableOpacity>
          </View>
        </Card>
      </Animated.View>
    );
  };

  return (
    <Screen barBg={colors.canvasAlt}>
      <Animated.ScrollView
        showsVerticalScrollIndicator={false}
        style={{ flex: 1, opacity: fadeAnim, transform: [{ translateY: slideAnim }] }}
        contentContainerStyle={{ paddingHorizontal: 24, paddingVertical: 20 }}
      >
        <View style={{ alignItems: 'center', marginBottom: spacing.xl }}>
          <View
            style={{
              width: 90,
              height: 90,
              borderRadius: 26,
              backgroundColor: colors.surface,
              borderWidth: 1,
              borderColor: colors.border,
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: 16,
            }}
          >
            <Text style={{ fontSize: 36 }}>✨</Text>
          </View>
          <Text style={styles.sparksTitle}>Find your music match</Text>
          <Text style={styles.sparksSubtitle}>Take the quiz to discover people whose vibe sets yours on fire.</Text>
        </View>

        <PrimaryButton title="Take the Quiz" onPress={() => setShowQuiz(true)} size="lg" style={{ marginBottom: spacing.xl }} />

        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12 }}>
          <Text style={styles.sectionTitle}>Your Matches</Text>
          {finding ? <ActivityIndicator color={colors.mint} size="small" style={{ marginLeft: 'auto' }} /> : null}
        </View>

        {loading ? (
          <View style={{ paddingVertical: 24, alignItems: 'center' }}>
            <ActivityIndicator color={colors.mint} size="large" />
            <Text style={{ color: colors.textSecondary, fontSize: 13, marginTop: 12 }}>Finding your matches…</Text>
          </View>
        ) : error ? (
          <View style={{ alignItems: 'center', paddingVertical: 24 }}>
            <Text style={{ color: colors.danger, fontSize: 14, marginBottom: 12, textAlign: 'center' }}>{error}</Text>
            <PrimaryButton title="Retry" onPress={load} variant="secondary" size="md" />
          </View>
        ) : matches.length === 0 ? (
          <View style={{ alignItems: 'center', paddingVertical: 28 }}>
            <Text style={{ fontSize: 36, marginBottom: 8 }}>🔍</Text>
            <Text style={{ color: colors.text, fontSize: 17, fontWeight: fontWeights.semibold, marginBottom: 6 }}>No matches yet</Text>
            <Text style={{ color: colors.textSecondary, fontSize: 13, textAlign: 'center', marginBottom: 18 }}>
              Take the taste quiz or complete a few sessions to start discovering musical soulmates.
            </Text>
            <PrimaryButton title="Take the Quiz" onPress={() => setShowQuiz(true)} variant="secondary" size="md" />
          </View>
        ) : (
          <FlatList data={matches} keyExtractor={item => item.userId} renderItem={renderMatch} scrollEnabled={false} showsVerticalScrollIndicator={false} />
        )}
        {actionError ? (
          <View style={{ paddingHorizontal: 24, paddingBottom: 12 }}>
            <Text style={{ color: colors.danger, fontSize: 12, fontWeight: fontWeights.semibold, textAlign: 'center' }}>{actionError}</Text>
          </View>
        ) : null}
      </Animated.ScrollView>

      <SparksQuizScreen visible={showQuiz} onClose={() => setShowQuiz(false)} />
      <SparksDetailScreen visible={!!sparkDetailId} sparkId={sparkDetailId} onClose={() => setSparkDetailId(null)} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  sparksTitle: { color: colors.text, fontSize: fontSizes.title1, fontWeight: fontWeights.black, letterSpacing: 0.5 },
  sparksSubtitle: { color: colors.textSecondary, fontSize: 15, textAlign: 'center', marginTop: 8, lineHeight: 22 },
  sectionTitle: { color: colors.text, fontSize: fontSizes.subhead, fontWeight: fontWeights.bold },
  matchName: { color: colors.text, fontSize: 16, fontWeight: fontWeights.semibold },
  matchSub: { color: colors.textSecondary, fontSize: 12, marginTop: 2 },
  matchAction: { color: colors.canvasAlt, fontSize: 14, fontWeight: fontWeights.black, letterSpacing: letterSpacing.label },
});

export default SparksScreen;