import * as Haptics from 'expo-haptics';
import { useEffect, useState } from 'react';
import { Modal, Pressable, RefreshControl, ScrollView, StyleSheet, Switch, Text, TextInput, View, KeyboardAvoidingView, Platform, Alert } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeIn, Layout } from 'react-native-reanimated';
import { listMessages, saveMessage, listConversations, deleteMessage, deleteConversation, markConversationRead, toggleMessageReaction } from '../../services/api/messages';
import type { LocalConversation, LocalMessage } from '../../services/api/types';
import * as Clipboard from 'expo-clipboard';
import { useRef } from 'react';

export function InboxScreen() {
  const [conversations, setConversations] = useState<LocalConversation[]>([]);
  const [selectedConversationId, setSelectedConversationId] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [sentMessages, setSentMessages] = useState<LocalMessage[]>([]);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [actionMessageId, setActionMessageId] = useState<string | null>(null);
  const [actionSheetVisible, setActionSheetVisible] = useState(false);
  const [contactProfileOpen, setContactProfileOpen] = useState(false);
  const [mutedConversations, setMutedConversations] = useState<string[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [newChatModalOpen, setNewChatModalOpen] = useState(false);
  const [newChatName, setNewChatName] = useState('');
  
  const insets = useSafeAreaInsets();

  const loadConversations = () => {
    listConversations()
      .then(setConversations)
      .catch((error) => console.error('Konuşmalar yüklenemedi.', error));
  };

  useEffect(() => {
    loadConversations();
  }, []);

  const selected = selectedConversationId ? conversations.find((conversation) => conversation.id === selectedConversationId) ?? null : null;
  const isMuted = selectedConversationId ? mutedConversations.includes(selectedConversationId) : false;
  useEffect(() => {
    if (!selectedConversationId) return;
    listMessages(selectedConversationId)
      .then(setSentMessages)
      .catch((error) => console.error('Mesajlar yüklenemedi.', error));
  }, [selectedConversationId]);

  const send = async () => {
    const message = draft.trim();
    if (!message) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (!selectedConversationId) return;
    await saveMessage(selectedConversationId, message);
    const messages = await listMessages(selectedConversationId);
    setSentMessages(messages);
    setDraft('');
    loadConversations();
  };

  const refreshInbox = async () => {
    setRefreshing(true);
    try {
      if (selectedConversationId) {
        await markConversationRead(selectedConversationId);
        const messages = await listMessages(selectedConversationId);
        setSentMessages(messages);
      }
      loadConversations();
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } finally {
      setRefreshing(false);
    }
  };

function MessageBubble({ message, isSent, onDoubleTap, onLongPress, selectedName, setSentMessages }: any) {
  const lastTapRef = useRef(0);
  return (
    <Animated.View entering={FadeIn.delay(50).springify()} layout={Layout.springify()} style={isSent ? styles.sentWrapper : styles.receivedWrapper}>
      <Pressable
        style={isSent ? styles.sent : styles.received}
        onLongPress={onLongPress}
        onPress={() => {
          const now = Date.now();
          if (now - lastTapRef.current < 300) {
            onDoubleTap();
          }
          lastTapRef.current = now;
        }}
      >
        <Text style={isSent ? styles.sentText : styles.receivedText}>{message.body}</Text>
        <Text style={isSent ? styles.sentTime : styles.messageTime}>
          {isSent ? (message.status === 'read' ? 'okundu ✓✓' : 'gönderildi') : '14:42'}
        </Text>
        {message.reaction && (
          <View style={isSent ? styles.sentReaction : styles.receivedReaction}>
            <Text style={styles.reactionText}>{message.reaction}</Text>
          </View>
        )}
      </Pressable>
    </Animated.View>
  );
}

  if (selected) {
    return (
      <KeyboardAvoidingView 
        style={[styles.threadShell, { paddingBottom: Math.max(insets.bottom, 15) }]} 
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.threadHeader}>
          <Pressable onPress={() => setSelectedConversationId(null)} style={styles.back}><Text style={styles.backText}>‹</Text></Pressable>
          <Pressable style={styles.threadProfileTrigger} onPress={() => setContactProfileOpen(true)}>
            <View style={[styles.threadAvatar, { backgroundColor: selected.color }]}><Text style={styles.threadAvatarText}>{selected.initial}</Text></View>
            <View style={styles.threadTitle}><Text style={styles.threadName}>{selected.name}</Text><Text style={styles.threadStatus}>{isMuted ? 'bildirimler sessizde' : 'şu an burada'}</Text></View>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Konuşma seçenekleri" onPress={() => setOptionsOpen(true)}><Text style={styles.more}>•••</Text></Pressable>
        </View>
        <ScrollView refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refreshInbox} tintColor="#8E718E" />} contentContainerStyle={styles.messages}>
          <Text style={styles.day}>BUGÜN</Text>
          {sentMessages.map((message) => (
            <MessageBubble
              key={message.id}
              message={message}
              isSent={message.senderName === 'sen'}
              selectedName={selected.name}
              setSentMessages={setSentMessages}
              onDoubleTap={async () => {
                await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                await toggleMessageReaction(message.id, message.reaction ? undefined : '♡');
                const updated = await listMessages(selected.id);
                setSentMessages(updated);
              }}
              onLongPress={async () => {
                await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
                setActionMessageId(message.id);
                setActionSheetVisible(true);
              }}
            />
          ))}
        </ScrollView>
        <View style={styles.reply}>
          <Pressable style={styles.mediaButton} onPress={() => {}}><Text style={styles.mediaButtonText}>+</Text></Pressable>
          <TextInput value={draft} onChangeText={setDraft} onSubmitEditing={send} placeholder="bir şey söyle..." placeholderTextColor="#9B93A1" style={styles.replyInput} />
          <Pressable onPress={send} style={[styles.send, !draft.trim() && styles.sendDisabled]}><Text style={styles.sendText}>↑</Text></Pressable>
        </View>
        <Modal transparent animationType="fade" visible={optionsOpen} onRequestClose={() => setOptionsOpen(false)}>
          <Pressable style={styles.optionBack} onPress={() => setOptionsOpen(false)}>
            <Pressable style={styles.optionSheet} onPress={() => undefined}>
              <View style={styles.optionHandle} />
              <Text style={styles.optionTitle}>konuşma ayarları</Text>
              <View style={styles.optionRow}><View><Text style={styles.optionName}>bildirimleri sessize al</Text><Text style={styles.optionCopy}>Bu konuşmadan yeni uyarı gelmez.</Text></View><Switch value={isMuted} onValueChange={(value) => setMutedConversations((items) => value ? [...items, selected.name] : items.filter((name) => name !== selected.name))} trackColor={{ false: '#D6CFD3', true: '#A883B8' }} thumbColor="#fff" /></View>
              <Pressable onPress={() => { setOptionsOpen(false); Alert.alert('Tüm Mesajları Sil', `${selected.name} ile olan tüm konuşma geçmişini kalıcı olarak silmek istediğine emin misin?`, [{ text: 'İptal', style: 'cancel' }, { text: 'Sil', style: 'destructive', onPress: async () => { await deleteConversation(selected.id); setSentMessages([]); loadConversations(); setSelectedConversationId(null); } }]); }} style={[styles.optionRow, { backgroundColor: '#FCECEC' }]}><View><Text style={[styles.optionName, { color: '#B65A65' }]}>tüm mesajları sil</Text><Text style={[styles.optionCopy, { color: '#B48A90' }]}>Konuşma tamamen silinir.</Text></View></Pressable>
              <Pressable onPress={() => setOptionsOpen(false)} style={styles.optionDone}><Text style={styles.optionDoneText}>tamam</Text></Pressable>
            </Pressable>
          </Pressable>
        </Modal>
        
        <Modal transparent animationType="fade" visible={actionSheetVisible} onRequestClose={() => setActionSheetVisible(false)}>
          <Pressable style={styles.optionBack} onPress={() => setActionSheetVisible(false)}>
            <Pressable style={styles.optionSheet} onPress={() => undefined}>
              <View style={styles.optionHandle} />
              <Text style={styles.optionTitle}>Mesaj Seçenekleri</Text>
              
              <Pressable onPress={async () => {
                const msg = sentMessages.find(m => m.id === actionMessageId);
                if (msg) {
                  await Clipboard.setStringAsync(msg.body);
                }
                setActionSheetVisible(false);
              }} style={[styles.optionRow, { marginTop: 17, justifyContent: 'center' }]}><Text style={styles.optionName}>Kopyala</Text></Pressable>

              {sentMessages.find(m => m.id === actionMessageId)?.senderName === 'sen' && (
                <Pressable onPress={async () => {
                  if (actionMessageId) {
                    await deleteMessage(actionMessageId);
                    const updated = await listMessages(selected.id);
                    setSentMessages(updated);
                  }
                  setActionSheetVisible(false);
                }} style={[styles.optionRow, { marginTop: 10, justifyContent: 'center', backgroundColor: '#FBE8EA' }]}><Text style={[styles.optionName, { color: '#D34D5F' }]}>Geri Al (Unsend)</Text></Pressable>
              )}

              <Pressable onPress={() => setActionSheetVisible(false)} style={styles.optionDone}><Text style={styles.optionDoneText}>iptal</Text></Pressable>
            </Pressable>
          </Pressable>
        </Modal>

        <Modal transparent animationType="fade" visible={contactProfileOpen} onRequestClose={() => setContactProfileOpen(false)}>
          <Pressable style={styles.contactModalBack} onPress={() => setContactProfileOpen(false)}>
            <Pressable style={styles.contactModalSheet} onPress={() => undefined}>
              <View style={styles.contactModalHeader}>
                <View style={[styles.contactModalAvatar, { backgroundColor: selected.color }]}><Text style={styles.contactModalInitial}>{selected.initial}</Text></View>
              </View>
              <Text style={styles.contactModalName}>{selected.name}</Text>
              <Text style={styles.contactModalStatus}>{isMuted ? 'bildirimleri sessize aldın' : 'şu an burada'}</Text>
              <View style={styles.contactModalActions}>
                <Pressable onPress={() => { setContactProfileOpen(false); setOptionsOpen(true); }} style={styles.contactModalBtn}><Text style={styles.contactModalBtnText}>ayarlar</Text></Pressable>
                <Pressable onPress={() => setContactProfileOpen(false)} style={[styles.contactModalBtn, styles.contactModalBtnPrimary]}><Text style={[styles.contactModalBtnText, styles.contactModalBtnTextPrimary]}>mesaja dön</Text></Pressable>
              </View>
            </Pressable>
          </Pressable>
        </Modal>
      </KeyboardAvoidingView>
    );
  }

  return (
    <ScrollView refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refreshInbox} tintColor="#8E718E" />} showsVerticalScrollIndicator={false} contentContainerStyle={[styles.content, { paddingBottom: Math.max(insets.bottom, 25) }]}>
      <View style={styles.heading}><Text style={styles.eyebrow}>YAKININDAN GELENLER</Text><Text style={styles.title}>mesajlar</Text><Text style={styles.subtitle}>Bağlantıda kal; acele etmeden.</Text></View>
      <View style={styles.activeRow}>
        {conversations.slice(0, 4).map((conversation, index) => (
          <Animated.View key={conversation.name} entering={FadeIn.delay(index * 50).springify()} layout={Layout.springify()}>
            <Pressable onPress={() => { Haptics.selectionAsync(); setSelectedConversationId(conversation.id); }} style={styles.activePerson}>
              <View style={[styles.activeAvatar, { backgroundColor: conversation.color }]}><Text style={styles.activeInitial}>{conversation.initial}</Text><View style={styles.online} /></View>
              <Text numberOfLines={1} style={styles.activeName}>{conversation.name.split(' ')[0]}</Text>
            </Pressable>
          </Animated.View>
        ))}
      </View>
      <View style={styles.inboxHeader}>
        <Text style={styles.inboxTitle}>son konuşmalar</Text>
        <Pressable onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); setNewChatModalOpen(true); }}>
          <Text style={styles.inboxAction}>yeni mesaj  +</Text>
        </Pressable>
      </View>
      <View style={styles.conversationList}>
        {conversations.length ? conversations.map((conversation, index) => (
          <Animated.View key={conversation.name} entering={FadeIn.delay(index * 50).springify()} layout={Layout.springify()}>
            <Pressable 
              onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); setSelectedConversationId(conversation.id); }} 
              onLongPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
                Alert.alert('Konuşmayı Sil', `${conversation.name} ile olan tüm geçmişi silmek istediğine emin misin?`, [
                  { text: 'İptal', style: 'cancel' },
                  { 
                    text: 'Sil', 
                    style: 'destructive', 
                    onPress: async () => {
                      setConversations(items => items.filter(c => c.name !== conversation.name));
                    }
                  }
                ]);
              }}
              style={styles.conversation}
            >
              <View style={[styles.avatar, { backgroundColor: conversation.color }]}><Text style={styles.avatarInitial}>{conversation.initial}</Text></View>
              <View style={styles.conversationCopy}><View style={styles.nameLine}><Text style={styles.name}>{conversation.name}</Text><Text style={styles.time}>{conversation.time}</Text></View><Text numberOfLines={1} style={[styles.preview, conversation.unread && styles.previewUnread]}>{conversation.message}</Text></View>
              {conversation.unread && <View style={styles.unread} />}
            </Pressable>
          </Animated.View>
        )) : <View style={styles.emptyInbox}><Text style={styles.emptyInboxTitle}>Henüz konuşma yok.</Text><Text style={styles.emptyInboxCopy}>Çevren oluştuğunda mesajların burada başlar.</Text></View>}
      </View>
      <Modal transparent animationType="fade" visible={newChatModalOpen} onRequestClose={() => setNewChatModalOpen(false)}>
        <Pressable style={styles.optionBack} onPress={() => setNewChatModalOpen(false)}>
          <Pressable style={styles.optionSheet} onPress={() => undefined}>
            <View style={styles.optionHandle} />
            <Text style={styles.optionTitle}>yeni mesaj başlat</Text>
            
            <TextInput
              value={newChatName}
              onChangeText={setNewChatName}
              placeholder="Kişinin adını yazın..."
              placeholderTextColor="#9B93A1"
              autoFocus
              style={[styles.replyInput, { marginTop: 20, height: 50, borderBottomWidth: 1, borderBottomColor: '#EAE4E5', backgroundColor: '#F4EFEE' }]}
            />

            <View style={{ flexDirection: 'row', gap: 10, marginTop: 20 }}>
              <Pressable onPress={() => { setNewChatModalOpen(false); setNewChatName(''); }} style={[styles.contactModalBtn, { flex: 1 }]}>
                <Text style={styles.contactModalBtnText}>iptal</Text>
              </Pressable>
              <Pressable 
                onPress={() => {
                  setNewChatModalOpen(false);
                  setNewChatName('');
                  Alert.alert('Yakında', 'Yeni sohbet başlatma backend endpointi hazır olduğunda buradan açılacak.');
                }}
                style={[styles.contactModalBtn, styles.contactModalBtnPrimary, { flex: 1 }]}
              >
                <Text style={[styles.contactModalBtnText, styles.contactModalBtnTextPrimary]}>sohbeti aç</Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: 20 },
  heading: { paddingTop: 24, paddingHorizontal: 24 },
  eyebrow: { color: '#A06C71', letterSpacing: 1.3, fontSize: 9, fontWeight: '800', marginBottom: 4 },
  title: { color: '#2B273B', letterSpacing: -1.3, fontSize: 32, fontWeight: '800' },
  subtitle: { color: '#847D89', fontSize: 13, marginTop: 7 },
  activeRow: { gap: 15, paddingHorizontal: 24, paddingTop: 23, paddingBottom: 25, flexDirection: 'row' },
  activePerson: { width: 58, alignItems: 'center' },
  activeAvatar: { height: 52, width: 52, borderRadius: 20, justifyContent: 'center', alignItems: 'center' },
  activeInitial: { color: 'white', fontSize: 17, fontWeight: '800' },
  online: { height: 10, width: 10, borderRadius: 5, borderColor: '#FFF8F3', borderWidth: 2, backgroundColor: '#82D59A', position: 'absolute', right: -1, bottom: -1 },
  activeName: { width: 62, color: '#6D6573', fontSize: 10, marginTop: 7, textAlign: 'center' },
  inboxHeader: { paddingHorizontal: 24, paddingBottom: 12, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  inboxTitle: { color: '#403A49', fontSize: 17, letterSpacing: -.5, fontWeight: '800' },
  inboxAction: { color: '#8A728D', fontSize: 10, fontWeight: '800' },
  conversationList: { marginHorizontal: 20, overflow: 'hidden', backgroundColor: 'rgba(255,255,255,0.7)', borderRadius: 24, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.05, shadowRadius: 10, elevation: 3 },
  conversation: { minHeight: 78, paddingHorizontal: 16, alignItems: 'center', flexDirection: 'row', borderBottomColor: 'rgba(0,0,0,0.03)', borderBottomWidth: 1 },
  avatar: { height: 44, width: 44, borderRadius: 16, justifyContent: 'center', alignItems: 'center' },
  avatarInitial: { color: 'white', fontSize: 16, fontWeight: '800' },
  conversationCopy: { marginLeft: 11, flex: 1 },
  nameLine: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  name: { color: '#46404D', fontSize: 14, fontWeight: '700' },
  time: { color: '#98919C', fontSize: 11 },
  preview: { color: '#88808C', fontSize: 13, marginTop: 4, lineHeight: 18 },
  previewUnread: { color: '#2C2730', fontWeight: '700' },
  unread: { height: 7, width: 7, borderRadius: 4, backgroundColor: '#E66C7D', marginLeft: 8 },
  emptyInbox: { minHeight: 145, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28 }, emptyInboxTitle: { color: '#5D5463', fontSize: 13, fontWeight: '800' }, emptyInboxCopy: { color: '#918793', fontSize: 11, lineHeight: 16, textAlign: 'center', marginTop: 6 },
  threadShell: { flex: 1, paddingHorizontal: 20 },
  threadHeader: { paddingTop: 16, paddingBottom: 15, alignItems: 'center', flexDirection: 'row', borderBottomColor: '#EAE4E5', borderBottomWidth: 1 },
  back: { height: 35, width: 35, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F0EAED' },
  backText: { color: '#5A5162', fontSize: 30, fontWeight: '300', marginTop: -4 },
  threadAvatar: { height: 38, width: 38, borderRadius: 14, marginLeft: 12, alignItems: 'center', justifyContent: 'center' },
  threadAvatarText: { color: 'white', fontSize: 14, fontWeight: '800' },
  threadTitle: { flex: 1, marginLeft: 9 }, threadName: { color: '#46404D', fontSize: 13, fontWeight: '800' }, threadStatus: { color: '#7EAA86', fontSize: 10, marginTop: 2 },
  more: { color: '#6E6673', fontSize: 12, fontWeight: '800', marginBottom: 4 },
  messages: { flexGrow: 1, paddingTop: 23, paddingBottom: 18 },
  day: { color: '#A9A1AB', fontSize: 9, fontWeight: '800', letterSpacing: 1.1, textAlign: 'center', marginBottom: 19 },
  received: { alignSelf: 'stretch', borderTopLeftRadius: 6, borderTopRightRadius: 20, borderBottomRightRadius: 20, borderBottomLeftRadius: 20, padding: 14, backgroundColor: '#F0EBED', shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 3, elevation: 1 },
  receivedText: { color: '#514957', fontSize: 13, lineHeight: 18 }, messageTime: { color: '#9A929E', fontSize: 9, marginTop: 5 },
  sent: { alignSelf: 'stretch', borderTopLeftRadius: 20, borderTopRightRadius: 6, borderBottomRightRadius: 20, borderBottomLeftRadius: 20, padding: 14, backgroundColor: '#4A405C', shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.1, shadowRadius: 3, elevation: 1 },
  sentText: { color: 'white', fontSize: 13, lineHeight: 18 }, sentTime: { color: 'rgba(255,255,255,.65)', fontSize: 9, marginTop: 5 },
  reply: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: 11, paddingBottom: 5, borderTopColor: '#EAE4E5', borderTopWidth: 1 },
  replyInput: { flex: 1, height: 43, paddingHorizontal: 14, backgroundColor: 'rgba(255,255,255,.7)', borderRadius: 16, color: '#433B4B', fontSize: 13 },
  send: { height: 43, width: 43, borderRadius: 16, backgroundColor: '#41374F', alignItems: 'center', justifyContent: 'center' },
  sendDisabled: { backgroundColor: '#B6AEBA' }, sendText: { color: 'white', fontSize: 22, fontWeight: '300', marginTop: -2 },
  optionBack: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(39,33,48,.34)' }, optionSheet: { padding: 22, paddingBottom: 32, borderTopLeftRadius: 29, borderTopRightRadius: 29, backgroundColor: '#FFFBF8' }, optionHandle: { height: 4, width: 38, alignSelf: 'center', borderRadius: 3, backgroundColor: '#D8D0D4', marginBottom: 16 }, optionTitle: { color: '#403848', fontSize: 20, fontWeight: '800' }, optionRow: { marginTop: 17, padding: 13, borderRadius: 17, backgroundColor: '#F4EFEE', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, optionName: { color: '#514857', fontSize: 12, fontWeight: '800' }, optionCopy: { color: '#8B8290', fontSize: 10, marginTop: 4 }, optionDone: { marginTop: 14, borderRadius: 16, paddingVertical: 13, alignItems: 'center', backgroundColor: '#40364F' }, optionDoneText: { color: 'white', fontSize: 12, fontWeight: '800' },
  sentWrapper: { alignSelf: 'flex-end', maxWidth: '78%', marginTop: 10 },
  receivedWrapper: { alignSelf: 'flex-start', maxWidth: '78%', marginTop: 10 },
  sentReaction: { position: 'absolute', bottom: -10, right: 10, backgroundColor: '#3A304C', borderRadius: 12, paddingHorizontal: 6, paddingVertical: 2, borderWidth: 1, borderColor: '#FFF' },
  receivedReaction: { position: 'absolute', bottom: -10, left: 10, backgroundColor: '#E0DBDD', borderRadius: 12, paddingHorizontal: 6, paddingVertical: 2, borderWidth: 1, borderColor: '#FFF' },
  reactionText: { fontSize: 12 },
  mediaButton: { height: 43, width: 43, borderRadius: 16, backgroundColor: '#F0EAED', alignItems: 'center', justifyContent: 'center' },
  mediaButtonText: { color: '#8A728D', fontSize: 24, fontWeight: '300', marginTop: -2 },
  threadProfileTrigger: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  contactModalBack: { flex: 1, justifyContent: 'center', padding: 30, backgroundColor: 'rgba(39,33,48,.4)' },
  contactModalSheet: { padding: 26, borderRadius: 34, backgroundColor: '#FFFBF8', alignItems: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.1, shadowRadius: 20, elevation: 5 },
  contactModalHeader: { marginBottom: 16 },
  contactModalAvatar: { height: 84, width: 84, borderRadius: 32, alignItems: 'center', justifyContent: 'center' },
  contactModalInitial: { color: 'white', fontSize: 34, fontWeight: '800' },
  contactModalName: { color: '#403848', fontSize: 22, fontWeight: '800' },
  contactModalStatus: { color: '#8B8290', fontSize: 12, marginTop: 6, fontWeight: '600' },
  contactModalActions: { flexDirection: 'row', gap: 10, marginTop: 24, alignSelf: 'stretch' },
  contactModalBtn: { flex: 1, paddingVertical: 14, borderRadius: 18, backgroundColor: '#F0EAED', alignItems: 'center' },
  contactModalBtnText: { color: '#6E6673', fontSize: 13, fontWeight: '800' },
  contactModalBtnPrimary: { backgroundColor: '#40364F' },
  contactModalBtnTextPrimary: { color: 'white' }
});
