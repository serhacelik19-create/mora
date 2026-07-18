import { View, StyleSheet } from 'react-native';
import { InboxScreen } from '../../src/modules/inbox/InboxScreen';

export default function InboxTab() {
  return (
    <View style={styles.container}>
      <InboxScreen />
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
