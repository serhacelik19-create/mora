import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { useEffect, useState } from 'react';
import { ImageBackground, RefreshControl, ScrollView, StyleSheet, Text, View, Modal, Pressable, TextInput, KeyboardAvoidingView, Platform, ActivityIndicator } from 'react-native';

import { listActiveMoments, getReaction, setReaction, getMomentEngagement } from '../../services/api/moments';
import { listComments, addComment } from '../../services/api/comments';
import type { LocalComment, LocalMoment } from '../../services/api/types';

const PRIMARY_FILTERS = ['hepsi', '🔥 şu an', '⏳ son saatleri', '📍 yakınlar'] as const;
type PrimaryFilterType = typeof PRIMARY_FILTERS[number];

const FORMAT_FILTERS = ['tüm türler', '📸 görseller', '📝 notlar', '🎵 sesliler'] as const;
type FormatFilterType = typeof FORMAT_FILTERS[number];

export function DiscoverScreen() {
  const [moments, setMoments] = useState<LocalMoment[]>([]);
  const [primaryFilter, setPrimaryFilter] = useState<PrimaryFilterType>('hepsi');
  const [formatFilter, setFormatFilter] = useState<FormatFilterType>('tüm türler');
  const [formatMenuOpen, setFormatMenuOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedMoment, setSelectedMoment] = useState<LocalMoment | null>(null);

  const load = async () => setMoments(await listActiveMoments());
  useEffect(() => { void load(); }, []);
  const refresh = async () => { setRefreshing(true); try { await load(); await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); } finally { setRefreshing(false); } };

  const handleOpenDetail = async (moment: LocalMoment) => {
    await Haptics.selectionAsync();
    setSelectedMoment(moment);
  };

  const filteredMoments = moments.filter((moment) => {
    // Format filtering
    if (formatFilter === '📸 görseller' && !moment.mediaUri) return false;
    if (formatFilter === '📝 notlar' && (moment.mediaUri || moment.music)) return false;
    if (formatFilter === '🎵 sesliler' && !moment.music) return false;

    // Primary filtering
    if (primaryFilter === '🔥 şu an') {
      const diffMs = Date.now() - new Date(moment.createdAt).getTime();
      if (diffMs > 3 * 60 * 60 * 1000) return false;
    } else if (primaryFilter === '⏳ son saatleri') {
      if (moment.expiresAt) {
        const remainingMs = new Date(moment.expiresAt).getTime() - Date.now();
        if (remainingMs > 12 * 60 * 60 * 1000 || remainingMs < 0) return false;
      } else {
        const diffMs = Date.now() - new Date(moment.createdAt).getTime();
        if (diffMs < 3 * 60 * 60 * 1000) return false;
      }
    } else if (primaryFilter === '📍 yakınlar') {
      const isNearby =
        moment.visibility === 'nearby' ||
        moment.locationScope === 'nearby' ||
        moment.locationScope === 'district' ||
        (Boolean(moment.location) && !moment.location.toLowerCase().includes('gizli'));
      if (!isNearby) return false;
    }

    return true;
  });

  return (
    <View style={{ flex: 1 }}>
      <ScrollView refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor="#8E718E" />} showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <View style={styles.heading}>
          <Text style={styles.eyebrow}>MORA'NIN KEŞFİ</Text>
          <Text style={styles.title}>gözüne{ '\n' }takılanlar</Text>
          <Text style={styles.subtitle}>Çevrende bırakılan bağımsız izler.</Text>
        </View>
        <View style={styles.filterSection}>
          <View style={styles.filterRow}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterContainer}
            >
              {PRIMARY_FILTERS.map((filter) => {
                const isActive = primaryFilter === filter;
                return (
                  <Pressable
                    key={filter}
                    onPress={async () => {
                      await Haptics.selectionAsync();
                      setPrimaryFilter(filter);
                    }}
                    style={[styles.filterChip, isActive && styles.filterChipActive]}
                  >
                    <Text style={[styles.filterChipText, isActive && styles.filterChipTextActive]}>
                      {filter}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
            <Pressable
              onPress={async () => {
                await Haptics.selectionAsync();
                setFormatMenuOpen((prev) => !prev);
              }}
              style={[styles.formatSelector, formatFilter !== 'tüm türler' && styles.formatSelectorActive]}
            >
              <Text style={[styles.formatSelectorText, formatFilter !== 'tüm türler' && styles.formatSelectorTextActive]}>
                {formatFilter} {formatMenuOpen ? '▴' : '▾'}
              </Text>
            </Pressable>
          </View>

          {formatMenuOpen && (
            <View style={styles.dropdownMenu}>
              {FORMAT_FILTERS.map((format) => {
                const isSelected = formatFilter === format;
                return (
                  <Pressable
                    key={format}
                    onPress={async () => {
                      await Haptics.selectionAsync();
                      setFormatFilter(format);
                      setFormatMenuOpen(false);
                    }}
                    style={[styles.dropdownItem, isSelected && styles.dropdownItemActive]}
                  >
                    <Text style={[styles.dropdownItemText, isSelected && styles.dropdownItemTextActive]}>
                      {format}
                    </Text>
                    {isSelected && <Text style={styles.checkmark}>✓</Text>}
                  </Pressable>
                );
              })}
            </View>
          )}
        </View>
        {filteredMoments.length ? (
          <View style={styles.grid}>
            {filteredMoments.map((moment, index) => (
              <DiscoveryTile key={moment.id} moment={moment} tall={index % 3 === 0} onPress={() => handleOpenDetail(moment)} />
            ))}
          </View>
        ) : (
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>Keşfedilecek bir gönderi yok.</Text>
            <Text style={styles.emptyCopy}>Yakın çevrende yeni izler bırakıldığında burada görünür.</Text>
          </View>
        )}
      </ScrollView>

      {selectedMoment && (
        <MomentDetailModal
          moment={selectedMoment}
          visible={true}
          onClose={() => setSelectedMoment(null)}
        />
      )}
    </View>
  );
}

function formatRelativeTime(createdAt: string): string {
  const diffMs = Date.now() - new Date(createdAt).getTime();
  const minutes = Math.max(0, Math.floor(diffMs / 60000));
  if (minutes < 1) return 'az önce';
  if (minutes < 60) return `${minutes} dk`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)} sa`;
  return `${Math.floor(minutes / 1440)} gün`;
}

function DiscoveryTile({ moment, tall, onPress }: { moment: LocalMoment; tall: boolean; onPress: () => void }) {
  const media = moment.mediaUri ? <ImageBackground source={{ uri: moment.mediaUri }} imageStyle={styles.image} style={[styles.media, tall && styles.mediaTall]} /> : <LinearGradient colors={colors(moment.atmosphere)} style={[styles.gradient, tall && styles.mediaTall]}><Text style={styles.placeholderMark}>m</Text></LinearGradient>;
  return <Pressable style={styles.tile} onPress={onPress}>
    {media}
    <View style={styles.tileByline}><View style={styles.miniAvatar}><Text style={styles.miniAvatarText}>{moment.authorName.slice(0, 1).toUpperCase()}</Text></View><Text style={styles.author}>{moment.authorName}</Text><Text style={styles.dot}>·</Text><Text style={styles.time}>{formatRelativeTime(moment.createdAt)}</Text></View>
    <Text numberOfLines={2} style={styles.tileTitle}>{moment.title}</Text>
    <Text numberOfLines={2} style={styles.tileCaption}>{moment.caption}</Text>
  </Pressable>;
}

function colors(atmosphere: string): readonly [string, string] {
  if (atmosphere === 'gece') return ['#3D426F', '#8F72A9'];
  if (atmosphere === 'yavaş') return ['#6096A7', '#8BC0C6'];
  return ['#A77D9F', '#D8A2A7'];
}

function MomentDetailModal({ moment, visible, onClose }: { moment: LocalMoment; visible: boolean; onClose: () => void }) {
  const [reacted, setReacted] = useState(false);
  const [engagement, setEngagement] = useState({ reactions: 0, comments: 0 });
  const [comments, setComments] = useState<LocalComment[]>([]);
  const [newComment, setNewComment] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const loadEngagementAndComments = async () => {
      try {
        const [reactionRes, engagementRes, commentsRes] = await Promise.all([
          getReaction(moment.id),
          getMomentEngagement(moment.id),
          listComments(moment.id),
        ]);
        if (active) {
          setReacted(Boolean(reactionRes));
          setEngagement(engagementRes);
          setComments(commentsRes);
          setLoading(false);
        }
      } catch (err) {
        console.error('Veriler yüklenemedi', err);
        if (active) setLoading(false);
      }
    };
    void loadEngagementAndComments();
    return () => {
      active = false;
    };
  }, [moment.id]);

  const handleToggleReaction = async () => {
    const nextReacted = !reacted;
    setReacted(nextReacted);
    setEngagement((prev) => ({
      ...prev,
      reactions: Math.max(0, prev.reactions + (nextReacted ? 1 : -1)),
    }));
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    try {
      await setReaction(moment.id, nextReacted ? 'iyi_geldi' : null);
    } catch (err) {
      console.error('Tepki kaydedilemedi', err);
    }
  };

  const handleAddComment = async () => {
    const body = newComment.trim();
    if (!body) return;
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    try {
      const id = await addComment(moment.id, body);
      setComments((prev) => [...prev, { id, authorName: 'sen', body, createdAt: new Date().toISOString(), parentId: null }]);
      setNewComment('');
      setEngagement((prev) => ({ ...prev, comments: prev.comments + 1 }));
    } catch (err) {
      console.error('Yorum eklenemedi', err);
    }
  };

  const authorInit = moment.authorName.slice(0, 1).toUpperCase();

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={modalStyles.container}>
        <View style={modalStyles.header}>
          <View style={modalStyles.authorInfo}>
            <LinearGradient colors={colors(moment.atmosphere)} style={modalStyles.avatar}>
              <Text style={modalStyles.avatarText}>{authorInit}</Text>
            </LinearGradient>
            <View>
              <Text style={modalStyles.authorName}>{moment.authorName}</Text>
              <Text style={modalStyles.timeAgo}>{formatRelativeTime(moment.createdAt)}</Text>
            </View>
          </View>
          <Pressable onPress={onClose} style={modalStyles.closeButton}>
            <Text style={modalStyles.closeButtonText}>kapat</Text>
          </Pressable>
        </View>

        <ScrollView style={modalStyles.scrollView} showsVerticalScrollIndicator={false} contentContainerStyle={modalStyles.scrollContent}>
          {moment.mediaUri ? (
            <ImageBackground source={{ uri: moment.mediaUri }} style={modalStyles.mediaBanner} imageStyle={modalStyles.mediaBannerImage} />
          ) : (
            <LinearGradient colors={colors(moment.atmosphere)} style={modalStyles.gradientBanner}>
              <Text style={modalStyles.gradientSymbol}>m</Text>
            </LinearGradient>
          )}

          <View style={modalStyles.metaContainer}>
            <Text style={modalStyles.momentTitle}>{moment.title}</Text>
            <Text style={modalStyles.momentCaption}>{moment.caption}</Text>

            <View style={modalStyles.detailsRow}>
              {moment.location && (
                <View style={modalStyles.tag}>
                  <Text style={modalStyles.tagText}>📍 {moment.location}</Text>
                </View>
              )}
              {moment.music && (
                <View style={modalStyles.tag}>
                  <Text style={modalStyles.tagText} numberOfLines={1}>🎵 {moment.music}</Text>
                </View>
              )}
            </View>

            <View style={modalStyles.divider} />

            <View style={modalStyles.actionRow}>
              <Pressable onPress={handleToggleReaction} style={[modalStyles.actionButton, reacted && modalStyles.actionButtonReacted]}>
                <Text style={[modalStyles.actionButtonText, reacted && modalStyles.actionButtonTextReacted]}>
                  {reacted ? '✦ iyi geldi' : '✧ iyi gelebilir'}
                </Text>
                <Text style={modalStyles.actionCount}>{engagement.reactions} beğeni</Text>
              </Pressable>

              <View style={modalStyles.actionButton}>
                <Text style={modalStyles.actionButtonText}>💬 sohbet</Text>
                <Text style={modalStyles.actionCount}>{engagement.comments} yorum</Text>
              </View>
            </View>

            <View style={modalStyles.divider} />

            <Text style={modalStyles.commentsSectionTitle}>bırakılan izler</Text>

            {loading ? (
              <ActivityIndicator size="small" color="#8E718E" style={{ marginVertical: 20 }} />
            ) : comments.length ? (
              <View style={modalStyles.commentsList}>
                {comments.map((item) => (
                  <View key={item.id} style={modalStyles.commentItem}>
                    <View style={modalStyles.commentAvatar}>
                      <Text style={modalStyles.commentAvatarText}>
                        {item.authorName.slice(0, 1).toUpperCase()}
                      </Text>
                    </View>
                    <View style={modalStyles.commentContent}>
                      <View style={modalStyles.commentHeader}>
                        <Text style={modalStyles.commentAuthor}>{item.authorName}</Text>
                        <Text style={modalStyles.commentTime}>
                          {item.authorName === 'sen' ? 'şimdi' : 'yakınlarda'}
                        </Text>
                      </View>
                      <Text style={modalStyles.commentBody}>{item.body}</Text>
                    </View>
                  </View>
                ))}
              </View>
            ) : (
              <Text style={modalStyles.noComments}>Henüz iz bırakılmamış. İlk yorumu sen yaz.</Text>
            )}
          </View>
        </ScrollView>

        <View style={modalStyles.inputContainer}>
          <TextInput
            placeholder="bu ana bir iz bırak..."
            placeholderTextColor="#9B93A1"
            value={newComment}
            onChangeText={setNewComment}
            style={modalStyles.textInput}
            onSubmitEditing={handleAddComment}
          />
          <Pressable onPress={handleAddComment} style={[modalStyles.sendButton, !newComment.trim() && modalStyles.sendButtonDisabled]}>
            <Text style={modalStyles.sendButtonText}>Gönder</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const modalStyles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFBF8' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 16, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: '#F3EEEE' },
  authorInfo: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: 'white', fontWeight: '800', fontSize: 14 },
  authorName: { color: '#2B273B', fontSize: 13, fontWeight: '800' },
  timeAgo: { color: '#837B88', fontSize: 10, marginTop: 1 },
  closeButton: { paddingVertical: 6, paddingHorizontal: 12, borderRadius: 12, backgroundColor: '#F3EEEE' },
  closeButtonText: { color: '#5C4E60', fontSize: 11, fontWeight: '800' },
  scrollView: { flex: 1 },
  scrollContent: { paddingBottom: 30 },
  mediaBanner: { width: '100%', height: 260, justifyContent: 'flex-end' },
  mediaBannerImage: { resizeMode: 'cover' },
  gradientBanner: { width: '100%', height: 200, padding: 20, justifyContent: 'flex-end', alignItems: 'flex-start' },
  gradientSymbol: { color: 'rgba(255,255,255,.8)', fontSize: 32, fontWeight: '800' },
  metaContainer: { paddingHorizontal: 20, paddingTop: 20 },
  momentTitle: { color: '#2B273B', fontSize: 24, fontWeight: '800', letterSpacing: -0.8 },
  momentCaption: { color: '#5C5261', fontSize: 14, lineHeight: 20, marginTop: 8 },
  detailsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 16 },
  tag: { paddingVertical: 5, paddingHorizontal: 10, borderRadius: 12, backgroundColor: '#F3EEEE' },
  tagText: { color: '#5C4E60', fontSize: 11, fontWeight: '600' },
  divider: { height: 1, backgroundColor: '#F3EEEE', marginVertical: 18 },
  actionRow: { flexDirection: 'row', gap: 16 },
  actionButton: { flex: 1, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 14, backgroundColor: 'rgba(243,238,243,0.7)', alignItems: 'center', justifyContent: 'center' },
  actionButtonReacted: { backgroundColor: '#E8DDE6' },
  actionButtonText: { color: '#574F5C', fontSize: 12, fontWeight: '800' },
  actionButtonTextReacted: { color: '#9E6A82' },
  actionCount: { color: '#837B88', fontSize: 9, marginTop: 2 },
  commentsSectionTitle: { color: '#2B273B', fontSize: 14, fontWeight: '800', marginBottom: 12 },
  commentsList: { gap: 14 },
  commentItem: { flexDirection: 'row', gap: 10 },
  commentAvatar: { width: 28, height: 28, borderRadius: 10, backgroundColor: '#D7C0D1', alignItems: 'center', justifyContent: 'center' },
  commentAvatarText: { color: '#604E62', fontSize: 10, fontWeight: '800' },
  commentContent: { flex: 1 },
  commentHeader: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  commentAuthor: { color: '#4B4353', fontSize: 11, fontWeight: '800' },
  commentTime: { color: '#9B929D', fontSize: 8 },
  commentBody: { color: '#655D69', fontSize: 11, lineHeight: 15, marginTop: 2 },
  noComments: { color: '#9B929D', fontSize: 12, fontStyle: 'italic', marginVertical: 10 },
  inputContainer: { flexDirection: 'row', padding: 12, borderTopWidth: 1, borderTopColor: '#F3EEEE', backgroundColor: '#FFFBF8', gap: 8, alignItems: 'center' },
  textInput: { flex: 1, height: 40, backgroundColor: '#F3EEEE', borderRadius: 12, paddingHorizontal: 12, fontSize: 12, color: '#2B273B' },
  sendButton: { paddingVertical: 10, paddingHorizontal: 16, backgroundColor: '#41374F', borderRadius: 12 },
  sendButtonDisabled: { backgroundColor: '#B6AEBA' },
  sendButtonText: { color: 'white', fontSize: 12, fontWeight: '800' },
});

const styles = StyleSheet.create({
  content: { paddingBottom: 28 }, heading: { paddingHorizontal: 24, paddingTop: 24, paddingBottom: 16 }, eyebrow: { color: '#A06C71', letterSpacing: 1.2, fontWeight: '800', fontSize: 9 }, title: { color: '#2B273B', fontSize: 34, lineHeight: 36, letterSpacing: -1.5, fontWeight: '800', marginTop: 6 }, subtitle: { color: '#837B88', fontSize: 13, marginTop: 9 },
  filterSection: { paddingBottom: 18 },
  filterRow: { flexDirection: 'row', alignItems: 'center', paddingRight: 20 },
  filterContainer: { paddingLeft: 24, paddingRight: 12, gap: 8 },
  filterChip: { paddingVertical: 7, paddingHorizontal: 14, borderRadius: 20, backgroundColor: 'rgba(243,238,243,0.8)' },
  filterChipActive: { backgroundColor: '#41374F' },
  filterChipText: { fontSize: 12, fontWeight: '600', color: '#5C4E60' },
  filterChipTextActive: { color: '#FFFFFF', fontWeight: '800' },
  formatSelector: { paddingVertical: 7, paddingHorizontal: 12, borderRadius: 20, backgroundColor: 'rgba(243,238,243,0.9)', borderWidth: 1, borderColor: '#E5DCE5' },
  formatSelectorActive: { backgroundColor: '#8E718E', borderColor: '#8E718E' },
  formatSelectorText: { fontSize: 12, fontWeight: '600', color: '#5C4E60' },
  formatSelectorTextActive: { color: '#FFFFFF', fontWeight: '800' },
  dropdownMenu: { marginHorizontal: 24, marginTop: 8, paddingVertical: 6, paddingHorizontal: 8, backgroundColor: '#FFFFFF', borderRadius: 16, borderWidth: 1, borderColor: '#F0E6F0', shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 8, elevation: 3 },
  dropdownItem: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 10, paddingHorizontal: 12, borderRadius: 10 },
  dropdownItemActive: { backgroundColor: '#F7EFF5' },
  dropdownItemText: { fontSize: 13, fontWeight: '600', color: '#5C4E60' },
  dropdownItemTextActive: { color: '#8E718E', fontWeight: '800' },
  checkmark: { color: '#8E718E', fontWeight: '800', fontSize: 13 },
  grid: { paddingHorizontal: 20, flexDirection: 'row', alignItems: 'flex-start', flexWrap: 'wrap', columnGap: 12 }, tile: { width: '48.1%', marginBottom: 22 }, media: { width: '100%', height: 154, borderRadius: 20, overflow: 'hidden', backgroundColor: '#E6DFE5' }, mediaTall: { height: 224 }, image: { borderRadius: 20 }, gradient: { padding: 14, justifyContent: 'flex-end' }, placeholderMark: { color: 'rgba(255,255,255,.8)', fontSize: 29, fontWeight: '800', letterSpacing: -2 }, tileByline: { flexDirection: 'row', alignItems: 'center', marginTop: 9 }, miniAvatar: { height: 17, width: 17, borderRadius: 9, backgroundColor: '#D8B7C8', alignItems: 'center', justifyContent: 'center' }, miniAvatarText: { color: '#5C4E60', fontSize: 8, fontWeight: '800' }, author: { color: '#574F5C', fontSize: 9, fontWeight: '800', marginLeft: 5 }, dot: { color: '#A9A0AC', fontSize: 10, marginHorizontal: 3 }, time: { color: '#A9A0AC', fontSize: 9 }, tileTitle: { color: '#403947', fontSize: 13, fontWeight: '800', letterSpacing: -.3, marginTop: 7 }, tileCaption: { color: '#837A87', fontSize: 10, lineHeight: 14, marginTop: 4 },
  empty: { margin: 20, padding: 24, borderRadius: 23, backgroundColor: 'rgba(255,255,255,.65)' }, emptyTitle: { color: '#554C5C', fontSize: 14, fontWeight: '800' }, emptyCopy: { color: '#928793', fontSize: 11, lineHeight: 16, marginTop: 6 },
});
