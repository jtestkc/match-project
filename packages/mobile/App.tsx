import React, { useEffect, useState } from 'react';
import { ActivityIndicator, SafeAreaView, View } from 'react-native';
import { TabBar } from './src/ui/TabBar';
import { SpacesScreen } from './src/screens/SpacesScreen';
import { SparksScreen } from './src/screens/SparksScreen';
import { LeaderboardScreen } from './src/screens/LeaderboardScreen';
import { ProfileScreen } from './src/screens/ProfileScreen';
import { AuthScreen } from './src/screens/AuthScreen';
import { OnboardingScreen } from './src/screens/OnboardingScreen';
import { SessionProvider } from './src/components/SessionProvider';
import { SettingsProvider, useSettings } from './src/components/SettingsProvider';
import { restoreSession, getOnboardingSeen, setOnboardingSeen as persistOnboardingSeen } from './src/lib/auth';
import { registerForPushNotificationsAsync } from './src/services/notificationService';

type TabId = 'spaces' | 'sparks' | 'leaderboard' | 'profile';

function AppContent() {
  // NOTE: StatusBar removed temporarily to debug rendering issues.
  // It can cause problems on some Android versions when backgroundColor is set.
  return <AppInner />;
}

function AppInner() {
  const { colors: tc } = useSettings();
  const [booting, setBooting] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [currentUser, setCurrentUser] = useState<string | null>(null);
  const [tab, setTab] = useState<TabId>('sparks');
  const [onboardingSeen, setOnboardingSeen] = useState<boolean>(false);

  // Simple handlers without SecureStore calls (lazy restoration later)
  const setAuthenticatedUser = (username: string) => {
    setCurrentUser(username);
    setAuthenticated(true);
    setTab('sparks');
  };

  const handleOnboardingDone = () => {
    setOnboardingSeen(true);
    persistOnboardingSeen(true).catch(() => {});
  };

  useEffect(() => {
    // Minimal boot - just set booting to false.
    // ALL native calls (Linking, SecureStore, etc.) are skipped during boot
    // because JSI implementations can synchronously block the JS thread.
    setBooting(false);
    // After boot, restore persisted state so users don't have to
    // re-log in or re-see onboarding on every app restart.
    // This runs asynchronously (after first paint) so JSI calls won't block.
    Promise.all([restoreSession(), getOnboardingSeen()])
      .then(([user, seen]) => {
        if (seen) setOnboardingSeen(true);
        if (user) {
          setCurrentUser(user.username);
          setAuthenticated(true);
          setTab('sparks');
          
          // Dark Psychology: Register for push notifications immediately after auth
          setTimeout(() => {
            registerForPushNotificationsAsync().catch(() => {});
          }, 2000); // Small delay to ensure session is ready
        }
      })
      .catch(() => {
        /* network or storage error — fall back to AuthScreen / Onboarding */
      });
  }, []);

  if (booting) {
    return (
      <SafeAreaView style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: tc.canvasAlt }}>
        <ActivityIndicator size="large" color={tc.text} />
      </SafeAreaView>
    );
  }

  if (!onboardingSeen) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: tc.canvasAlt }}>
        <OnboardingScreen onDone={handleOnboardingDone} />
      </SafeAreaView>
    );
  }

  if (!authenticated) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: tc.canvasAlt }}>
        <AuthScreen onAuthenticated={setAuthenticatedUser} />
      </SafeAreaView>
    );
  }

  return (
    <SessionProvider>
      <SafeAreaView style={{ flex: 1, backgroundColor: tc.canvasAlt }}>
        <View style={{ flex: 1 }}>
          {tab === 'spaces' ? (
            <SpacesScreen currentUser={currentUser} />
          ) : tab === 'sparks' ? (
            <SparksScreen onLogout={() => {}} />
          ) : tab === 'leaderboard' ? (
            <LeaderboardScreen />
          ) : (
            <ProfileScreen currentUser={currentUser ?? 'Guest'} onLogout={() => {}} />
          )}
        </View>
        <TabBar activeKey={tab} onChange={k => setTab(k)} />
      </SafeAreaView>
    </SessionProvider>
  );
}

export default function App() {
  // SettingsProvider wraps everything so theme + reduced-motion are available
  // at every layer (boot, onboarding, auth, and the authenticated session).
  return (
    <SettingsProvider>
      <AppContent />
    </SettingsProvider>
  );
}