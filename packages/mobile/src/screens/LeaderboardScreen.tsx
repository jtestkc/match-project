import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, FlatList, StyleSheet, Text, View, ActivityIndicator, TouchableOpacity } from 'react-native';
import { colors, radius, fontSizes, fontWeights, letterSpacing } from '../ui/tokens';
import { PrimaryButton } from '../ui/PrimaryButton';
import { Screen } from '../ui/Screen';
import { config } from '../config';

type Tab = 'tracks' | 'golden_hour' | 'spark_match';

const TABS: { key: Tab; label: string }[] = [
  { key: 'tracks', label: 'Top tracks' },
  { key: 'golden_hour', label: 'Golden Hour' },
  { key: 'spark_match', label: 'Matches' },
];

interface Entry {
  key: string;
  count: number;
  label: string;
}

export function LeaderboardScreen() {
  const [tab, setTab] = useState<Tab>('tracks');
  const [entries, setEntries] = useState<Entry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const itemAnims = useRef<Record<string, Animated.Value>>({});
  const itemRun = useRef<Set<string>>(new Set());

  const fetchTab = useCallback(async (t: Tab) => {
    setLoading(true);
    setError(null);
    try {
      const type = t === 'tracks' ? 'track_play' : t === 'golden_hour' ? 'golden_hour_pass' : 'spark_match';
      const res = await fetch(`${config.apiBaseUrl}/api/leaderboard?type=${type}&period=week&limit=20`);
      if (!res.ok) throw new Error(`Request failed (${res.status})`);
      const data = (await res.json()) as { leaderboard?: Entry[] };
      setEntries(data.leaderboard || []);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load leaderboard');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTab(tab);
  }, [tab, fetchTab]);

  const renderItem = ({ item, index }: { item: Entry; index: number }) => {
    const animKey = item.key;
    const anim = itemAnims.current[animKey] ?? new Animated.Value(0);
    itemAnims.current[animKey] = anim;

    if (!itemRun.current.has(animKey)) {
      itemRun.current.add(animKey);
      Animated.timing(anim, { toValue: 1, duration: 240, delay: index * 35, useNativeDriver: true }).start();
    }

    const isTop3 = index < 3;
    const initials = item.label.charAt(0).toUpperCase() || '?';

    return (
      <Animated.View style={{ opacity: anim, transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }] }}>
        <View
          style={[
            styles.row,
            isTop3 && { backgroundColor: 'rgba(61, 255, 208, 0.05)', borderColor: colors.mint, borderWidth: 1 },
          ]}
        >
          <Text style={[styles.rank, isTop3 && { color: colors.mint }]}>#{index + 1}</Text>
          <View style={styles.rowLeft}>
            <View style={[styles.avatar, isTop3 && { borderColor: colors.mint }]}>
              <Text style={styles.avatarText}>{initials}</Text>
            </View>
            <Text style={styles.entryLabel} numberOfLines={1}>
              {item.label}
            </Text>
          </View>
          <Text style={styles.entryCount}>{item.count}</Text>
        </View>
      </Animated.View>
    );
  };

  const renderEmpty = () =>
    loading ? (
      <View style={{ paddingVertical: 24, alignItems: 'center' }}>
        <ActivityIndicator color={colors.mint} size="large" />
      </View>
    ) : error ? (
      <View style={{ alignItems: 'center', paddingVertical: 24 }}>
        <Text style={{ color: colors.danger, fontSize: 14, marginBottom: 12, textAlign: 'center' }}>{error}</Text>
        <PrimaryButton title="Retry" onPress={() => fetchTab(tab)} variant="secondary" size="md" />
      </View>
    ) : (
      <View style={{ alignItems: 'center', paddingVertical: 28 }}>
        <Text style={{ fontSize: 28, marginBottom: 8 }}>📊</Text>
        <Text style={{ color: colors.text, fontSize: 17, fontWeight: fontWeights.semibold, marginBottom: 6 }}>No activity yet this week</Text>
        <Text style={{ color: colors.textSecondary, fontSize: 13, textAlign: 'center' }}>
          Start a session or drop a track to appear here.
        </Text>
      </View>
    );

  return (
    <Screen barBg={colors.canvasAlt}>
      <View style={styles.container}>
        <View style={styles.head}>
          <Text style={styles.title}>Leaderboard</Text>
          <Text style={styles.subtitle}>Top tracks, matches, and moments this week</Text>
        </View>

        <View style={styles.tabBar}>
          {TABS.map(t => {
            const active = tab === t.key;
            return (
              <TouchableOpacity key={t.key} onPress={() => setTab(t.key)} style={[styles.tabBtn, active && styles.tabBtnActive]} activeOpacity={0.8}>
                <Text style={[styles.tabLabel, active && styles.tabLabelActive]}>{t.label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {loading ? (
          renderEmpty()
        ) : (
          <FlatList data={entries} keyExtractor={item => item.key} renderItem={renderItem} scrollEnabled={false} showsVerticalScrollIndicator={false} ListEmptyComponent={renderEmpty} />
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: 24, paddingVertical: 20 },
  head: { alignItems: 'center', marginBottom: 24 },
  title: { color: colors.text, fontSize: fontSizes.title1, fontWeight: fontWeights.black, letterSpacing: 0.8 },
  subtitle: { color: colors.textSecondary, fontSize: 13, marginTop: 4 },
  tabBar: { flexDirection: 'row', backgroundColor: colors.surface, borderRadius: radius.xl, padding: 4, marginBottom: 16 },
  tabBtn: { flex: 1, paddingVertical: 10, borderRadius: 16, alignItems: 'center' },
  tabBtnActive: { backgroundColor: colors.mint },
  tabLabel: { color: colors.textSecondary, fontSize: 12, fontWeight: fontWeights.black, letterSpacing: letterSpacing.label },
  tabLabelActive: { color: colors.canvasAlt },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    paddingVertical: 12,
    paddingHorizontal: 14,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: colors.border,
  },
  rank: { color: colors.textMuted, fontSize: 15, fontWeight: fontWeights.black, width: 36, textAlign: 'center' },
  rowLeft: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  avatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  avatarText: { color: colors.mint, fontSize: 14, fontWeight: fontWeights.black },
  entryLabel: { color: colors.text, fontSize: 15, fontWeight: fontWeights.semibold, flexShrink: 1 },
  entryCount: { color: colors.mint, fontSize: 17, fontWeight: fontWeights.black },
});

export default LeaderboardScreen;
