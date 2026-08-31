import React, { useState, useCallback, useRef } from 'react';
import { Animated, Text, View, TouchableOpacity, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { colors, radius, fontSizes, fontWeights, letterSpacing } from '../ui/tokens';
import { Input } from '../ui/Input';
import { PrimaryButton } from '../ui/PrimaryButton';
import { login, register, persistSession, resetPasswordRequest } from '../lib/auth';

interface AuthScreenProps {
  onAuthenticated: (username: string) => void;
}

export function AuthScreen({ onAuthenticated }: AuthScreenProps) {
  const [mode, setMode] = useState<'login' | 'register'>('register');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [showForgot, setShowForgot] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetState, setResetState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [resetError, setResetError] = useState<string | null>(null);

  const titleAnim = useRef(new Animated.Value(mode === 'register' ? 1 : 0)).current;

  const toggleMode = useCallback(() => {
    const to = mode === 'register' ? 'login' : 'register';
    Animated.timing(titleAnim, { toValue: to === 'register' ? 1 : 0, duration: 180, useNativeDriver: false }).start();
    setMode(to);
    setError(null);
  }, [mode, titleAnim]);

  const submit = useCallback(async () => {
    const name = username.trim();
    if (name.length < 2) {
      setError('Username must be at least 2 characters');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters');
      return;
    }
    if (mode === 'register' && email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const session =
        mode === 'register'
          ? await register(name, email.trim() || undefined, password)
          : await login(name, password);
      await persistSession(session);
      onAuthenticated(session.user.username);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong. Try again.');
    } finally {
      setBusy(false);
    }
  }, [mode, username, email, password, onAuthenticated]);

  const handleForgotPassword = useCallback(async () => {
    const email = resetEmail.trim();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setResetError('Enter a valid email address');
      setResetState('error');
      return;
    }
    setResetState('sending');
    setResetError(null);
    try {
      const res = await resetPasswordRequest(email);
      if (res && (res as { message?: string }).message) {
        setResetState('sent');
      } else {
        setResetState('sent');
      }
    } catch (e) {
      setResetError(e instanceof Error ? e.message : 'Failed to send reset link');
      setResetState('error');
    }
  }, [resetEmail]);

  const switchLabel = mode === 'register' ? 'Sign in' : 'Create account';
  const switchLabelSecondary = mode === 'register' ? "Don't have an account?" : 'Already have an account?';

  return (
    <View style={{ flex: 1, backgroundColor: colors.canvasAlt }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', paddingHorizontal: 24, paddingVertical: 48 }} showsVerticalScrollIndicator={false}>
          <View style={{ alignItems: 'center', marginBottom: 36 }}>
            <View
              style={{
                width: 64,
                height: 64,
                borderRadius: 20,
                backgroundColor: colors.surface,
                borderWidth: 1,
                borderColor: colors.border,
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: 16,
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: 22 }}>
                {[14, 28, 20, 10].map((h, i) => (
                  <View key={i} style={{ width: 6, height: h, borderRadius: 3, backgroundColor: colors.mint, marginHorizontal: 3 }} />
                ))}
              </View>
            </View>
            <Animated.Text
              style={{
                color: colors.text,
                fontSize: fontSizes.title1,
                fontWeight: fontWeights.black,
                letterSpacing: 1.5,
                opacity: titleAnim.interpolate({ inputRange: [0, 1], outputRange: [0, 1] }),
                transform: [{ translateY: titleAnim.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }],
              }}
            >
              {mode === 'register' ? 'Create Account' : 'Welcome Back'}
            </Animated.Text>
            <Text style={{ color: colors.textSecondary, fontSize: fontSizes.caption, marginTop: 8, textAlign: 'center' }}>
              {mode === 'register' ? 'Find people who feel the same music' : 'Sign in to keep the vibes flowing.'}
            </Text>
          </View>

          <View
            style={{
              flexDirection: 'row',
              backgroundColor: colors.surface,
              borderRadius: radius.xl,
              padding: 4,
              marginBottom: 24,
            }}
          >
            {(['register', 'login'] as const).map(m => {
              const active = mode === m;
              return (
                <TouchableOpacity
                  key={m}
                  onPress={() => {
                    setMode(m);
                    setError(null);
                    titleAnim.setValue(m === 'register' ? 1 : 0);
                  }}
                  style={{
                    flex: 1,
                    paddingVertical: 10,
                    borderRadius: 18,
                    backgroundColor: active ? colors.mint : 'transparent',
                    alignItems: 'center',
                  }}
                  activeOpacity={0.8}
                >
                  <Text style={{ color: active ? colors.canvasAlt : colors.textSecondary, fontSize: 13, fontWeight: fontWeights.black }}>
                    {m === 'register' ? 'Create account' : 'Sign in'}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <View
            style={{
              backgroundColor: colors.surface,
              borderRadius: radius.lg,
              borderWidth: 1,
              borderColor: colors.border,
              padding: 24,
            }}
          >
            <Input
              label="USERNAME"
              value={username}
              onChangeText={setUsername}
              placeholder="your_name"
              maxLength={30}
              autoCapitalize="none"
              onSubmitEditing={() => {}}
              returnKeyType="next"
            />
            {mode === 'register' ? (
              <Input
                label="EMAIL (optional)"
                value={email}
                onChangeText={setEmail}
                placeholder="you@example.com"
                keyboardType="email-address"
                maxLength={64}
                autoCapitalize="none"
                onSubmitEditing={() => {}}
                returnKeyType="next"
              />
            ) : null}
            <View style={{ position: 'relative' }}>
              <Input
                label="PASSWORD"
                value={password}
                onChangeText={setPassword}
                placeholder="8+ characters"
                secureTextEntry={!showPassword}
                maxLength={128}
                returnKeyType="done"
                onSubmitEditing={submit}
                right={
                  <TouchableOpacity onPress={() => setShowPassword(s => !s)} style={{ paddingHorizontal: 6, paddingVertical: 2 }}>
                    <Text style={{ color: showPassword ? colors.mint : colors.textMuted, fontSize: 13, fontWeight: fontWeights.semibold }}>
                      {showPassword ? 'HIDE' : 'SHOW'}
                    </Text>
                  </TouchableOpacity>
                }
              />
            </View>

            {error ? (
              <View style={{ backgroundColor: 'rgba(255,91,106,0.12)', borderRadius: 10, padding: 12, marginBottom: 16 }}>
                <Text style={{ color: colors.danger, fontSize: 13, fontWeight: fontWeights.semibold }}>{error}</Text>
              </View>
            ) : null}

            {/* Forgot password */}
            {!showForgot && (
              <TouchableOpacity
                onPress={() => { setShowForgot(true); setResetState('idle'); setResetError(null); }}
                style={{ marginBottom: 8, alignSelf: 'flex-end' }}
              >
                <Text style={{ color: colors.mint, fontSize: 12, fontWeight: fontWeights.semibold, letterSpacing: 0.8 }}>
                  Forgot password?
                </Text>
              </TouchableOpacity>
            )}
            {showForgot && (
              <View style={{ marginBottom: 12 }}>
                {resetState === 'sent' ? (
                  <Text style={{ color: colors.textSecondary, fontSize: 13 }}>
                    If the email exists, a reset link has been sent.
                  </Text>
                ) : (
                  <>
                    <Input
                      label="RECOVERY EMAIL"
                      value={resetEmail}
                      onChangeText={setResetEmail}
                      placeholder="you@example.com"
                      keyboardType="email-address"
                      autoCapitalize="none"
                      returnKeyType="send"
                      onSubmitEditing={handleForgotPassword}
                    />
                    {resetError ? (
                      <Text style={{ color: colors.danger, fontSize: 12, fontWeight: fontWeights.semibold, marginTop: 4 }}>{resetError}</Text>
                    ) : null}
                    <View style={{ flexDirection: 'row', gap: 12, marginTop: 8 }}>
                      <PrimaryButton
                        title="Cancel"
                        onPress={() => { setShowForgot(false); setResetEmail(''); setResetState('idle'); setResetError(null); }}
                        variant="secondary"
                        size="sm"
                        style={{ flex: 1 }}
                      />
                      <PrimaryButton
                        title={resetState === 'sending' ? 'Sending…' : 'Send reset link'}
                        onPress={handleForgotPassword}
                        loading={resetState === 'sending'}
                        disabled={resetState === 'sending'}
                        size="sm"
                        style={{ flex: 1 }}
                      />
                    </View>
                  </>
                )}
              </View>
            )}

            <PrimaryButton
              title={busy ? 'Please wait…' : mode === 'register' ? 'Create account' : 'Sign in'}
              onPress={submit}
              disabled={busy}
              loading={busy}
            />
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginTop: 24 }}>
            <Text style={{ color: colors.textMuted, fontSize: 13 }}>{switchLabelSecondary} </Text>
            <TouchableOpacity onPress={toggleMode} activeOpacity={0.7}>
              <Text style={{ color: colors.mint, fontSize: 13, fontWeight: fontWeights.semibold, letterSpacing: letterSpacing.label }}>
                {switchLabel}
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
