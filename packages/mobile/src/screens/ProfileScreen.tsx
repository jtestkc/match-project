import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View, Switch, Alert } from 'react-native';
import { colors, radius, fontSizes, fontWeights, letterSpacing } from '../ui/tokens';
import { Card } from '../ui/Card';
import { Screen } from '../ui/Screen';
import { VibeEnergyBar } from '../ui/VibeEnergyBar';
import { useSettings } from '../components/SettingsProvider';
import { fetchUserStats, type UserStats } from '../lib/stats';

interface ProfileScreenProps {
  currentUser: string;
  onLogout: () => void;
  onTab?: (tab: string) => void;
}

interface StatItem {
  label: string;
  value: string | number;
  emoji: string;
}

interface SettingItem {
  label: string;
  icon: string;
  onPress?: () => void;
  danger?: boolean;
  toggle?: boolean; // renders a Switch
  toggleValue?: boolean;
}

export function ProfileScreen({ currentUser, onLogout, onTab }: ProfileScreenProps) {
  const initials = currentUser?.charAt(0).toUpperCase() || '?';
  const { reducedMotion, setReducedMotion, theme, toggleTheme } = useSettings();

  const toggleReducedMotion = useCallback((value: boolean) => {
    setReducedMotion(value);
  }, [setReducedMotion]);

  const [realStats, setRealStats] = useState<UserStats | null>(null);
  useEffect(() => {
    let alive = true;
    fetchUserStats().then((s) => { if (alive) setRealStats(s); });
    return () => { alive = false; };
  }, []);

  const stats: StatItem[] = [
    { label: 'Sparks', value: realStats ? String(realStats.sparks) : '—', emoji: '✨' },
    { label: 'Sessions', value: realStats ? String(realStats.sessions) : '—', emoji: '🎧' },
    { label: 'Streak', value: realStats ? `${realStats.streak}d` : '—', emoji: '🔥' },
  ];

  const settings: SettingItem[] = [
    { icon: '👤', label: 'Edit Profile', onPress: () => {} },
    { icon: '🎨', label: theme === 'dark' ? 'Dark' : 'Light', onPress: toggleTheme, toggle: true, toggleValue: theme === 'light' },
    { icon: '🔔', label: 'Notifications', onPress: () => {} },
    { icon: '🐢', label: 'Reduce motion', toggle: true },
    { icon: '❓', label: 'Help & Support', onPress: () => {} },
    { icon: '📜', label: 'Terms & Privacy', onPress: () => {} },
    { icon: '🚪', label: 'Log out', onPress: onLogout, danger: true },
  ];

  const renderStat = ({ label, value, emoji }: StatItem) => (
    <Card padding="md" style={{ flex: 1, alignItems: 'center', borderWidth: 1, borderColor: colors.border }}>
      <Text style={{ fontSize: 20 }}>{emoji}</Text>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </Card>
  );

  const renderSetting = ({ label, icon, onPress, danger, toggle }: SettingItem, i: number) => (
    <TouchableOpacity
      onPress={toggle ? undefined : onPress}
      activeOpacity={0.7}
      disabled={toggle ?? false}
      style={[
        styles.settingItem,
        i === settings.length - 1 && { borderBottomWidth: 0 },
        danger && { backgroundColor: 'rgba(255,91,106,0.05)' },
      ]}
    >
      <Text style={{ fontSize: 18, width: 36, textAlign: 'center' }}>{icon}</Text>
      <Text style={[styles.settingLabel, danger && { color: colors.danger }]}>{label}</Text>
      {toggle ? (
        <Switch
          value={reducedMotion}
          onValueChange={toggleReducedMotion}
          trackColor={{ false: colors.border, true: colors.mint }}
          thumbColor={reducedMotion ? colors.mint : colors.textMuted}
          style={{ marginLeft: 'auto' }}
        />
      ) : (
        <Text style={{ fontSize: 18, color: colors.textMuted, marginLeft: 'auto' }}>›</Text>
      )}
    </TouchableOpacity>
  );

  return (
    <Screen barBg={colors.canvasAlt}>
      <View style={styles.container}>
        <View style={styles.header}>
          <View style={styles.avatarWrap}>
            <View style={[styles.avatar, { borderColor: colors.mint }]}>
              <Text style={styles.avatarText}>{initials}</Text>
            </View>
          </View>
          <Text style={styles.username}>{currentUser}</Text>
          <TouchableOpacity onPress={() => onTab?.('sparks')} style={{ marginTop: 4 }}>
            <Text style={styles.editPrompt}>Edit profile →</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Stats</Text>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            {stats.map(renderStat)}
          </View>
        </View>

        {/* Vibe Energy bar (Sprint 1) */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Vibe Energy</Text>
          <VibeEnergyBar
            onDropCreated={(result) => {
              Alert.alert('Song Dropped! 🎵', `${result.title} — your vibe is on the air.`);
            }}
          />
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Settings</Text>
          <Card padding="sm" style={{ borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, overflow: 'hidden' }}>
            {settings.map(renderSetting)}
          </Card>
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: 24, paddingVertical: 20 },
  header: { alignItems: 'center', marginBottom: 24 },
  avatarWrap: {
    width: 104,
    height: 104,
    borderRadius: 52,
    backgroundColor: colors.surface,
    borderWidth: 3,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  avatar: { width: 92, height: 92, borderRadius: 46, backgroundColor: colors.surfaceAlt, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: colors.mint, fontSize: 36, fontWeight: fontWeights.black },
  username: { color: colors.text, fontSize: fontSizes.title2, fontWeight: fontWeights.black },
  editPrompt: { color: colors.textMuted, fontSize: 12, marginTop: 2, letterSpacing: letterSpacing.label },
  section: { marginBottom: 32 },
  sectionTitle: { color: colors.textSecondary, fontSize: fontSizes.caption, fontWeight: fontWeights.black, letterSpacing: 1.8, marginBottom: 12 },
  statValue: { color: colors.mint, fontSize: 20, fontWeight: fontWeights.black, marginTop: 4 },
  statLabel: { color: colors.textSecondary, fontSize: 11, fontWeight: fontWeights.medium },
  settingItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 4,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  settingLabel: { color: colors.text, fontSize: 15, fontWeight: fontWeights.medium, marginLeft: 4 },
});

export default ProfileScreen;