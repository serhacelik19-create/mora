import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

type Props = {
  onClose: () => void;
  onHide: () => void;
  visible: boolean;
};

export function MomentActionsSheet({ onClose, onHide, visible }: Props) {
  const [reported, setReported] = useState(false);

  const report = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setReported(true);
  };

  const close = () => {
    setReported(false);
    onClose();
  };

  return (
    <Modal transparent animationType="fade" visible={visible} onRequestClose={close}>
      <Pressable style={styles.backdrop} onPress={close}>
        <Pressable style={styles.sheet} onPress={() => undefined}>
          <View style={styles.handle} />
          {reported ? (
            <View style={styles.confirmation}><Text style={styles.confirmationIcon}>✦</Text><Text style={styles.confirmationTitle}>bildirimin alındı</Text><Text style={styles.confirmationCopy}>İçeriği incelenecek. Bu sırada anı akışından gizleyebilirsin.</Text><Pressable onPress={() => { onHide(); close(); }} style={styles.primary}><Text style={styles.primaryText}>anı gizle</Text></Pressable><Pressable onPress={close}><Text style={styles.secondary}>akışa dön</Text></Pressable></View>
          ) : (
            <>
              <Text style={styles.title}>bu an için</Text>
              <Text style={styles.subtitle}>Akışını sana daha iyi hissettirecek şekilde düzenle.</Text>
              <Pressable onPress={() => { Haptics.selectionAsync(); onHide(); close(); }} style={styles.option}><Text style={styles.optionIcon}>◌</Text><View><Text style={styles.optionTitle}>bu anı gizle</Text><Text style={styles.optionCopy}>Bir daha akışında görünmez.</Text></View></Pressable>
              <Pressable onPress={report} style={styles.option}><Text style={[styles.optionIcon, styles.reportIcon]}>!</Text><View><Text style={[styles.optionTitle, styles.reportTitle]}>bildir</Text><Text style={styles.optionCopy}>Spam, taciz veya rahatsız edici içerik.</Text></View></Pressable>
              <Pressable onPress={close} style={styles.cancel}><Text style={styles.cancelText}>vazgeç</Text></Pressable>
            </>
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(39,33,48,.34)' },
  sheet: { padding: 22, paddingBottom: 32, borderTopLeftRadius: 31, borderTopRightRadius: 31, backgroundColor: '#FFFBF8' },
  handle: { width: 38, height: 4, borderRadius: 4, marginBottom: 17, alignSelf: 'center', backgroundColor: '#D8D0D4' },
  title: { color: '#302B3D', fontSize: 21, letterSpacing: -.6, fontWeight: '800' },
  subtitle: { color: '#89818D', fontSize: 12, lineHeight: 17, marginTop: 5, marginBottom: 18 },
  option: { minHeight: 64, gap: 12, paddingHorizontal: 12, borderRadius: 18, alignItems: 'center', flexDirection: 'row', backgroundColor: '#F3EEED', marginTop: 8 },
  optionIcon: { width: 23, color: '#796D7A', fontSize: 19, textAlign: 'center', fontWeight: '800' },
  optionTitle: { color: '#504858', fontSize: 13, fontWeight: '800' },
  optionCopy: { color: '#958C98', fontSize: 10, marginTop: 3 },
  reportIcon: { color: '#C55A6D' }, reportTitle: { color: '#A9485A' },
  cancel: { marginTop: 16, alignItems: 'center', paddingVertical: 12 }, cancelText: { color: '#766D7A', fontSize: 12, fontWeight: '800' },
  confirmation: { alignItems: 'center', paddingHorizontal: 8, paddingBottom: 5 },
  confirmationIcon: { color: '#9E79AF', fontSize: 27 }, confirmationTitle: { color: '#403848', fontSize: 20, fontWeight: '800', marginTop: 7 },
  confirmationCopy: { color: '#817987', fontSize: 12, lineHeight: 18, marginTop: 7, textAlign: 'center' },
  primary: { width: '100%', borderRadius: 17, alignItems: 'center', paddingVertical: 14, marginTop: 22, backgroundColor: '#3A324C' }, primaryText: { color: 'white', fontSize: 13, fontWeight: '800' },
  secondary: { color: '#766D7A', fontSize: 12, fontWeight: '800', marginTop: 16 },
});
