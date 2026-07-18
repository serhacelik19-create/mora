import * as Haptics from 'expo-haptics';
import { useEffect, useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { listNotifications, markNotificationsRead } from '../../services/api/notifications';

type Activity = {
  color: string;
  copy: string;
  icon: string;
  time: string;
  unread?: boolean;
};

type Props = {
  onClose: () => void;
  visible: boolean;
};

export function NotificationSheet({ onClose, visible }: Props) {
  const [items, setItems] = useState<Activity[]>([]);

  useEffect(() => {
    if (!visible) return;
    listNotifications().then((notifications) => {
      setItems(notifications.map((notification, index) => ({
        icon: index % 2 === 0 ? '♡' : '✦',
        color: index % 2 === 0 ? '#E993A3' : '#9E84C4',
        copy: notification.title + ' ' + notification.body,
        time: notification.isRead ? 'görüldü' : 'şimdi',
        unread: !notification.isRead,
      })));
    }).catch((error) => console.error('Bildirimler yüklenemedi.', error));
  }, [visible]);

  const handleMarkAllRead = async () => {
    try {
      await markNotificationsRead();
    } catch (error) {
      console.error('Bildirimler okundu işaretlenemedi.', error);
    }
    onClose();
  };

  return (
    <Modal transparent animationType="fade" visible={visible} onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={() => undefined}>
          <View style={styles.handle} />
          <View style={styles.header}><View><Text style={styles.eyebrow}>ÇEVRENDEKİ HAREKET</Text><Text style={styles.title}>bildirimler</Text></View><Pressable onPress={onClose}><Text style={styles.close}>×</Text></Pressable></View>
          <ScrollView style={styles.list} contentContainerStyle={styles.listContent}>
            {items.length ? items.map((activity, index) => (
              <Pressable key={index} onPress={() => { Haptics.selectionAsync(); Alert.alert('Bildirim', activity.copy); }} style={styles.item}>
                <View style={[styles.icon, { backgroundColor: activity.color }]}><Text style={styles.iconText}>{activity.icon}</Text></View>
                <View style={styles.copy}><Text style={styles.activityCopy}>{activity.copy}</Text><Text style={styles.time}>{activity.time}</Text></View>
                {activity.unread ? <View style={styles.unread} /> : null}
              </Pressable>
            )) : <View style={styles.empty}><Text style={styles.emptyTitle}>Henüz hareket yok.</Text><Text style={styles.emptyCopy}>An bıraktığında ve çevren oluştuğunda bildirimler burada kalır.</Text></View>}
          </ScrollView>
          <Pressable onPress={handleMarkAllRead} style={styles.done}><Text style={styles.doneText}>hepsini gördüm</Text></Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(39,33,48,.34)' },
  sheet: { minHeight: '57%', padding: 22, paddingBottom: 33, borderTopLeftRadius: 31, borderTopRightRadius: 31, backgroundColor: '#FFFBF8' },
  handle: { width: 38, height: 4, borderRadius: 4, alignSelf: 'center', marginBottom: 16, backgroundColor: '#D8D0D4' },
  header: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  eyebrow: { color: '#A06C71', fontSize: 9, letterSpacing: 1.2, fontWeight: '800', marginBottom: 3 },
  title: { color: '#2F2A3C', fontSize: 23, letterSpacing: -.7, fontWeight: '800' },
  close: { color: '#827B87', fontSize: 30, fontWeight: '300' },
  list: { marginTop: 21 }, listContent: { gap: 5 },
  item: { minHeight: 67, padding: 10, borderRadius: 17, alignItems: 'center', flexDirection: 'row' },
  icon: { height: 38, width: 38, borderRadius: 14, justifyContent: 'center', alignItems: 'center' },
  iconText: { color: 'white', fontSize: 17, fontWeight: '800' },
  copy: { flex: 1, marginLeft: 10, paddingRight: 8 },
  activityCopy: { color: '#5B5362', fontSize: 12, lineHeight: 16, fontWeight: '600' },
  time: { color: '#A199A4', fontSize: 9, marginTop: 3 },
  unread: { height: 7, width: 7, borderRadius: 4, backgroundColor: '#E66C7D' },
  done: { marginTop: 16, paddingVertical: 13, alignItems: 'center', borderRadius: 17, backgroundColor: '#F1EAEC' },
  doneText: { color: '#665C6B', fontSize: 12, fontWeight: '800' },
  empty: { minHeight: 160, paddingHorizontal: 24, alignItems: 'center', justifyContent: 'center' }, emptyTitle: { color: '#5C5362', fontSize: 14, fontWeight: '800' }, emptyCopy: { color: '#928995', fontSize: 11, lineHeight: 16, marginTop: 7, textAlign: 'center' },
});
