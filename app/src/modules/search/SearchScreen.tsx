import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { listActiveMoments } from '../../services/api/moments';
import { listHevras } from '../../services/api/hevra';
import type { LocalHevra, LocalMoment } from '../../services/api/types';

export function SearchScreen({ onClose, onOpenHevra }: { onClose: () => void; onOpenHevra: (id: string) => void }) {
  const [query, setQuery] = useState('');
  const [hevras, setHevras] = useState<LocalHevra[]>([]);
  const [moments, setMoments] = useState<LocalMoment[]>([]);

  useEffect(() => {
    Promise.all([listHevras(), listActiveMoments()]).then(([h, m]) => {
      setHevras(h);
      setMoments(m);
    });
  }, []);

  const term = query.trim().toLocaleLowerCase('tr');
  const matches = (value: string) => !term || value.toLocaleLowerCase('tr').includes(term);

  const shownHevras = useMemo(() => {
    if (!term) return [];
    return hevras.filter((item) => matches(item.title + ' ' + item.description));
  }, [hevras, term]);

  const shownMoments = useMemo(() => {
    if (!term) return [];
    return moments.filter((item) => matches(item.title + ' ' + item.caption + ' ' + item.authorName + ' ' + item.location));
  }, [moments, term]);

  return (
    <View style={styles.shell}>
      <View style={styles.header}>
        <Pressable onPress={onClose} style={styles.back}>
          <Text style={styles.backText}>‹</Text>
        </Pressable>
        <Text style={styles.title}>ara</Text>
      </View>
      <TextInput
        autoFocus
        value={query}
        onChangeText={setQuery}
        placeholder="kişi, gönderi veya HEVRA ara"
        placeholderTextColor="#9B929F"
        style={styles.input}
      />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        {!term ? (
          <View style={styles.infoContainer}>
            <Text style={styles.infoText}>✨ kişi, gönderi, konum veya HEVRA adı yazarak aramaya başlayın.</Text>
          </View>
        ) : (
          <>
            {shownHevras.length > 0 && (
              <>
                <Text style={styles.section}>HEVRA</Text>
                {shownHevras.map((item) => (
                  <Pressable key={item.id} onPress={() => onOpenHevra(item.id)} style={styles.row}>
                    <View style={styles.dot} />
                    <View>
                      <Text style={styles.rowTitle}>{item.title}</Text>
                      <Text style={styles.rowCopy}>{item.members}</Text>
                    </View>
                    <Text style={styles.enter}>aç →</Text>
                  </Pressable>
                ))}
              </>
            )}

            {shownMoments.length > 0 && (
              <>
                <Text style={styles.section}>gönderiler</Text>
                {shownMoments.map((item) => (
                  <View key={item.id} style={styles.row}>
                    <View style={styles.dot} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.rowTitle}>{item.title}</Text>
                      <Text style={styles.rowCopy}>
                        {item.authorName} · {item.caption}
                        {item.location ? ` · 📍 ${item.location}` : ''}
                      </Text>
                    </View>
                  </View>
                ))}
              </>
            )}

            {!shownHevras.length && !shownMoments.length ? (
              <Text style={styles.empty}>Burada bir şey bulamadık.</Text>
            ) : null}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  shell: { flex: 1, paddingHorizontal: 20 },
  header: { paddingTop: 16, flexDirection: 'row', alignItems: 'center' },
  back: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F0EAED',
  },
  backText: { color: '#5A5162', fontSize: 30, marginTop: -4 },
  title: { color: '#302C3D', fontSize: 23, fontWeight: '800', marginLeft: 11 },
  input: {
    height: 49,
    marginTop: 17,
    paddingHorizontal: 16,
    borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,.8)',
    color: '#4E4556',
    fontSize: 13,
  },
  content: { paddingVertical: 22, paddingBottom: 25 },
  infoContainer: { paddingVertical: 40, alignItems: 'center', justifyContent: 'center' },
  infoText: { color: '#8B818E', fontSize: 13, textAlign: 'center', lineHeight: 20 },
  section: {
    color: '#A06C71',
    fontSize: 9,
    letterSpacing: 1.2,
    fontWeight: '800',
    marginTop: 4,
    marginBottom: 8,
  },
  row: {
    minHeight: 64,
    padding: 12,
    marginBottom: 8,
    borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,.66)',
    flexDirection: 'row',
    alignItems: 'center',
  },
  dot: { height: 30, width: 30, borderRadius: 11, backgroundColor: '#DECBD7', marginRight: 10 },
  rowTitle: { color: '#514958', fontSize: 12, fontWeight: '800' },
  rowCopy: { color: '#8B818E', fontSize: 10, marginTop: 4 },
  enter: { marginLeft: 'auto', color: '#80657C', fontSize: 10, fontWeight: '800' },
  empty: { color: '#928793', textAlign: 'center', marginTop: 22, fontSize: 12 },
});
