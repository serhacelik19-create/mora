import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, Pressable, ImageBackground } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { atmosphereColors } from '../../components/StoryViewer';
import { getReaction, getMomentEngagement, setReaction } from '../../services/api/moments';
import type { LocalMoment } from '../../services/api/types';
import { useAudioPlayer } from 'expo-audio';

export function MomentCard({ moment, onComment, engagementVersion, onMorePress, metricFreeMode }: { moment: LocalMoment; onComment: () => void; engagementVersion: number; onMorePress: () => void; metricFreeMode?: boolean }) {
  const avatar = moment.authorName.slice(0, 1).toLocaleUpperCase('tr');
  const meta = moment.expiresAt ? 'az önce' : 'bir süre önce';
  const [reacted, setReacted] = useState(false);
  const [engagement, setEngagement] = useState({ reactions: 0, comments: 0 });

  useEffect(() => {
    getReaction(moment.id).then((reaction) => setReacted(Boolean(reaction)));
    getMomentEngagement(moment.id).then(setEngagement);
  }, [moment.id, engagementVersion]);

  const toggleReaction = async () => {
    const next = !reacted;
    setReacted(next);
    setEngagement((value) => ({ ...value, reactions: Math.max(0, value.reactions + (next ? 1 : -1)) }));
    await setReaction(moment.id, next ? 'iyi_geldi' : null);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const player = useAudioPlayer(moment.musicUri || null);
  const isPlaying = player?.playing ?? false;

  const togglePlayback = () => {
    if (!player) return;
    if (isPlaying) {
      player.pause();
    } else {
      player.seekTo(moment.musicStart || 0);
      player.play();
      setTimeout(() => {
        player.pause();
      }, 15000);
    }
  };

  return (
    <View style={styles.feedPost}>
      <View style={styles.feedPostHead}>
        <LinearGradient colors={atmosphereColors(moment.atmosphere)} style={styles.feedPostAvatar}>
          <Text style={styles.feedPostAvatarText}>{avatar}</Text>
        </LinearGradient>
        <View style={styles.feedPostByline}>
          <Text style={styles.feedPostAuthor}>{moment.authorName}</Text>
          <Text style={styles.feedPostMeta}>{meta}</Text>
        </View>
        <Pressable onPress={onMorePress} style={{ padding: 4 }}>
          <Text style={styles.feedPostMore}>···</Text>
        </Pressable>
      </View>
      {moment.mediaUri ? (
        <ImageBackground source={{ uri: moment.mediaUri }} imageStyle={{ borderRadius: 21 }} style={styles.feedPostImage} />
      ) : (
        <LinearGradient colors={atmosphereColors(moment.atmosphere)} style={styles.feedPostGradient}>
          <Text style={styles.feedPostGradientTitle}>{moment.title}</Text>
          <Text style={styles.feedPostGradientCopy}>{moment.caption}</Text>
        </LinearGradient>
      )}
      <View style={styles.feedPostBody}>
        <View style={styles.feedPostCaptionLine}>
          <View style={styles.feedPostMarker} />
          <View style={styles.feedPostCopy}>
            <Text style={styles.feedPostTitle}>{moment.title}</Text>
            {moment.caption !== moment.title ? <Text style={styles.feedPostCaption}>{moment.caption}</Text> : null}
          </View>
        </View>
        <View style={styles.feedPostActions}>
          <Pressable onPress={toggleReaction}>
            <Text style={[styles.feedPostActionAccent, reacted && styles.feedPostActionReacted]}>✦ iyi geldi</Text>
            <Text style={styles.feedPostMeta}>{metricFreeMode ? 'beğeniler' : `${engagement.reactions} beğeni`}</Text>
          </Pressable>
          <Pressable onPress={onComment}>
            <Text style={styles.feedPostAction}>yorum yap</Text>
            <Text style={styles.feedPostMeta}>{metricFreeMode ? 'yorumlar' : `${engagement.comments} yorum`}</Text>
          </Pressable>
          {moment.musicUri ? (
             <Pressable onPress={togglePlayback} style={{ marginLeft: 'auto' }}>
                <Text style={styles.feedPostMusic}>
                  {isPlaying ? '⏸' : '▶'} {moment.music}
                </Text>
             </Pressable>
          ) : (
             <Text style={styles.feedPostMusic}>♫ {moment.music}</Text>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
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
  feedPostGradientTitle: { color: '#FFF', fontSize: 22, fontWeight: '800', letterSpacing: '-0.8' as any },
  feedPostGradientCopy: { color: 'rgba(255,255,255,.84)', fontSize: 12, lineHeight: 17, marginTop: 6 },
  feedPostBody: { paddingTop: 12 },
  feedPostCaptionLine: { flexDirection: 'row', alignItems: 'flex-start' },
  feedPostMarker: { height: 24, width: 3, borderRadius: 3, backgroundColor: '#D7A2B3', marginRight: 8, marginTop: 2 },
  feedPostCopy: { flex: 1 },
  feedPostTitle: { color: '#413948', fontSize: 13.5, fontWeight: '800', letterSpacing: '-0.25' as any },
  feedPostCaption: { color: '#716976', fontSize: 12, lineHeight: 18, marginTop: 3 },
  feedPostActions: { marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: 'rgba(0,0,0,0.06)', flexDirection: 'row', alignItems: 'center', gap: 16 },
  feedPostAction: { color: '#776D7B', fontSize: 10, fontWeight: '700' },
  feedPostActionAccent: { color: '#9E6A82', fontSize: 10, fontWeight: '800' },
  feedPostActionReacted: { color: '#6F4973' },
  feedPostMusic: { marginLeft: 'auto', color: '#918895', fontSize: 10 },
});
