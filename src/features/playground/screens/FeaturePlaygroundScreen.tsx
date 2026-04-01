/**
 * FeaturePlaygroundScreen — 功能清單展示主頁
 *
 * 用途：讓開發者快速確認每個功能模組的完成狀態，並提供跳轉入口。
 * Phase A ✅：登入/登出、API config、localStorage（AsyncStorage）、主題基礎
 * Phase B ✅：Keychain、SQLite（含 migration + repository）、5 個新 Redux slice
 * Phase C 🔜：相機、QR、BLE、FlashList、文件顯示、內網瀏覽
 * Phase D 🔜：OTA、Firebase 推播
 */
import React, {useState} from 'react';
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  ScrollView,
  useColorScheme,
  Alert,
} from 'react-native';
import {useAppDispatch, useAppSelector} from '../../../store/hooks';
import {palette} from '../../../theme/tokens';
import {logout} from '../../auth/services/authService';
import {secureStorage} from '../../../services/storage/secureStorage';

// 功能清單：標示各 Phase 完成狀態
const FEATURES: {id: number; label: string; done: boolean; phase: string}[] = [
  {id: 1, label: '基本登入登出', done: true, phase: 'A'},
  {id: 2, label: 'API 連接位置設定', done: true, phase: 'A'},
  {id: 3, label: 'LocalStorage (AsyncStorage)', done: true, phase: 'A'},
  {id: 4, label: '本地 SQLite 資料庫 + Migration', done: true, phase: 'B'},
  {id: 5, label: '拍照功能（image-picker）', done: true, phase: 'C'},
  {id: 6, label: '顯示照片（FlashList 相簿）', done: true, phase: 'C'},
  {id: 7, label: '藍牙 BLE 掃描與連線', done: true, phase: 'C'},
  {id: 8, label: 'OTA hot update（Phase D）', done: true, phase: 'D'},
  {id: 9, label: '全域狀態管理（Redux + Persist）', done: true, phase: 'A'},
  {id: 10, label: 'Firebase 推播（Phase D）', done: true, phase: 'D'},
  {id: 11, label: 'FlashList 長清單（相簿/QR/BLE）', done: true, phase: 'C'},
  {id: 12, label: 'QR / Barcode 掃描 + 歷史', done: true, phase: 'C'},
  {id: 13, label: '跟隨系統深淺色（themeSlice）', done: true, phase: 'B'},
  {id: 14, label: '文件顯示（PDF/圖/影/文 WebView）', done: true, phase: 'C'},
  {id: 15, label: '內網路徑瀏覽/開啟/下載', done: true, phase: 'C'},
  {id: 16, label: '功能教學註解', done: true, phase: 'A'},
  {id: 17, label: '基本審美（色彩 token）', done: true, phase: 'A'},
];

export function FeaturePlaygroundScreen({navigation}: {navigation: any}) {
  const dispatch = useAppDispatch();
  const username = useAppSelector(state => state.auth.username);
  const apiBaseUrl = useAppSelector(state => state.config.apiBaseUrl);
  const themeMode = useAppSelector(state => state.theme.mode);
  const isDarkMode = useColorScheme() === 'dark';
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const bg = isDarkMode ? palette.darkBg : palette.lightBg;
  const text = isDarkMode ? palette.textDark : palette.textLight;

  const onLogout = async () => {
    setIsLoggingOut(true);
    try {
      await logout(dispatch);
    } finally {
      setIsLoggingOut(false);
    }
  };

  /**
   * 示範：讀取 Keychain token（Phase B 新增功能）
   * 教學：點擊後顯示目前存在 Keychain 中的 token 前 20 字元。
   */
  const onShowToken = async () => {
    const token = await secureStorage.getToken();
    Alert.alert(
      'Keychain Token',
      token ? `${token.slice(0, 20)}...` : '(empty — not logged in yet)',
    );
  };

  const doneCount = FEATURES.filter(f => f.done).length;

  return (
    <ScrollView
      style={[styles.scroll, {backgroundColor: bg}]}
      contentContainerStyle={styles.content}>
      {/* 標題 */}
      <Text style={[styles.title, {color: text}]}>Feature Playground</Text>
      <Text style={[styles.meta, {color: palette.muted}]}>
        {doneCount}/{FEATURES.length} 功能已完成
      </Text>
      <Text style={[styles.meta, {color: palette.muted}]}>
        User: {username}  ·  Theme: {themeMode}
      </Text>
      <Text style={[styles.meta, {color: palette.muted}]}>
        API: {apiBaseUrl}
      </Text>

      {/* Phase B 展示按鈕 */}
      <View style={styles.row}>
        <Pressable
          style={[styles.chip, {borderColor: palette.accent}]}
          onPress={() => navigation.navigate('ApiConfig')}>
          <Text style={[styles.chipText, {color: palette.accent}]}>
            API Config
          </Text>
        </Pressable>
        <Pressable
          style={[styles.chip, {borderColor: palette.accent}]}
          onPress={onShowToken}>
          <Text style={[styles.chipText, {color: palette.accent}]}>
            Keychain Demo
          </Text>
        </Pressable>
      </View>

      {/* Phase C 功能模組快速入口 */}
      <Text style={[styles.sectionLabel, {color: text}]}>Phase C 功能模組</Text>
      <View style={styles.row}>
        <Pressable
          style={[styles.chip, {borderColor: palette.accent}]}
          onPress={() => navigation.navigate('Camera')}>
          <Text style={[styles.chipText, {color: palette.accent}]}>📷 相機</Text>
        </Pressable>
        <Pressable
          style={[styles.chip, {borderColor: palette.accent}]}
          onPress={() => navigation.navigate('PhotoGallery')}>
          <Text style={[styles.chipText, {color: palette.accent}]}>🖼 相簿</Text>
        </Pressable>
        <Pressable
          style={[styles.chip, {borderColor: palette.accent}]}
          onPress={() => navigation.navigate('QRScanner')}>
          <Text style={[styles.chipText, {color: palette.accent}]}>📱 QR</Text>
        </Pressable>
      </View>
      <View style={styles.row}>
        <Pressable
          style={[styles.chip, {borderColor: palette.accent}]}
          onPress={() => navigation.navigate('BLE')}>
          <Text style={[styles.chipText, {color: palette.accent}]}>🔵 BLE</Text>
        </Pressable>
        <Pressable
          style={[styles.chip, {borderColor: palette.accent}]}
          onPress={() =>
            navigation.navigate('DocumentViewer', {
              url: 'https://reactnative.dev',
              title: 'React Native 文件',
            })
          }>
          <Text style={[styles.chipText, {color: palette.accent}]}>📄 文件</Text>
        </Pressable>
        <Pressable
          style={[styles.chip, {borderColor: palette.accent}]}
          onPress={() => navigation.navigate('FileBrowser')}>
          <Text style={[styles.chipText, {color: palette.accent}]}>🌐 檔案</Text>
        </Pressable>
      </View>

      {/* Phase D 功能模組快速入口 */}
      <Text style={[styles.sectionLabel, {color: text}]}>Phase D 功能模組</Text>
      <View style={styles.row}>
        <Pressable
          style={[styles.chip, {borderColor: palette.accent}]}
          onPress={() => navigation.navigate('ControlPanel')}>
          <Text style={[styles.chipText, {color: palette.accent}]}>🎛️ 控制台</Text>
        </Pressable>
      </View>

      {/* 功能清單 */}
      <View style={styles.listWrap}>
        {FEATURES.map(f => (
          <View key={f.id} style={styles.featureRow}>
            <Text style={f.done ? styles.doneIcon : styles.pendingIcon}>
              {f.done ? '✅' : '⬜'}
            </Text>
            <Text
              style={[
                styles.featureLabel,
                {color: f.done ? text : palette.muted},
              ]}>
              {f.id}. {f.label}
            </Text>
            <Text style={styles.phaseTag}>P{f.phase}</Text>
          </View>
        ))}
      </View>

      {/* 登出 */}
      <Pressable
        style={[styles.logoutButton, isLoggingOut && styles.logoutButtonDisabled]}
        onPress={onLogout}
        disabled={isLoggingOut}>
        <Text style={styles.logoutText}>
          {isLoggingOut ? 'Logging out...' : 'Logout'}
        </Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: {flex: 1},
  content: {
    padding: 20,
    paddingBottom: 40,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
  },
  meta: {
    marginTop: 4,
    fontSize: 13,
  },
  row: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 14,
    marginBottom: 4,
  },
  chip: {
    borderWidth: 1,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  chipText: {
    fontSize: 13,
    fontWeight: '600',
  },
  listWrap: {
    marginTop: 16,
    gap: 8,
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  doneIcon: {fontSize: 14},
  pendingIcon: {fontSize: 14},
  featureLabel: {
    flex: 1,
    fontSize: 13,
  },
  phaseTag: {
    fontSize: 11,
    color: '#94A3B8',
    fontWeight: '600',
  },
  logoutButton: {
    marginTop: 28,
    backgroundColor: '#BE123C',
    borderRadius: 8,
    alignItems: 'center',
    paddingVertical: 12,
  },
  logoutButtonDisabled: {
    opacity: 0.6,
  },
  logoutText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  sectionLabel: {
    fontSize: 13,
    fontWeight: '700',
    marginTop: 16,
    marginBottom: 4,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
});

