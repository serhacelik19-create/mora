import { useLocalSearchParams, useRouter } from 'expo-router';
import { StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ExploreScreen } from '../../src/modules/explore/ExploreScreen';

export default function HevraTab() {
  const { openHevraId } = useLocalSearchParams<{ openHevraId?: string }>();
  const router = useRouter();

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ExploreScreen
        openHevraId={openHevraId || null}
        onCloseHevra={() => {
          router.setParams({ openHevraId: '' });
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFF8F3',
  },
});

