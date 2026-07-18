import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Modal, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View, Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getLocalProfile, listClusterMemberships, listMoments, listHevras, deleteHevra, deleteMoment } from '../../services/api';
import type { LocalMoment, LocalHevra } from '../../services/api';
import { useSession } from '../auth/useSession';
import { useRouter } from 'expo-router';
import { useUI } from '../../context/UIContext';

type Props = {
  onSignOut?: () => Promise<void> | void;
};

type Profile = {
  name: string;
  username: string;
  bio: string;
  mood: string;
  avatarUri?: string | null;
  auraColors?: readonly [string, string, string] | null;
  metricFreeMode?: boolean;
};

const TABS = [
  { id: 'gonderiler', label: 'Gönderiler' },
  { id: 'hevralarin', label: 'Hevra' },
  { id: 'sakladiklarin', label: 'sakladıkların' },
] as const;

export function ProfileScreen({ onSignOut }: Props) {
  const { session } = useSession();
  const router = useRouter();
  const { openStoryViewer, openComments } = useUI();
  const [profile, setProfile] = useState<Profile>({
    name: '',
    username: '',
    bio: '',
    mood: '',
  });
  
  const [allMoments, setAllMoments] = useState<LocalMoment[]>([]);
  const [joinedClusters, setJoinedClusters] = useState<string[]>([]);
  const [hevras, setHevras] = useState<LocalHevra[]>([]);
  const [activeTab, setActiveTab] = useState<typeof TABS[number]['id']>('gonderiler');

  const [roomState, setRoomState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [roomError, setRoomError] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const loadRoom = useCallback(async () => {
    setRoomState('loading');
    setRoomError('');
    try {
      const [savedProfile, moments, memberships, allHevras] = await Promise.all([
        getLocalProfile(),
        listMoments({ authorId: session?.user.id }),
        listClusterMemberships(),
        listHevras(),
      ]);
      setProfile(savedProfile);
      setAllMoments(moments);
      setJoinedClusters(memberships);
      setHevras(allHevras);
      setRoomState('ready');
    } catch (error) {
      console.error('Dijital oda yüklenemedi.', error);
      setRoomError('Odanın bazı parçaları yüklenemedi. Tekrar deneyebilirsin.');
      setRoomState('error');
    }
  }, []);

  useEffect(() => {
    loadRoom();
  }, [loadRoom]);

  const refreshProfile = useCallback(async () => {
    setRefreshing(true);
    try {
      await loadRoom();
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } finally {
      setRefreshing(false);
    }
  }, [loadRoom]);

  const roomCollections = useMemo(() => {
    const mine = allMoments.filter((moment) => !session?.user.id || moment.authorProfileId === session.user.id);
    const myMoments = mine.filter(m => m.type === 'moment');
    const myPosts = mine.filter(m => m.type === 'post');
    const keptMoments = mine.filter((moment) => moment.expiresAt === null);
    const myHevras = hevras.filter(h => joinedClusters.includes(h.id) || joinedClusters.includes(h.title));

    return {
      momentCount: myMoments.length,
      postCount: myPosts.length,
      hevraCount: myHevras.length,
      myMoments,
      myPosts,
      keptMoments,
      myHevras,
    };
  }, [allMoments, joinedClusters, hevras, session?.user.id]);

  const renderTabContent = () => {
    if (roomState === 'loading') {
      return <View style={styles.roomFeedback}><Text style={styles.roomFeedbackText}>Odan hazırlanıyor…</Text></View>;
    }
    if (roomState === 'error') {
      return <Pressable onPress={loadRoom} style={styles.roomFeedback}><Text style={styles.roomFeedbackText}>{roomError}  Tekrar dene →</Text></Pressable>;
    }

    const items = 
      activeTab === 'gonderiler' ? roomCollections.myPosts :
      activeTab === 'sakladiklarin' ? roomCollections.keptMoments :
      roomCollections.myHevras;

    if (items.length === 0) {
      const copy = 
        activeTab === 'gonderiler' ? 'Henüz bir gönderi paylaşmadın.' :
        activeTab === 'sakladiklarin' ? 'Kalıcı anların burada birikir.' :
        'Henüz bir hevraya katılmadın.';
      return <View style={styles.roomFeedback}><Text style={styles.roomFeedbackText}>{copy}</Text></View>;
    }

    return (
      <View style={styles.grid}>
        {activeTab === 'hevralarin' ? (
          (items as LocalHevra[]).map((hevra) => (
            <HevraCard key={hevra.id} hevra={hevra} onPress={() => router.push({ pathname: '/hevra', params: { openHevraId: hevra.id } })} onLongPress={() => { Alert.alert('Alanı Sil', 'Bu alanı silmek istediğine emin misin?', [{ text: 'İptal', style: 'cancel' }, { text: 'Sil', style: 'destructive', onPress: async () => { try { await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy); await deleteHevra(hevra.id); setHevras((prev) => prev.filter((h) => h.id !== hevra.id)); } catch (error) { Alert.alert('Alan silinemedi', error instanceof Error ? error.message : 'Bir hata oluştu.'); } } }]); }} />
          ))
        ) : (
          (items as LocalMoment[]).map((moment, index) => {
            const colors = [
              ['#D495A1', '#745677'],
              ['#71A4B0', '#3B5E85'],
              ['#D8AB71', '#A66C68'],
              ['#A1D7DF', '#5E93A5'],
              ['#FECDC2', '#D8AB71']
            ] as const;
            return <Moment key={moment.id} moment={moment} defaultColor={colors[index % colors.length]} onPress={() => moment.type === 'post' ? router.push({ pathname: '/post/[id]', params: { id: moment.id } }) : openStoryViewer(moment, items as LocalMoment[])} onLongPress={() => { if (!session?.user.id || moment.authorProfileId === session.user.id) { Alert.alert('Anı Sil', 'Bu anı silmek istediğine emin misin?', [{ text: 'İptal', style: 'cancel' }, { text: 'Sil', style: 'destructive', onPress: async () => { try { await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy); await deleteMoment(moment.id); setAllMoments((prev) => prev.filter((m) => m.id !== moment.id)); } catch (error) { Alert.alert('An silinemedi', error instanceof Error ? error.message : 'Bir hata oluştu.'); } } }]); } }} />;
          })
        )}
      </View>
    );
  };

  return (
    <>
      <ScrollView refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refreshProfile} tintColor="#8E718E" />} showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <View style={styles.headingRow}>
          <View><Text style={styles.eyebrow}>DİJİTAL ODAN</Text><Text style={styles.heading}>senin alanın</Text></View>
          <View style={styles.headerActions}><Pressable onPress={() => router.push('/settings')} style={styles.settingsButton}><Text style={styles.settingsIcon}>⚙</Text></Pressable></View>
        </View>

        <LinearGradient colors={profile.auraColors || ['#4F557F', '#8171A6', '#E3A3A6']} style={styles.profileCard}>
          <View style={styles.glowOne} />
          <View style={styles.glowTwo} />
          <View style={styles.avatar}>
            {profile.avatarUri ? (
              <Image source={{ uri: profile.avatarUri }} style={styles.avatarImage} />
            ) : (
              <Text style={styles.avatarText}>{profile.name ? profile.name.charAt(0).toUpperCase() : '✦'}</Text>
            )}
            <View style={styles.onlineDot} />
          </View>
          <Text style={styles.name}>{profile.name || 'senin odan'}</Text>
          <Text style={styles.handle}>{profile.username ? '@' + profile.username : 'burayı kendinle doldur'}</Text>
          <Text style={styles.bio}>{profile.bio || 'Kendini anlatan ilk cümleyi eklemek için düzenleye dokun.'}</Text>
          {!profile.metricFreeMode && (
            <View style={styles.stats}>
              <Stat value={String(roomCollections.momentCount)} label="an" />
              <View style={styles.statLine} />
              <Stat value={String(roomCollections.hevraCount)} label="hevra" />
            </View>
          )}
        </LinearGradient>

        <View style={styles.tabContainer}>
          {TABS.map(tab => (
            <Pressable key={tab.id} onPress={() => { Haptics.selectionAsync(); setActiveTab(tab.id); }} style={[styles.tab, activeTab === tab.id && styles.activeTab]}>
              <Text style={[styles.tabText, activeTab === tab.id && styles.activeTabText]}>{tab.label}</Text>
            </Pressable>
          ))}
        </View>

        {renderTabContent()}
      </ScrollView>
    </>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return <View><Text style={styles.statValue}>{value}</Text><Text style={styles.statLabel}>{label}</Text></View>;
}

function Moment({ moment, onPress, onLongPress, defaultColor }: { moment: LocalMoment, onPress?: () => void, onLongPress?: () => void, defaultColor: readonly [string, string] }) {
  return (
    <Pressable onPress={onPress} onLongPress={onLongPress} style={{ width: '33.33%', aspectRatio: 1, padding: 1 }}>
      {moment.mediaUri ? (
        <Image source={{ uri: moment.mediaUri }} style={styles.moment} />
      ) : (
        <LinearGradient colors={defaultColor} style={styles.moment}>
          <Text style={styles.momentDay}>{moment.atmosphere?.toUpperCase() || ''}</Text>
          <Text style={styles.momentTitle}>{moment.title}</Text>
        </LinearGradient>
      )}
    </Pressable>
  );
}

function HevraCard({ hevra, onPress, onLongPress }: { hevra: LocalHevra, onPress?: () => void, onLongPress?: () => void }) {
  return (
    <Pressable onPress={onPress} onLongPress={onLongPress} style={{ width: '33.33%', aspectRatio: 1, padding: 1 }}>
      <LinearGradient colors={[hevra.colorStart, hevra.colorEnd]} style={styles.moment}>
        <Text style={styles.momentDay}>{hevra.label.toUpperCase()}</Text>
        <Text style={styles.momentTitle}>{hevra.title}</Text>
      </LinearGradient>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingBottom: 120 },
  headingRow: { marginTop: 18, marginBottom: 15, paddingHorizontal: 4, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' },
  eyebrow: { color: '#A06C71', fontSize: 9, letterSpacing: 1.25, fontWeight: '800', marginBottom: 3 },
  heading: { color: '#282539', fontSize: 25, letterSpacing: -1, fontWeight: '800' },
  settingsButton: { borderRadius: 14, backgroundColor: '#F0E9EB', paddingHorizontal: 10, paddingVertical: 6 },
  settingsIcon: { color: '#5E5366', fontSize: 16 },
  headerActions: { gap: 6, flexDirection: 'row' },
  profileCard: { minHeight: 303, borderRadius: 29, overflow: 'hidden', padding: 23, shadowColor: '#5D5870', shadowOpacity: .18, shadowRadius: 20, shadowOffset: { width: 0, height: 10 } },
  glowOne: { position: 'absolute', height: 220, width: 220, borderRadius: 120, backgroundColor: '#FECDC2', opacity: .42, right: -75, top: -100 },
  glowTwo: { position: 'absolute', height: 170, width: 170, borderRadius: 100, backgroundColor: '#A1D7DF', opacity: .24, left: -80, bottom: -74 },
  avatar: { height: 70, width: 70, borderRadius: 35, borderWidth: 2, borderColor: 'rgba(255,255,255,.7)', backgroundColor: 'rgba(255,255,255,.20)', justifyContent: 'center', alignItems: 'center', overflow: 'hidden' },
  avatarText: { fontSize: 29, fontWeight: '800', color: 'white' },
  avatarImage: { width: '100%', height: '100%' },
  onlineDot: { position: 'absolute', height: 14, width: 14, borderRadius: 7, borderColor: 'white', borderWidth: 2, backgroundColor: '#9DE0AE', right: 0, bottom: 2, zIndex: 10 },
  name: { color: 'white', fontSize: 25, fontWeight: '800', letterSpacing: -1, marginTop: 15 },
  handle: { color: 'rgba(255,255,255,.77)', fontSize: 12, marginTop: 1 },
  bio: { color: 'rgba(255,255,255,.93)', fontSize: 13, lineHeight: 19, maxWidth: '88%', marginTop: 15 },
  stats: { position: 'absolute', bottom: 19, left: 23, right: 23, backgroundColor: 'rgba(255,255,255,.15)', borderColor: 'rgba(255,255,255,.16)', borderWidth: 1, borderRadius: 17, paddingVertical: 11, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around' },
  statValue: { color: 'white', fontSize: 15, textAlign: 'center', fontWeight: '800' }, statLabel: { color: 'rgba(255,255,255,.72)', fontSize: 9, marginTop: 2, textAlign: 'center' }, statLine: { height: 24, width: 1, backgroundColor: 'rgba(255,255,255,.25)' },
  
  tabContainer: { flexDirection: 'row', marginTop: 24, marginBottom: 2, borderBottomWidth: 1, borderBottomColor: 'rgba(0,0,0,0.05)' },
  tab: { flex: 1, paddingVertical: 12, alignItems: 'center', borderBottomWidth: 1, borderBottomColor: 'transparent', bottom: -1 },
  activeTab: { borderBottomColor: '#282539' },
  tabText: { fontSize: 13, fontWeight: '700', color: '#888' },
  activeTabText: { color: '#282539' },

  grid: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 4 },
  moment: { flex: 1, padding: 8, justifyContent: 'flex-end', backgroundColor: '#F0E9EB', overflow: 'hidden' },
  momentDay: { color: 'rgba(255,255,255,.9)', fontSize: 7, letterSpacing: 1.1, fontWeight: '800' },
  momentTitle: { color: 'white', fontSize: 10, lineHeight: 12, letterSpacing: -.2, fontWeight: '800', marginTop: 2 },

  roomFeedback: { marginTop: 12, minHeight: 67, paddingHorizontal: 17, borderRadius: 18, backgroundColor: 'rgba(255,255,255,.64)', justifyContent: 'center' },
  roomFeedbackText: { color: '#827886', fontSize: 11, lineHeight: 16, textAlign: 'center' },

  modalBack: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(39,33,48,.34)' }, editor: { backgroundColor: '#FFFBF8', borderTopLeftRadius: 31, borderTopRightRadius: 31, padding: 22, paddingBottom: 35 }, handleBar: { height: 4, width: 38, borderRadius: 4, backgroundColor: '#D8D0D4', alignSelf: 'center', marginBottom: 16 }, editorHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, editorTitle: { color: '#2F2A3C', fontSize: 23, fontWeight: '800', letterSpacing: -.7 }, close: { color: '#827B87', fontSize: 30, fontWeight: '300' }, fieldLabel: { color: '#A06C71', fontSize: 9, fontWeight: '800', letterSpacing: 1.1, marginTop: 22, marginBottom: 7 }, input: { minHeight: 73, color: '#40394C', backgroundColor: '#F4EFEE', borderRadius: 15, padding: 12, fontSize: 14, lineHeight: 20, textAlignVertical: 'top' }, moodInput: { color: '#40394C', backgroundColor: '#F4EFEE', borderRadius: 15, padding: 12, fontSize: 14 }, saveButton: { marginTop: 23, backgroundColor: '#3A324C', alignItems: 'center', paddingVertical: 14, borderRadius: 17 }, saveText: { color: 'white', fontSize: 13, fontWeight: '800' },
  signOutButton: { alignSelf: 'center', paddingTop: 18 }, signOutText: { color: '#A06C71', fontSize: 11, fontWeight: '800' },
});
