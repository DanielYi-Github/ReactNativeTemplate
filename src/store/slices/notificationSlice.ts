/**
 * notificationSlice — 推播通知狀態管理
 *
 * 用途：追蹤 FCM token 生命週期、通知開關，以及點擊通知後的跳轉目標（pending route）。
 * 初始化：App 啟動後呼叫 requestPermission 並由 NotificationService 寫入 fcmToken。
 * 呼叫順序：
 *   1. App 啟動 → NotificationService.init()
 *   2. 取得 FCM token → dispatch(setFcmToken(token))
 *   3. 前景通知到達 → dispatch(addPendingMessage(msg))
 *   4. 通知點擊 → dispatch(setPendingRoute(route)) → RootNavigator 消費後 dispatch(clearPendingRoute())
 *
 * 常見錯誤：
 *   - token 重新整理後未更新後端 → 在 onTokenRefresh 回調中再次 dispatch(setFcmToken)。
 *   - pendingRoute 沒有清除 → 造成每次重開 App 都會跳轉到同一頁。
 *
 * 平台差異：
 *   - Android: 需在 AndroidManifest 宣告 <service> 與 <receiver>。
 *   - iOS: 需在 AppDelegate 加入 didRegisterForRemoteNotificationsWithDeviceToken。
 */
import {createSlice, PayloadAction} from '@reduxjs/toolkit';

export interface PendingRoute {
  screen: string;
  params?: Record<string, unknown>;
}

export interface NotificationState {
  /** Firebase Cloud Messaging token，null 代表尚未取得或權限被拒 */
  fcmToken: string | null;
  /** 通知功能開關（用戶層級設定，非系統權限） */
  enabled: boolean;
  /** 通知點擊後待跳轉的頁面，由 Navigator 消費後清除 */
  pendingRoute: PendingRoute | null;
  /** 通知點擊後是否顯示通知角標數量 */
  badgeCount: number;
}

const initialState: NotificationState = {
  fcmToken: null,
  enabled: true,
  pendingRoute: null,
  badgeCount: 0,
};

const notificationSlice = createSlice({
  name: 'notification',
  initialState,
  reducers: {
    /** 儲存 FCM token */
    setFcmToken(state, action: PayloadAction<string>) {
      state.fcmToken = action.payload;
    },
    /** 清除 FCM token（登出時使用） */
    clearFcmToken(state) {
      state.fcmToken = null;
    },
    /** 切換通知開關 */
    setNotificationEnabled(state, action: PayloadAction<boolean>) {
      state.enabled = action.payload;
    },
    /** 設定待跳轉路由（通知點擊時由 NotificationService 呼叫） */
    setPendingRoute(state, action: PayloadAction<PendingRoute>) {
      state.pendingRoute = action.payload;
    },
    /** Navigator 消費後清除跳轉目標 */
    clearPendingRoute(state) {
      state.pendingRoute = null;
    },
    /** 更新角標數量 */
    setBadgeCount(state, action: PayloadAction<number>) {
      state.badgeCount = action.payload;
    },
  },
});

export const {
  setFcmToken,
  clearFcmToken,
  setNotificationEnabled,
  setPendingRoute,
  clearPendingRoute,
  setBadgeCount,
} = notificationSlice.actions;
export default notificationSlice.reducer;
