import { View, StyleSheet } from 'react-native';
import { ProfileScreen } from '../../src/modules/profile/ProfileScreen';
import { useSession } from '../../src/modules/auth/useSession';

export default function ProfileTab() {
  const { signOut } = useSession();

  const handleSignOut = async () => {
    await signOut();
  };

  return (
    <View style={styles.container}>
      <ProfileScreen onSignOut={handleSignOut} />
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
