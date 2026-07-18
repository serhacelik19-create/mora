import { useRouter } from 'expo-router';
import { View, StyleSheet } from 'react-native';
import { SearchScreen } from '../../src/modules/search/SearchScreen';

export default function SearchTab() {
  const router = useRouter();

  return (
    <View style={styles.container}>
      <SearchScreen
        onClose={() => router.push('/discover')}
        onOpenHevra={(hevraId) => {
          router.push({
            pathname: '/hevra',
            params: { openHevraId: hevraId },
          });
        }}
      />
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
