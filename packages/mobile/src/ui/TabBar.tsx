import React, { useCallback, useRef } from 'react';
import { Animated, StyleSheet, Text, TouchableOpacity, View, Platform } from 'react-native';
import { fontWeights } from '../ui/tokens';
import { useSettings } from '../components/SettingsProvider';

export type TabId = 'spaces' | 'sparks' | 'leaderboard' | 'profile';

interface TabConfig {
  key: TabId;
  label: string;
}

// P0 fix (Master Plan §9 Sprint 1): Sparks must be first or last
// for Serial Position Effect recall. Moved to first position.
const TABS: TabConfig[] = [
  { key: 'sparks', label: 'Sparks' },
  { key: 'spaces', label: 'Spaces' },
  { key: 'leaderboard', label: 'Leaderboard' },
  { key: 'profile', label: 'Me' },
];

const ICONS: Record<TabId, string> = {
  spaces: '🏠',
  sparks: '✨',
  leaderboard: '🏆',
  profile: '👤',
};

interface TabBarProps {
  activeKey: TabId;
  onChange: (key: TabId) => void;
}

export function TabBar({ activeKey, onChange }: TabBarProps) {
  const { colors } = useSettings();
  const animValues = useRef<Record<TabId, Animated.Value>>({
    spaces: new Animated.Value(0),
    sparks: new Animated.Value(0),
    leaderboard: new Animated.Value(0),
    profile: new Animated.Value(0),
  });

  const handlePress = useCallback(
    (key: TabId) => {
      const anim = animValues.current[key];
      anim.setValue(0);
      Animated.spring(anim, { toValue: 1, stiffness: 200, damping: 20, useNativeDriver: true }).start();
      onChange(key);
    },
    [onChange],
  );

  return (
    <View style={[styles.tabBar, { backgroundColor: colors.surface, borderTopColor: colors.border }]}>
      {TABS.map(t => {
        const active = activeKey === t.key;
        const pulse = active ? animValues.current[t.key].interpolate({ inputRange: [0, 1], outputRange: [1, 1.06] }) : 1;
        return (
          <TouchableOpacity
            key={t.key}
            onPress={() => handlePress(t.key)}
            activeOpacity={0.7}
            style={[styles.tab, active && styles.tabActive]}
          >
            <Animated.Text
              style={[
                styles.tabIcon,
                active && { color: colors.mint, transform: [{ scale: pulse }] },
              ]}
            >
              {ICONS[t.key]}
            </Animated.Text>
            <Text style={[styles.tabLabel, { color: colors.textMuted }, active && { color: colors.mint }]}>
              {t.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    flexDirection: 'row',
    borderTopWidth: 1,
    paddingBottom: Platform.OS === 'ios' ? 28 : 12,
    paddingTop: 6,
    height: Platform.OS === 'ios' ? 78 : 72,
  },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 8 },
  tabActive: { backgroundColor: 'rgba(61, 255, 208, 0.08)' },
  tabIcon: { fontSize: 20, marginBottom: 2 },
  tabLabel: { fontSize: 10, fontWeight: fontWeights.black, letterSpacing: 1.8 },
});

export default TabBar;
