import { useState, useCallback } from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView, Alert, Switch } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useFocusEffect } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { getLocalProfile, saveLocalProfile } from '../../src/services/api/profile';
import type { LocalProfile } from '../../src/services/api/types';

export default function ArchiveSettingsScreen() {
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
        <Text style={styles.headerTitle}>Arşiv</Text>
        <Pressable onPress={save} style={styles.saveButton}><Text style={styles.saveText}>Kaydet</Text></Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Anıların Saklanması</Text>
          <View style={styles.switchRow}>
            <View><Text style={styles.switchTitle}>Otomatik Arşivle</Text><Text style={styles.switchDesc}>Süresi dolan anılarını otomatik olarak arşive ekle.</Text></View>
            <Switch value={profile.autoArchive} onValueChange={(v) => setProfile((p: any) => p ? { ...p, autoArchive: v } : p)} />
          </View>
          <View style={styles.switchRow}>
            <View><Text style={styles.switchTitle}>Film Rulosuna Kaydet</Text><Text style={styles.switchDesc}>Paylaştığın tüm fotoğrafları cihazına indir.</Text></View>
            <Switch value={profile.saveToCameraRoll} onValueChange={(v) => setProfile((p: any) => p ? { ...p, saveToCameraRoll: v } : p)} />
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Zaman Kapsülü</Text>
          <Text style={styles.infoText}>Geçmiş anılarına ait zaman kapsüllerini yönet. Her yılın sonunda Mora senin için özel bir kapsül oluşturur.</Text>
          <Pressable style={styles.secondaryButton} onPress={() => Alert.alert('Bilgi', 'Şu anda hazır bir zaman kapsülün bulunmuyor.')}>
            <Text style={styles.secondaryButtonText}>Zaman Kapsüllerimi Gör</Text>
          </Pressable>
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
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 },
  switchTitle: { fontSize: 14, fontWeight: '700', color: '#282539' },
  switchDesc: { fontSize: 11, color: '#888', marginTop: 2, maxWidth: 220 },
  infoText: { fontSize: 13, color: '#666', lineHeight: 20, marginBottom: 16 },
  secondaryButton: { backgroundColor: '#F4EFEE', paddingVertical: 12, borderRadius: 12, alignItems: 'center' },
  secondaryButtonText: { color: '#40394C', fontSize: 14, fontWeight: '700' }
});
