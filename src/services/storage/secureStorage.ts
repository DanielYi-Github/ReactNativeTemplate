/**
 * secureStorage — Keychain / Android Keystore 安全儲存服務
 *
 * 用途：存放敏感資訊（token、密碼、私鑰），利用 react-native-keychain
 *       在 Android 使用 EncryptedSharedPreferences + Keystore，
 *       在 iOS 使用 Keychain Services（Secure Enclave 硬體加密）。
 *
 * 與 localStorage 的差異：
 *   - localStorage (AsyncStorage)：未加密，適合存放非敏感偏好設定。
 *   - secureStorage (Keychain)：硬體/OS 層加密，適合存放 token、密碼。
 *
 * 初始化：不需要顯式初始化，首次呼叫 set 即可使用。
 *
 * 呼叫順序（登入流程）：
 *   1. 登入成功 → secureStorage.setToken(token)
 *   2. API client 在每次請求前 → secureStorage.getToken()
 *   3. 登出 → secureStorage.clearToken()
 *
 * 常見錯誤：
 *   - Android 模擬器（API 21-27）：可能不支援硬體 Keystore，Fall back 到軟體加密，仍安全。
 *   - Biometric auth 鎖定 Keychain entry：若 accessControl 設定 BIOMETRY，
 *     在沒有生物辨識的裝置會拋出例外 → 本服務採最低 NONE 存取控制，可視需求升級。
 *   - 卸載 App 後 iOS Keychain 資料仍存在（預設）→ 若需要清除，在 App 首次啟動時檢查版本並清除舊資料。
 *
 * 平台差異：
 *   - Android: EncryptedSharedPreferences 加密，Keystore 管理金鑰。
 *   - iOS: System Keychain，預設 kSecAttrAccessibleWhenUnlocked。
 *
 * 安全注意：
 *   - 不要把 token 印出到 log／console，即使是 dev mode。
 *   - service 名稱需全域唯一；使用反向域名格式：com.appname.category。
 */
import * as Keychain from 'react-native-keychain';

/** Keychain 中各類型資料的服務名稱（namespace 隔離） */
const SERVICE_NAMES = {
  AUTH_TOKEN: 'com.reactnativetemplate.auth.token',
  REFRESH_TOKEN: 'com.reactnativetemplate.auth.refresh',
  SERVER_CREDENTIALS: 'com.reactnativetemplate.server.credentials',
} as const;

type ServiceKey = keyof typeof SERVICE_NAMES;

/**
 * 儲存 access token
 * @param token JWT 或其他 access token 字串
 */
async function setToken(token: string): Promise<void> {
  await Keychain.setGenericPassword('accessToken', token, {
    service: SERVICE_NAMES.AUTH_TOKEN,
    accessible: Keychain.ACCESSIBLE.WHEN_UNLOCKED,
  });
}

/**
 * 取得 access token，若不存在或發生錯誤則回傳 null
 */
async function getToken(): Promise<string | null> {
  try {
    const result = await Keychain.getGenericPassword({
      service: SERVICE_NAMES.AUTH_TOKEN,
    });
    return result ? result.password : null;
  } catch {
    return null;
  }
}

/**
 * 清除 access token（登出時使用）
 */
async function clearToken(): Promise<void> {
  await Keychain.resetGenericPassword({service: SERVICE_NAMES.AUTH_TOKEN});
}

/**
 * 儲存 refresh token
 */
async function setRefreshToken(token: string): Promise<void> {
  await Keychain.setGenericPassword('refreshToken', token, {
    service: SERVICE_NAMES.REFRESH_TOKEN,
    accessible: Keychain.ACCESSIBLE.WHEN_UNLOCKED,
  });
}

/**
 * 取得 refresh token
 */
async function getRefreshToken(): Promise<string | null> {
  try {
    const result = await Keychain.getGenericPassword({
      service: SERVICE_NAMES.REFRESH_TOKEN,
    });
    return result ? result.password : null;
  } catch {
    return null;
  }
}

/**
 * 清除 refresh token
 */
async function clearRefreshToken(): Promise<void> {
  await Keychain.resetGenericPassword({service: SERVICE_NAMES.REFRESH_TOKEN});
}

/**
 * 儲存伺服器連線憑證（帳號/密碼或 API Key）
 * @param serverKey 伺服器唯一識別（e.g. "192.168.1.100:445"）
 * @param username 帳號或 "apikey"
 * @param secret 密碼或 API Key 值
 */
async function setServerCredential(
  serverKey: string,
  username: string,
  secret: string,
): Promise<void> {
  await Keychain.setInternetCredentials(serverKey, username, secret);
}

/**
 * 取得伺服器連線憑證
 */
async function getServerCredential(
  serverKey: string,
): Promise<{username: string; secret: string} | null> {
  try {
    const result = await Keychain.getInternetCredentials(serverKey);
    if (!result) {
      return null;
    }
    return {username: result.username, secret: result.password};
  } catch {
    return null;
  }
}

/**
 * 清除伺服器連線憑證
 */
async function clearServerCredential(serverKey: string): Promise<void> {
  await Keychain.resetInternetCredentials({server: serverKey});
}

/**
 * 登出時清除全部 auth 相關資料
 */
async function clearAll(): Promise<void> {
  const services: ServiceKey[] = ['AUTH_TOKEN', 'REFRESH_TOKEN'];
  await Promise.all(
    services.map(key =>
      Keychain.resetGenericPassword({service: SERVICE_NAMES[key]}),
    ),
  );
}

/**
 * 取得裝置所支援的生物辨識類型（用於 UI 顯示，e.g. "指紋" / "Face ID"）
 */
async function getSupportedBiometry(): Promise<Keychain.BIOMETRY_TYPE | null> {
  return Keychain.getSupportedBiometryType();
}

export const secureStorage = {
  setToken,
  getToken,
  clearToken,
  setRefreshToken,
  getRefreshToken,
  clearRefreshToken,
  setServerCredential,
  getServerCredential,
  clearServerCredential,
  clearAll,
  getSupportedBiometry,
};
