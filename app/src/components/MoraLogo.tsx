import { StyleSheet, Text, View } from 'react-native';

type Props = {
  size?: number;
  tone?: 'dark' | 'light';
};

/** The shared Mora wordmark: lowercase wordmark plus the coral signature dot. */
export function MoraLogo({ size = 36, tone = 'dark' }: Props) {
  const dotSize = Math.max(6, Math.round(size * 0.18));

  return (
    <View accessibilityRole="image" accessibilityLabel="mora" style={styles.lockup}>
      <Text style={[styles.wordmark, { fontSize: size, lineHeight: Math.round(size * 0.96), color: tone === 'dark' ? '#30293F' : '#FFF9F8' }]}>mora</Text>
      <View style={[styles.dot, { width: dotSize, height: dotSize, borderRadius: dotSize / 2, right: -Math.round(size * 0.12), top: -Math.round(size * 0.1) }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  lockup: { alignSelf: 'flex-start', position: 'relative' },
  wordmark: { fontFamily: 'Arial Rounded MT Bold', fontWeight: '900', letterSpacing: -2.5 },
  dot: { position: 'absolute', backgroundColor: '#EE7F91' },
});
