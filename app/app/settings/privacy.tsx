import { useState, useCallback } from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView, Alert, Switch } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useFocusEffect } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { getLocalProfile, saveLocalProfile, getPrivacy, savePrivacy } from '../../src/services/api/profile';
import type { LocalPrivacy, LocalProfile } from '../../src/services/api/types';

export default function PrivacySettingsScreen() {
  const router = useRouter();
  const [profile, setProfile] = useState<LocalProfile | null>(null);
  const [privacy, setPrivacy] = useState<LocalPrivacy | null>(null);

  useFocusEffect(
    useCallback(() => {
      Promise.all([getLocalProfile(), getPrivacy()]).then(([p, priv]) => {
        setProfile(p);
        setPrivacy(priv);
      });
    }, [])
  );

  const save = async () => {
    if (!profile || !privacy) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    try {
      await saveLocalProfile(profile);
      await savePrivacy(privacy);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.back();
    } catch (e) {
      Alert.alert('Hata', 'Ayarlar kaydedilemedi.');
    }
  };

  if (!profile || !privacy) return null;

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backButton}><Text style={styles.backText}>← Geri</Text></Pressable>
        <Text style={styles.headerTitle}>Sınırlar (Gizlilik)</Text>
        <Pressable onPress={save} style={styles.saveButton}><Text style={styles.saveText}>Kaydet</Text></Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Temel Sınırlar</Text>
          <View style={styles.switchRow}>
            <View><Text style={styles.switchTitle}>Gizli Profil</Text><Text style={styles.switchDesc}>Sadece onayladığın kişiler anlarını görebilir.</Text></View>
            <Switch value={privacy.isPrivate} onValueChange={(v) => setPrivacy((p: any) => p ? { ...p, isPrivate: v } : p)} />
          </View>
          <View style={styles.switchRow}>
            <View><Text style={styles.switchTitle}>Çevrimiçi Durumunu Gizle</Text><Text style={styles.switchDesc}>Aktif olduğunda kimse seni göremez.</Text></View>
            <Switch value={profile.hideOnlineStatus} onValueChange={(v) => setProfile((p: any) => p ? { ...p, hideOnlineStatus: v } : p)} />
          </View>
          <View style={styles.switchRow}>
            <View><Text style={styles.switchTitle}>Okundu Bilgisi</Text><Text style={styles.switchDesc}>Mesajların okunduğu zamanı paylaş.</Text></View>
            <Switch value={profile.readReceipts} onValueChange={(v) => setProfile((p: any) => p ? { ...p, readReceipts: v } : p)} />
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Topluluk ve Etkileşim</Text>
          <View style={styles.switchRow}>
            <View><Text style={styles.switchTitle}>Yorumları Kapat</Text><Text style={styles.switchDesc}>Hiçbir paylaşımına yorum yapılamaz.</Text></View>
            <Switch value={profile.disableComments} onValueChange={(v) => setProfile((p: any) => p ? { ...p, disableComments: v } : p)} />
          </View>
          <View style={styles.switchRow}>
            <View><Text style={styles.switchTitle}>Keşfedilebilirlik</Text><Text style={styles.switchDesc}>Profilin önerilerde başkalarına gösterilsin.</Text></View>
            <Switch value={privacy.discoverable} onValueChange={(v) => setPrivacy((p: any) => p ? { ...p, discoverable: v } : p)} />
          </View>
          <View style={styles.switchRow}>
            <View><Text style={styles.switchTitle}>Mesaj İstekleri</Text><Text style={styles.switchDesc}>Takip etmediğin kişilerden mesaj al.</Text></View>
            <Switch value={privacy.messageRequests} onValueChange={(v) => setPrivacy((p: any) => p ? { ...p, messageRequests: v } : p)} />
          </View>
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
});
