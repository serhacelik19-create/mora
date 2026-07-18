import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import * as Linking from 'expo-linking';
import { useEffect, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { useSession } from './useSession';
import { API_URL } from '../../config';
import { MoraLogo } from '../../components/MoraLogo';

type AuthMode = 'register' | 'login' | 'forgot' | 'reset' | 'sent';

type RemoteAuthResponse = {
  user?: { id?: string; email?: string };
  access_token?: string;
  token?: string;
  error?: string;
  message?: string;
};

type Props = {
  configurationRequired?: boolean;
  initialMode?: AuthMode;
  onComplete?: () => void;
  onPasswordReset?: () => void;
};

function passwordIssue(password: string) {
  if (password.length < 8) return 'Şifren en az 8 karakter olmalı.';
  if (!/[a-z]/i.test(password) || !/\d/.test(password)) return 'Şifren en az bir harf ve bir rakam içermeli.';
  return '';
}

function messageFor(error: unknown) {
  const message = error instanceof Error ? error.message : '';
  if (/already registered|already been registered/i.test(message)) return 'Bu e-posta ile zaten bir Mora hesabı var.';
  if (/invalid login credentials/i.test(message)) return 'E-posta veya şifre hatalı.';
  if (/rate limit/i.test(message)) return 'Çok fazla deneme yapıldı. Lütfen biraz sonra tekrar dene.';
  if (/network|fetch/i.test(message)) return 'Bağlantı kurulamadı. İnternetini kontrol edip tekrar dene.';
  return message || 'İşlem tamamlanamadı. Lütfen tekrar dene.';
}

async function remoteAuthRequest(path: string, body: Record<string, unknown>) {
  const response = await fetch(`${API_URL}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(body),
  });

  const text = await response.text();
  let payload: RemoteAuthResponse = {};
  if (text) {
    try {
      payload = JSON.parse(text) as RemoteAuthResponse;
    } catch {
      if (!response.ok) throw new Error('Sunucu geçerli bir hata yanıtı vermedi.');
    }
  }

  if (!response.ok) throw new Error(payload.error || payload.message || 'İşlem tamamlanamadı.');
  return payload;
}

function sessionFrom(response: RemoteAuthResponse) {
  const token = response.access_token || response.token;
  const user = response.user;
  if (!token || !user?.id || !user.email) {
    throw new Error('Sunucu geçerli bir oturum bilgisi döndürmedi.');
  }
  return { access_token: token, user: { id: user.id, email: user.email } };
}

export function AuthScreen({ configurationRequired = false, initialMode = 'login', onComplete, onPasswordReset }: Props) {
  const { saveSession } = useSession();
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordAgain, setPasswordAgain] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [status, setStatus] = useState<'idle' | 'loading' | 'error'>('idle');
  const [notice, setNotice] = useState('');
  const [sentKind, setSentKind] = useState<'confirmation' | 'reset'>('confirmation');

  useEffect(() => {
    setMode(initialMode);
    setStatus('idle');
    setNotice('');
  }, [initialMode]);

  useEffect(() => {
    let active = true;
    const applyResetLink = (url: string | null) => {
      if (!url || !active) return;
      const parsed = Linking.parse(url);
      const token = typeof parsed.queryParams?.token === 'string'
        ? parsed.queryParams.token
        : typeof parsed.queryParams?.code === 'string'
          ? parsed.queryParams.code
          : '';
      if (!token) return;
      setResetToken(token);
      if (typeof parsed.queryParams?.email === 'string') setEmail(parsed.queryParams.email);
      setMode('reset');
      setStatus('idle');
      setNotice('');
    };

    void Linking.getInitialURL().then(applyResetLink);
    const subscription = Linking.addEventListener('url', ({ url }) => applyResetLink(url));
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setStatus('idle');
    setNotice('');
    setPassword('');
    setPasswordAgain('');
    if (next !== 'reset') setResetToken('');
  };

  const fail = (copy: string) => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    setNotice(copy);
    setStatus('error');
  };

  const register = async () => {
    const normalizedUsername = username.trim().replace(/^@/, '').toLowerCase();
    if (!name.trim()) return fail('Adını yazmalısın.');
    if (!/^[a-z0-9_]{3,24}$/.test(normalizedUsername)) return fail('Kullanıcı adı 3–24 karakter olmalı; yalnızca harf, rakam ve alt çizgi kullanabilirsin.');
    if (!email.includes('@')) return fail('Geçerli bir e-posta adresi yazmalısın.');
    const issue = passwordIssue(password);
    if (issue) return fail(issue);
    if (password !== passwordAgain) return fail('Şifreler birbiriyle eşleşmiyor.');
    setStatus('loading');
    try {
      const data = await remoteAuthRequest('/auth/signup', { email: email.trim().toLowerCase(), password, name: name.trim(), username: normalizedUsername });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      await saveSession(sessionFrom(data));
      onComplete?.();
    } catch (error) {
      fail(messageFor(error));
    }
  };

  const login = async () => {
    if (!email.includes('@') || !password) return fail('E-posta ve şifreni yazmalısın.');
    setStatus('loading');
    try {
      const data = await remoteAuthRequest('/auth/signin', { email: email.trim().toLowerCase(), password });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      await saveSession(sessionFrom(data));
      onComplete?.();
    } catch (error) {
      fail(messageFor(error));
    }
  };

  const requestReset = async () => {
    if (!email.includes('@')) return fail('Geçerli bir e-posta adresi yazmalısın.');
    setStatus('loading');
    try {
      await remoteAuthRequest('/auth/password/reset-request', {
        email: email.trim().toLowerCase(),
        redirect_url: Linking.createURL('reset-password'),
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setSentKind('reset');
      setMode('sent');
      setStatus('idle');
    } catch (error) {
      fail(messageFor(error));
    }
  };

  const resetPassword = async () => {
    const issue = passwordIssue(password);
    if (issue) return fail(issue);
    if (password !== passwordAgain) return fail('Şifreler birbiriyle eşleşmiyor.');
    if (!resetToken.trim()) return fail('E-postandaki sıfırlama bağlantısını açmalı veya doğrulama kodunu yazmalısın.');
    setStatus('loading');
    try {
      await remoteAuthRequest('/auth/password/reset', {
        email: email.trim().toLowerCase(),
        token: resetToken.trim(),
        password,
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      onPasswordReset?.();
    } catch (error) {
      fail(messageFor(error));
    }
  };

  const submit = mode === 'register' ? register : mode === 'login' ? login : mode === 'forgot' ? requestReset : resetPassword;
  const title = mode === 'login' ? 'Odanı yeniden\naç.' : mode === 'forgot' ? 'Şifreni\nsıfırla.' : mode === 'reset' ? 'Yeni şifreni\nbelirle.' : 'Kendine ait\nbir alan aç.';

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <LinearGradient colors={['#FFF8F3', '#F9F5FF', '#EAE8FF']} style={StyleSheet.absoluteFill} />
      <View style={styles.orbOne} /><View style={styles.orbTwo} />
      <SafeAreaView style={styles.safeArea}>
        <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
          <View style={styles.content}>
          <MoraLogo size={42} />
          <View style={styles.copy}><Text style={styles.eyebrow}>{configurationRequired ? 'BAĞLANTI GEREKLİ' : mode === 'reset' ? 'GÜVENLİK ADIMI' : 'MORA’YA HOŞ GELDİN'}</Text><Text style={styles.title}>{configurationRequired ? 'Mora bağlantısı\nyok.' : title}</Text><Text style={styles.subtitle}>{configurationRequired ? 'Uygulamayı gerçek hesaplarla kullanmak için PostgreSQL backend adresini eklemelisin.' : mode === 'login' ? 'Hesabına güvenle geri dön.' : mode === 'forgot' ? 'Bağlantıyı e-posta adresine göndereceğiz.' : mode === 'reset' ? 'Yeni şifreni yalnızca sen bileceksin.' : 'Yakınındaki anları, insanları ve ortak hisleri keşfet.'}</Text></View>

          {configurationRequired ? <View style={styles.configuration}><Text style={styles.configurationTitle}>Yapılandırma bekleniyor</Text><Text style={styles.configurationCopy}>Gerçek hesaplarla kullanmak için EXPO_PUBLIC_API_URL değerine PostgreSQL backend adresini eklemelisin.</Text></View> : mode === 'sent' ? <View style={styles.sent}><Text style={styles.sentIcon}>✦</Text><Text style={styles.sentTitle}>e-postanı kontrol et</Text><Text style={styles.sentCopy}>{email} adresine {sentKind === 'reset' ? 'şifreni sıfırlayacağın' : 'hesabını doğrulayacağın'} bir bağlantı gönderdik.</Text><Pressable onPress={() => switchMode('login')}><Text style={styles.link}>giriş ekranına dön</Text></Pressable></View> : <View style={styles.form}>
            {(mode === 'register' || mode === 'login') ? <View style={styles.modeSwitch}><Pressable onPress={() => switchMode('login')} style={[styles.modeOption, mode === 'login' && styles.modeOptionActive]}><Text style={[styles.modeText, mode === 'login' && styles.modeTextActive]}>giriş yap</Text></Pressable><Pressable onPress={() => switchMode('register')} style={[styles.modeOption, mode === 'register' && styles.modeOptionActive]}><Text style={[styles.modeText, mode === 'register' && styles.modeTextActive]}>kayıt ol</Text></Pressable></View> : null}
            {mode === 'register' ? <><Field label="ADIN" value={name} onChangeText={setName} placeholder="adın soyadın" autoCapitalize="words" /><Text style={styles.fieldLabel}>KULLANICI ADIN</Text><View style={styles.usernameField}><Text style={styles.usernamePrefix}>@</Text><TextInput autoCapitalize="none" value={username} onChangeText={setUsername} placeholder="kullaniciadi" placeholderTextColor="#A49DA9" style={styles.usernameInput} /></View></> : null}
            {mode !== 'reset' ? <Field label="E-POSTA ADRESİN" value={email} onChangeText={setEmail} placeholder="sen@ornek.com" autoCapitalize="none" keyboardType="email-address" /> : null}
            {mode === 'reset' ? <><Field label="E-POSTA ADRESİN" value={email} onChangeText={setEmail} placeholder="sen@ornek.com" autoCapitalize="none" keyboardType="email-address" /><Field label="DOĞRULAMA KODUN" value={resetToken} onChangeText={setResetToken} placeholder="e-postandaki kod" autoCapitalize="none" /></> : null}
            {mode !== 'forgot' ? <PasswordField label={mode === 'reset' ? 'YENİ ŞİFREN' : 'ŞİFREN'} value={password} onChangeText={setPassword} show={showPassword} onToggle={() => setShowPassword((value) => !value)} /> : null}
            {(mode === 'register' || mode === 'reset') ? <PasswordField label="ŞİFRENİ TEKRAR YAZ" value={passwordAgain} onChangeText={setPasswordAgain} show={showPassword} onToggle={() => setShowPassword((value) => !value)} /> : null}
            {mode === 'login' ? <Pressable onPress={() => switchMode('forgot')} style={styles.forgot}><Text style={styles.link}>şifremi unuttum</Text></Pressable> : null}
            {status === 'error' ? <View style={styles.errorBox}><Text style={styles.errorIcon}>!</Text><Text style={styles.error}>{notice}</Text></View> : null}
            <Pressable onPress={submit} style={[styles.button, status === 'loading' && styles.buttonDisabled]}>{status === 'loading' ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>{mode === 'register' ? 'hesabımı oluştur  ↗' : mode === 'login' ? 'odama gir  ↗' : mode === 'forgot' ? 'sıfırlama bağlantısı gönder  ↗' : 'yeni şifremi kaydet  ↗'}</Text>}</Pressable>
            {mode === 'register' ? <Text style={styles.legal}>Devam ederek Mora’nın topluluk ilkelerini ve gizlilik ayarlarını kabul etmiş olursun.</Text> : null}
          </View>}
          </View>
        </ScrollView>
      </SafeAreaView>
    </KeyboardAvoidingView>
  );
}

function Field(props: { label: string; value: string; onChangeText: (value: string) => void; placeholder: string; autoCapitalize?: 'none' | 'words'; keyboardType?: 'default' | 'email-address' }) {
  return <><Text style={styles.fieldLabel}>{props.label}</Text><TextInput autoCapitalize={props.autoCapitalize} autoComplete={props.keyboardType === 'email-address' ? 'email' : 'name'} keyboardType={props.keyboardType} value={props.value} onChangeText={props.onChangeText} placeholder={props.placeholder} placeholderTextColor="#A49DA9" style={styles.input} /></>;
}

function PasswordField(props: { label: string; value: string; onChangeText: (value: string) => void; show: boolean; onToggle: () => void }) {
  return <><Text style={styles.fieldLabel}>{props.label}</Text><View style={styles.passwordField}><TextInput autoCapitalize="none" autoComplete="password" secureTextEntry={!props.show} value={props.value} onChangeText={props.onChangeText} placeholder="en az 8 karakter" placeholderTextColor="#A49DA9" style={styles.passwordInput} /><Pressable hitSlop={10} onPress={props.onToggle}><Text style={styles.showPassword}>{props.show ? 'gizle' : 'göster'}</Text></Pressable></View></>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, overflow: 'hidden' },
  safeArea: { flex: 1 },
  scroll: { flexGrow: 1, paddingTop: 24, paddingBottom: 30 },
  orbOne: { position: 'absolute', height: 320, width: 320, borderRadius: 180, backgroundColor: '#FFD2C2', opacity: .5, top: -120, right: -120 },
  orbTwo: { position: 'absolute', height: 290, width: 290, borderRadius: 150, backgroundColor: '#C9C5F9', opacity: .43, bottom: -125, left: -110 },
  content: { paddingHorizontal: 29 },
  copy: { marginTop: 42 }, eyebrow: { color: '#A06C71', fontSize: 9, letterSpacing: 1.3, fontWeight: '800', marginBottom: 7 }, title: { color: '#302B3D', fontSize: 37, lineHeight: 40, letterSpacing: -1.8, fontWeight: '800' }, subtitle: { color: '#7C7482', fontSize: 14, lineHeight: 21, marginTop: 14, maxWidth: '90%' },
  form: { marginTop: 32 }, modeSwitch: { flexDirection: 'row', gap: 8, marginBottom: 22, padding: 4, borderRadius: 17, backgroundColor: 'rgba(245,240,247,.72)' }, modeOption: { flex: 1, alignItems: 'center', borderRadius: 12, paddingVertical: 10 }, modeOptionActive: { backgroundColor: '#E6DCEB' }, modeText: { color: '#8A818D', fontSize: 12, fontWeight: '800' }, modeTextActive: { color: '#4D4057' },
  fieldLabel: { color: '#8D6876', fontSize: 9, letterSpacing: 1.15, fontWeight: '800', marginBottom: 8 }, input: { height: 54, paddingHorizontal: 15, borderRadius: 17, color: '#433B4B', backgroundColor: 'rgba(255,255,255,.78)', fontSize: 15, marginBottom: 16 }, usernameField: { height: 54, paddingHorizontal: 15, borderRadius: 17, backgroundColor: 'rgba(255,255,255,.78)', flexDirection: 'row', alignItems: 'center', marginBottom: 16 }, usernamePrefix: { color: '#756C7C', fontSize: 16, fontWeight: '700', marginRight: 2 }, usernameInput: { flex: 1, height: '100%', color: '#433B4B', fontSize: 15 },
  passwordField: { height: 54, paddingHorizontal: 15, borderRadius: 17, backgroundColor: 'rgba(255,255,255,.78)', flexDirection: 'row', alignItems: 'center', marginBottom: 16 }, passwordInput: { flex: 1, height: '100%', color: '#433B4B', fontSize: 15 }, showPassword: { color: '#725B78', fontSize: 11, fontWeight: '800' }, forgot: { alignSelf: 'flex-end', marginTop: -7, marginBottom: 17 }, link: { color: '#755E7A', fontSize: 11, fontWeight: '800' },
  errorBox: { flexDirection: 'row', alignItems: 'center', gap: 7, borderRadius: 13, backgroundColor: '#FFF0F2', paddingHorizontal: 12, paddingVertical: 10, marginTop: -4, marginBottom: 14 }, errorIcon: { width: 17, height: 17, borderRadius: 9, overflow: 'hidden', textAlign: 'center', lineHeight: 17, color: 'white', backgroundColor: '#D66A7D', fontSize: 11, fontWeight: '900' }, error: { flex: 1, color: '#B64F63', fontSize: 11, lineHeight: 16, fontWeight: '700' },
  button: { height: 53, borderRadius: 17, backgroundColor: '#3A324C', justifyContent: 'center', alignItems: 'center' }, buttonDisabled: { backgroundColor: '#938A9B' }, buttonText: { color: 'white', fontWeight: '800', fontSize: 13 }, legal: { color: '#9A939E', fontSize: 10, lineHeight: 15, marginTop: 15, paddingHorizontal: 5, textAlign: 'center' },
  sent: { marginTop: 38, padding: 23, borderRadius: 25, backgroundColor: 'rgba(255,255,255,.73)', alignItems: 'center' }, sentIcon: { color: '#9574AE', fontSize: 28 }, sentTitle: { color: '#3E3649', fontSize: 20, letterSpacing: -.6, fontWeight: '800', marginTop: 8 }, sentCopy: { color: '#817A86', fontSize: 12, lineHeight: 18, marginTop: 7, textAlign: 'center' },
  configuration: { marginTop: 38, padding: 20, borderRadius: 23, backgroundColor: 'rgba(255,255,255,.72)' }, configurationTitle: { color: '#40384D', fontSize: 17, fontWeight: '800' }, configurationCopy: { color: '#7D7482', fontSize: 12, lineHeight: 19, marginTop: 8 },
});
