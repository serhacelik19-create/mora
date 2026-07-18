import { useState, useCallback } from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useFocusEffect } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { getLocalProfile, saveLocalProfile } from '../../src/services/api/profile';
import type { LocalProfile } from '../../src/services/api/types';

const HAPTICS = [
  { id: 'none', label: 'Kapalı' },
  { id: 'light', label: 'Hafif' },
  { id: 'medium', label: 'Orta' },
  { id: 'strong', label: 'Güçlü' },
];

const AUDIO_AURA = [
  { id: 'none', label: 'Sessiz' },
  { id: 'minimal', label: 'Minimal' },
  { id: 'responsive', label: 'Etkileşimli' },
];

const SOUNDSCAPES = [
  { id: 'none', label: 'Kapalı' },
  { id: 'minimal', label: 'Minimal Ortam' },
  { id: 'nature', label: 'Doğa' },
  { id: 'city', label: 'Şehir' },
];

export default function AudioSettingsScreen() {
  const router = useRouter();
  const [profile, setProfile] = useState<LocalProfile | null>(null);

  useFocusEffect(
    useCallback(() => {
      getLocalProfile().then(setProfile);
    }, [])
  );

  const save = async () => {
    if (!profile) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    try {
      await saveLocalProfile(profile);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.back();
    } catch (e) {
      Alert.alert('Hata', 'Ayarlar kaydedilemedi.');
    }
  };

  if (!profile) return null;

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backButton}><Text style={styles.backText}>← Geri</Text></Pressable>
        <Text style={styles.headerTitle}>Ses & Hissiyat</Text>
        <Pressable onPress={save} style={styles.saveButton}><Text style={styles.saveText}>Kaydet</Text></Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Dokunsal Geri Bildirim</Text>
          {HAPTICS.map((opt, idx) => (
            <Pressable key={opt.id} style={[styles.row, idx < HAPTICS.length - 1 && styles.borderBottom]} onPress={() => setProfile((p: any) => p ? { ...p, hapticsLevel: opt.id } : p)}>
              <Text style={styles.rowLabel}>{opt.label}</Text>
              {profile.hapticsLevel === opt.id && <Text style={styles.checkIcon}>✓</Text>}
            </Pressable>
          ))}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Ses Aurası</Text>
          {AUDIO_AURA.map((opt, idx) => (
            <Pressable key={opt.id} style={[styles.row, idx < AUDIO_AURA.length - 1 && styles.borderBottom]} onPress={() => setProfile((p: any) => p ? { ...p, audioAura: opt.id } : p)}>
              <Text style={styles.rowLabel}>{opt.label}</Text>
              {profile.audioAura === opt.id && <Text style={styles.checkIcon}>✓</Text>}
            </Pressable>
          ))}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Ses Manzarası</Text>
          {SOUNDSCAPES.map((opt, idx) => (
            <Pressable key={opt.id} style={[styles.row, idx < SOUNDSCAPES.length - 1 && styles.borderBottom]} onPress={() => setProfile((p: any) => p ? { ...p, soundscape: opt.id } : p)}>
              <Text style={styles.rowLabel}>{opt.label}</Text>
              {profile.soundscape === opt.id && <Text style={styles.checkIcon}>✓</Text>}
            </Pressable>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FAFAFA' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: 'rgba(0,0,0,0.05)' },
  backButton: { padding: 8, marginLeft: -8 }, backText: { color: '#888', fontSize: 15, fontWeight: '600' },
  headerTitle: { fontSize: 17, fontWeight: '800', color: '#282539' },
  saveButton: { backgroundColor: '#3A324C', paddingHorizontal: 16, paddingVertical: 8, borderRadius: 16 }, saveText: { color: 'white', fontWeight: '800', fontSize: 13 },
  content: { padding: 20, paddingBottom: 100 },
  section: { backgroundColor: 'white', borderRadius: 24, padding: 20, marginBottom: 16, shadowColor: '#000', shadowOpacity: 0.03, shadowRadius: 10, shadowOffset: { width: 0, height: 4 } },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: '#282539', marginBottom: 16 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 14 },
  borderBottom: { borderBottomWidth: 1, borderBottomColor: 'rgba(0,0,0,0.05)' },
  rowLabel: { fontSize: 15, fontWeight: '600', color: '#40394C' },
  checkIcon: { fontSize: 16, color: '#A06C71', fontWeight: 'bold' }
});
