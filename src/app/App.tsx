/**
 * App.tsx — Provider 組裝與啟動流程
 *
 * 啟動順序：
 *   1. Redux store + persistor 初始化（redux-persist 從 AsyncStorage 還原狀態）
 *   2. PersistGate 等待 persist 還原完成
 *   3. useEffect 中依序執行：initializeDatabase → restoreSession
 *   4. isReady = true 後才渲染 RootNavigator（防止 DB 未就緒就存取 repository）
 *
 * 教學重點：
 *   - initializeDatabase 是冪等的，多次呼叫安全。
 *   - restoreSession 從 Keychain 讀取 token，無 token 時保持未登入狀態（不拋出錯誤）。
 */
import React, {useEffect, useState} from 'react';
import {
  ActivityIndicator,
  StatusBar,
  StyleSheet,
  View,
  useColorScheme,
} from 'react-native';
import {Provider} from 'react-redux';
import {PersistGate} from 'redux-persist/integration/react';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {persistor, store} from '../store';
import {RootNavigator} from './navigation/RootNavigator';
import {initializeDatabase} from '../services/database/sqlite';
import {restoreSession} from '../features/auth/services/authService';

function AppInner() {
  const isDarkMode = useColorScheme() === 'dark';
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    async function bootstrap() {
      try {
        await initializeDatabase();
        await restoreSession(store.dispatch);
      } catch (e) {
        // DB 初始化失敗時仍讓 App 啟動，可在此送出錯誤報告
        console.error('[App] bootstrap error:', e);
      } finally {
        setIsReady(true);
      }
    }
    bootstrap();
  }, []);

  if (!isReady) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  return (
    <>
      <StatusBar barStyle={isDarkMode ? 'light-content' : 'dark-content'} />
      <RootNavigator />
    </>
  );
}

export function AppRoot() {
  return (
    <Provider store={store}>
      <PersistGate loading={null} persistor={persistor}>
        <SafeAreaProvider>
          <AppInner />
        </SafeAreaProvider>
      </PersistGate>
    </Provider>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
});

