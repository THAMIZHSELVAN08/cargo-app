import * as Location from 'expo-location';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useAuth } from '../context/AuthContext';
import { getUnlockStatus, getVehicleStatus, requestUnlock, UnlockStatus, VehicleStatus } from '../services/cargoService';
import { sendGpsUpdate } from '../services/gpsService';
import { ui } from '../theme/ui';
import type { RootStackParamList } from '../navigation/AppNavigator';

type Props = NativeStackScreenProps<RootStackParamList, 'Dashboard'>;

function statusColor(status: UnlockStatus) {
  if (status === 'approved') return ui.color.success;
  if (status === 'pending') return ui.color.warning;
  if (status === 'rejected') return ui.color.danger;
  return ui.color.textSecondary;
}

function vehicleColor(status: VehicleStatus) {
  if (status === 'running') return ui.color.success;
  if (status === 'stopped') return ui.color.danger;
  return ui.color.textSecondary;
}

export function DashboardScreen({ navigation }: Props) {
  const { driverName, signOut } = useAuth();

  const [unlockStatus, setUnlockStatus] = useState<UnlockStatus>('none');
  const [vehicleStatus, setVehicleStatus] = useState<VehicleStatus>('unknown');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isRequestingUnlock, setIsRequestingUnlock] = useState(false);

  const [gpsPermission, setGpsPermission] = useState<'unknown' | 'granted' | 'denied'>('unknown');
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [lastGpsSentAt, setLastGpsSentAt] = useState<string | null>(null);

  const [showBiometricModal, setShowBiometricModal] = useState(false);
  const [biometricVerified, setBiometricVerified] = useState(false);

  const gpsIntervalRef = useRef<number | null>(null);
  const statusIntervalRef = useRef<number | null>(null);

  const welcomeName = useMemo(() => (driverName ? driverName : 'Driver'), [driverName]);

  async function refreshStatus() {
    setIsRefreshing(true);
    try {
      const [unlockRes, vehRes] = await Promise.all([getUnlockStatus(), getVehicleStatus()]);
      if (unlockRes.ok) setUnlockStatus(unlockRes.data.status ?? 'none');
      if (vehRes.ok) setVehicleStatus(vehRes.data.status ?? 'unknown');
    } finally {
      setIsRefreshing(false);
    }
  }

  async function ensureGpsPermission() {
    setGpsError(null);
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      setGpsPermission('denied');
      setGpsError('GPS permission denied.');
      return false;
    }
    setGpsPermission('granted');
    return true;
  }

  async function tickGps() {
    try {
      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const lat = pos.coords.latitude;
      const lon = pos.coords.longitude;
      setLatitude(lat);
      setLongitude(lon);

      const res = await sendGpsUpdate({
        latitude: lat,
        longitude: lon,
        accuracy: pos.coords.accuracy,
        timestamp: new Date(pos.timestamp).toISOString(),
      });

      if (!res.ok) {
        setGpsError(res.error.message);
        return;
      }

      setGpsError(null);
      setLastGpsSentAt(new Date().toLocaleTimeString());
    } catch (e) {
      setGpsError('Failed to read/send GPS.');
    }
  }

  function startGpsLoop() {
    if (gpsIntervalRef.current) return;
    tickGps();
    gpsIntervalRef.current = setInterval(() => {
      tickGps();
    }, 5000) as unknown as number;
  }

  function stopGpsLoop() {
    if (!gpsIntervalRef.current) return;
    clearInterval(gpsIntervalRef.current);
    gpsIntervalRef.current = null;
  }

  function startStatusLoop() {
    if (statusIntervalRef.current) return;
    refreshStatus();
    statusIntervalRef.current = setInterval(() => {
      refreshStatus();
    }, 15000) as unknown as number;
  }

  function stopStatusLoop() {
    if (!statusIntervalRef.current) return;
    clearInterval(statusIntervalRef.current);
    statusIntervalRef.current = null;
  }

  useEffect(() => {
    let mounted = true;
    (async () => {
      const ok = await ensureGpsPermission();
      if (!mounted) return;
      if (ok) startGpsLoop();
    })();

    startStatusLoop();
    return () => {
      mounted = false;
      stopGpsLoop();
      stopStatusLoop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (vehicleStatus === 'stopped') {
      navigation.navigate('Alert');
    }
  }, [vehicleStatus, navigation]);

  async function onPressRequestUnlock() {
    setShowBiometricModal(true);
    setBiometricVerified(false);
  }

  async function onConfirmBiometric() {
    setBiometricVerified(true);
    setShowBiometricModal(false);

    setIsRequestingUnlock(true);
    try {
      const res = await requestUnlock();
      if (!res.ok) {
        Alert.alert('Request failed', res.error.message);
        return;
      }
      setUnlockStatus(res.data.status ?? 'pending');
    } finally {
      setIsRequestingUnlock(false);
    }
  }

  return (
    <View style={styles.root}>
      <LinearGradient colors={[ui.color.bg0, ui.color.bg1, '#0A1024']} locations={[0, 0.6, 1]} style={StyleSheet.absoluteFill} />
      <View style={styles.headerRow}>
        <View>
          <Text style={styles.header}>Welcome {welcomeName}</Text>
          <Text style={styles.subHeader}>Cargo Security System</Text>
        </View>

        <Pressable onPress={signOut} style={({ pressed }) => [styles.signOut, pressed && { opacity: 0.85 }]}>
          <Text style={styles.signOutText}>Logout</Text>
        </Pressable>
      </View>

      <View style={styles.cardShadow}>
        <BlurView intensity={22} tint="dark" style={styles.card}>
          <Text style={styles.cardTitle}>Status</Text>

          <View style={styles.row}>
            <Text style={styles.key}>Unlock Status</Text>
            <View style={[styles.pill, { borderColor: statusColor(unlockStatus) }]}>
              <View style={[styles.dot, { backgroundColor: statusColor(unlockStatus) }]} />
              <Text style={styles.value}>{unlockStatus.toUpperCase()}</Text>
            </View>
          </View>

          <View style={styles.row}>
            <Text style={styles.key}>Vehicle</Text>
            <View style={[styles.pill, { borderColor: vehicleColor(vehicleStatus) }]}>
              <View style={[styles.dot, { backgroundColor: vehicleColor(vehicleStatus) }]} />
              <Text style={styles.value}>{vehicleStatus.toUpperCase()}</Text>
            </View>
          </View>

          <Pressable
            onPress={refreshStatus}
            style={({ pressed }) => [styles.smallButton, pressed && { opacity: 0.9 }]}
            disabled={isRefreshing}
          >
            {isRefreshing ? <ActivityIndicator color={ui.color.text} /> : <Text style={styles.smallButtonText}>Refresh</Text>}
          </Pressable>
        </BlurView>
      </View>

      <Pressable
        style={({ pressed }) => [styles.actionButton, (pressed || isRequestingUnlock) && { opacity: 0.85 }]}
        onPress={onPressRequestUnlock}
        disabled={isRequestingUnlock}
      >
        <LinearGradient colors={['#FF8A2A', ui.color.accent]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.actionButtonFill}>
          {isRequestingUnlock ? <ActivityIndicator color="rgba(0,0,0,0.85)" /> : <Text style={styles.actionButtonText}>Request Unlock</Text>}
        </LinearGradient>
      </Pressable>

      <View style={styles.cardShadow}>
        <BlurView intensity={22} tint="dark" style={styles.card}>
          <Text style={styles.cardTitle}>GPS</Text>

          <View style={styles.row}>
            <Text style={styles.key}>Latitude</Text>
            <Text style={styles.value}>{latitude != null ? latitude.toFixed(6) : '—'}</Text>
          </View>
          <View style={styles.row}>
            <Text style={styles.key}>Longitude</Text>
            <Text style={styles.value}>{longitude != null ? longitude.toFixed(6) : '—'}</Text>
          </View>
          <View style={styles.row}>
            <Text style={styles.key}>Last Sent</Text>
            <Text style={styles.value}>{lastGpsSentAt ?? '—'}</Text>
          </View>

          {gpsPermission === 'denied' ? <Text style={styles.error}>GPS permission denied. Enable Location to send updates.</Text> : null}
          {gpsError ? <Text style={styles.error}>{gpsError}</Text> : null}
        </BlurView>
      </View>

      <Pressable
        style={({ pressed }) => [styles.secondaryButton, pressed && { opacity: 0.85 }]}
        onPress={() => navigation.navigate('Alert')}
      >
        <Text style={styles.secondaryButtonText}>Simulate Anomaly / Alert</Text>
      </Pressable>

      <Modal transparent animationType="fade" visible={showBiometricModal} onRequestClose={() => setShowBiometricModal(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Biometric Verification</Text>
            <Text style={styles.modalBody}>
              Biometrics are simulated for this demo. Press the button below to proceed.
            </Text>

            <Pressable style={({ pressed }) => [styles.modalButton, pressed && { opacity: 0.85 }]} onPress={onConfirmBiometric}>
              <LinearGradient colors={['#FF8A2A', ui.color.accent]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.modalButtonFill}>
                <Text style={styles.modalButtonText}>Simulate Biometrics</Text>
              </LinearGradient>
            </Pressable>

            <Pressable style={({ pressed }) => [styles.modalCancel, pressed && { opacity: 0.85 }]} onPress={() => setShowBiometricModal(false)}>
              <Text style={styles.modalCancelText}>Cancel</Text>
            </Pressable>

            {biometricVerified ? <Text style={styles.muted}>Verified</Text> : null}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    padding: ui.space.l,
    backgroundColor: ui.color.bg0,
    gap: ui.space.m,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  header: {
    color: ui.color.text,
    ...ui.type.headline,
  },
  subHeader: {
    color: ui.color.textSecondary,
    marginTop: 6,
    ...ui.type.body,
  },
  signOut: {
    borderWidth: 1,
    borderColor: ui.color.border,
    paddingHorizontal: ui.space.m,
    paddingVertical: 10,
    borderRadius: ui.radius.l,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  signOutText: {
    color: ui.color.text,
    fontWeight: '800',
  },
  cardShadow: {
    borderRadius: ui.radius.xl,
    ...ui.shadow,
  },
  card: {
    backgroundColor: ui.color.surface,
    borderWidth: 1,
    borderColor: ui.color.border,
    borderRadius: ui.radius.xl,
    padding: ui.space.l,
    gap: ui.space.s,
    overflow: 'hidden',
  },
  cardTitle: {
    color: ui.color.text,
    ...ui.type.subhead,
    textTransform: 'uppercase',
    letterSpacing: 1.2,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  key: {
    color: ui.color.textSecondary,
    ...ui.type.body,
  },
  value: {
    color: ui.color.text,
    fontWeight: '800',
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: ui.radius.pill,
    paddingHorizontal: ui.space.m,
    paddingVertical: 8,
    gap: 8,
    backgroundColor: 'rgba(0,0,0,0.16)',
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: ui.radius.pill,
  },
  smallButton: {
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderColor: ui.color.border,
    backgroundColor: 'rgba(0,0,0,0.18)',
    paddingHorizontal: ui.space.m,
    paddingVertical: 10,
    borderRadius: ui.radius.l,
  },
  smallButtonText: {
    color: ui.color.text,
    fontWeight: '800',
  },
  actionButton: {
    borderRadius: ui.radius.xl,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: ui.color.borderStrong,
  },
  actionButtonFill: {
    paddingVertical: 16,
    alignItems: 'center',
  },
  actionButtonText: {
    color: 'rgba(0,0,0,0.88)',
    fontWeight: '900',
    letterSpacing: 0.2,
    fontSize: 16,
  },
  secondaryButton: {
    borderWidth: 1,
    borderColor: ui.color.border,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: ui.radius.xl,
    paddingVertical: 14,
    alignItems: 'center',
  },
  secondaryButtonText: {
    color: ui.color.text,
    fontWeight: '800',
  },
  error: {
    color: ui.color.danger,
    ...ui.type.caption,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    backgroundColor: ui.color.surfaceStrong,
    borderWidth: 1,
    borderColor: ui.color.border,
    borderRadius: ui.radius.xl,
    padding: ui.space.l,
    gap: ui.space.s,
    overflow: 'hidden',
    ...ui.shadow,
  },
  modalTitle: {
    color: ui.color.text,
    ...ui.type.headline,
  },
  modalBody: {
    color: ui.color.textSecondary,
    lineHeight: 18,
  },
  modalButton: {
    borderRadius: ui.radius.l,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: ui.color.borderStrong,
  },
  modalButtonFill: {
    paddingVertical: 14,
    alignItems: 'center',
  },
  modalButtonText: {
    color: 'rgba(0,0,0,0.88)',
    fontWeight: '900',
  },
  modalCancel: {
    borderWidth: 1,
    borderColor: ui.color.border,
    borderRadius: ui.radius.l,
    paddingVertical: 12,
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.18)',
  },
  modalCancelText: {
    color: ui.color.text,
    fontWeight: '800',
  },
  muted: {
    color: ui.color.textSecondary,
    ...ui.type.caption,
    textAlign: 'center',
  },
});

