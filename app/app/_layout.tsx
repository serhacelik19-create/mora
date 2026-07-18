import { Stack } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AuthScreen } from '../src/modules/auth/AuthScreen';
import { useSession } from '../src/modules/auth/useSession';
import { UIProvider } from '../src/context/UIContext';
import { isRemoteBackendConfigured } from '../src/config';

export default function RootLayout() {
  const { isLoading: isSessionLoading, session, passwordRecovery, clearPasswordRecovery } = useSession();

  if (isSessionLoading) {
    return <View style={styles.sessionLoader}><StatusBar style="dark" /><Text style={styles.sessionLoaderText}>mora hazırlanıyor</Text></View>;
  }

  if (!isRemoteBackendConfigured) {
    return <AuthScreen configurationRequired />;
  }

  if (!session) {
    return <AuthScreen />;
  }

  if (passwordRecovery) {
    return <AuthScreen initialMode="reset" onPasswordReset={clearPasswordRecovery} />;
  }

  return (
    <SafeAreaProvider>
      <UIProvider>
        <Stack screenOptions={{ headerShown: false }} />
      </UIProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  sessionLoader: { flex: 1, backgroundColor: '#FFF8F3', alignItems: 'center', justifyContent: 'center' },
  sessionLoaderText: { color: '#443D51', fontWeight: '800', fontSize: 16 },
});
