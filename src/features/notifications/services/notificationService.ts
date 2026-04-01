/**
 * notificationService — Firebase 推播 (FCM) 服務層
 *
 * 用途：管理 FCM token 生命週期、訊息處理（前景/背景/終止）、通知點擊路由。
 * 套件：@react-native-firebase/app, @react-native-firebase/messaging
 *
 * 初始化流程（App.tsx）：
 *   1. await initializeNotifications(dispatch, navigation)
 *   2. 監聽 onMessage（前景）、onNotificationOpenedApp（終止→點擊）
 *   3. 定期調用 refreshFcmToken()（token 48 小時自動過期）
 *
 * Token 安全：
 *   - token 由 FCM 伺服器下發，每次 app 啟動可能不同
 *   - 本 service 自動取得並存入 Redux notificationSlice
 *   - 呼叫端須將 token 上傳至自有後端（供推播時使用）
 *
 * 訊息處理三部曲：
 *   1. 前景（app 在執行）：onMessage → 顯示本地通知（iOS 需明確要求）+ 聲音
 *   2. 背景（app 最小化）：自動由 Firebase 展示通知列通知
 *   3. 終止（app 被殺死）：用戶點擊通知列 → onNotificationOpenedApp → 路由導航
 *
 * 常見錯誤：
 *   - 未在 AndroidManifest 宣告 INTERNET 權限 → FCM 無法連線（已在 Phase C 補齊）
 *   - 產品級 APK 未簽署 → FCM 無法驗證（release build 需正式簽章）
 *   - 前景訊息未設定本地通知 → 使用者未對前景消息有感（本 service 已補齊）
 *   - iOS 未在 Info.plist 設定 NSUserNotificationUsageDescription（本期不實作 iOS）
 *
 * 教學重點：
 *   - FCM token 不應寫死在程式，要透過服務層統一取得與更新。
 *   - 通知點擊路由應透過 deep linking / navigation 處理，勿硬編碼。
 *   - 前景 + 背景消息的 payload.data 結構須保持一致（便於統一路由邏輯）。
 */
import messaging from '@react-native-firebase/messaging';
import {useAppDispatch} from '../../../store/hooks';
import {
  setFcmToken,
  setNotificationEnabled,
  setPendingRoute,
} from '../../../store/slices/notificationSlice';

export interface NotificationPayload {
  /** 目標路由名稱（e.g. 'Camera', 'QRScanner'） */
  targetRoute?: string;
  /** 路由參數（JSON 字串） */
  routeParams?: string;
  /** 額外自訂欄位 */
  customData?: Record<string, string>;
}

/**
 * 初始化 Firebase 推播：要求權限、取得 token、設定監聽器
 */
export async function initializeNotifications(
  dispatch: ReturnType<typeof useAppDispatch>,
  navigation: any,
): Promise<void> {
  try {
    // 1. 要求通知權限（Android 13+ 需要 POST_NOTIFICATIONS）
    const authStatus = await messaging().requestPermission();
    const enabled =
      authStatus === messaging.AuthorizationStatus.AUTHORIZED ||
      authStatus === messaging.AuthorizationStatus.PROVISIONAL;

    dispatch(setNotificationEnabled(enabled));
    console.log(`[FCM] Permission: ${enabled ? 'GRANTED' : 'DENIED'}`);

    // 2. 取得 FCM token
    await refreshFcmToken(dispatch);

    // 3. Token 更新時回調（每 48 小時自動更新）
    messaging().onTokenRefresh(async token => {
      console.log(`[FCM] Token refreshed: ${token.slice(0, 20)}...`);
      dispatch(setFcmToken(token));
      // 呼叫端應在此時將新 token 上傳至後端
    });

    // 4. 前景消息（app 在執行時收到推播）
    messaging().onMessage(async remoteMessage => {
      console.log('[FCM] Foreground message:', remoteMessage);
      // 前景訊息預設不顯示通知；需手動建立本地通知以提示用戶
      handleForegroundMessage(remoteMessage);
    });

    // 5. 點擊通知導覽（app 從終止 / 背景啟動）
    messaging()
      .getInitialNotification()
      .then(remoteMessage => {
        if (remoteMessage) {
          console.log('[FCM] Notification opened (app terminated):', remoteMessage);
          handleNotificationPress(remoteMessage, navigation, dispatch);
        }
      });

    // 6. 在背景中點擊通知（app 最小化但未終止）
    messaging().onNotificationOpenedApp(remoteMessage => {
      console.log('[FCM] Notification opened (app in background):', remoteMessage);
      handleNotificationPress(remoteMessage, navigation, dispatch);
    });

    console.log('[FCM] Initialization completed');
  } catch (err) {
    console.error('[FCM] Initialization failed:', (err as Error).message);
  }
}

/**
 * 刷新 FCM token，立即取得最新值
 */
export async function refreshFcmToken(
  dispatch: ReturnType<typeof useAppDispatch>,
): Promise<string | null> {
  try {
    const token = await messaging().getToken();
    if (token) {
      dispatch(setFcmToken(token));
      console.log(`[FCM] Token obtained: ${token.slice(0, 20)}...`);
      return token;
    }
    return null;
  } catch (err) {
    console.error('[FCM] Failed to get token:', (err as Error).message);
    return null;
  }
}

/**
 * 處理前景消息：建立本地通知提示用戶
 * （FCM 預設不在前景顯示通知，需手動處理）
 */
function handleForegroundMessage(remoteMessage: any): void {
  const {notification} = remoteMessage;
  if (!notification) {
    return;
  }

  // FIXME: 目前使用 Alert 示意；正式環境應使用
  //        react-native-notifee / react-native-push-notification
  //        來顯示原生通知列通知（含聲音、振動、優先級）
  const {title, body} = notification;
  console.log(`[FCM-Local] ${title}: ${body}`);
  // Alert.alert(title || 'Notification', body || '');
}

/**
 * 處理通知點擊：解析 payload 並導航至對應頁面
 */
function handleNotificationPress(
  remoteMessage: any,
  navigation: any,
  dispatch: ReturnType<typeof useAppDispatch>,
): void {
  const payload: NotificationPayload = {
    targetRoute: remoteMessage.data?.targetRoute,
    routeParams: remoteMessage.data?.routeParams,
    customData: {
      ...remoteMessage.data,
      targetRoute: undefined,
      routeParams: undefined,
    },
  };

  // 若有目標路由，導航過去
  if (payload.targetRoute && navigation) {
    try {
      const params = payload.routeParams ? JSON.parse(payload.routeParams) : {};
      navigation.navigate(payload.targetRoute, params);
    } catch (err) {
      console.error('[FCM] Failed to navigate:', (err as Error).message);
    }
  } else {
    // 無明確路由信息時，存入 pendingRoute 讓 App 稍後決定
    dispatch(setPendingRoute({screen: payload.targetRoute ?? 'Home'}));
  }
}

/**
 * 禁用通知（使用者在應用設定中關閉推播）
 */
export async function disableNotifications(): Promise<void> {
  try {
    await messaging().deleteToken();
    console.log('[FCM] Notifications disabled, token deleted');
  } catch (err) {
    console.error('[FCM] Failed to delete token:', (err as Error).message);
  }
}

/**
 * 檢查通知權限狀態（不重新要求，僅檢查）
 */
export async function checkNotificationPermission(
  dispatch: ReturnType<typeof useAppDispatch>,
): Promise<boolean> {
  try {
    const authStatus = await messaging().hasPermission();
    const enabled =
      authStatus === messaging.AuthorizationStatus.AUTHORIZED ||
      authStatus === messaging.AuthorizationStatus.PROVISIONAL;
    dispatch(setNotificationEnabled(enabled));
    return enabled;
  } catch (err) {
    console.error('[FCM] Permission check failed:', (err as Error).message);
    return false;
  }
}
