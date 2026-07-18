import { useState, useCallback } from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView, Alert, TextInput, Image, DeviceEventEmitter } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useFocusEffect } from 'expo-router';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';

import { getLocalProfile, saveLocalProfile } from '../../src/services/api/profile';
import type { LocalProfile } from '../../src/services/api/types';
import { useSession } from '../../src/modules/auth/useSession';

export default function AccountSettingsScreen() {
  const router = useRouter();
  const { session, signOut } = useSession();
  const [profile, setProfile] = useState<LocalProfile | null>(null);

  useFocusEffect(
    useCallback(() => {
      getLocalProfile().then(setProfile);
    }, [])
  );

  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.5,
    });

    if (!result.canceled && result.assets && result.assets.length > 0) {
      setProfile((prev: any) => prev ? { ...prev, avatarUri: result.assets[0].uri } : prev);
    }
  };

  const save = async () => {
    if (!profile) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    const usernameRegex = /^[a-zA-Z0-9_.]{3,15}$/;
    if (profile.username && !usernameRegex.test(profile.username)) {
      Alert.alert('Geçersiz Kullanıcı Adı', 'Kullanıcı adı sadece harf, sayı, alt çizgi (_) ve nokta (.) içermeli, 3-15 karakter uzunluğunda olmalıdır.');
      return;
    }

    try {
      await saveLocalProfile(profile);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.back();
    } catch (e) {
      Alert.alert('Hata', 'Değişiklikler kaydedilemedi.');
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut();
    } catch {
      Alert.alert('Hata', 'Bu cihazdaki oturum kapatılamadı. Lütfen tekrar dene.');
    }
  };

  if (!profile) return null;

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backButton}><Text style={styles.backText}>← Geri</Text></Pressable>
        <Text style={styles.headerTitle}>Hesap</Text>
        <Pressable onPress={save} style={styles.saveButton}><Text style={styles.saveText}>Kaydet</Text></Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        
        {/* Avatar & Info Edit */}
        <View style={styles.section}>
          <View style={styles.avatarRow}>
            <Pressable onPress={pickImage} style={styles.avatarContainer}>
              {profile.avatarUri ? (
                <Image source={{ uri: profile.avatarUri }} style={styles.avatarImage} />
              ) : (
                <View style={styles.avatarPlaceholder}><Text style={styles.avatarPlaceholderText}>{profile.name ? profile.name.charAt(0).toUpperCase() : '✦'}</Text></View>
              )}
              <View style={styles.editAvatarBadge}><Text style={styles.editAvatarIcon}>✎</Text></View>
            </Pressable>
            <View style={styles.nameInputs}>
              <Text style={styles.label}>ADIN</Text>
              <TextInput value={profile.name} onChangeText={(v) => setProfile((p: any) => p ? { ...p, name: v } : p)} style={styles.input} placeholder="Adın soyadın" />
              <Text style={styles.label}>KULLANICI ADIN</Text>
              <TextInput value={profile.username} autoCapitalize="none" onChangeText={(v) => setProfile((p: any) => p ? { ...p, username: v } : p)} style={styles.input} placeholder="@kullaniciadi" />
            </View>
          </View>
          <Text style={styles.label}>KENDİNİ BİR CÜMLEYLE ANLAT</Text>
          <TextInput value={profile.bio} onChangeText={(v) => setProfile((p: any) => p ? { ...p, bio: v } : p)} multiline style={styles.inputMultiline} />
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Giriş ve Güvenlik</Text>
          <Text style={styles.label}>E-POSTA</Text>
          <TextInput style={styles.input} placeholder="merhaba@mora.com" editable={false} value={session?.user?.email || 'serhat@mora.local'} />
          
          <Pressable style={styles.actionRow} onPress={() => Alert.alert('Bilgi', 'Şifre değiştirme şu an devre dışı.')}>
            <Text style={styles.actionLabel}>Şifreyi Değiştir</Text>
            <Text style={styles.actionArrow}>→</Text>
          </Pressable>
          <Pressable style={styles.actionRow} onPress={() => Alert.alert('Bilgi', 'İki Adımlı Doğrulama eklenecek.')}>
            <Text style={styles.actionLabel}>İki Adımlı Doğrulama (2FA)</Text>
            <Text style={styles.actionArrow}>→</Text>
          </Pressable>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Hesap Yönetimi</Text>
          <Pressable onPress={handleSignOut} style={styles.signOutBtn}>
            <Text style={styles.signOutBtnText}>Bu cihazdan çıkış yap</Text>
          </Pressable>
        </View>

        <View style={styles.section}>
          <Pressable onPress={() => Alert.alert('Hesabı Sil', 'Hesabını silmek istediğinden emin misin?', [{ text: 'İptal', style: 'cancel' }, { text: 'Sil', style: 'destructive' }])} style={styles.deleteBtn}>
            <Text style={styles.deleteBtnText}>Hesabı Sil</Text>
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
  
  avatarRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  avatarContainer: { width: 80, height: 80, borderRadius: 40, marginRight: 16, overflow: 'hidden', backgroundColor: '#F0E9EB', justifyContent: 'center', alignItems: 'center' },
  avatarPlaceholder: { width: '100%', height: '100%', justifyContent: 'center', alignItems: 'center', backgroundColor: '#E3A3A6' },
  avatarPlaceholderText: { color: 'white', fontSize: 32, fontWeight: '800' },
  avatarImage: { width: '100%', height: '100%' },
  editAvatarBadge: { position: 'absolute', bottom: 4, right: 4, backgroundColor: 'rgba(0,0,0,0.6)', width: 22, height: 22, borderRadius: 11, justifyContent: 'center', alignItems: 'center' },
  editAvatarIcon: { color: 'white', fontSize: 10 },
  nameInputs: { flex: 1 },
  label: { color: '#A06C71', fontSize: 9, fontWeight: '800', letterSpacing: 1.1, marginBottom: 4, marginTop: 8 },
  input: { backgroundColor: '#F4EFEE', borderRadius: 12, padding: 10, fontSize: 14, color: '#40394C', marginBottom: 8 },
  inputMultiline: { backgroundColor: '#F4EFEE', borderRadius: 12, padding: 12, fontSize: 14, color: '#40394C', minHeight: 80, textAlignVertical: 'top' },
  
  actionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 14, borderTopWidth: 1, borderTopColor: 'rgba(0,0,0,0.05)', marginTop: 8 },
  actionLabel: { fontSize: 14, fontWeight: '600', color: '#40394C' },
  actionArrow: { color: '#CCC', fontSize: 16, fontWeight: 'bold' },
  
  signOutBtn: { alignItems: 'center', paddingVertical: 10 },
  signOutBtnText: { color: '#A06C71', fontSize: 14, fontWeight: '800' },
  deleteBtn: { alignItems: 'center', paddingVertical: 10 },
  deleteBtnText: { color: '#D9534F', fontSize: 14, fontWeight: '800' },
});
