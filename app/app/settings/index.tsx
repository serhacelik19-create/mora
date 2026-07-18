import { View, Text, StyleSheet, Pressable, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';

const MENU_ITEMS = [
  { id: 'appearance', label: 'Görünüm', route: '/settings/appearance', icon: '✨' },
  { id: 'audio', label: 'Ses & Hissiyat', route: '/settings/audio', icon: '🎧' },
  { id: 'privacy', label: 'Sınırlar (Gizlilik)', route: '/settings/privacy', icon: '🔒' },
  { id: 'zen', label: 'Zen Modu', route: '/settings/zen', icon: '🧘' },
  { id: 'archive', label: 'Arşiv', route: '/settings/archive', icon: '📦' },
  { id: 'account', label: 'Hesap', route: '/settings/account', icon: '👤' },
];

export default function SettingsMenuScreen() {
  const router = useRouter();

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backButton}>
          <Text style={styles.backText}>← Geri</Text>
        </Pressable>
        <Text style={styles.headerTitle}>Ayarlar</Text>
        <View style={{ width: 60 }} />
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.section}>
          {MENU_ITEMS.map((item, index) => (
            <Pressable key={item.id} style={[styles.menuItem, index < MENU_ITEMS.length - 1 && styles.borderBottom]} onPress={() => router.push(item.route as any)}>
              <Text style={styles.menuIcon}>{item.icon}</Text>
              <Text style={styles.menuLabel}>{item.label}</Text>
              <Text style={styles.menuArrow}>→</Text>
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
  backButton: { padding: 8, marginLeft: -8 },
  backText: { color: '#888', fontSize: 15, fontWeight: '600' },
  headerTitle: { fontSize: 17, fontWeight: '800', color: '#282539' },
  content: { padding: 20 },
  section: { backgroundColor: 'white', borderRadius: 24, padding: 10, shadowColor: '#000', shadowOpacity: 0.03, shadowRadius: 10, shadowOffset: { width: 0, height: 4 } },
  menuItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 16, paddingHorizontal: 10 },
  borderBottom: { borderBottomWidth: 1, borderBottomColor: 'rgba(0,0,0,0.05)' },
  menuIcon: { fontSize: 20, marginRight: 12 },
  menuLabel: { flex: 1, fontSize: 15, fontWeight: '700', color: '#282539' },
  menuArrow: { color: '#CCC', fontSize: 16, fontWeight: 'bold' }
});
