/**
 * CameraScreen — 拍照功能畫面
 *
 * 用途：請求相機權限 → 呼叫裝置相機 → 將結果存入 SQLite photoRepository → 導覽至相簿。
 * 套件：react-native-image-picker（launchCamera）
 * 依賴：photoRepository.insertPhoto、useCameraPermission
 *
 * 初始化：由 RootNavigator 以 native-stack 管理，無需額外設定。
 *
 * 呼叫順序：
 *   1. 畫面掛載 → onMount 自動呼叫 requestPermission()
 *   2. 使用者點「開啟相機」→ launchCamera() → 裝置原生相機啟動
 *   3. 拍照完成 → insertPhoto() 存入 SQLite → 導至 PhotoGallery
 *
 * 常見錯誤：
 *   - 使用者拒絕權限後點擊拍照：顯示引導說明，提供「設定」快捷按鈕。
 *   - launchCamera 回傳 didCancel = true：使用者取消，不做任何操作。
 *   - 模擬器沒有實體相機：回傳錯誤，改用 launchImageLibrary 測試。
 *
 * 平台差異：
 *   - Android：CAMERA 權限由本 Screen 請求；儲存至 DCIM 需 WRITE_EXTERNAL_STORAGE（API ≤ 29）。
 *   - iOS：NSCameraUsageDescription 需在 Info.plist 宣告（本期不實作）。
 *
 * 教學重點：
 *   - saveToPhotos: true → 同時寫入裝置相冊（Android DCIM）與 App 私有資料庫。
 *   - UUID 由 Date.now().toString(36) 簡易產生；正式環境改用 uuid 套件。
 */
import React, {useEffect} from 'react';
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  Alert,
  useColorScheme,
} from 'react-native';
import {launchCamera, launchImageLibrary} from 'react-native-image-picker';
import {useCameraPermission} from '../hooks/useCameraPermission';
import {insertPhoto} from '../../../services/database/repositories/photoRepository';
import {palette} from '../../../theme/tokens';

export function CameraScreen({navigation}: {navigation: any}) {
  const isDark = useColorScheme() === 'dark';
  const bg = isDark ? palette.darkBg : palette.lightBg;
  const text = isDark ? palette.textDark : palette.textLight;

  const {granted, requesting, requestPermission} = useCameraPermission();

  // 掛載時自動請求相機權限
  useEffect(() => {
    requestPermission();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** 拍照並存入資料庫 */
  const onTakePhoto = async () => {
    if (!granted) {
      Alert.alert(
        '缺少相機權限',
        '請至「設定 > 應用程式 > ReactNativeTemplate > 權限」開啟相機。',
      );
      return;
    }

    const result = await launchCamera({
      mediaType: 'photo',
      quality: 0.9,
      saveToPhotos: true, // 同步寫入裝置相簿
    });

    if (result.didCancel || !result.assets?.[0]) {
      return; // 使用者取消，靜默處理
    }
    if (result.errorCode) {
      Alert.alert('相機錯誤', result.errorMessage ?? result.errorCode);
      return;
    }

    const asset = result.assets[0];
    // 簡易 UUID（教學用；正式環境請使用 uuid 套件）
    const id = `photo_${Date.now().toString(36)}`;

    insertPhoto({
      id,
      uri: asset.uri ?? '',
      thumbnail: null,
      width: asset.width ?? null,
      height: asset.height ?? null,
      fileSize: asset.fileSize ?? null,
      mimeType: asset.type ?? 'image/jpeg',
      createdAt: Date.now(),
    });

    navigation.navigate('PhotoGallery');
  };

  /** 從相簿選取（模擬器無相機時的替代方案） */
  const onPickFromGallery = async () => {
    const result = await launchImageLibrary({
      mediaType: 'photo',
      selectionLimit: 10,
    });

    if (result.didCancel || !result.assets?.length) {
      return;
    }
    if (result.errorCode) {
      Alert.alert('相簿錯誤', result.errorMessage ?? result.errorCode);
      return;
    }

    for (const asset of result.assets) {
      const id = `photo_${Date.now().toString(36)}_${Math.random()
        .toString(36)
        .slice(2, 6)}`;
      insertPhoto({
        id,
        uri: asset.uri ?? '',
        thumbnail: null,
        width: asset.width ?? null,
        height: asset.height ?? null,
        fileSize: asset.fileSize ?? null,
        mimeType: asset.type ?? 'image/jpeg',
        createdAt: Date.now(),
      });
    }

    navigation.navigate('PhotoGallery');
  };

  if (requesting) {
    return (
      <View style={[styles.center, {backgroundColor: bg}]}>
        <ActivityIndicator size="large" color={palette.accent} />
        <Text style={[styles.hint, {color: text}]}>請求相機權限中…</Text>
      </View>
    );
  }

  return (
    <View style={[styles.container, {backgroundColor: bg}]}>
      <Text style={[styles.title, {color: text}]}>📷 相機功能</Text>
      <Text style={[styles.hint, {color: palette.muted}]}>
        權限狀態：{granted ? '✅ 已授權' : '❌ 未授權'}
      </Text>

      {!granted && (
        <Pressable style={styles.btn} onPress={requestPermission}>
          <Text style={styles.btnText}>重新申請相機權限</Text>
        </Pressable>
      )}

      <Pressable style={[styles.btn, !granted && styles.btnDisabled]} onPress={onTakePhoto} disabled={!granted}>
        <Text style={styles.btnText}>🔴 開啟相機拍照</Text>
      </Pressable>

      <Pressable style={styles.btnSecondary} onPress={onPickFromGallery}>
        <Text style={[styles.btnText, {color: palette.accent}]}>
          📁 從相簿選取（模擬器測試用）
        </Text>
      </Pressable>

      <Pressable style={styles.btnSecondary} onPress={() => navigation.navigate('PhotoGallery')}>
        <Text style={[styles.btnText, {color: palette.accent}]}>→ 查看相簿</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 24,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    marginBottom: 12,
  },
  hint: {
    fontSize: 14,
    marginBottom: 20,
  },
  btn: {
    backgroundColor: palette.accent,
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
    marginBottom: 12,
  },
  btnDisabled: {
    opacity: 0.4,
  },
  btnSecondary: {
    borderWidth: 1.5,
    borderColor: palette.accent,
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
    marginBottom: 12,
  },
  btnText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
  },
});
