import { DiscoverScreen } from '../../src/modules/discover/DiscoverScreen';
import { View, StyleSheet } from 'react-native';

export default function DiscoverTab() {
  return (
    <View style={styles.container}>
      <DiscoverScreen />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFF8F3',
    paddingTop: 60,
  },
});
