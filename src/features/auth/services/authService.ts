/**
 * authService — 登入/登出邏輯與 token 生命週期管理
 *
 * 用途：封裝所有 auth 相關的業務邏輯，包含：
 *   - mock 登入（可替換為真實 API 呼叫）
 *   - token 存入 Keychain
 *   - 登出時清除 Redux + Keychain
 *   - App 啟動時嘗試從 Keychain 還原 session（自動登入）
 *
 * 如何替換為真實 API：
 *   1. 將 mockLogin() 中的 setTimeout 改為 apiClient.post('/auth/login', { username, password })
 *   2. 後端回傳 accessToken + refreshToken → 分別存入 secureStorage
 *   3. apiClient 的 interceptor（src/services/api/client.ts）從 secureStorage.getToken() 取 token
 *
 * 常見錯誤：
 *   - dispatch(loginSuccess) 之前沒有 await secureStorage.setToken() →
 *     Redux 更新了但 Keychain 未完成寫入，下次啟動自動登入失敗。
 *     解法：本服務中確保 setToken 先於 dispatch。
 *
 * 平台差異：
 *   - Android Emulator API < 23 可能無法寫入 Keychain：開發時可改用預設模擬器 API 28+。
 */
import {AppDispatch} from '../../../store';
import {
  loginSuccess,
  logout as logoutAction,
} from '../../../store/slices/authSlice';
import {secureStorage} from '../../../services/storage/secureStorage';

/**
 * mock 登入（延遲 500ms 模擬網路延遲）
 * 可透過 DEMO_USERS 設定允許的帳密組合（僅用於開發展示）。
 */
const DEMO_USERS: Record<string, string> = {
  demo: '123456',
  admin: 'admin',
};

export async function mockLogin(
  dispatch: AppDispatch,
  username: string,
  password: string,
): Promise<void> {
  // 模擬網路延遲
  await new Promise<void>(resolve => setTimeout(resolve, 500));

  const expected = DEMO_USERS[username.toLowerCase()];
  if (!expected || expected !== password) {
    throw new Error('帳號或密碼錯誤');
  }

  const token = `mock-jwt-${username}-${Date.now()}`;

  // 1. 先寫入 Keychain，確保持久化成功後再更新 Redux
  await secureStorage.setToken(token);

  // 2. 更新 Redux 狀態（觸發 UI 導向主頁）
  dispatch(loginSuccess({token, username}));
}

/**
 * 登出：清除 Redux + Keychain 全部 auth 資料
 */
export async function logout(dispatch: AppDispatch): Promise<void> {
  await secureStorage.clearAll();
  dispatch(logoutAction());
}

/**
 * App 啟動時嘗試從 Keychain 還原 session（靜默自動登入）
 * 若 token 存在，更新 Redux；否則不做任何事（保持未登入狀態）。
 *
 * 呼叫位置：src/app/App.tsx 中 initializeDatabase() 完成後。
 */
export async function restoreSession(
  dispatch: AppDispatch,
): Promise<void> {
  const token = await secureStorage.getToken();
  if (!token) {
    return;
  }
  // TODO: 真實 API 場景應在此驗證 token 有效性（呼叫 /auth/me 或解析 JWT expiry）
  // 目前 mock 模式：token 存在即視為有效，從 token 字串提取 username
  const parts = token.split('-');
  const username = parts[2] ?? 'user';
  dispatch(loginSuccess({token, username}));
}
