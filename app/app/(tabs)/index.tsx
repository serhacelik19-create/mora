import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import {
  DeviceEventEmitter,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
  ImageBackground,
} from 'react-native';

import { useUI } from '../../src/context/UIContext';
import { atmosphereColors } from '../../src/components/StoryViewer';
import {
  listActiveMoments,
  getReaction,
  getMomentEngagement,
  setReaction,
  markMomentViewed,
  listViewedMoments,
} from '../../src/services/api/moments';
import { markNotificationsRead } from '../../src/services/api/notifications';
import { getLocalProfile } from '../../src/services/api/profile';
import type { LocalMoment } from '../../src/services/api/types';
import { MomentCard } from '../../src/modules/feed/MomentCard';
import { MoraLogo } from '../../src/components/MoraLogo';

export default function HomeFeed() {
  const { openComposer, openComments, openNotifications, openActions, openStoryViewer } = useUI();

  const [notificationsRead, setNotificationsRead] = useState(false);
  const [feedMoments, setFeedMoments] = useState<LocalMoment[]>([]);
  const [storyMoments, setStoryMoments] = useState<LocalMoment[]>([]);
  const [viewedStoryIds, setViewedStoryIds] = useState<string[]>([]);
  const [homeRefreshing, setHomeRefreshing] = useState(false);
  const [engagementVersion, setEngagementVersion] = useState(0);
  const [metricFreeMode, setMetricFreeMode] = useState(false);

  const fetchMoments = async () => {
    try {
      const allMoments = await listActiveMoments();
      const posts = allMoments.filter(m => m.type === 'post');
      const stories = allMoments.filter(m => m.type === 'moment');
      setFeedMoments(posts);
      setStoryMoments(stories);
      const viewedIds = await listViewedMoments();
      setViewedStoryIds(viewedIds);
      const profile = await getLocalProfile();
      setMetricFreeMode(profile.metricFreeMode || false);
    } catch (error) {
      console.error('Error fetching moments:', error);
    }
  };

  useEffect(() => {
    fetchMoments();

    const sub = DeviceEventEmitter.addListener('refreshFeed', () => {
      fetchMoments();
      setEngagementVersion(v => v + 1);
    });

    const storyViewedSub = DeviceEventEmitter.addListener('storyViewed', async (storyId: string) => {
      setViewedStoryIds((prev) => prev.includes(storyId) ? prev : [...prev, storyId]);
      try {
        await markMomentViewed(storyId);
      } catch (err) {
        console.error('Error marking moment as viewed via event:', err);
      }
    });

    return () => {
      sub.remove();
      storyViewedSub.remove();
    };
  }, []);

  const refreshHome = async () => {
    setHomeRefreshing(true);
    try {
      await fetchMoments();
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } finally {
      setHomeRefreshing(false);
    }
  };

  const sortedStoryMoments = [...storyMoments].sort((a, b) => {
    const aViewed = viewedStoryIds.includes(a.id);
    const bViewed = viewedStoryIds.includes(b.id);
    if (aViewed && !bViewed) return 1;
    if (!aViewed && bViewed) return -1;
    return 0;
  });

  return (
    <View style={styles.container}>
      <StatusBar style="dark" />
      <LinearGradient colors={['#FFF8F3', '#FFFDFB', '#F5F7FF']} style={StyleSheet.absoluteFill} />
      <View style={styles.orbTop} />
      <View style={styles.orbBottom} />

      <View style={styles.header}>
        <View>
          <MoraLogo size={34} />
          <Text style={styles.subtitle}>bugün çevrende neler akıyor?</Text>
        </View>
        <View style={styles.headerActions}>
          <Pressable
            style={styles.notification}
            onPress={async () => {
              Haptics.selectionAsync();
              openNotifications();
              setNotificationsRead(true);
              try {
                await markNotificationsRead();
              } catch (error) {
                console.error('Bildirimler okundu olarak işaretlenemedi:', error);
              }
            }}
          >
            <Text style={styles.notificationIcon}>⌁</Text>
            {!notificationsRead ? <View style={styles.notificationDot} /> : null}
          </Pressable>
        </View>
      </View>

      <ScrollView
        refreshControl={<RefreshControl refreshing={homeRefreshing} onRefresh={refreshHome} tintColor="#8E718E" />}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.storyRow}>
          <Pressable style={styles.yourStory} onPress={() => openComposer('moment')}>
            <View style={styles.addCircle}>
              <Text style={styles.addSymbol}>+</Text>
            </View>
            <Text style={styles.storyLabel}>an ekle</Text>
          </Pressable>
          {sortedStoryMoments.map((moment) => {
            const key = moment.id || String(Math.random());
            const authorName = moment.authorName || 'Anonim';
            const initial = authorName ? authorName.slice(0, 1).toLocaleUpperCase('tr') : '?';
            const atmosphere = moment.atmosphere || 'varsayılan';
            const isViewed = viewedStoryIds.includes(moment.id);
            return (
              <Pressable
                key={key}
                style={styles.story}
                onPress={() => {
                  openStoryViewer(moment, storyMoments);
                }}
              >
                <LinearGradient
                  colors={isViewed ? ['#C9C3CC', '#E8E4E6'] : atmosphereColors(atmosphere)}
                  style={styles.storyRing}
                >
                  <View style={styles.storyInner}>
                    <Text style={styles.avatarLetter}>{initial}</Text>
                  </View>
                </LinearGradient>
                <Text style={[styles.storyLabel, isViewed && { color: '#A099A5' }]} numberOfLines={1} ellipsizeMode="tail">
                  {authorName.toLowerCase()}
                </Text>
              </Pressable>
            );
          })}
          {storyMoments.length === 0 && (
            <View style={styles.emptyStoryHint}>
              <Text style={styles.emptyStoryHintText}>Çevrendeki ilk anı birlikte başlat.</Text>
            </View>
          )}
        </ScrollView>

        <View style={styles.sectionHeading}>
          <View>
            <Text style={styles.eyebrow}>SENİN ÇEVREN</Text>
            <Text style={styles.sectionTitle}>akışın</Text>
          </View>
        </View>

        {feedMoments.length === 0 ? (
          <View style={styles.emptyFeed}>
            <Text style={styles.emptyFeedKicker}>AKIŞ SENİNLE BAŞLAR</Text>
            <Text style={styles.emptyFeedTitle}>İlk anını bırak.</Text>
            <Text style={styles.emptyFeedCopy}>Bir fotoğraf, kısa bir not ya da o ana eşlik eden bir parça.</Text>
            <Pressable onPress={() => openComposer('post')} style={styles.emptyFeedButton}>
              <Text style={styles.emptyFeedButtonText}>bir an oluştur  +</Text>
            </Pressable>
          </View>
        ) : (
          feedMoments.map((moment) => (
            <MomentCard
              key={moment.id}
              moment={moment}
              engagementVersion={engagementVersion}
              onComment={() => openComments(moment.id)}
              onMorePress={() => openActions(moment.id)}
              metricFreeMode={metricFreeMode}
            />
          ))
        )}
      </ScrollView>
    </View>
  );
}



const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFF8F3' },
  orbTop: { position: 'absolute', height: 310, width: 310, borderRadius: 200, backgroundColor: '#FFDFCF', opacity: .48, top: -140, right: -100 },
  orbBottom: { position: 'absolute', height: 260, width: 260, borderRadius: 180, backgroundColor: '#D9D7FF', opacity: .35, bottom: 20, left: -145 },
  header: { paddingHorizontal: 24, paddingTop: 60, paddingBottom: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  subtitle: { color: '#85808A', fontSize: 12, marginTop: -1 },
  headerActions: { flexDirection: 'row' },
  notification: { height: 40, width: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,.72)', justifyContent: 'center', alignItems: 'center', shadowColor: '#796A7D', shadowOpacity: .12, shadowRadius: 14, shadowOffset: { width: 0, height: 6 } },
  notificationIcon: { fontSize: 24, color: '#353042' },
  notificationDot: { position: 'absolute', right: 9, top: 9, width: 7, height: 7, borderRadius: 4, backgroundColor: '#F06278', borderWidth: 1.5, borderColor: '#fff' },
  content: { paddingBottom: 100 },
  storyRow: { gap: 14, paddingHorizontal: 24, paddingTop: 17, paddingBottom: 27 },
  yourStory: { alignItems: 'center', width: 60 },
  addCircle: { height: 54, width: 54, borderRadius: 27, borderWidth: 1.2, borderStyle: 'dashed', borderColor: '#9891A3', justifyContent: 'center', alignItems: 'center' },
  addSymbol: { fontSize: 24, color: '#554D5B', fontWeight: '300' },
  story: { width: 60, alignItems: 'center', },
  storyRing: { height: 56, width: 56, borderRadius: 28, padding: 2.5, justifyContent: 'center', alignItems: 'center' },
  storyInner: { flex: 1, width: '100%', borderRadius: 25, backgroundColor: '#FFF8F3', justifyContent: 'center', alignItems: 'center' },
  avatarLetter: { fontWeight: '700', color: '#5B5062', fontSize: 17 },
  storyLabel: { marginTop: 7, fontSize: 11, color: '#655F6B' },
  emptyStoryHint: { minHeight: 55, maxWidth: 170, alignSelf: 'center', justifyContent: 'center' },
  emptyStoryHintText: { color: '#948B98', fontSize: 11, lineHeight: 16 },
  sectionHeading: { paddingHorizontal: 24, marginBottom: 14, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
  eyebrow: { color: '#A06C71', letterSpacing: 1.25, fontSize: 9, fontWeight: '800', marginBottom: 3 },
  sectionTitle: { color: '#282539', fontSize: 21, fontWeight: '700', letterSpacing: -.6 },
  emptyFeed: { marginHorizontal: 20, padding: 23, minHeight: 210, borderRadius: 27, backgroundColor: 'rgba(255,255,255,.67)', justifyContent: 'center' },
  emptyFeedKicker: { color: '#A06C71', fontSize: 9, letterSpacing: 1.2, fontWeight: '800' },
  emptyFeedTitle: { color: '#393142', fontSize: 25, letterSpacing: -.8, fontWeight: '800', marginTop: 6 },
  emptyFeedCopy: { color: '#857C89', fontSize: 12, lineHeight: 18, marginTop: 8, maxWidth: '90%' },
  emptyFeedButton: { alignSelf: 'flex-start', marginTop: 18, paddingVertical: 10, paddingHorizontal: 13, borderRadius: 14, backgroundColor: '#40364F' },
  emptyFeedButtonText: { color: 'white', fontSize: 11, fontWeight: '800' },
  feedPost: { marginHorizontal: 20, marginTop: 16, backgroundColor: 'rgba(255, 255, 255, 0.75)', borderRadius: 26, padding: 16, shadowColor: '#796A7D', shadowOpacity: .06, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.5)' },
  feedPostHead: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  feedPostAvatar: { height: 34, width: 34, borderRadius: 17, justifyContent: 'center', alignItems: 'center' },
  feedPostAvatarText: { color: '#FFF', fontSize: 13, fontWeight: '800' },
  feedPostByline: { marginLeft: 9, flex: 1 },
  feedPostAuthor: { color: '#443D4B', fontSize: 12, fontWeight: '800' },
  feedPostMeta: { color: '#9B929E', fontSize: 10, marginTop: 2 },
  feedPostMore: { color: '#817987', fontSize: 21, letterSpacing: 1, marginTop: -7 },
  feedPostImage: { height: 300, width: '100%', borderRadius: 16, overflow: 'hidden', backgroundColor: '#E2DCE2' },
  feedPostGradient: { height: 180, borderRadius: 16, padding: 16, justifyContent: 'flex-end' },
  feedPostGradientTitle: { color: '#FFF', fontSize: 22, fontWeight: '800', letterSpacing: -.8 },
  feedPostGradientCopy: { color: 'rgba(255,255,255,.84)', fontSize: 12, lineHeight: 17, marginTop: 6 },
  feedPostBody: { paddingTop: 12 },
  feedPostCaptionLine: { flexDirection: 'row', alignItems: 'flex-start' },
  feedPostMarker: { height: 24, width: 3, borderRadius: 3, backgroundColor: '#D7A2B3', marginRight: 8, marginTop: 2 },
  feedPostCopy: { flex: 1 },
  feedPostTitle: { color: '#413948', fontSize: 13.5, fontWeight: '800', letterSpacing: -.25 },
  feedPostCaption: { color: '#716976', fontSize: 12, lineHeight: 18, marginTop: 3 },
  feedPostActions: { marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: 'rgba(0,0,0,0.06)', flexDirection: 'row', alignItems: 'center', gap: 16 },
  feedPostAction: { color: '#776D7B', fontSize: 10, fontWeight: '700' },
  feedPostActionAccent: { color: '#9E6A82', fontSize: 10, fontWeight: '800' },
  feedPostActionReacted: { color: '#6F4973' },
  feedPostMusic: { marginLeft: 'auto', color: '#918895', fontSize: 10 },
});
