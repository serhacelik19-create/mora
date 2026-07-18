import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import * as FileSystem from 'expo-file-system/legacy';
import { useEffect, useState } from 'react';
import { Image, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View, Modal, KeyboardAvoidingView, Platform, Alert } from 'react-native';
import { BlurView } from 'expo-blur';
import Animated, { FadeIn, FadeOut, Layout, withTiming, useSharedValue, useAnimatedStyle, withRepeat, withSequence, Easing } from 'react-native-reanimated';
import { addClusterPostComment, createClusterPost, createHevra, deleteClusterPost, deleteHevra, listClusterMemberships, listClusterPostComments, listClusterPosts, listHevras, setClusterPostReaction, toggleClusterCommentReaction, toggleClusterMembership } from '../../services/api';
import type { ClusterPost, LocalHevra, MomentDraft } from '../../services/api';
import { ComposerSheet } from '../composer/ComposerSheet';
import { useUI } from '../../context/UIContext';

type Hevra = LocalHevra & { colors: readonly [string, string] };

type ClusterPreview = {
  atmosphere: string;
  lastActivity: string;
  postCount: number;
};

type PostEngagement = {
  reaction: string | null;
  comments: { id: string; authorName: string; body: string; createdAt: string; parentId: string | null; liked: boolean }[];
};

const filters = ['sana yakın', 'şu an', 'şehirde', 'sakin'];

const colorPresets = [
  { name: 'sakin', label: 'BUGÜN YAKINLARDA', colorStart: '#A67D9F', colorEnd: '#D7A1A5' },
  { name: 'parlak', label: 'ORTAK AKIŞ', colorStart: '#E8A87C', colorEnd: '#C38D9E' },
  { name: 'gece', label: 'AKŞAM YAKINLARDA', colorStart: '#3C426F', colorEnd: '#8C70A8' },
  { name: 'yavaş', label: 'ŞEHRİN İÇİNDE', colorStart: '#5E93A5', colorEnd: '#87BCC2' },
];

type Props = {
  openHevraId?: string | null;
  onCloseHevra?: () => void;
};

function PresetItem({ preset, isSelected, onPress }: { preset: typeof colorPresets[0], isSelected: boolean, onPress: () => void }) {
  const glowOpacity = useSharedValue(isSelected ? 1 : 0);

  useEffect(() => {
    glowOpacity.value = withTiming(isSelected ? 1 : 0, { duration: 300 });
  }, [isSelected]);

  const glowStyle = useAnimatedStyle(() => ({
    shadowOpacity: glowOpacity.value * 0.6,
    borderColor: isSelected ? '#3E354F' : 'transparent',
  }));

  return (
    <Pressable onPress={onPress} style={styles.presetItem}>
      <Animated.View style={[styles.presetBorder, { shadowColor: preset.colorStart, shadowRadius: 8, shadowOffset: { width: 0, height: 0 } }, glowStyle]}>
        <LinearGradient colors={[preset.colorStart, preset.colorEnd]} style={styles.presetGradient} />
      </Animated.View>
      <Text style={[styles.presetText, isSelected && styles.presetTextActive]}>{preset.name}</Text>
    </Pressable>
  );
}

export function ExploreScreen({ openHevraId, onCloseHevra }: Props) {
  const { setTabBarVisible } = useUI();
  const [activeFilter, setActiveFilter] = useState(filters[0]);
  const [hevras, setHevras] = useState<Hevra[]>([]);
  const [joined, setJoined] = useState<string[]>([]);
  const [selectedCluster, setSelectedCluster] = useState<Hevra | null>(null);
  const [posts, setPosts] = useState<ClusterPost[]>([]);
  const [composerOpen, setComposerOpen] = useState(false);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [selectedPresetIndex, setSelectedPresetIndex] = useState(0);
  const [errorMsg, setErrorMsg] = useState('');
  const [engagement, setEngagement] = useState<Record<string, PostEngagement>>({});
  const [openedPostId, setOpenedPostId] = useState<string | null>(null);
  const [commentDraft, setCommentDraft] = useState('');
  const [replyToCommentId, setReplyToCommentId] = useState<string | null>(null);
  const [previews, setPreviews] = useState<Record<string, ClusterPreview>>({});
  const [roomState, setRoomState] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [roomError, setRoomError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [publishing, setPublishing] = useState(false);

  const showActionError = (fallback: string, error: unknown) => {
    console.error(fallback, error);
    const message = error instanceof Error && error.message ? error.message : fallback;
    setRoomError(message);
    Alert.alert('İşlem tamamlanamadı', message);
  };

  const pulseScale = useSharedValue(1);

  useEffect(() => {
    pulseScale.value = withRepeat(
      withSequence(
        withTiming(1.6, { duration: 1000, easing: Easing.inOut(Easing.ease) }),
        withTiming(1, { duration: 1000, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      true
    );
  }, []);

  const pulseStyle = useAnimatedStyle(() => {
    return {
      transform: [{ scale: pulseScale.value }],
      opacity: pulseScale.value === 1 ? 1 : 1.6 - pulseScale.value + 0.4
    };
  });

  useEffect(() => {
    listHevras()
      .then((items) => setHevras(items.map((item) => ({ ...item, colors: [item.colorStart, item.colorEnd] as const }))))
      .catch((error) => showActionError('HEVRA listesi yüklenemedi.', error));
  }, []);

  useEffect(() => {
    if (hevras.length) void refreshClusterIndex();
  }, [hevras]);

  useEffect(() => {
    if (!openHevraId) return;
    const target = hevras.find((item) => item.id === openHevraId);
    if (target) setSelectedCluster(target);
  }, [hevras, openHevraId]);

  useEffect(() => {
    if (selectedCluster) void loadRoom(selectedCluster.id);
  }, [selectedCluster]);

  useEffect(() => {
    setTabBarVisible(openedPostId === null);
    return () => setTabBarVisible(true);
  }, [openedPostId, setTabBarVisible]);

  const refreshClusterIndex = async () => {
    try {
      const [memberships, rows] = await Promise.all([
        listClusterMemberships(),
        Promise.all(hevras.map(async (cluster) => {
          const clusterPosts = await listClusterPosts(cluster.id);
          const latestPost = clusterPosts[0];
          return [cluster.id, {
            atmosphere: latestPost?.atmosphere ?? 'sakin',
            lastActivity: latestPost?.createdAt ?? '',
            postCount: clusterPosts.length,
          }] as const;
        })),
      ]);
      setJoined(memberships);
      setPreviews(Object.fromEntries(rows));
    } catch (error) {
      console.error('Hevra özeti yüklenemedi.', error);
    }
  };

  const removeMediaFile = async (uri: string | null) => {
    if (uri) {
      try {
        const fileInfo = await FileSystem.getInfoAsync(uri);
        if (fileInfo.exists) {
          await FileSystem.deleteAsync(uri, { idempotent: true });
        }
      } catch (error) {
        console.error('Fotoğraf temizlenirken hata oluştu:', error);
      }
    }
  };

  const loadRoom = async (clusterId: string) => {
    setRoomState('loading');
    setRoomError('');
    setPosts([]); // Clear posts state to avoid showing previous room's moments
    try {
      const clusterPosts = await listClusterPosts(clusterId);
      setPosts(clusterPosts);
      await loadEngagement(clusterPosts);
      setRoomState('ready');
    } catch (error) {
      console.error('Hevra alanı yüklenemedi.', error);
      setRoomError('Hevra şu an yüklenemedi. Yerel alanı yeniden deneyebilirsin.');
      setRoomState('error');
    }
  };

  const loadEngagement = async (items: ClusterPost[]) => {
    const rows = await Promise.all(items.map(async (post) => {
      const comments = await listClusterPostComments(post.id);
      return [post.id, { reaction: null, comments: comments.map((comment) => ({ ...comment, liked: Boolean(comment.reactedByMe) })) }] as const;
    }));
    setEngagement(Object.fromEntries(rows));
  };

  const relativeTime = (value: string) => {
    if (!value) return 'henüz hareket yok';
    const minutes = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 60000));
    if (minutes < 1) return 'az önce hareket etti';
    if (minutes < 60) return minutes + ' dk önce hareket etti';
    if (minutes < 1440) return Math.floor(minutes / 60) + ' sa önce hareket etti';
    return 'bugün hareket etti';
  };

  const toggleJoin = async (clusterId: string) => {
    try {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      const isJoined = await toggleClusterMembership(clusterId, !joined.includes(clusterId));
      setJoined((items) => isJoined ? [...items, clusterId] : items.filter((item) => item !== clusterId));
    } catch (error) {
      showActionError('Hevra üyeliği değiştirilemedi.', error);
    }
  };

  const publishHevraPost = async (draft: MomentDraft, type: 'moment' | 'post' | 'hevra_post', clusterId?: string) => {
    const targetClusterId = clusterId || selectedCluster?.id;
    if (!targetClusterId || !joined.includes(targetClusterId) || publishing) return;
    setPublishing(true);
    try {
      const post = await createClusterPost(targetClusterId, draft.caption, draft.atmosphere, draft.mediaUri);
      setPosts((items) => [post, ...items]);
      setEngagement((items) => ({ ...items, [post.id]: { reaction: null, comments: [] } }));
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      void refreshClusterIndex();
    } catch (error) {
      showActionError('An bırakılamadı. Bir kez daha dene.', error);
    } finally {
      setPublishing(false);
    }
  };

  const togglePostReaction = async (postId: string) => {
    try {
      const current = engagement[postId]?.reaction ?? null;
      await setClusterPostReaction(postId, current ? null : 'iyi geldi');
      setEngagement((items) => ({ ...items, [postId]: { reaction: current ? null : 'iyi geldi', comments: items[postId]?.comments ?? [] } }));
      await Haptics.selectionAsync();
    } catch (error) {
      showActionError('Reaksiyon değiştirilemedi.', error);
    }
  };

  const submitComment = async (postId: string) => {
    if (!commentDraft.trim()) return;
    try {
      const id = await addClusterPostComment(postId, commentDraft, replyToCommentId);
      const comment = { id, authorName: 'sen', body: commentDraft.trim(), createdAt: new Date().toISOString(), parentId: replyToCommentId, liked: false };
      setEngagement((items) => ({ ...items, [postId]: { reaction: items[postId]?.reaction ?? null, comments: [...(items[postId]?.comments ?? []), comment] } }));
      setCommentDraft('');
      setReplyToCommentId(null);
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch (error) {
      showActionError('Yorum eklenemedi.', error);
    }
  };

  const toggleCommentLike = async (postId: string, commentId: string) => {
    try {
      const existing = engagement[postId]?.comments.find((comment) => comment.id === commentId);
      const liked = await toggleClusterCommentReaction(commentId, !existing?.liked);
      setEngagement((items) => ({ ...items, [postId]: { reaction: items[postId]?.reaction ?? null, comments: (items[postId]?.comments ?? []).map((comment) => comment.id === commentId ? { ...comment, liked } : comment) } }));
      await Haptics.selectionAsync();
    } catch (error) {
      showActionError('Yorum beğenisi değiştirilemedi.', error);
    }
  };

  const handleCreateHevra = async () => {
    const trimmedTitle = newTitle.trim();
    const trimmedDesc = newDescription.trim();

    if (!trimmedTitle) {
      setErrorMsg('Lütfen alan adı girin.');
      return;
    }
    if (trimmedTitle.length > 25) {
      setErrorMsg('Alan adı en fazla 25 karakter olmalıdır.');
      return;
    }
    if (!trimmedDesc) {
      setErrorMsg('Lütfen alan açıklaması girin.');
      return;
    }
    if (trimmedDesc.length > 100) {
      setErrorMsg('Açıklama en fazla 100 karakter olmalıdır.');
      return;
    }

    // Check if a Hevra with the same title already exists (case-insensitive check)
    const cleanTitle = trimmedTitle.toLowerCase();
    const exists = hevras.some((item) => item.title.toLowerCase() === cleanTitle);
    if (exists) {
      setErrorMsg('Bu isimde bir alan zaten mevcut.');
      return;
    }

    setErrorMsg('');
    try {
      const preset = colorPresets[selectedPresetIndex];
      await createHevra(
        trimmedTitle,
        trimmedDesc,
        preset.label,
        preset.colorStart,
        preset.colorEnd
      );
      
      setNewTitle('');
      setNewDescription('');
      setSelectedPresetIndex(0);
      setCreateModalOpen(false);
      
      await refreshScreen();
    } catch (error) {
      console.error('Hevra oluşturulamadı:', error);
      setErrorMsg(error instanceof Error && error.message ? error.message : 'Alan oluşturulurken bir hata oluştu.');
    }
  };

  const refreshScreen = async () => {
    setRefreshing(true);
    try {
      const freshHevras = await listHevras();
      setHevras(freshHevras.map((item) => ({ ...item, colors: [item.colorStart, item.colorEnd] as const })));
      await refreshClusterIndex();
      if (selectedCluster) await loadRoom(selectedCluster.id);
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch (error) {
      showActionError('HEVRA yenilenemedi.', error);
    } finally {
      setRefreshing(false);
    }
  };

  if (selectedCluster) {
    const inside = joined.includes(selectedCluster.id);
    const preview = previews[selectedCluster.id];
    const openedPost = openedPostId ? posts.find((post) => post.id === openedPostId) : null;
    if (openedPost) {
      const postEngagement = engagement[openedPost.id] ?? { reaction: null, comments: [] };
      return (
        <View style={styles.roomShell}>
          <Animated.View entering={FadeIn} exiting={FadeOut} style={StyleSheet.absoluteFill}>
            <LinearGradient colors={selectedCluster.colors} style={StyleSheet.absoluteFill} />
            <BlurView intensity={90} tint="default" style={StyleSheet.absoluteFill} />
          </Animated.View>
          <View style={styles.roomHeader}>
            <Pressable accessibilityRole="button" accessibilityLabel="Gönderi detayını kapat" onPress={() => { setOpenedPostId(null); setCommentDraft(''); setReplyToCommentId(null); }} style={styles.back}><Text style={styles.backText}>‹</Text></Pressable>
            <View style={styles.roomHeading}><Text style={styles.roomEyebrow}>HEVRA İÇİNDE</Text><Text numberOfLines={1} style={styles.roomTitle}>an detayı</Text></View>
            {openedPost.authorName === 'sen' && (
              <Pressable 
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
                  Alert.alert('Anı Sil', 'Bu anı silmek istediğine emin misin?', [
                    { text: 'İptal', style: 'cancel' },
                    { text: 'Sil', style: 'destructive', onPress: async () => {
                      try {
                        await deleteClusterPost(openedPost.id);
                        setOpenedPostId(null);
                        await refreshScreen();
                      } catch (error) {
                        showActionError('An silinemedi.', error);
                      }
                    }}
                  ]);
                }} 
                style={[styles.back, { backgroundColor: '#FBE8EA', marginLeft: 'auto' }]}
              >
                <Text style={[styles.backText, { color: '#D34D5F', fontSize: 16, marginTop: 0 }]}>sil</Text>
              </Pressable>
            )}
          </View>
          <ScrollView refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refreshScreen} tintColor="#8E718E" />} showsVerticalScrollIndicator={false} contentContainerStyle={detailStyles.content}>
            <View style={detailStyles.post}><View style={styles.postAvatar}><Text style={styles.postAvatarText}>{openedPost.authorName[0].toUpperCase()}</Text></View><View style={styles.postCopy}><View style={styles.postMeta}><Text style={styles.postName}>{openedPost.authorName}</Text><Text style={styles.postAtmosphere}>{relativeTime(openedPost.createdAt)}</Text></View>{openedPost.body ? <Text style={detailStyles.postBody}>{openedPost.body}</Text> : null}{openedPost.mediaUri ? <Image source={{ uri: openedPost.mediaUri }} style={detailStyles.image} /> : null}<Pressable disabled={!inside} onPress={() => void togglePostReaction(openedPost.id)} style={detailStyles.reaction}><Text style={[styles.postAction, postEngagement.reaction && styles.postActionActive]}>✦ iyi geldi</Text></Pressable></View></View>
            <Text style={detailStyles.section}>yorumlar {postEngagement.comments.length ? '· ' + postEngagement.comments.length : ''}</Text>
            {postEngagement.comments.length ? postEngagement.comments.filter((comment) => !comment.parentId).map((comment) => { const replies = postEngagement.comments.filter((reply) => reply.parentId === comment.id); return <View key={comment.id} style={detailStyles.comment}><Text style={styles.commentAuthor}>{comment.authorName}</Text><Text style={detailStyles.commentBody}>{comment.body}</Text><Text style={detailStyles.commentTime}>{relativeTime(comment.createdAt)}</Text><View style={detailStyles.commentActions}><Pressable onPress={() => void toggleCommentLike(openedPost.id, comment.id)}><Text style={[detailStyles.commentAction, comment.liked && detailStyles.commentActionActive]}>✦ iyi geldi</Text></Pressable><Pressable onPress={() => setReplyToCommentId(comment.id)}><Text style={detailStyles.commentAction}>yanıtla</Text></Pressable></View>{replies.map((reply) => <View key={reply.id} style={detailStyles.reply}><Text style={styles.commentAuthor}>{reply.authorName}</Text><Text style={detailStyles.commentBody}>{reply.body}</Text><View style={detailStyles.commentActions}><Pressable onPress={() => void toggleCommentLike(openedPost.id, reply.id)}><Text style={[detailStyles.commentAction, reply.liked && detailStyles.commentActionActive]}>✦ iyi geldi</Text></Pressable><Pressable onPress={() => setReplyToCommentId(reply.id)}><Text style={detailStyles.commentAction}>yanıtla</Text></Pressable></View></View>)}</View>; }) : <View style={styles.emptyState}><Text style={styles.emptyTitle}>İlk yorumu sen bırak.</Text><Text style={styles.emptyCopy}>Bu ana küçük bir karşılık ver.</Text></View>}
            {!inside ? <View style={styles.joinHint}><Text style={styles.joinHintText}>Yorum bırakmak için önce bu alana katıl.</Text><Pressable onPress={() => toggleJoin(selectedCluster.id)}><Text style={styles.joinHintAction}>katıl +</Text></Pressable></View> : null}
          </ScrollView>
          {inside ? <BlurView intensity={70} tint="light" style={detailStyles.composer}>{replyToCommentId ? <View style={detailStyles.replyingTo}><Text style={detailStyles.replyingText}>yoruma yanıt veriyorsun</Text><Pressable onPress={() => setReplyToCommentId(null)}><Text style={detailStyles.replyCancel}>×</Text></Pressable></View> : null}<View style={detailStyles.composerRow}><TextInput value={commentDraft} onChangeText={setCommentDraft} placeholder={replyToCommentId ? 'yanıtını yaz...' : 'bir yorum bırak...'} placeholderTextColor="#9A909D" style={detailStyles.input} /><Pressable disabled={!commentDraft.trim()} onPress={() => void submitComment(openedPost.id)} style={[detailStyles.send, !commentDraft.trim() && styles.postSendDisabled]}><Text style={styles.commentSendText}>gönder</Text></Pressable></View></BlurView> : null}
        </View>
      );
    }
    return (
      <View style={styles.roomShell}>
        <Animated.View entering={FadeIn} exiting={FadeOut} style={StyleSheet.absoluteFill}>
          <LinearGradient colors={selectedCluster.colors} style={StyleSheet.absoluteFill} />
          <BlurView intensity={90} tint="default" style={StyleSheet.absoluteFill} />
        </Animated.View>
        <View style={styles.roomHeader}><Pressable onPress={() => { setOpenedPostId(null); setSelectedCluster(null); setReplyToCommentId(null); onCloseHevra?.(); }} style={styles.back}><Text style={styles.backText}>‹</Text></Pressable><View style={styles.roomHeading}><Text style={styles.roomEyebrow}>{selectedCluster.label}</Text><Text numberOfLines={1} style={styles.roomTitle}>{selectedCluster.title}</Text></View><Pressable onPress={() => toggleJoin(selectedCluster.id)} style={styles.roomJoin}><Text style={styles.roomJoinText}>{inside ? 'içindesin ✓' : 'katıl +'}</Text></Pressable></View>
        <ScrollView refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refreshScreen} tintColor="#8E718E" />} showsVerticalScrollIndicator={false} contentContainerStyle={styles.roomContent}>
          <LinearGradient colors={selectedCluster.colors} style={styles.roomHero}><Text style={styles.roomHeroLabel}>ORTAK ALAN</Text><Text style={styles.roomHeroTitle}>{selectedCluster.members}</Text><Text style={styles.roomHeroCopy}>{preview ? preview.postCount + ' an · ' + relativeTime(preview.lastActivity) : selectedCluster.description}</Text></LinearGradient>
          {!inside && <View style={styles.joinHint}><Text style={styles.joinHintText}>Bu alana an bırakmak ve izlere karşılık vermek için içeri gir.</Text><Pressable onPress={() => toggleJoin(selectedCluster.id)}><Text style={styles.joinHintAction}>katıl +</Text></Pressable></View>}
          {roomState === 'error' && <View style={styles.errorState}><Text style={styles.errorText}>{roomError}</Text><Pressable onPress={() => void loadRoom(selectedCluster.id)}><Text style={styles.errorAction}>yeniden dene</Text></Pressable></View>}
          <Text style={styles.roomSection}>ortak anlar</Text>
          {inside ? (
            <Pressable onPress={() => setComposerOpen(true)} style={styles.openComposerButton}>
              <Text style={styles.openComposerButtonText}>ortak alana bir an bırak...  +</Text>
            </Pressable>
          ) : null}
          {roomState === 'loading' && <Text style={styles.loadingText}>HEVRA izleri yükleniyor...</Text>}
          {roomState === 'ready' && !posts.length && <View style={styles.emptyState}><Text style={styles.emptyTitle}>Burada ilk anı sen bırak.</Text><Text style={styles.emptyCopy}>Ortak hafıza küçük bir işaretle başlar.</Text></View>}
          {posts.map((post) => { const postEngagement = engagement[post.id] ?? { reaction: null, comments: [] }; return <Pressable key={post.id} onPress={() => setOpenedPostId(post.id)} style={styles.clusterPost}><View style={styles.postAvatar}><Text style={styles.postAvatarText}>{post.authorName[0].toUpperCase()}</Text></View><View style={styles.postCopy}><View style={styles.postMeta}><Text style={styles.postName}>{post.authorName}</Text><Text style={styles.postAtmosphere}>{relativeTime(post.createdAt)}</Text></View>{post.body ? <Text style={styles.postBody}>{post.body}</Text> : null}{post.mediaUri ? <Image source={{ uri: post.mediaUri }} style={styles.postImage} /> : null}<View style={styles.postActions}><Pressable disabled={!inside} onPress={() => void togglePostReaction(post.id)}><Text style={[styles.postAction, postEngagement.reaction && styles.postActionActive]}>✦ iyi geldi</Text></Pressable><Pressable onPress={() => setOpenedPostId(post.id)}><Text style={styles.postAction}>{postEngagement.comments.length ? postEngagement.comments.length + ' yorum' : 'yorum yap'}</Text></Pressable></View></View></Pressable>; })}
        </ScrollView>
        <ComposerSheet
          visible={composerOpen}
          onClose={() => setComposerOpen(false)}
          onPublish={publishHevraPost}
          mode="hevra_post"
          clusterId={selectedCluster.id}
        />
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <ScrollView refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refreshScreen} tintColor="#8E718E" />} showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <View style={styles.heading}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <View style={{ flex: 1 }}>
              <Text style={styles.eyebrow}>MORA'NIN HARİTASI</Text>
              <Text style={styles.title}>bir şeye{"\n"}yaklaş</Text>
            </View>
            <Pressable onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); setCreateModalOpen(true); }} style={styles.createButton}>
              <Text style={styles.createButtonText}>+ yeni alan</Text>
            </Pressable>
          </View>
          <Text style={styles.subtitle}>HEVRA içindeki ortak izler.</Text>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
          {filters.map((filter) => (
            <Animated.View key={filter} layout={Layout.springify().damping(14)}>
              <Pressable onPress={() => { Haptics.selectionAsync(); setActiveFilter(filter); }} style={[styles.filter, activeFilter === filter && styles.filterActive]}>
                <Text style={[styles.filterText, activeFilter === filter && styles.filterTextActive]}>{filter}</Text>
              </Pressable>
            </Animated.View>
          ))}
        </ScrollView>

        <View style={styles.nowCard}>
          <View style={styles.nowTop}><Text style={styles.nowEyebrow}>ŞEHİRDE ŞU AN</Text><View style={styles.pulse}><Animated.View style={[styles.pulseDot, pulseStyle]} /></View></View>
          <Text style={styles.nowTitle}>Şehrin ilk{"\n"}anını bekliyor.</Text>
          <View style={styles.cityLine}><Text style={styles.city}>YEREL ALAN</Text><View style={styles.cityLineBar} /><Text style={styles.cityCount}>henüz sakin</Text></View>
        </View>

        <View style={styles.sectionRow}><Text style={styles.sectionTitle}>HEVRA</Text><Text style={styles.sectionAction}>haritayı aç →</Text></View>
        {hevras.map((cluster, index) => {
          const isJoined = joined.includes(cluster.id);
          const preview = previews[cluster.id];
          return (
            <Animated.View key={cluster.title} entering={FadeIn.delay(index * 100).springify()} layout={Layout.springify()}>
              <Pressable onPress={() => setSelectedCluster(cluster)}>
                <LinearGradient colors={cluster.colors} style={styles.cluster}>
                  <View style={styles.clusterGlow} />
                  <Text style={styles.clusterLabel}>{cluster.label}</Text>
                    <Text style={styles.clusterTitle}>{cluster.title}</Text>
                    <View style={styles.clusterActivity}><View style={styles.activityDot} /><Text style={styles.clusterMembers}>{preview ? relativeTime(preview.lastActivity) : cluster.members}</Text></View>
                    <View style={styles.clusterMeta}><Text style={styles.clusterAtmosphere}>durum · aktif</Text><Text style={styles.clusterMembership}>{isJoined ? 'içindesin' : 'yakınında'}</Text></View>
                    <View style={styles.clusterFooter}>
                      <Text style={styles.clusterMembers}>{preview ? preview.postCount + ' ortak an' : cluster.members}</Text>
                      <View style={styles.clusterActions}><Pressable onPress={() => toggleJoin(cluster.id)} style={styles.join}><Text style={styles.joinText}>{isJoined ? '✓' : '+'}</Text></Pressable></View>
                    </View>
                </LinearGradient>
              </Pressable>
            </Animated.View>
          );
        })}
        {!hevras.length ? <View style={styles.emptyClusters}><Text style={styles.emptyClustersTitle}>Henüz açık bir alan yok.</Text><Text style={styles.emptyClustersCopy}>İlk ortak alanı HEVRA içinde burada kurabiliriz.</Text></View> : null}
      </ScrollView>

      <Modal
        visible={createModalOpen}
        animationType="slide"
        transparent={true}
        onRequestClose={() => {
          setCreateModalOpen(false);
          setErrorMsg('');
        }}
      >
        <View style={styles.modalOverlay}>
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            style={styles.keyboardView}
          >
            <BlurView intensity={85} tint="light" style={styles.modalCard}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>yeni alan kur</Text>
                <Pressable
                  onPress={() => {
                    setCreateModalOpen(false);
                    setErrorMsg('');
                  }}
                  style={styles.modalCloseButton}
                >
                  <Text style={styles.modalCloseText}>×</Text>
                </Pressable>
              </View>
              
              <ScrollView showsVerticalScrollIndicator={false} style={styles.modalScroll}>
                <Text style={styles.inputLabel}>ALAN ADI</Text>
                <TextInput
                  placeholder="örneğin: gece yürüyüşleri"
                  placeholderTextColor="#A296A5"
                  value={newTitle}
                  onChangeText={(text) => {
                    setNewTitle(text);
                    if (errorMsg) setErrorMsg('');
                  }}
                  maxLength={25}
                  style={styles.textInput}
                />
                <Text style={styles.charCount}>{newTitle.length}/25</Text>

                <Text style={styles.inputLabel}>ALAN AÇIKLAMASI</Text>
                <TextInput
                  placeholder="bu alanda neyi paylaşıyoruz?"
                  placeholderTextColor="#A296A5"
                  value={newDescription}
                  onChangeText={(text) => {
                    setNewDescription(text);
                    if (errorMsg) setErrorMsg('');
                  }}
                  maxLength={100}
                  multiline
                  numberOfLines={3}
                  style={[styles.textInput, styles.textArea]}
                />
                <Text style={styles.charCount}>{newDescription.length}/100</Text>

                <Text style={styles.inputLabel}>RENK PALETİ</Text>
                <View style={styles.presetsRow}>
                  {colorPresets.map((preset, index) => {
                    const isSelected = selectedPresetIndex === index;
                    return (
                      <PresetItem
                        key={preset.name}
                        preset={preset}
                        isSelected={isSelected}
                        onPress={() => {
                          Haptics.selectionAsync();
                          setSelectedPresetIndex(index);
                        }}
                      />
                    );
                  })}
                </View>

                {errorMsg ? <Text style={styles.errorTextInline}>{errorMsg}</Text> : null}

                <Pressable
                  onPress={() => { void handleCreateHevra(); }}
                  style={styles.submitButton}
                >
                  <Text style={styles.submitButtonText}>Alanı Kur</Text>
                </Pressable>
              </ScrollView>
            </BlurView>
          </KeyboardAvoidingView>
        </View>
      </Modal>
    </View>
  );

}

const styles = StyleSheet.create({
  content: { paddingBottom: 130 },
  heading: { paddingHorizontal: 24, paddingTop: 24 },
  eyebrow: { color: '#A06C71', letterSpacing: 1.3, fontSize: 9, fontWeight: '800', marginBottom: 5 },
  title: { color: '#2B273B', fontSize: 35, lineHeight: 36, letterSpacing: -1.8, fontWeight: '800' },
  subtitle: { color: '#817A88', fontSize: 13, marginTop: 10 },
  filters: { gap: 8, paddingHorizontal: 24, paddingTop: 20, paddingBottom: 22 },
  filter: { paddingVertical: 9, paddingHorizontal: 13, borderRadius: 16, backgroundColor: 'rgba(255,255,255,.66)' },
  filterActive: { backgroundColor: '#3C354E' },
  filterText: { color: '#746D7B', fontSize: 11, fontWeight: '700' },
  filterTextActive: { color: 'white' },
  nowCard: { marginHorizontal: 20, padding: 20, borderRadius: 24, backgroundColor: '#F0E9ED', overflow: 'hidden' },
  nowTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  nowEyebrow: { color: '#9A6D78', letterSpacing: 1.15, fontWeight: '800', fontSize: 9 },
  pulse: { height: 23, width: 23, borderRadius: 12, backgroundColor: '#F9D7DD', alignItems: 'center', justifyContent: 'center' },
  pulseDot: { height: 7, width: 7, borderRadius: 4, backgroundColor: '#E55F77' },
  nowTitle: { color: '#423A4D', fontWeight: '800', fontSize: 23, lineHeight: 27, letterSpacing: -.8, marginTop: 16 },
  cityLine: { alignItems: 'center', flexDirection: 'row', marginTop: 19 },
  city: { color: '#6F6673', fontWeight: '800', fontSize: 9, letterSpacing: 1.2 },
  cityLineBar: { backgroundColor: '#D7CBD2', height: 1, flex: 1, marginHorizontal: 10 },
  cityCount: { color: '#918894', fontSize: 10 },
  sectionRow: { marginTop: 27, paddingHorizontal: 24, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sectionTitle: { color: '#302C3D', fontSize: 18, fontWeight: '800', letterSpacing: -.5 },
  sectionAction: { color: '#877F8C', fontSize: 10, fontWeight: '700' },
  cluster: { minHeight: 172, marginHorizontal: 20, marginTop: 13, borderRadius: 24, overflow: 'hidden', padding: 19, justifyContent: 'flex-end', shadowColor: '#615B73', shadowOpacity: .14, shadowRadius: 15, shadowOffset: { width: 0, height: 7 } },
  clusterGlow: { position: 'absolute', height: 190, width: 190, right: -70, top: -85, borderRadius: 100, backgroundColor: 'white', opacity: .13 },
  clusterLabel: { color: 'rgba(255,255,255,.76)', fontWeight: '800', letterSpacing: 1.2, fontSize: 9 },
  clusterTitle: { color: 'white', fontWeight: '800', letterSpacing: -.8, fontSize: 22, lineHeight: 25, maxWidth: '80%', marginTop: 6 },
  clusterActivity: { alignItems: 'center', flexDirection: 'row', gap: 5, marginTop: 15 },
  activityDot: { height: 6, width: 6, borderRadius: 3, backgroundColor: '#FDE3A6' },
  clusterMeta: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 },
  clusterAtmosphere: { color: 'rgba(255,255,255,.78)', fontSize: 9, fontWeight: '700' },
  clusterMembership: { color: 'rgba(255,255,255,.9)', fontSize: 9, fontWeight: '800' },
  clusterFooter: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', marginTop: 10 },
  clusterMembers: { color: 'rgba(255,255,255,.8)', fontSize: 10 },
  join: { backgroundColor: 'rgba(255,255,255,.93)', borderRadius: 14, paddingHorizontal: 11, paddingVertical: 8 },
  joinText: { color: '#554A65', fontWeight: '800', fontSize: 10 },
  clusterActions: { flexDirection: 'row', gap: 6 }, enter: { borderRadius: 14, backgroundColor: 'rgba(25,22,44,.18)', paddingHorizontal: 10, paddingVertical: 8 }, enterText: { color: 'white', fontSize: 10, fontWeight: '800' },
  emptyClusters: { marginHorizontal: 20, marginTop: 13, minHeight: 140, padding: 20, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,.62)' }, emptyClustersTitle: { color: '#564D5D', fontSize: 14, fontWeight: '800' }, emptyClustersCopy: { color: '#908692', fontSize: 11, textAlign: 'center', lineHeight: 16, marginTop: 7 },
  roomShell: { flex: 1, paddingHorizontal: 20 }, roomHeader: { paddingTop: 16, paddingBottom: 15, alignItems: 'center', flexDirection: 'row', borderBottomColor: '#EAE4E5', borderBottomWidth: 1 }, back: { height: 35, width: 35, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F0EAED' }, backText: { color: '#5A5162', fontSize: 30, fontWeight: '300', marginTop: -4 }, roomHeading: { flex: 1, marginLeft: 10 }, roomEyebrow: { color: '#A06C71', fontSize: 8, letterSpacing: 1.1, fontWeight: '800' }, roomTitle: { color: '#403848', fontSize: 13, marginTop: 2, fontWeight: '800' }, roomJoin: { borderRadius: 13, paddingVertical: 8, paddingHorizontal: 10, backgroundColor: '#EDE4EE' }, roomJoinText: { color: '#635068', fontSize: 10, fontWeight: '800' }, roomContent: { paddingVertical: 18, paddingBottom: 28 }, roomHero: { borderRadius: 22, padding: 19 }, roomHeroLabel: { color: 'rgba(255,255,255,.75)', fontSize: 9, letterSpacing: 1.15, fontWeight: '800' }, roomHeroTitle: { color: 'white', fontSize: 20, fontWeight: '800', marginTop: 8 }, roomHeroCopy: { color: 'rgba(255,255,255,.83)', fontSize: 11, lineHeight: 16, marginTop: 8 }, joinHint: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', marginTop: 10, padding: 12, borderRadius: 15, backgroundColor: '#F2E8EC' }, joinHintText: { color: '#786B78', fontSize: 10, flex: 1, lineHeight: 14 }, joinHintAction: { color: '#83566D', fontSize: 10, fontWeight: '800', marginLeft: 12 }, errorState: { marginTop: 10, padding: 12, borderRadius: 15, backgroundColor: '#FCEAEC' }, errorText: { color: '#8B5963', fontSize: 10, lineHeight: 14 }, errorAction: { color: '#71465D', fontSize: 10, fontWeight: '800', marginTop: 6 }, roomSection: { color: '#403848', fontSize: 16, letterSpacing: -.3, fontWeight: '800', marginTop: 21, marginBottom: 10 }, postComposer: { padding: 14, borderRadius: 20, backgroundColor: 'rgba(255,255,255,.78)', borderWidth: 1, borderColor: 'rgba(229,220,226,.72)' }, composerLocked: { opacity: .63 }, composerMedia: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 8, borderRadius: 14, backgroundColor: '#F5F0F3', marginBottom: 9 }, composerMediaImage: { height: 54, width: 54, borderRadius: 12, backgroundColor: '#E5DCEC' }, composerMediaCopy: { flex: 1 }, composerMediaEyebrow: { color: '#9A6D78', fontSize: 8, letterSpacing: 1, fontWeight: '800' }, composerMediaLabel: { color: '#695F6D', fontSize: 10, marginTop: 4 }, removeMedia: { height: 25, width: 25, alignItems: 'center', justifyContent: 'center', borderRadius: 13, backgroundColor: '#E6D8DF' }, removeMediaText: { color: '#8D596B', fontSize: 19, fontWeight: '400', marginTop: -2 }, postInput: { minHeight: 53, color: '#514857', fontSize: 13, lineHeight: 18, textAlignVertical: 'top' }, composerActions: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 2 }, photoAction: { paddingVertical: 8, paddingHorizontal: 9, borderRadius: 11, backgroundColor: '#F3EDF0' }, photoActionText: { color: '#715D76', fontSize: 10, fontWeight: '800' }, postSend: { alignSelf: 'flex-end', borderRadius: 12, paddingVertical: 9, paddingHorizontal: 14, backgroundColor: '#40364F' }, postSendDisabled: { opacity: .48 }, postSendText: { color: 'white', fontSize: 10, fontWeight: '800' }, loadingText: { color: '#8C8390', fontSize: 11, paddingVertical: 8 }, emptyState: { padding: 13, borderRadius: 16, backgroundColor: 'rgba(255,255,255,.56)' }, emptyTitle: { color: '#5A5060', fontSize: 11, fontWeight: '800' }, emptyCopy: { color: '#8B818D', fontSize: 10, lineHeight: 15, marginTop: 4 }, clusterPost: { flexDirection: 'row', padding: 13, marginTop: 9, borderRadius: 17, backgroundColor: 'rgba(255,255,255,.67)' }, postAvatar: { height: 31, width: 31, borderRadius: 11, backgroundColor: '#E3C8D4', alignItems: 'center', justifyContent: 'center' }, postAvatarText: { color: '#725467', fontSize: 11, fontWeight: '800' }, postCopy: { flex: 1, marginLeft: 9 }, postMeta: { flexDirection: 'row', gap: 7 }, postName: { color: '#514756', fontSize: 11, fontWeight: '800' }, postAtmosphere: { color: '#9A819C', fontSize: 10, flexShrink: 1 }, postBody: { color: '#6B6170', lineHeight: 17, fontSize: 12, marginTop: 4 }, postImage: { width: '100%', height: 190, borderRadius: 13, marginTop: 10, backgroundColor: '#E5DCEC' }, postActions: { flexDirection: 'row', gap: 13, marginTop: 10 }, postAction: { color: '#918595', fontSize: 10, fontWeight: '700' }, postActionActive: { color: '#8B5E84' }, comment: { color: '#746A76', fontSize: 10, lineHeight: 15, marginTop: 6 }, commentAuthor: { color: '#554A59', fontWeight: '800' }, commentComposer: { flexDirection: 'row', gap: 7, marginTop: 9 }, commentInput: { flex: 1, height: 34, paddingHorizontal: 10, borderRadius: 11, backgroundColor: '#F2EEF0', color: '#514857', fontSize: 10 }, commentSend: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10, borderRadius: 11, backgroundColor: '#40364F' }, commentSendText: { color: 'white', fontSize: 9, fontWeight: '800' },
  openComposerButton: { paddingVertical: 14, paddingHorizontal: 16, borderRadius: 18, backgroundColor: '#3E354F', alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  openComposerButtonText: { color: 'white', fontSize: 12, fontWeight: '800' },
  createButton: { paddingVertical: 8, paddingHorizontal: 12, borderRadius: 16, backgroundColor: '#EDE4EE', borderWidth: 1, borderColor: '#E2D4E3', alignSelf: 'flex-start', marginTop: 4 },
  createButtonText: { color: '#635068', fontSize: 11, fontWeight: '800' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(25, 20, 30, 0.6)', justifyContent: 'flex-end' },
  keyboardView: { width: '100%' },
  modalCard: { backgroundColor: 'rgba(250, 248, 249, 0.75)', borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24, paddingBottom: Platform.OS === 'ios' ? 44 : 24, borderWidth: 1, borderColor: 'rgba(255,255,255,0.8)', shadowColor: '#1A1523', shadowOpacity: 0.15, shadowRadius: 20, shadowOffset: { width: 0, height: -5 }, overflow: 'hidden' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  modalTitle: { color: '#302C3D', fontSize: 20, fontWeight: '800', letterSpacing: -0.5 },
  modalCloseButton: { width: 32, height: 32, borderRadius: 16, backgroundColor: '#EAE2E6', alignItems: 'center', justifyContent: 'center' },
  modalCloseText: { color: '#635068', fontSize: 20, fontWeight: '300', marginTop: -3 },
  modalScroll: { maxHeight: 400 },
  inputLabel: { color: '#A06C71', letterSpacing: 1.1, fontSize: 9, fontWeight: '800', marginBottom: 8, marginTop: 10 },
  textInput: { backgroundColor: 'rgba(255,255,255,0.8)', borderRadius: 16, borderWidth: 1, borderColor: '#E6DDE2', paddingHorizontal: 16, paddingVertical: 12, color: '#423A4D', fontSize: 14 },
  textArea: { minHeight: 80, textAlignVertical: 'top' },
  charCount: { color: '#9E94A1', fontSize: 10, textAlign: 'right', marginTop: 4 },
  errorTextInline: { color: '#C05C6E', fontSize: 12, fontWeight: '700', textAlign: 'center', marginVertical: 10 },
  submitButton: { backgroundColor: '#3E354F', borderRadius: 18, paddingVertical: 14, alignItems: 'center', justifyContent: 'center', marginTop: 20, marginBottom: 10 },
  submitButtonText: { color: 'white', fontSize: 14, fontWeight: '800' },
  presetsRow: { flexDirection: 'row', justifyContent: 'space-between', marginVertical: 16 },
  presetItem: { alignItems: 'center', flex: 1 },
  presetBorder: { padding: 3, borderRadius: 22, borderWidth: 2, borderColor: 'transparent' },
  presetBorderActive: { borderColor: '#3E354F' },
  presetGradient: { width: 36, height: 36, borderRadius: 18 },
  presetText: { fontSize: 10, color: '#8E8693', marginTop: 6, fontWeight: '700' },
  presetTextActive: { color: '#3E354F' },
});

const detailStyles = StyleSheet.create({
  content: { paddingVertical: 19, paddingBottom: 250 },
  post: { flexDirection: 'row', padding: 15, borderRadius: 21, backgroundColor: 'rgba(255,255,255,.76)' },
  postBody: { color: '#675D6B', fontSize: 12, lineHeight: 17, marginTop: 4 },
  image: { width: '100%', height: 285, borderRadius: 16, marginTop: 12, backgroundColor: '#E5DCEC' },
  reaction: { alignSelf: 'flex-start', marginTop: 12, paddingVertical: 7, paddingHorizontal: 10, borderRadius: 12, backgroundColor: '#F2E9F0' },
  section: { color: '#403848', fontSize: 16, letterSpacing: -.3, fontWeight: '800', marginTop: 25, marginBottom: 10 },
  comment: { padding: 14, borderRadius: 17, marginTop: 9, backgroundColor: 'rgba(255,255,255,.84)', borderWidth: 1, borderColor: '#EEE7EB', shadowColor: '#756A78', shadowOpacity: .045, shadowRadius: 7, shadowOffset: { width: 0, height: 3 } },
  commentBody: { color: '#675D6B', fontSize: 12, lineHeight: 17, marginTop: 4 },
  commentTime: { color: '#A197A2', fontSize: 9, marginTop: 7 },
  commentActions: { flexDirection: 'row', gap: 13, marginTop: 9 },
  commentAction: { color: '#9A8E9A', fontSize: 10, fontWeight: '800' },
  commentActionActive: { color: '#956484' },
  reply: { marginTop: 10, marginLeft: 8, padding: 11, borderLeftWidth: 2, borderLeftColor: '#DCCBD7', borderRadius: 11, backgroundColor: '#F8F4F6' },
  composer: { position: 'absolute', left: 0, right: 0, bottom: 35, padding: 8, borderRadius: 17, backgroundColor: 'rgba(242, 237, 240, 0.8)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.5)', shadowColor: '#62586A', shadowOpacity: .12, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, overflow: 'hidden' },
  composerRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  replyingTo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 6, paddingBottom: 6 },
  replyingText: { color: '#8C657C', fontSize: 9, fontWeight: '800' },
  replyCancel: { color: '#8C657C', fontSize: 17, lineHeight: 17 },
  input: { flex: 1, height: 42, paddingHorizontal: 10, color: '#514857', fontSize: 12 },
  send: { height: 38, justifyContent: 'center', paddingHorizontal: 12, borderRadius: 11, backgroundColor: '#40364F' },
});
