import { useState, useCallback } from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useFocusEffect } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';

import { getLocalProfile, saveLocalProfile } from '../../src/services/api/profile';
import type { LocalProfile } from '../../src/services/api/types';

const AURA_PRESETS = [
  { id: 'mora', label: 'Klasik', colors: ['#4F557F', '#8171A6', '#E3A3A6'] as const },
  { id: 'ocean', label: 'Okyanus', colors: ['#71A4B0', '#3B5E85', '#243B55'] as const },
  { id: 'sunset', label: 'Günbatımı', colors: ['#FECDC2', '#D8AB71', '#A66C68'] as const },
  { id: 'forest', label: 'Orman', colors: ['#80A894', '#557A68', '#2D4B3E'] as const },
  { id: 'night', label: 'Gece', colors: ['#2b5876', '#4e4376', '#1a1a2e'] as const },
];

const THEMES = [
  { id: 'classic', label: 'Klasik (Aydınlık)' },
  { id: 'dark', label: 'Gece (Karanlık)' },
  { id: 'system', label: 'Sistem' },
];

const FONTS = [
  { id: 'system', label: 'Sistem Varsayılanı' },
  { id: 'serif', label: 'Klasik Serif' },
  { id: 'mono', label: 'Daktilo (Mono)' },
];

export default function AppearanceSettingsScreen() {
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
        <Text style={styles.headerTitle}>Görünüm</Text>
        <Pressable onPress={save} style={styles.saveButton}><Text style={styles.saveText}>Kaydet</Text></Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Auranı Seç</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.auraScroll}>
            {AURA_PRESETS.map(preset => {
              const isSelected = profile.auraColors ? (profile.auraColors[0] === preset.colors[0]) : (preset.id === 'mora');
              return (
                <Pressable key={preset.id} onPress={() => { Haptics.selectionAsync(); setProfile((p: any) => p ? { ...p, auraColors: preset.colors } : p); }} style={[styles.auraOption, isSelected && styles.auraOptionSelected]}>
                  <LinearGradient colors={preset.colors} style={styles.auraGradient} />
                  <Text style={[styles.auraLabel, isSelected && styles.auraLabelSelected]}>{preset.label}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Tema</Text>
          {THEMES.map((theme, idx) => (
            <Pressable key={theme.id} style={[styles.row, idx < THEMES.length - 1 && styles.borderBottom]} onPress={() => setProfile((p: any) => p ? { ...p, theme: theme.id } : p)}>
              <Text style={styles.rowLabel}>{theme.label}</Text>
              {profile.theme === theme.id && <Text style={styles.checkIcon}>✓</Text>}
            </Pressable>
          ))}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Yazı Tipi</Text>
          {FONTS.map((font, idx) => (
            <Pressable key={font.id} style={[styles.row, idx < FONTS.length - 1 && styles.borderBottom]} onPress={() => setProfile((p: any) => p ? { ...p, fontFamily: font.id } : p)}>
              <Text style={styles.rowLabel}>{font.label}</Text>
              {profile.fontFamily === font.id && <Text style={styles.checkIcon}>✓</Text>}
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
  auraScroll: { gap: 12 },
  auraOption: { alignItems: 'center', opacity: 0.6 },
  auraOptionSelected: { opacity: 1 },
  auraGradient: { width: 60, height: 60, borderRadius: 30, marginBottom: 6 },
  auraLabel: { fontSize: 11, fontWeight: '600', color: '#888' },
  auraLabelSelected: { color: '#282539', fontWeight: '800' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 14 },
  borderBottom: { borderBottomWidth: 1, borderBottomColor: 'rgba(0,0,0,0.05)' },
  rowLabel: { fontSize: 15, fontWeight: '600', color: '#40394C' },
  checkIcon: { fontSize: 16, color: '#A06C71', fontWeight: 'bold' }
});
