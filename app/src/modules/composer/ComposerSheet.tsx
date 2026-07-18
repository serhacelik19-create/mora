import * as Haptics from 'expo-haptics';
import * as FileSystem from 'expo-file-system/legacy';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import * as DocumentPicker from 'expo-document-picker';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { useEffect, useMemo, useState, useRef } from 'react';
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View, Dimensions } from 'react-native';
import { cancelComposerDraft, getComposerDraft, saveComposerDraft, listHevras, uploadImage } from '../../services/api';
import type { MomentDraft, LocalHevra } from '../../services/api';

type ComposerTool = 'görüntü' | 'ses' | 'atmosfer';

interface DraftState {
  caption: string;
  mediaLabel: string;
  mediaUri: string;
  selectedTool: ComposerTool | null;
  atmosphere: string;
  lifetime: MomentDraft['lifetime'];
  locationScope: MomentDraft['locationScope'];
  trackIndex: number;
  selectedClusterId: string;
  musicUri: string;
  musicStart: number;
}

type Props = {
  onClose: () => void;
  onPublish: (draft: MomentDraft, type: 'moment' | 'post' | 'hevra_post', clusterId?: string) => Promise<void> | void;
  visible: boolean;
  mode?: 'moment' | 'post' | 'hevra_post';
  clusterId?: string;
};

const tools: Array<{ icon: string; label: ComposerTool }> = [
  { icon: '◫', label: 'görüntü' },
  { icon: '♫', label: 'ses' },
];
const atmospheres = ['sakin', 'parlak', 'gece', 'yavaş'];
const lifetimes: Array<{ label: string; value: MomentDraft['lifetime'] }> = [
  { label: 'bu gece', value: 'tonight' },
  { label: '24 saat', value: 'today' },
  { label: 'sakla', value: 'keep' },
];
const locations: Array<{ label: string; value: MomentDraft['locationScope'] }> = [
  { label: 'yakınlar', value: 'nearby' },
  { label: 'semt', value: 'district' },
  { label: 'gizli', value: 'hidden' },
];
const tracks = ['Golden hour · yaşamak', 'Gece açık · deniz', 'Sessiz rota · mora'];

export function ComposerSheet({ onClose, onPublish, visible, mode, clusterId }: Props) {
  const [caption, setCaption] = useState('');
  const [errorText, setErrorText] = useState('');
  const [mediaLabel, setMediaLabel] = useState('');
  const [mediaUri, setMediaUri] = useState('');
  const [selectedTool, setSelectedTool] = useState<ComposerTool | null>(null);
  const [atmosphere, setAtmosphere] = useState('sakin');
  const [lifetime, setLifetime] = useState<MomentDraft['lifetime']>('today');
  const [locationScope, setLocationScope] = useState<MomentDraft['locationScope']>('nearby');
  const [trackIndex, setTrackIndex] = useState(0);
  const [draftHydrated, setDraftHydrated] = useState(false);
  const [localMode, setLocalMode] = useState<'moment' | 'post' | 'hevra_post'>(mode || 'moment');
  const [hevras, setHevras] = useState<LocalHevra[]>([]);
  const [selectedClusterId, setSelectedClusterId] = useState<string>('');
  const [musicUri, setMusicUri] = useState<string>('');
  const [musicStart, setMusicStart] = useState<number>(0);
  const [musicDuration, setMusicDuration] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const player = useAudioPlayer(musicUri || null);
  const status = useAudioPlayerStatus(player);
  const playbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (playbackTimerRef.current) clearTimeout(playbackTimerRef.current);
    };
  }, []);

  const SCREEN_WIDTH = Dimensions.get('window').width;
  const TRIMMER_WIDTH = SCREEN_WIDTH - 44; 
  const PADDING = TRIMMER_WIDTH / 2;

  const effectiveDuration = musicDuration > 0 ? musicDuration : 60; // Fallback to 60s if not loaded yet
  const playFromStart = (startSec: number) => {
    if (player) {
      try {
        player.seekTo(startSec);
        player.play();
        setIsPlaying(true);
        if (playbackTimerRef.current) clearTimeout(playbackTimerRef.current);
        playbackTimerRef.current = setTimeout(() => {
          try {
            if (player) {
              player.pause();
              setIsPlaying(false);
            }
          } catch (e) {}
        }, 15000);
      } catch (e) {}
    }
  };

  const waveformBars = useMemo(() => {
    const totalBars = Math.max(20, Math.floor(effectiveDuration * 2));
    return Array.from({ length: totalBars }).map((_, i) => (
      <View
        key={i}
        style={[
          styles.waveformBar,
          { height: 15 + Math.abs(Math.sin(i * 0.4) * 20) + (i % 3 === 0 ? 10 : 0) }
        ]}
      />
    ));
  }, [effectiveDuration]);

  useEffect(() => {
    if (status.duration) {
      setMusicDuration(status.duration);
    }
  }, [status.duration]);

  const [drafts, setDrafts] = useState<Record<'moment' | 'post' | 'hevra_post', DraftState>>({
    moment: {
      caption: '',
      mediaLabel: '',
      mediaUri: '',
      selectedTool: null,
      atmosphere: 'sakin',
      lifetime: 'today',
      locationScope: 'nearby',
      trackIndex: 0,
        selectedClusterId: '',
        musicUri: '',
        musicStart: 0,
    },
    post: {
      caption: '',
      mediaLabel: '',
      mediaUri: '',
      selectedTool: null,
      atmosphere: 'sakin',
      lifetime: 'keep',
      locationScope: 'nearby',
      trackIndex: 0,
        selectedClusterId: '',
        musicUri: '',
        musicStart: 0,
    },
    hevra_post: {
      caption: '',
      mediaLabel: '',
      mediaUri: '',
      selectedTool: null,
      atmosphere: 'sakin',
      lifetime: 'keep',
      locationScope: 'nearby',
      trackIndex: 0,
        selectedClusterId: '',
        musicUri: '',
        musicStart: 0,
    },
  });

  const currentDraft = useMemo<MomentDraft>(() => ({
    caption,
    atmosphere,
    lifetime: localMode === 'moment' ? lifetime : 'keep',
    locationScope,
    mediaLabel: mediaLabel || undefined,
    mediaUri: mediaUri || undefined,
    music: musicUri ? 'Seçilen Ses' : tracks[trackIndex],
    musicUri: musicUri || undefined,
    musicStart,
    visibility: 'nearby',
  }), [atmosphere, caption, lifetime, locationScope, mediaLabel, mediaUri, trackIndex, localMode, musicUri, musicStart]);

  useEffect(() => {
    if (visible) {
      setLocalMode(mode || 'moment');
    }
  }, [visible, mode]);

  useEffect(() => {
    if (visible && localMode === 'hevra_post' && !clusterId) {
      listHevras().then((list) => {
        setHevras(list);
        if (list.length > 0 && !selectedClusterId) {
          // The API uses UUIDs. Keeping the display title here made a HEVRA
          // post fail validation as soon as it reached PostgreSQL.
          setSelectedClusterId(list[0].id);
        }
      }).catch((err) => console.error('Hevralar yüklenemedi', err));
    }
  }, [visible, localMode, clusterId]);

  useEffect(() => {
    if (!visible) return;
    let mounted = true;
    setDraftHydrated(false);
    getComposerDraft().then((saved) => {
      if (!mounted || !saved) return;

      const loadedMode = mode || 'moment';

      setDrafts((prev) => ({
        ...prev,
        [loadedMode]: {
          caption: saved.caption ?? '',
          atmosphere: saved.atmosphere ?? 'sakin',
          lifetime: saved.lifetime === 'keep' ? 'today' : saved.lifetime,
          locationScope: saved.locationScope,
          mediaLabel: saved.mediaLabel ?? '',
          mediaUri: saved.mediaUri ?? '',
          selectedTool: saved.mediaLabel ? 'görüntü' : (saved.music ? 'ses' : null),
          trackIndex: Math.max(0, tracks.indexOf(saved.music)),
          selectedClusterId: '',
          musicUri: saved.musicUri ?? '',
          musicStart: saved.musicStart ?? 0,
        }
      }));

      setCaption(saved.caption ?? '');
      setAtmosphere(saved.atmosphere ?? 'sakin');
      if (saved.lifetime === 'keep') {
        setLifetime('today');
      } else {
        setLifetime(saved.lifetime);
      }
      setLocationScope(saved.locationScope);
      setMediaLabel(saved.mediaLabel ?? '');
      setMediaUri(saved.mediaUri ?? '');
      const matchingTrack = tracks.indexOf(saved.music);
      setTrackIndex(matchingTrack >= 0 ? matchingTrack : 0);
      setMusicUri(saved.musicUri ?? '');
      setMusicStart(saved.musicStart ?? 0);
      setSelectedTool(saved.mediaLabel ? 'görüntü' : (saved.music ? 'ses' : null));
    }).catch((error) => console.error('Paylaşım taslağı yüklenemedi.', error)).finally(() => {
      if (mounted) setDraftHydrated(true);
    });
    return () => { mounted = false; };
  }, [visible]);

  useEffect(() => {
    if (!visible || !draftHydrated || !caption?.trim()) return;
    const timer = setTimeout(() => {
      saveComposerDraft(currentDraft).catch((error) => console.error('Paylaşım taslağı kaydedilemedi.', error));
    }, 500);
    return () => clearTimeout(timer);
  }, [currentDraft, draftHydrated, visible]);

  const resetFields = () => {
    setCaption('');
    setErrorText('');
    setMediaLabel('');
    setMediaUri('');
    setSelectedTool(null);
    setAtmosphere('sakin');
    setLifetime('today');
    setLocationScope('nearby');
    setTrackIndex(0);
    setDraftHydrated(false);
    setSelectedClusterId('');
    setMusicUri('');
    setMusicStart(0);

    setDrafts({
      moment: {
        caption: '',
        mediaLabel: '',
        mediaUri: '',
        selectedTool: null,
        atmosphere: 'sakin',
        lifetime: 'today',
        locationScope: 'nearby',
        trackIndex: 0,
        selectedClusterId: '',
        musicUri: '',
        musicStart: 0,
      },
      post: {
        caption: '',
        mediaLabel: '',
        mediaUri: '',
        selectedTool: null,
        atmosphere: 'sakin',
        lifetime: 'keep',
        locationScope: 'nearby',
        trackIndex: 0,
        selectedClusterId: '',
        musicUri: '',
        musicStart: 0,
      },
      hevra_post: {
        caption: '',
        mediaLabel: '',
        mediaUri: '',
        selectedTool: null,
        atmosphere: 'sakin',
        lifetime: 'keep',
        locationScope: 'nearby',
        trackIndex: 0,
        selectedClusterId: '',
        musicUri: '',
        musicStart: 0,
      },
    });
  };

  const handleTabChange = (newMode: 'moment' | 'post' | 'hevra_post') => {
    Haptics.selectionAsync();

    // Save current values to drafts map for localMode
    setDrafts((prev) => ({
      ...prev,
      [localMode]: {
        caption,
        mediaLabel,
        mediaUri,
        selectedTool,
        atmosphere,
        lifetime,
        locationScope,
        trackIndex,
        selectedClusterId,
        musicUri,
        musicStart,
      },
    }));

    // Load new values from drafts map for newMode
    const newDraft = drafts[newMode];

    // If switching to hevra_post and no group is selected, select the first one if available
    let nextClusterId = newDraft.selectedClusterId;
    if (newMode === 'hevra_post' && !nextClusterId && hevras.length > 0) {
      nextClusterId = hevras[0].id;
    }

    setCaption(newDraft.caption);
    setMediaLabel(newDraft.mediaLabel);
    setMediaUri(newDraft.mediaUri);
    setSelectedTool(newDraft.selectedTool);
    setAtmosphere(newDraft.atmosphere);
    setLifetime(newDraft.lifetime);
    setLocationScope(newDraft.locationScope);
    setTrackIndex(newDraft.trackIndex);
    setSelectedClusterId(nextClusterId);
    setMusicUri(newDraft.musicUri);
    setMusicStart(newDraft.musicStart);

    setLocalMode(newMode);
    setErrorText('');
  };

  const close = async () => {
    if (caption?.trim()) {
      await saveComposerDraft(currentDraft);
    }
    resetFields();
    onClose();
  };

  const discard = async () => {
    await cancelComposerDraft();
    resetFields();
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    onClose();
  };


  const pickAudio = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['audio/*'],
        copyToCacheDirectory: true,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        setMusicUri(asset.uri);
        setMusicStart(0);
        
        setSelectedTool('ses');
      }
    } catch (err) {
      console.error('Ses seçilemedi:', err);
    }
  };

  const pickMedia = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      setErrorText('Paylaşmak için fotoğraf ve video erişimi gerekli.');
      return;
    }

    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        allowsEditing: false,
        mediaTypes: ['images'],
        quality: 0.9,
      });

      if (!result.canceled) {
        const asset = result.assets[0];
        const mediaDirectory = FileSystem.documentDirectory + 'mora-media';
        await FileSystem.makeDirectoryAsync(mediaDirectory, { intermediates: true });
        const extension = asset.fileName?.split('.').pop()?.toLowerCase() || 'jpg';
        const storedUri = mediaDirectory + '/moment-' + Date.now() + '.' + extension;
        await FileSystem.copyAsync({ from: asset.uri, to: storedUri });
        const remoteUri = await uploadImage(storedUri, asset.mimeType);
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        setMediaUri(remoteUri);
        setMediaLabel(asset.fileName || 'fotoğraf hazır');
        setSelectedTool('görüntü');
        setErrorText('');
      }
    } catch (error) {
      console.error('Fotoğraf hazırlanamadı.', error);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setErrorText('Fotoğraf hazırlanamadı. Tekrar deneyebilirsin.');
    }
  };

  const publish = async () => {
    const cleanCaption = (caption ?? '').trim();
    if (!cleanCaption) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      return;
    }

    if (localMode === 'post' && !mediaUri) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      setErrorText('Gönderi paylaşmak için fotoğraf eklemelisin.');
      return;
    }

    if (localMode === 'hevra_post') {
      const resolvedClusterId = clusterId || selectedClusterId;
      if (!resolvedClusterId) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        setErrorText('Paylaşmak için bir Hevra odası seçmelisin.');
        return;
      }
    }

    try {
      const resolvedClusterId = clusterId || (localMode === 'hevra_post' ? selectedClusterId : undefined);
      
      let resolvedLocation: string | undefined;

      if (locationScope !== 'hidden') {
        try {
          const { status } = await Location.requestForegroundPermissionsAsync();
          if (status === 'granted') {
            const loc = await Location.getCurrentPositionAsync({
              accuracy: Location.Accuracy.Balanced,
            });
            const [geocodeResult] = await Location.reverseGeocodeAsync({
              latitude: loc.coords.latitude,
              longitude: loc.coords.longitude,
            });

            if (geocodeResult) {
              const city = geocodeResult.city || geocodeResult.subregion || geocodeResult.region || 'İstanbul';
              const district = geocodeResult.district || geocodeResult.subregion || geocodeResult.name;

              if (locationScope === 'nearby') {
                resolvedLocation = `${city} yakınları`;
              } else if (locationScope === 'district') {
                resolvedLocation = `${district || city}, ${city}`;
              }
            }
          }
        } catch (err) {
          console.error('Location fetch failed, using fallback:', err);
        }

        // Fallbacks if resolvedLocation is still undefined or empty
        if (!resolvedLocation) {
          if (locationScope === 'nearby') {
            resolvedLocation = 'İstanbul yakınları';
          } else if (locationScope === 'district') {
            resolvedLocation = 'Çukurcuma, İstanbul';
          }
        }
      }

      const draftToPublish: MomentDraft = {
        ...currentDraft,
        location: resolvedLocation,
      };

      await onPublish(draftToPublish, localMode, resolvedClusterId);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      await cancelComposerDraft();
      resetFields();
      onClose();
    } catch (error) {
      console.error('Paylaşım yapılırken sorun oluştu:', error);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setErrorText('Paylaşım yapılırken bir sorun oldu. Tekrar dene.');
    }
  };

  return (
    <Modal transparent animationType="fade" visible={visible} onRequestClose={close}>
      <View style={styles.modalBack}>
        <Pressable style={StyleSheet.absoluteFill} onPress={close} />
        <View style={styles.sheet}>
          <View><View style={styles.handle} />
          <View style={styles.heading}>
            <Text style={styles.title}>
              {localMode === 'moment' ? 'bir an bırak' : localMode === 'post' ? 'gönderi oluştur' : 'hevra gönderisi'}
            </Text>
            <View style={styles.headingActions}>
              {caption?.trim() ? <Pressable accessibilityRole="button" accessibilityLabel="Taslağı sil" onPress={discard}><Text style={styles.discard}>sil</Text></Pressable> : null}
              <Pressable accessibilityRole="button" accessibilityLabel="Paylaşım stüdyosunu kapat" onPress={close}><Text style={styles.close}>×</Text></Pressable>
            </View>
          </View>
          {mode === undefined ? (
            <View style={styles.tabContainer}>
              <Pressable
                style={[styles.tabButton, localMode === 'moment' && styles.tabButtonActive]}
                onPress={() => handleTabChange('moment')}
              >
                <Text style={[styles.tabButtonText, localMode === 'moment' && styles.tabButtonTextActive]}>An</Text>
              </Pressable>
              <Pressable
                style={[styles.tabButton, localMode === 'post' && styles.tabButtonActive]}
                onPress={() => handleTabChange('post')}
              >
                <Text style={[styles.tabButtonText, localMode === 'post' && styles.tabButtonTextActive]}>Gönderi</Text>
              </Pressable>
            </View>
          ) : null}
          <Text style={styles.hint}>
            {localMode === 'moment' ? 'Şu an neyin içindesin?' : localMode === 'post' ? 'Bugün neyi kalıcı kılmak istersin?' : 'Hevra topluluğuyla ne paylaşmak istersin?'}
          </Text>
          <TextInput multiline autoFocus value={caption} onChangeText={setCaption} placeholder={localMode === 'moment' ? 'bir cümle, bir görüntü, bir his...' : 'bir şeyler yaz...'} placeholderTextColor="#A3A0AA" style={styles.input} />
          </View>
          <View style={styles.tools}>
            {tools
              .filter((tool) => localMode === 'moment' || tool.label !== 'atmosfer')
              .map((tool) => (
                <Pressable
                  key={tool.label}
                  accessibilityRole="button"
                  accessibilityState={{ selected: selectedTool === tool.label }}
                  onPress={
                    tool.label === 'görüntü'
                      ? pickMedia
                      : tool.label === 'ses' ? pickAudio : () => {
                          Haptics.selectionAsync();
                          setSelectedTool(tool.label);
                        }
                  }
                  style={[styles.tool, selectedTool === tool.label && styles.toolSelected]}
                >
                  <Text style={styles.toolText}>{tool.icon} {tool.label}</Text>
                </Pressable>
              ))}
          </View>


          {localMode === 'moment' ? (
            <>
              <Text style={styles.sectionLabel}>ANIN ÖMRÜ</Text>
              <View style={styles.choiceRow}>{lifetimes.filter((item) => item.value !== 'keep').map((item) => <Pressable key={item.value} onPress={() => setLifetime(item.value)} style={[styles.choice, lifetime === item.value && styles.choiceActive]}><Text style={[styles.choiceText, lifetime === item.value && styles.choiceTextActive]}>{item.label}</Text></Pressable>)}</View>
            </>
          ) : null}

          {localMode === 'hevra_post' ? (
            clusterId ? (
              <>
                <Text style={styles.sectionLabel}>HEVRA ODASI</Text>
                <Text style={styles.hevraIndicator}>#{clusterId}</Text>
              </>
            ) : (
              <>
                <Text style={styles.sectionLabel}>HEVRA ODASI SEÇİN</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hevraSelectorRow}>
                  {hevras.map((item) => {
                    const isSelected = selectedClusterId === item.title;
                    return (
                      <Pressable
                        key={item.id}
                        onPress={() => {
                          Haptics.selectionAsync();
                          setSelectedClusterId(item.id);
                        }}
                        style={[styles.hevraSelectorItem, isSelected && styles.hevraSelectorItemActive]}
                      >
                        <Text style={[styles.hevraSelectorText, isSelected && styles.hevraSelectorTextActive]}>
                          #{item.title}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </>
            )
          ) : null}

          <Text style={styles.sectionLabel}>KONUM HİSSİ</Text>
          <View style={styles.choiceRow}>{locations.map((item) => <Pressable key={item.value} onPress={() => setLocationScope(item.value)} style={[styles.choice, locationScope === item.value && styles.choiceActive]}><Text style={[styles.choiceText, locationScope === item.value && styles.choiceTextActive]}>{item.label}</Text></Pressable>)}</View>

          {selectedTool === 'ses' ? (
            <View style={{ marginTop: 14 }}>
              <Text style={styles.sectionLabel}>SES BAŞLANGIÇ NOKTASI</Text>
              {musicUri ? (
                <View style={styles.trimmerWrapper}>
                  <View style={styles.trimmerHeader}>
                    <Text style={styles.mediaReady}>♫ Seçilen Ses</Text>
                    <Pressable
                      style={styles.playPauseButton}
                      onPress={() => {
                        if (isPlaying) {
                          if (player) {
                            try { player.pause(); } catch(e) {}
                          }
                          setIsPlaying(false);
                          if (playbackTimerRef.current) clearTimeout(playbackTimerRef.current);
                        } else {
                          playFromStart(musicStart);
                        }
                      }}
                    >
                      <Text style={styles.playPauseText}>{isPlaying ? '⏸' : '▶'}</Text>
                    </Pressable>
                  </View>

                  <View style={styles.trimmerContainer}>
                    <View style={styles.selectionFrame} pointerEvents="none" />
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      bounces={false}
                      scrollEventThrottle={16}
                      onScrollBeginDrag={() => {
                        if (player && isPlaying) {
                          try { player.pause(); } catch(e) {}
                          setIsPlaying(false);
                          if (playbackTimerRef.current) clearTimeout(playbackTimerRef.current);
                        }
                      }}
                      onScroll={(e) => {
                        const contentOffsetX = Math.max(0, e.nativeEvent.contentOffset.x);
                        const contentWidth = e.nativeEvent.contentSize.width;
                        const layoutWidth = e.nativeEvent.layoutMeasurement.width;
                        const maxScroll = Math.max(1, contentWidth - layoutWidth);
                        const fraction = Math.min(1, Math.max(0, contentOffsetX / maxScroll));
                        
                        const maxStart = Math.max(0, effectiveDuration - 15);
                        const newStart = fraction * maxStart;
                        setMusicStart(newStart);
                      }}
                      onMomentumScrollEnd={(e) => {
                        const contentOffsetX = Math.max(0, e.nativeEvent.contentOffset.x);
                        const contentWidth = e.nativeEvent.contentSize.width;
                        const layoutWidth = e.nativeEvent.layoutMeasurement.width;
                        const maxScroll = Math.max(1, contentWidth - layoutWidth);
                        const fraction = Math.min(1, Math.max(0, contentOffsetX / maxScroll));
                        
                        const maxStart = Math.max(0, effectiveDuration - 15);
                        const newStart = fraction * maxStart;
                        setMusicStart(newStart);
                        playFromStart(newStart);
                      }}
                      onScrollEndDrag={(e) => {
                        const contentOffsetX = Math.max(0, e.nativeEvent.contentOffset.x);
                        const contentWidth = e.nativeEvent.contentSize.width;
                        const layoutWidth = e.nativeEvent.layoutMeasurement.width;
                        const maxScroll = Math.max(1, contentWidth - layoutWidth);
                        const fraction = Math.min(1, Math.max(0, contentOffsetX / maxScroll));
                        
                        const maxStart = Math.max(0, effectiveDuration - 15);
                        const newStart = fraction * maxStart;
                        setMusicStart(newStart);
                        playFromStart(newStart);
                      }}
                      contentContainerStyle={[styles.waveformScrollContent, { paddingHorizontal: PADDING }]}
                    >
                      {waveformBars}
                    </ScrollView>
                  </View>

                  <Text style={{ fontSize: 10, color: '#9D7880', marginTop: 8 }}>
                    Başlangıç: {Math.floor(musicStart)}s - {Math.floor(musicStart + 15)}s arası çalacak (Şarkı Süresi: {Math.floor(musicDuration)}s)
                  </Text>
                </View>
              ) : (
                <Text style={styles.mediaReady}>♫ {tracks[trackIndex]}</Text>
              )}
            </View>
          ) : null}

          {mediaLabel ? <View style={styles.mediaPreview}><Image source={{ uri: mediaUri }} style={styles.previewImage} /><Text numberOfLines={1} style={styles.mediaReady}>◫ {mediaLabel}</Text></View> : null}
          {errorText ? <Text style={styles.error}>{errorText}</Text> : <Text style={styles.privacy}>◌ yalnızca yakın çevren görebilir</Text>}
          <Pressable style={[styles.publish, !caption?.trim() && styles.publishDisabled]} onPress={publish}>
            <Text style={styles.publishText}>
              {localMode === 'moment' ? 'anını bırak  ↗' : localMode === 'post' ? 'gönderiyi paylaş  ↗' : 'hevra odasında paylaş  ↗'}
            </Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalBack: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(39,33,48,.34)' },
  sheet: { backgroundColor: '#FFFBF8', borderTopLeftRadius: 31, borderTopRightRadius: 31, padding: 22, paddingBottom: 35 },
  handle: { height: 4, width: 38, borderRadius: 4, backgroundColor: '#D8D0D4', alignSelf: 'center', marginBottom: 16 },
  heading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  headingActions: { alignItems: 'center', flexDirection: 'row', gap: 12 },
  title: { fontSize: 23, letterSpacing: -.7, fontWeight: '800', color: '#2F2A3C' },
  close: { fontSize: 30, color: '#827B87', fontWeight: '300' },
  discard: { color: '#A05C6B', fontSize: 11, fontWeight: '800' },
  hint: { marginTop: 23, color: '#827B87', fontSize: 12 },
  input: { height: 115, marginTop: 5, color: '#40394C', fontSize: 17, lineHeight: 24, textAlignVertical: 'top' },
  tools: { flexDirection: 'row', gap: 8, borderTopWidth: 1, borderTopColor: '#ECE6E5', paddingTop: 15 },
  tool: { backgroundColor: '#F2ECEB', borderRadius: 12, paddingHorizontal: 10, paddingVertical: 8 },
  toolSelected: { backgroundColor: '#E5DCEC', borderColor: '#9887AA', borderWidth: 1 },
  toolText: { color: '#6E6674', fontSize: 12 },
  sectionLabel: { color: '#9D7880', fontSize: 9, letterSpacing: 1.1, fontWeight: '800', marginTop: 14, marginBottom: 7 },
  choiceRow: { flexDirection: 'row', gap: 7 },
  choice: { flex: 1, borderRadius: 11, paddingVertical: 8, alignItems: 'center', backgroundColor: '#F2ECEB' },
  choiceActive: { backgroundColor: '#3E354F' },
  choiceText: { color: '#706877', fontSize: 10, fontWeight: '700' },
  choiceTextActive: { color: 'white' },
  mediaPreview: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 11, maxWidth: '100%' }, previewImage: { height: 30, width: 30, borderRadius: 8, backgroundColor: '#E5DCEC' }, mediaReady: { color: '#6C5D78', backgroundColor: '#F2ECEB', borderRadius: 10, paddingHorizontal: 9, paddingVertical: 6, fontSize: 10, fontWeight: '700', maxWidth: 230 },
  hevraIndicator: { color: '#3E354F', fontSize: 13, fontWeight: '800', backgroundColor: '#F2ECEB', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10, alignSelf: 'flex-start' },
  privacy: { color: '#9A929C', marginTop: 14, fontSize: 10 },
  error: { color: '#C4586D', marginTop: 14, fontSize: 10, fontWeight: '700' },
  publish: { marginTop: 17, backgroundColor: '#3A324C', alignItems: 'center', paddingVertical: 14, borderRadius: 17 },
  publishDisabled: { backgroundColor: '#B8B0BB' },
  publishText: { color: 'white', fontWeight: '800', fontSize: 13 },
  tabContainer: { flexDirection: 'row', backgroundColor: '#F2ECEB', borderRadius: 14, padding: 4, marginTop: 14 },
  tabButton: { flex: 1, paddingVertical: 8, alignItems: 'center', borderRadius: 10 },
  tabButtonActive: { backgroundColor: '#3E354F' },
  tabButtonText: { color: '#706877', fontSize: 12, fontWeight: '700' },
  tabButtonTextActive: { color: 'white' },
  hevraSelectorRow: { gap: 8, paddingVertical: 4 },
  hevraSelectorItem: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 12, backgroundColor: '#F2ECEB' },
  hevraSelectorItemActive: { backgroundColor: '#3E354F' },
  hevraSelectorText: { color: '#706877', fontSize: 11, fontWeight: '700' },
  hevraSelectorTextActive: { color: 'white' },
  trimmerWrapper: { marginTop: 4 },
  trimmerHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  playPauseButton: { backgroundColor: '#3E354F', width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  playPauseText: { color: 'white', fontSize: 14, marginLeft: 2, marginTop: -2 },
  trimmerContainer: { height: 60, backgroundColor: '#F2ECEB', borderRadius: 12, overflow: 'hidden', position: 'relative', justifyContent: 'center' },
  selectionFrame: { position: 'absolute', left: '50%', marginLeft: -25, width: 50, height: '100%', borderColor: '#3E354F', borderWidth: 2, borderRadius: 8, backgroundColor: 'rgba(62, 53, 79, 0.1)', zIndex: 10 },
  waveformScrollContent: { alignItems: 'center', flexDirection: 'row', gap: 4 },
  waveformBar: { width: 4, backgroundColor: '#9D7880', borderRadius: 2 },
});
