import { useCallback, useEffect, useState } from 'react';
import * as SecureStore from 'expo-secure-store';

export type Session = {
  user: { id: string; email: string };
  access_token: string;
};

export const SESSION_STORAGE_KEY = 'mora_session';

const subscribers = new Set<() => void>();

function notifySessionChanged() {
  subscribers.forEach((subscriber) => subscriber());
}

export function useSession() {
  const [isLoading, setIsLoading] = useState(true);
  const [session, setSession] = useState<Session | null>(null);
  const [passwordRecovery, setPasswordRecovery] = useState(false);

  const refreshSession = useCallback(async () => {
    setIsLoading(true);
    try {
      const stored = await SecureStore.getItemAsync(SESSION_STORAGE_KEY);
      if (!stored) {
        setSession(null);
        return;
      }

      const parsed = JSON.parse(stored) as Session;
      if (parsed?.user?.id && parsed?.user?.email && parsed.access_token) {
        setSession(parsed);
      } else {
        setSession(null);
        await SecureStore.deleteItemAsync(SESSION_STORAGE_KEY);
      }
    } catch (error) {
      console.warn('Güvenli oturum deposu okunamadı.', error);
      setSession(null);
      await SecureStore.deleteItemAsync(SESSION_STORAGE_KEY).catch(() => undefined);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshSession();
    subscribers.add(refreshSession);
    return () => {
      subscribers.delete(refreshSession);
    };
  }, [refreshSession]);

  const saveSession = async (newSession: Session | null) => {
    setSession(newSession);
    if (newSession) {
      await SecureStore.setItemAsync(SESSION_STORAGE_KEY, JSON.stringify(newSession));
    } else {
      await SecureStore.deleteItemAsync(SESSION_STORAGE_KEY);
    }
    notifySessionChanged();
  };

  const signOut = async () => {
    await saveSession(null);
  };

  return { isLoading, session, saveSession, signOut, refreshSession, passwordRecovery, clearPasswordRecovery: () => setPasswordRecovery(false) };
}
