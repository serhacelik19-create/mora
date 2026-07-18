import * as Haptics from 'expo-haptics';
import { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';


type Props = {
  initial: PrivacySettings;
  onClose: () => void;
  onSave: (settings: PrivacySettings) => Promise<void> | void;
  visible: boolean;
};

export type PrivacySettings = {
  discoverable: boolean;
  messageRequests: boolean;
  privateProfile: boolean;
};

export function PrivacySheet({ initial, onClose, onSave, visible }: Props) {
  const [privateProfile, setPrivateProfile] = useState(initial.privateProfile);
  const [messageRequests, setMessageRequests] = useState(initial.messageRequests);
  const [discoverable, setDiscoverable] = useState(initial.discoverable);

  useEffect(() => {
    if (visible) {
      setPrivateProfile(initial.privateProfile);
      setMessageRequests(initial.messageRequests);
      setDiscoverable(initial.discoverable);
    }
  }, [initial, visible]);

  const toggle = (setter: (value: boolean) => void, value: boolean) => {
    Haptics.selectionAsync();
    setter(value);
  };

  return (
    <Modal transparent animationType="fade" visible={visible} onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <SafeAreaView edges={['bottom']} style={{ width: '100%' }}>
          <Pressable style={styles.sheet} onPress={() => undefined}>
            <View style={styles.handle} />
            <View style={styles.header}><View><Text style={styles.eyebrow}>KENDİ ALANIN</Text><Text style={styles.title}>gizlilik</Text></View><Pressable onPress={onClose}><Text style={styles.close}>×</Text></Pressable></View>
            <View style={styles.settings}>
              <Setting title="özel profil" subtitle="Anlarını yalnızca kabul ettiğin kişiler görür." value={privateProfile} onChange={(value) => toggle(setPrivateProfile, value)} />
              <Setting title="mesaj istekleri" subtitle="Yakınında olmayanlar sana mesaj isteği gönderebilir." value={messageRequests} onChange={(value) => toggle(setMessageRequests, value)} />
              <Setting title="keşfette görün" subtitle="Kümeler ve ortak hisler üzerinden seni bulabilsinler." value={discoverable} onChange={(value) => toggle(setDiscoverable, value)} isLast />
            </View>
            <View style={styles.note}><Text style={styles.noteIcon}>◌</Text><Text style={styles.noteText}>Birini engellediğinde, anlarını ve profilini göremez; sana mesaj da atamaz.</Text></View>
            <Pressable style={styles.done} onPress={async () => {
              try {
                await onSave({ privateProfile, messageRequests, discoverable });
                onClose();
              } catch (error) {
                // Keep sheet open on error so user doesn't lose state/retry
                console.error('Privacy save error inside PrivacySheet:', error);
              }
            }}><Text style={styles.doneText}>ayarları sakla</Text></Pressable>
          </Pressable>
        </SafeAreaView>
      </Pressable>
    </Modal>
  );
}

function Setting({ title, subtitle, value, onChange, isLast }: { title: string; subtitle: string; value: boolean; onChange: (value: boolean) => void; isLast?: boolean }) {
  return <View style={[styles.setting, isLast && { borderBottomWidth: 0 }]}><View style={styles.settingCopy}><Text style={styles.settingTitle}>{title}</Text><Text style={styles.settingSubtitle}>{subtitle}</Text></View><Switch value={value} onValueChange={onChange} trackColor={{ false: '#D6CFD3', true: '#A883B8' }} thumbColor="#FFFFFF" /></View>;
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(39,33,48,.34)' },
  sheet: { backgroundColor: '#FFFBF8', borderTopLeftRadius: 31, borderTopRightRadius: 31, padding: 22, paddingBottom: 34 },
  handle: { height: 4, width: 38, borderRadius: 4, backgroundColor: '#D8D0D4', alignSelf: 'center', marginBottom: 16 },
  header: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  eyebrow: { color: '#A06C71', fontSize: 9, letterSpacing: 1.2, fontWeight: '800', marginBottom: 3 },
  title: { color: '#2F2A3C', fontSize: 23, letterSpacing: -.7, fontWeight: '800' },
  close: { color: '#827B87', fontSize: 30, fontWeight: '300' },
  settings: { marginTop: 23, borderRadius: 19, backgroundColor: '#F4EFEE', overflow: 'hidden' },
  setting: { minHeight: 77, paddingHorizontal: 13, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: '#E6DFDF' },
  settingCopy: { paddingRight: 13, flex: 1 },
  settingTitle: { color: '#4B4353', fontSize: 13, fontWeight: '800' },
  settingSubtitle: { color: '#89818D', fontSize: 10, lineHeight: 14, marginTop: 3 },
  note: { gap: 8, paddingHorizontal: 4, marginTop: 17, flexDirection: 'row' },
  noteIcon: { color: '#90769B', fontSize: 15 },
  noteText: { color: '#817985', fontSize: 10, lineHeight: 15, flex: 1 },
  done: { marginTop: 22, paddingVertical: 14, borderRadius: 17, alignItems: 'center', backgroundColor: '#3A324C' },
  doneText: { color: 'white', fontSize: 13, fontWeight: '800' },
});
