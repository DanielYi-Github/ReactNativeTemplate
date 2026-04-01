/**
 * permissionService — 統一 Android 執行時權限請求介面
 *
 * 用途：封裝 PermissionsAndroid API，避免各功能模組散落各地的權限請求程式碼。
 * 平台：Android（iOS 權限由系統對話框在模組初始化時自動觸發，另行處理）。
 *
 * 使用流程：
 *   1. 在功能畫面 useEffect 或 onPress 中呼叫本模組的 request* 函式。
 *   2. 若回傳 false，顯示說明對話框引導使用者至「設定 > 應用程式」手動開啟。
 *   3. 永不假設權限已授予；每次需要時都應先檢查再操作。
 *
 * 常見錯誤：
 *   - Android 12+（API 31+）BLUETOOTH_SCAN 與 BLUETOOTH_CONNECT 是全新權限，
 *     舊版 BLUETOOTH / BLUETOOTH_ADMIN 只適用於 API ≤ 30。
 *   - targetSdkVersion < 31 時 BLUETOOTH_SCAN 呼叫會崩潰；本專案 targetSdk = 36，安全。
 *
 * 教學重點：
 *   - 使用 requestMultiple 一次請求多個權限，避免多次彈窗打斷使用者。
 *   - RESULTS.GRANTED 字串常數等同 'granted'，可直接比對。
 */
import {PermissionsAndroid, Platform} from 'react-native';

/** 請求相機拍照權限（拍照 + 存取媒體庫）。 */
export async function requestCameraPermission(): Promise<boolean> {
  if (Platform.OS !== 'android') {
    return true; // iOS 由模組自行處理
  }

  const permissions: string[] = [PermissionsAndroid.PERMISSIONS.CAMERA];

  // Android 13+ 換成 READ_MEDIA_IMAGES，舊版使用 READ_EXTERNAL_STORAGE
  if (Platform.Version >= 33) {
    permissions.push(PermissionsAndroid.PERMISSIONS.READ_MEDIA_IMAGES);
  } else {
    permissions.push(PermissionsAndroid.PERMISSIONS.READ_EXTERNAL_STORAGE);
  }

  const results = await PermissionsAndroid.requestMultiple(permissions as any);
  return Object.values(results).every(
    r => r === PermissionsAndroid.RESULTS.GRANTED,
  );
}

/** 請求 BLE 掃描與連線所需的全部權限（依 Android 版本動態調整）。 */
export async function requestBlePermissions(): Promise<boolean> {
  if (Platform.OS !== 'android') {
    return true;
  }

  const permissions: string[] = [];

  if (Platform.Version >= 31) {
    // Android 12+：使用新版 BLE 權限
    permissions.push(
      PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
      PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
    );
  } else {
    // Android 11 及以下：舊版藍牙 + 位置（BLE 掃描必須）
    permissions.push(PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION);
  }

  // 6–11 都還需要位置（即使在 12+ 上，仍有許多裝置強制要求）
  if (!permissions.includes(PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION)) {
    permissions.push(PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION);
  }

  const results = await PermissionsAndroid.requestMultiple(permissions as any);
  return Object.values(results).every(
    r => r === PermissionsAndroid.RESULTS.GRANTED,
  );
}
