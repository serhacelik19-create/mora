import * as Haptics from 'expo-haptics';
import { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { addComment, listComments } from '../../services/api/comments';
import type { LocalComment } from '../../services/api/types';

type Props = {
  momentId: string;
  onClose: () => void;
  visible: boolean;
};

export function CommentsSheet({ momentId, onClose, visible }: Props) {
  const [comments, setComments] = useState<LocalComment[]>([]);
  const [draft, setDraft] = useState('');

  useEffect(() => {
    if (!visible) {
      setComments([]);
      return;
    }
    listComments(momentId).then(setComments).catch((error) => console.error('Yorumlar yüklenemedi.', error));
  }, [momentId, visible]);

  const send = async () => {
    const body = draft.trim();
    if (!body) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    try {
      const id = await addComment(momentId, body);
      setComments((items) => [...items, { id, authorName: 'sen', body, createdAt: new Date().toISOString(), parentId: null }]);
      setDraft('');
    } catch (error) {
      console.error('Yorum eklenemedi.', error);
    }
  };

  return (
    <Modal transparent animationType="fade" visible={visible} onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={() => undefined}>
          <View style={styles.handle} />
          <View style={styles.header}><View><Text style={styles.eyebrow}>BİR ANI BİRLİKTE TUT</Text><Text style={styles.title}>yorumlar</Text></View><Pressable onPress={onClose}><Text style={styles.close}>×</Text></Pressable></View>
          <ScrollView style={styles.list} contentContainerStyle={styles.listContent}>
            {comments.map((comment, index) => (
              <View key={index} style={styles.comment}>
                <View style={styles.avatar}><Text style={styles.avatarText}>{comment.authorName[0].toUpperCase()}</Text></View>
                <View style={styles.commentCopy}><View style={styles.nameRow}><Text style={styles.name}>{comment.authorName}</Text><Text style={styles.time}>{comment.authorName === 'sen' ? 'şimdi' : 'yakınlarda'}</Text></View><Text style={styles.body}>{comment.body}</Text><Text style={styles.reply}>yanıtla</Text></View>
              </View>
            ))}
          </ScrollView>
          <View style={styles.composer}><TextInput value={draft} onChangeText={setDraft} onSubmitEditing={send} placeholder="bu ana bir şey bırak..." placeholderTextColor="#9B93A1" style={styles.input} /><Pressable onPress={send} style={[styles.send, !draft.trim() && styles.sendDisabled]}><Text style={styles.sendText}>↑</Text></Pressable></View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(39,33,48,.34)' },
  sheet: { height: '69%', borderTopLeftRadius: 31, borderTopRightRadius: 31, padding: 22, paddingBottom: 30, backgroundColor: '#FFFBF8' },
  handle: { height: 4, width: 38, borderRadius: 4, backgroundColor: '#D8D0D4', alignSelf: 'center', marginBottom: 16 },
  header: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  eyebrow: { color: '#A06C71', fontSize: 9, letterSpacing: 1.2, fontWeight: '800', marginBottom: 3 },
  title: { color: '#2F2A3C', fontSize: 23, letterSpacing: -.7, fontWeight: '800' },
  close: { color: '#827B87', fontSize: 30, fontWeight: '300' },
  list: { marginTop: 21, flex: 1 },
  listContent: { gap: 18, paddingBottom: 14 },
  comment: { flexDirection: 'row' },
  avatar: { width: 34, height: 34, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: '#D7C0D1' },
  avatarText: { color: '#604E62', fontSize: 12, fontWeight: '800' },
  commentCopy: { flex: 1, marginLeft: 9 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  name: { color: '#4B4353', fontSize: 12, fontWeight: '800' },
  time: { color: '#9B929D', fontSize: 9 },
  body: { color: '#655D69', fontSize: 12, lineHeight: 17, marginTop: 3 },
  reply: { color: '#89738E', fontSize: 10, fontWeight: '800', marginTop: 7 },
  composer: { borderTopColor: '#E8E1E1', borderTopWidth: 1, paddingTop: 13, alignItems: 'center', flexDirection: 'row', gap: 8 },
  input: { flex: 1, height: 43, paddingHorizontal: 14, borderRadius: 16, color: '#433B4B', backgroundColor: '#F3EEEE', fontSize: 12 },
  send: { width: 43, height: 43, borderRadius: 16, backgroundColor: '#41374F', alignItems: 'center', justifyContent: 'center' },
  sendDisabled: { backgroundColor: '#B6AEBA' },
  sendText: { color: 'white', fontSize: 22, fontWeight: '300', marginTop: -2 },
});
