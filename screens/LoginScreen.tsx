import React, { useMemo, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import { useAuth } from '../context/AuthContext';
import { getApiBaseUrl } from '../services/env';
import { ui } from '../theme/ui';

export function LoginScreen() {
  const { signIn, isSigningIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  const canSubmit = useMemo(() => email.trim().length > 3 && password.length > 0 && !isSigningIn, [email, password, isSigningIn]);

  const baseUrl = getApiBaseUrl();

  async function onLogin() {
    setError(null);
    const res = await signIn(email, password);
    if (!res.ok) setError(res.message);
  }

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.select({ ios: 'padding', android: undefined })}>
      <LinearGradient colors={[ui.color.bg0, ui.color.bg1, '#0A1024']} locations={[0, 0.6, 1]} style={StyleSheet.absoluteFill} />

      <View style={styles.container}>
        <View style={styles.brand}>
          <Text style={styles.logo}>CARGO</Text>
          <Text style={styles.subtitle}>Security Driver</Text>
        </View>

        <View style={styles.cardShadow}>
          <BlurView intensity={28} tint="dark" style={styles.card}>
            <Text style={styles.cardTitle}>Sign in</Text>
            <Text style={styles.cardHint}>Use your driver account to continue.</Text>

            <View style={{ marginTop: ui.space.l, gap: ui.space.s }}>
              <View style={styles.field}>
                <Text style={styles.label}>Email</Text>
                <TextInput
                  style={styles.input}
                  value={email}
                  onChangeText={setEmail}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  placeholder="driver@company.com"
                  placeholderTextColor={ui.color.textTertiary}
                  selectionColor={ui.color.accent}
                />
              </View>

              <View style={styles.field}>
                <Text style={styles.label}>Password</Text>
                <TextInput
                  style={styles.input}
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry
                  placeholder="••••••••"
                  placeholderTextColor={ui.color.textTertiary}
                  selectionColor={ui.color.accent}
                />
              </View>
            </View>

            <Pressable style={({ pressed }) => [styles.button, (!canSubmit || pressed) && styles.buttonPressed]} onPress={onLogin} disabled={!canSubmit}>
              <LinearGradient
                colors={canSubmit ? ['#FF8A2A', ui.color.accent] : ['rgba(255,255,255,0.16)', 'rgba(255,255,255,0.10)']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.buttonFill}
              >
                {isSigningIn ? <ActivityIndicator color="rgba(0,0,0,0.85)" /> : <Text style={styles.buttonText}>Continue</Text>}
              </LinearGradient>
            </Pressable>

            {error ? <Text style={styles.error}>{error}</Text> : null}

            {!baseUrl ? (
              <Text style={styles.hint}>
                Missing API URL. Set <Text style={styles.code}>EXPO_PUBLIC_API_URL</Text> in your environment.
              </Text>
            ) : null}
          </BlurView>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: ui.color.bg0,
  },
  container: {
    flex: 1,
    paddingHorizontal: ui.space.l,
    justifyContent: 'center',
  },
  brand: {
    alignItems: 'center',
    marginBottom: ui.space.xl,
  },
  logo: {
    color: ui.color.text,
    fontSize: 44,
    letterSpacing: 7,
    fontWeight: '900',
  },
  subtitle: {
    marginTop: 8,
    color: ui.color.textSecondary,
    ...ui.type.subhead,
    letterSpacing: 2,
    textTransform: 'uppercase',
  },
  cardShadow: {
    borderRadius: ui.radius.xl,
    ...ui.shadow,
  },
  card: {
    borderRadius: ui.radius.xl,
    padding: ui.space.xl,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: ui.color.border,
    backgroundColor: ui.color.surface,
  },
  cardTitle: {
    color: ui.color.text,
    ...ui.type.headline,
  },
  cardHint: {
    marginTop: 6,
    color: ui.color.textSecondary,
    ...ui.type.body,
  },
  label: {
    color: ui.color.textSecondary,
    ...ui.type.caption,
    marginBottom: 8,
  },
  field: {
    padding: ui.space.m,
    borderRadius: ui.radius.l,
    borderWidth: 1,
    borderColor: ui.color.border,
    backgroundColor: 'rgba(0,0,0,0.18)',
  },
  input: {
    color: ui.color.text,
    paddingVertical: 10,
    ...ui.type.body,
  },
  button: {
    marginTop: ui.space.l,
    borderRadius: ui.radius.l,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: ui.color.borderStrong,
  },
  buttonPressed: {
    opacity: 0.85,
  },
  buttonFill: {
    paddingVertical: 14,
    alignItems: 'center',
  },
  buttonText: {
    color: 'rgba(0,0,0,0.88)',
    fontWeight: '900',
    letterSpacing: 0.2,
  },
  error: {
    marginTop: ui.space.s,
    color: ui.color.danger,
    ...ui.type.body,
  },
  hint: {
    marginTop: ui.space.s,
    color: ui.color.warning,
    ...ui.type.caption,
    lineHeight: 18,
  },
  code: {
    ...ui.type.mono,
    color: ui.color.text,
  },
});

