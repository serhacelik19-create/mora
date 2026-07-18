import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { Feeling } from './types';

type Props = {
  count: number;
  onSelect: (feeling: Feeling) => void;
  selected: Feeling;
};

const feelings: Feeling[] = ['✦', '♡', '☻', '☁'];

export function ReactionPicker({ count, onSelect, selected }: Props) {
  return (
    <View style={styles.row}>
      {feelings.map((feeling) => (
        <Pressable key={feeling} accessibilityRole="button" accessibilityLabel={feeling + ' hissini seç'} onPress={() => onSelect(feeling)} style={[styles.reaction, selected === feeling && styles.selected]}>
          <Text style={styles.reactionText}>{feeling}</Text>
        </Pressable>
      ))}
      <Text style={styles.count}>{count} his</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { marginTop: 13, flexDirection: 'row', alignItems: 'center', gap: 6 },
  reaction: { width: 31, height: 27, borderRadius: 14, backgroundColor: '#F2EEF0', justifyContent: 'center', alignItems: 'center' },
  selected: { backgroundColor: '#FFDEE1', borderWidth: 1, borderColor: '#F5A0AC' },
  reactionText: { fontSize: 14 },
  count: { color: '#9A949F', fontSize: 11, marginLeft: 3 },
});
