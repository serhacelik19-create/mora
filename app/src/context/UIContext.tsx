import React, { createContext, useContext, useState, useEffect } from 'react';
import { Alert, DeviceEventEmitter } from 'react-native';
import * as Haptics from 'expo-haptics';
import { ComposerSheet } from '../modules/composer/ComposerSheet';
import { CommentsSheet } from '../modules/feed/CommentsSheet';
import { NotificationSheet } from '../modules/notifications/NotificationSheet';
import { MomentActionsSheet } from '../modules/safety/MomentActionsSheet';
import { StoryViewer } from '../components/StoryViewer';
import { createContent, hideMoment } from '../services/api/moments';
import type { LocalMoment, MomentDraft } from '../services/api/types';
import { useSession } from '../modules/auth/useSession';

interface UIContextProps {
  openComposer: (type?: 'moment' | 'post' | 'hevra_post', clusterId?: string) => void;
  openComments: (momentId: string) => void;
  openNotifications: () => void;
  openActions: (momentId: string) => void;
  openStoryViewer: (story: LocalMoment, stories: LocalMoment[]) => void;
  triggerFeedRefresh: () => void;
  tabBarVisible: boolean;
  setTabBarVisible: (visible: boolean) => void;
}

const UIContext = createContext<UIContextProps | undefined>(undefined);

export function useUI() {
  const context = useContext(UIContext);
  if (!context) throw new Error('useUI must be used within a UIProvider');
  return context;
}

export function UIProvider({ children }: { children: React.ReactNode }) {
  const { session } = useSession();

  // State for sheets
  const [composerOpen, setComposerOpen] = useState(false);
  const [composerType, setComposerType] = useState<'moment' | 'post' | 'hevra_post'>('moment');
  const [composerClusterId, setComposerClusterId] = useState<string | undefined>(undefined);

  const [commentMomentId, setCommentMomentId] = useState<string | null>(null);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [actionsMomentId, setActionsMomentId] = useState<string | null>(null);

  const [selectedStory, setSelectedStory] = useState<LocalMoment | null>(null);
  const [storyList, setStoryList] = useState<LocalMoment[]>([]);

  const [tabBarVisible, setTabBarVisible] = useState(true);

  useEffect(() => {
    if (selectedStory) {
      DeviceEventEmitter.emit('storyViewed', selectedStory.id);
    }
  }, [selectedStory]);

  const triggerFeedRefresh = () => {
    DeviceEventEmitter.emit('refreshFeed');
  };

  const openComposer = (type?: 'moment' | 'post' | 'hevra_post', clusterId?: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setComposerType(type || 'moment');
    setComposerClusterId(clusterId);
    setComposerOpen(true);
  };

  const openComments = (momentId: string) => {
    Haptics.selectionAsync();
    setCommentMomentId(momentId);
  };

  const openNotifications = () => {
    Haptics.selectionAsync();
    setNotificationsOpen(true);
  };

  const openActions = (momentId: string) => {
    Haptics.selectionAsync();
    setActionsMomentId(momentId);
  };

  const openStoryViewer = (story: LocalMoment, stories: LocalMoment[]) => {
    Haptics.selectionAsync();
    setSelectedStory(story);
    setStoryList(stories);
  };

  const publishNewMoment = async (draft: MomentDraft, type?: 'moment' | 'post' | 'hevra_post', clusterId?: string) => {
    try {
      const resolvedType = type || 'moment';
      await createContent(resolvedType, draft, clusterId);
      triggerFeedRefresh();
    } catch (error) {
      console.error('Paylaşım paylaşılamadı:', error);
      Alert.alert('Hata', 'Paylaşımınız yapılamadı. Lütfen tekrar deneyin.');
    }
  };

  const handleHideMoment = async () => {
    if (actionsMomentId) {
      try {
        await hideMoment(actionsMomentId);
        triggerFeedRefresh();
      } catch (error) {
        console.error('An gizlenemedi:', error);
      }
    }
  };

  return (
    <UIContext.Provider
      value={{
        openComposer,
        openComments,
        openNotifications,
        openActions,
        openStoryViewer,
        triggerFeedRefresh,
        tabBarVisible,
        setTabBarVisible,
      }}
    >
      {children}
      <ComposerSheet
        visible={composerOpen}
        onClose={() => setComposerOpen(false)}
        onPublish={(draft, type) => publishNewMoment(draft, type || composerType, composerClusterId)}
      />
      <CommentsSheet
        visible={Boolean(commentMomentId)}
        momentId={commentMomentId ?? ''}
        onClose={() => {
          setCommentMomentId(null);
          triggerFeedRefresh();
        }}
      />
      <NotificationSheet visible={notificationsOpen} onClose={() => setNotificationsOpen(false)} />
      <MomentActionsSheet
        visible={Boolean(actionsMomentId)}
        onClose={() => setActionsMomentId(null)}
        onHide={handleHideMoment}
      />
      <StoryViewer
        story={selectedStory}
        stories={storyList}
        onSelectStory={setSelectedStory}
        onClose={() => setSelectedStory(null)}
      />
    </UIContext.Provider>
  );
}
