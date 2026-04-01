import React, {useState} from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  useColorScheme,
  ActivityIndicator,
} from 'react-native';
import {useAppDispatch} from '../../../store/hooks';
import {palette} from '../../../theme/tokens';
import {mockLogin} from '../services/authService';

export function LoginScreen() {
  const dispatch = useAppDispatch();
  const isDarkMode = useColorScheme() === 'dark';
  const [username, setUsername] = useState('demo');
  const [password, setPassword] = useState('123456');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  /**
   * 教學註解：呼叫 authService.mockLogin()；
   * 若要改為真實 API，只需修改 authService，此元件不需改動。
   */
  const onLogin = async () => {
    if (!username || !password) {
      setErrorMsg('請填寫帳號與密碼');
      return;
    }
    setIsLoading(true);
    setErrorMsg(null);
    try {
      await mockLogin(dispatch, username, password);
      // 登入成功 → authSlice 更新 → RootNavigator 自動導向主頁
    } catch (e: unknown) {
      setErrorMsg(e instanceof Error ? e.message : '登入失敗，請稍後再試');
    } finally {
      setIsLoading(false);
    }
  };

  const bg = isDarkMode ? palette.darkBg : palette.lightBg;
  const card = isDarkMode ? palette.darkCard : palette.lightCard;
  const text = isDarkMode ? palette.textDark : palette.textLight;

  return (
    <View style={[styles.container, {backgroundColor: bg}]}>
      <View style={[styles.card, {backgroundColor: card}]}>
        <Text style={[styles.title, {color: text}]}>Template Login</Text>
        <Text style={[styles.subtitle, {color: palette.muted}]}>
          mock flow · demo/123456
        </Text>
        <TextInput
          style={[styles.input, {color: text}]}
          placeholder="Username"
          placeholderTextColor={palette.muted}
          value={username}
          onChangeText={setUsername}
          autoCapitalize="none"
          editable={!isLoading}
        />
        <TextInput
          style={[styles.input, {color: text}]}
          placeholder="Password"
          placeholderTextColor={palette.muted}
          value={password}
          secureTextEntry
          onChangeText={setPassword}
          editable={!isLoading}
        />
        {errorMsg ? (
          <Text style={styles.errorText}>{errorMsg}</Text>
        ) : null}
        <Pressable
          style={[styles.button, isLoading && styles.buttonDisabled]}
          onPress={onLogin}
          disabled={isLoading}>
          {isLoading ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.buttonText}>Login</Text>
          )}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    borderRadius: 16,
    padding: 20,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
  },
  subtitle: {
    marginTop: 4,
    marginBottom: 20,
  },
  input: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 12,
  },
  errorText: {
    color: '#EF4444',
    marginBottom: 8,
    fontSize: 13,
  },
  button: {
    backgroundColor: palette.accent,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
});

