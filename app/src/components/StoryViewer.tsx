import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useEffect, useRef, useState } from 'react';
import {
  Animated,
  ImageBackground,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
  Dimensions,
  ScrollView,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useAudioPlayer } from 'expo-audio';
import type { LocalMoment } from '../services/api/types';
import { useSession } from '../modules/auth/useSession';

export function atmosphereColors(atmosphere: string): readonly [string, string] {
  if (atmosphere === 'gece') return ['#3C426F', '#8C70A8'];
  if (atmosphere === 'parlak') return ['#E18D85', '#F2BC76'];
  if (atmosphere === 'yavaş') return ['#5E93A5', '#87BCC2'];
  return ['#A67D9F', '#D7A1A5'];
}

function remainingLabel(expiresAt: string) {
  if (!expiresAt) return '';
  const time = new Date(expiresAt).getTime();
  if (isNaN(time)) return '';
  const hours = Math.max(1, Math.ceil((time - Date.now()) / (60 * 60 * 1000)));
  return hours + ' SAAT KALDI';
}

interface StoryViewerProps {
  story: LocalMoment | null;
  stories: LocalMoment[];
  onSelectStory: (story: LocalMoment | null) => void;
  onClose: () => void;
}

export function StoryViewer({ story, stories, onSelectStory, onClose }: StoryViewerProps) {
  const { session } = useSession();
  const insets = useSafeAreaInsets();
  const progress = useRef(new Animated.Value(0)).current;
  const animRef = useRef<Animated.CompositeAnimation | null>(null);
  const onCloseRef = useRef(onClose);
  const progressVal = useRef(0);
  const isPaused = useRef(false);
  const isClosing = useRef(false);

  const touchStartX = useRef(0);
  const touchStartY = useRef(0);
  const touchStartTime = useRef(0);
  const { width: SCREEN_WIDTH } = Dimensions.get('window');

  const scrollViewRef = useRef<any>(null);
  const scrollX = useRef(new Animated.Value(0)).current;
  const [initialScrolled, setInitialScrolled] = useState(false);
  const [viewers, setViewers] = useState<any[]>([]);
  const [viewersOpen, setViewersOpen] = useState(false);
  const player = useAudioPlayer(story?.musicUri || null);

  useEffect(() => {
    const storyId = story?.id;
    if (storyId && story?.authorProfileId === session?.user.id) {
      import('../services/api/moments').then(({ getMockStoryViewers }) => {
        getMockStoryViewers(storyId).then(setViewers);
      });
    } else {
      setViewers([]);
    }
  }, [story, session?.user.id]);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const id = progress.addListener(({ value }) => {
      progressVal.current = value;
    });
    return () => progress.removeListener(id);
  }, [progress]);

  useEffect(() => {
    if (!story) {
      setInitialScrolled(false);
      isClosing.current = false;
    }
  }, [story]);

  const currentIndex = story ? stories.findIndex(s => s.id === story.id) : -1;

  const handleClose = () => {
    isClosing.current = true;
    onClose();
  };

  const handleScrollEnd = (e: any) => {
    if (isClosing.current) return;
    const offsetX = e.nativeEvent.contentOffset.x;
    const index = Math.round(offsetX / SCREEN_WIDTH);
    if (index >= 0 && index < stories.length && index !== currentIndex) {
      onSelectStory(stories[index]);
    }
  };

  const handleLayout = () => {
    if (story && scrollViewRef.current && !initialScrolled) {
      const index = stories.findIndex(s => s.id === story.id);
      if (index >= 0) {
        scrollViewRef.current.scrollTo({ x: index * SCREEN_WIDTH, animated: false });
        setInitialScrolled(true);
      }
    }
  };

  const handleNext = () => {
    if (currentIndex < stories.length - 1) {
      scrollViewRef.current?.scrollTo({ x: (currentIndex + 1) * SCREEN_WIDTH, animated: true });
    } else {
      handleClose();
    }
  };

  const handlePrev = () => {
    if (currentIndex > 0) {
      scrollViewRef.current?.scrollTo({ x: (currentIndex - 1) * SCREEN_WIDTH, animated: true });
    } else {
      progress.setValue(0);
      progressVal.current = 0;
      handlePressOut();
    }
  };

  const handlePressIn = () => {
    isPaused.current = true;
    if (player) {
      try { player.pause(); } catch(e) {}
    }
    if (animRef.current) {
      animRef.current.stop();
      animRef.current = null;
    }
  };

  const handlePressOut = () => {
    if (!isPaused.current || !story) return;
    isPaused.current = false;
    if (player && story.musicUri) {
      try { player.play(); } catch(e) {}
    }

    const remainingFraction = 1 - progressVal.current;
    const remainingDuration = 10000 * remainingFraction;

    animRef.current = Animated.timing(progress, {
      toValue: 1,
      duration: remainingDuration,
      useNativeDriver: false,
    });

    animRef.current.start(({ finished }) => {
      if (finished) {
        handleNext();
      }
    });
  };

  useEffect(() => {
    if (!story) return;

    if (story.musicUri && player) {
      try {
        player.seekTo(story.musicStart || 0);
        player.play();
      } catch (e) {}
    }

    progress.setValue(0);
    progressVal.current = 0;
    isPaused.current = false;
    
    animRef.current = Animated.timing(progress, {
      toValue: 1,
      duration: 10000,
      useNativeDriver: false,
    });
    
    animRef.current.start(({ finished }) => {
      if (finished) {
        handleNext();
      }
    });

    return () => {
      if (animRef.current) {
        animRef.current.stop();
      }
      if (player) {
        try { player.pause(); } catch(e) {}
      }
    };
  }, [story?.id, story?.musicUri, story?.musicStart, player, progress]);

  if (!story) return null;

  const handleTouchStart = (e: any) => {
    touchStartX.current = e.nativeEvent.pageX;
    touchStartY.current = e.nativeEvent.pageY;
    touchStartTime.current = Date.now();
    handlePressIn();
  };

  const handleTouchEnd = (e: any) => {
    const endX = e.nativeEvent.pageX;
    const endY = e.nativeEvent.pageY;
    const diffX = endX - touchStartX.current;
    const diffY = endY - touchStartY.current;
    const duration = Date.now() - touchStartTime.current;

    // Swipe down to close
    if (diffY > 80 && Math.abs(diffY) > Math.abs(diffX)) {
      handleClose();
      return;
    }

    if (diffX > 60) {
      handlePrev();
    } else if (diffX < -60) {
      handleNext();
    } else {
      if (duration < 300) {
        if (endX < SCREEN_WIDTH * 0.3) {
          handlePrev();
        } else {
          handleNext();
        }
      } else {
        handlePressOut();
      }
    }
  };

  return (
    <Modal
      visible={story !== null}
      transparent={true}
      animationType="fade"
      onRequestClose={handleClose}
    >
      <View style={styles.storyModalBack}>
        <Pressable style={StyleSheet.absoluteFill} onPress={handleClose} />
        <Animated.ScrollView
          ref={scrollViewRef}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          scrollEventThrottle={16}
          onScroll={Animated.event(
            [{ nativeEvent: { contentOffset: { x: scrollX } } }],
            { useNativeDriver: true }
          )}
          onMomentumScrollEnd={handleScrollEnd}
          onLayout={handleLayout}
          style={StyleSheet.absoluteFill}
          contentContainerStyle={{ alignItems: 'center' }}
        >
          {stories.map((item, i) => {
            const isItemActive = currentIndex === i;

            const scale = scrollX.interpolate({
              inputRange: [
                (i - 1) * SCREEN_WIDTH,
                i * SCREEN_WIDTH,
                (i + 1) * SCREEN_WIDTH
              ],
              outputRange: [1.0, 1.0, 0.90],
              extrapolate: 'clamp',
            });

            const translateX = scrollX.interpolate({
              inputRange: [
                (i - 1) * SCREEN_WIDTH,
                i * SCREEN_WIDTH,
                (i + 1) * SCREEN_WIDTH
              ],
              outputRange: [0, 0, SCREEN_WIDTH * 0.2],
              extrapolate: 'clamp',
            });

            const overlayOpacity = scrollX.interpolate({
              inputRange: [
                (i - 1) * SCREEN_WIDTH,
                i * SCREEN_WIDTH,
                (i + 1) * SCREEN_WIDTH
              ],
              outputRange: [0, 0, 0.55],
              extrapolate: 'clamp',
            });

            const itemAuthorName = item.authorName || 'Anonim';
            const itemAvatarLetter = itemAuthorName ? itemAuthorName.slice(0, 1).toLocaleUpperCase('tr') : '?';
            const itemAtmosphere = item.atmosphere || 'varsayılan';
            const itemTitle = item.title || 'Başlıksız';
            const itemCaption = item.caption || '';
            const itemTimeLabel = item.expiresAt ? remainingLabel(item.expiresAt) : '';

            const progressWidth = progress.interpolate({
              inputRange: [0, 1],
              outputRange: ['0%', '100%'],
            });

            const cleanTitle = itemTitle.replace('…', '').trim();
            const isDuplicate = !itemCaption || itemCaption === itemTitle || itemCaption.startsWith(cleanTitle);

            const itemContent = (
              <>
                <View>
                  <View style={styles.storyProgress}>
                    <Animated.View
                      style={[
                        styles.storyProgressFill,
                        {
                          width: isItemActive ? progressWidth : '0%',
                        }
                      ]}
                    />
                  </View>
                  <View style={styles.storyModalTop}>
                    <View style={styles.storyMiniAvatar}>
                      <Text style={styles.storyMiniAvatarText}>{itemAvatarLetter}</Text>
                    </View>
                    <Text style={styles.storyModalName}>{itemAuthorName}</Text>
                    <Text style={styles.storyModalTime}>{itemTimeLabel}</Text>
                    {item.authorProfileId === session?.user.id && (
                      <Pressable 
                        onPress={() => {
                          import('react-native').then(({ Alert }) => {
                            Alert.alert('Anı Sil', 'Bu anı silmek istediğine emin misin?', [
                              { text: 'İptal', style: 'cancel' },
                              { text: 'Sil', style: 'destructive', onPress: async () => {
                                const { deleteMoment } = await import('../services/api/moments');
                                await deleteMoment(item.id);
                                handleClose();
                                import('react-native').then(({ DeviceEventEmitter }) => {
                                  DeviceEventEmitter.emit('refreshFeed');
                                });
                              }}
                            ]);
                          });
                        }} 
                        style={{ padding: 4, paddingHorizontal: 10, backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: 10, marginRight: 8 }}
                      >
                        <Text style={{ color: '#fff', fontSize: 13, fontWeight: '700' }}>sil</Text>
                      </Pressable>
                    )}
                    <Pressable onPress={handleClose} style={{ padding: 4 }}>
                      <Text style={styles.storyModalClose}>×</Text>
                    </Pressable>
                  </View>
                </View>

                <View style={styles.storyModalCopy}>
                  {isDuplicate ? (
                    <Text style={styles.storyModalTitle}>{itemCaption || itemTitle}</Text>
                  ) : (
                    <>
                      <Text style={styles.storyModalTitle}>{itemTitle}</Text>
                      <Text style={styles.storyModalCaption}>{itemCaption}</Text>
                    </>
                  )}
                  
                  {(item.music || item.location) ? (
                    <View style={styles.storyModalChips}>
                      {item.music ? (
                        <View style={styles.storyChip}>
                          <Text style={styles.storyChipText}>♫ {item.music}</Text>
                        </View>
                      ) : null}
                      {item.location ? (
                        <View style={styles.storyChip}>
                          <Text style={styles.storyChipText}>◌ {item.location}</Text>
                        </View>
                      ) : null}
                    </View>
                  ) : null}
                  
                  {item.authorName === 'sen' && (
                    <Pressable 
                      onPress={() => {
                        setViewersOpen(true);
                        isPaused.current = true;
                        animRef.current?.stop();
                      }}
                      style={{ marginTop: 14, alignSelf: 'flex-start', paddingVertical: 6, paddingHorizontal: 12, backgroundColor: 'rgba(0,0,0,0.5)', borderRadius: 20, borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)' }}
                    >
                      <Text style={{ color: 'white', fontSize: 13, fontWeight: '700' }}>👁️ {viewers.length}</Text>
                    </Pressable>
                  )}
                </View>
              </>
            );

            return (
              <View
                key={item.id || String(i)}
                style={{ width: SCREEN_WIDTH, height: '100%', justifyContent: 'center', alignItems: 'center' }}
              >
                {item.mediaUri ? (
                  <Pressable
                    onTouchStart={handleTouchStart}
                    onTouchEnd={handleTouchEnd}
                    style={[
                      styles.storyModalCard,
                      {
                        width: SCREEN_WIDTH - 24,
                        marginTop: insets.top + 8,
                        marginBottom: Math.max(20, insets.bottom + 8),
                        marginHorizontal: 12,
                        borderRadius: 24,
                        overflow: 'hidden',
                        paddingTop: 0,
                        paddingHorizontal: 0,
                        paddingBottom: 0,
                      }
                    ]}
                  >
                    <Animated.View
                      style={[
                        {
                          flex: 1,
                          paddingHorizontal: 20,
                          paddingTop: 20,
                          paddingBottom: 40,
                          justifyContent: 'space-between',
                          opacity: isItemActive ? 1 : 0.85,
                          transform: [{ scale }, { translateX }],
                        }
                      ]}
                    >
                      <ImageBackground
                        source={{ uri: item.mediaUri }}
                        style={StyleSheet.absoluteFill}
                      />
                      <LinearGradient
                        colors={['rgba(0,0,0,0.3)', 'rgba(0,0,0,0.75)']}
                        style={StyleSheet.absoluteFill}
                      />
                      <Animated.View
                        style={[
                          StyleSheet.absoluteFill,
                          { backgroundColor: 'black', opacity: overlayOpacity }
                        ]}
                      />
                      {itemContent}
                    </Animated.View>
                  </Pressable>
                ) : (
                  <Pressable
                    onTouchStart={handleTouchStart}
                    onTouchEnd={handleTouchEnd}
                    style={[
                      styles.storyModalCard,
                      {
                        width: SCREEN_WIDTH - 24,
                        marginTop: insets.top + 8,
                        marginBottom: Math.max(20, insets.bottom + 8),
                        marginHorizontal: 12,
                        borderRadius: 24,
                        overflow: 'hidden',
                        paddingTop: 0,
                        paddingHorizontal: 0,
                        paddingBottom: 0,
                      }
                    ]}
                  >
                    <Animated.View
                      style={[
                        {
                          flex: 1,
                          paddingHorizontal: 20,
                          paddingTop: 20,
                          paddingBottom: 40,
                          justifyContent: 'space-between',
                          transform: [{ scale }, { translateX }],
                        }
                      ]}
                    >
                      <LinearGradient
                        colors={atmosphereColors(itemAtmosphere)}
                        style={StyleSheet.absoluteFill}
                      />
                      <Animated.View
                        style={[
                          StyleSheet.absoluteFill,
                          { backgroundColor: 'black', opacity: overlayOpacity }
                        ]}
                      />
                      {itemContent}
                    </Animated.View>
                  </Pressable>
                )}
              </View>
            );
          })}
        </Animated.ScrollView>
      </View>
      <Modal visible={viewersOpen} transparent animationType="slide" onRequestClose={() => { setViewersOpen(false); handlePressOut(); }}>
        <View style={styles.viewersModalOverlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => { setViewersOpen(false); handlePressOut(); }} />
          <View style={styles.viewersModalContent}>
            <View style={styles.viewersModalHeader}>
              <Text style={styles.viewersModalTitle}>Görüntüleyenler</Text>
              <Pressable onPress={() => { setViewersOpen(false); handlePressOut(); }} style={{ padding: 4 }}>
                <Text style={styles.viewersModalClose}>×</Text>
              </Pressable>
            </View>
            <ScrollView>
              {viewers.map((v, idx) => (
                <View key={idx} style={styles.viewerRow}>
                  <View style={[styles.viewerAvatar, { backgroundColor: v.color }]}>
                    <Text style={styles.viewerAvatarText}>{v.initial}</Text>
                  </View>
                  <View style={styles.viewerInfo}>
                    <Text style={styles.viewerName}>{v.name}</Text>
                    <Text style={styles.viewerTime}>{v.time}</Text>
                  </View>
                </View>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </Modal>
  );
}

const styles = StyleSheet.create({
  storyModalBack: { flex: 1, backgroundColor: '#000' },
  storyModalCard: { flex: 1, paddingHorizontal: 20, paddingTop: 75, paddingBottom: 40, justifyContent: 'space-between' },
  storyProgress: { height: 3, borderRadius: 3, backgroundColor: 'rgba(255,255,255,.30)' },
  storyProgressFill: { height: 3, borderRadius: 3, width: '38%', backgroundColor: 'white' },
  storyModalTop: { flexDirection: 'row', alignItems: 'center', marginTop: 15 },
  storyMiniAvatar: { height: 34, width: 34, borderRadius: 12, backgroundColor: 'rgba(255,255,255,.24)', borderWidth: 1, borderColor: 'rgba(255,255,255,.65)', alignItems: 'center', justifyContent: 'center' },
  storyMiniAvatarText: { color: 'white', fontWeight: '800' },
  storyModalName: { color: 'white', fontSize: 12, fontWeight: '800', marginLeft: 8 },
  storyModalTime: { color: 'rgba(255,255,255,.73)', fontSize: 10, marginLeft: 6, flex: 1 },
  storyModalClose: { color: 'white', fontSize: 29, fontWeight: '300' },
  storyModalCopy: { marginBottom: 30 },
  storyModalTitle: { color: 'white', fontSize: 25, lineHeight: 30, letterSpacing: -0.5, fontWeight: '800', marginTop: 7 },
  storyModalCaption: { color: 'rgba(255,255,255,.82)', fontSize: 13.5, lineHeight: 20, marginTop: 8 },
  storyModalChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  storyChip: { backgroundColor: 'rgba(255, 255, 255, 0.15)', paddingVertical: 5, paddingHorizontal: 10, borderRadius: 12, borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.25)', flexDirection: 'row', alignItems: 'center' },
  storyChipText: { color: '#FFF', fontSize: 10.5, fontWeight: '700', letterSpacing: 0.2 },
  viewersModalOverlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'transparent' },
  viewersModalContent: { backgroundColor: '#1C1C1E', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, maxHeight: '60%' },
  viewersModalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  viewersModalTitle: { color: 'white', fontSize: 18, fontWeight: '700' },
  viewersModalClose: { color: 'rgba(255,255,255,0.5)', fontSize: 24, fontWeight: '300' },
  viewerRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  viewerAvatar: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  viewerAvatarText: { color: 'white', fontSize: 18, fontWeight: '800' },
  viewerInfo: { flex: 1 },
  viewerName: { color: 'white', fontSize: 15, fontWeight: '600', marginBottom: 2 },
  viewerTime: { color: 'rgba(255,255,255,0.6)', fontSize: 13 },
});
