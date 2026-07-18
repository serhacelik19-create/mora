import { useLocalSearchParams, useRouter } from 'expo-router';
import { View, StyleSheet, Pressable, Text, ScrollView, DeviceEventEmitter } from 'react-native';
import { useEffect, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { LinearGradient } from 'expo-linear-gradient';
import { listMoments } from '../../src/services/api/moments';
import { getLocalProfile } from '../../src/services/api/profile';
import type { LocalMoment } from '../../src/services/api/types';
import { MomentCard } from '../../src/modules/feed/MomentCard';
import { useUI } from '../../src/context/UIContext';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function PostScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { openComments, openActions } = useUI();
  
  const [moment, setMoment] = useState<LocalMoment | null>(null);
  const [metricFreeMode, setMetricFreeMode] = useState(false);
  const [engagementVersion, setEngagementVersion] = useState(0);

  useEffect(() => {
    const fetchPost = async () => {
      const all = await listMoments();
      const found = all.find(m => m.id === id);
      setMoment(found || null);
      
      const profile = await getLocalProfile();
      setMetricFreeMode(profile.metricFreeMode || false);
    };
    fetchPost();

    const sub = DeviceEventEmitter.addListener('refreshFeed', () => {
      fetchPost();
      setEngagementVersion(v => v + 1);
    });
    return () => sub.remove();
  }, [id]);

  if (!moment) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} style={styles.backButton}>
            <Text style={styles.backIcon}>←</Text>
          </Pressable>
        </View>
        <Text style={styles.loading}>Yükleniyor...</Text>
      </SafeAreaView>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar style="dark" />
      <LinearGradient colors={['#FFF8F3', '#FFFDFB', '#F5F7FF']} style={StyleSheet.absoluteFill} />
      
      <SafeAreaView edges={['top']} style={styles.headerSafeArea}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} style={styles.backButton}>
            <Text style={styles.backIcon}>←</Text>
          </Pressable>
          <Text style={styles.title}>gönderi</Text>
          <View style={{ width: 40 }} />
        </View>
      </SafeAreaView>

      <ScrollView contentContainerStyle={styles.content}>
        <MomentCard
          moment={moment}
          engagementVersion={engagementVersion}
          onComment={() => openComments(moment.id)}
          onMorePress={() => openActions(moment.id)}
          metricFreeMode={metricFreeMode}
        />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFF8F3' },
  headerSafeArea: { zIndex: 10 },
  header: { paddingHorizontal: 20, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  backButton: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.7)', justifyContent: 'center', alignItems: 'center' },
  backIcon: { fontSize: 24, color: '#353042', marginTop: -2 },
  title: { fontSize: 18, fontWeight: '800', color: '#282539' },
  loading: { textAlign: 'center', marginTop: 40, color: '#85808A' },
  content: { paddingBottom: 60, paddingTop: 10 },
});
