/**
 * themeSlice — 主題狀態管理
 *
 * 用途：統一管理 App 亮/暗模式選擇，支援「跟隨系統」選項。
 * 初始化：Redux store 建立時自動載入，預設 'system'（跟隨系統）。
 * 呼叫順序：store 初始化 → 讀取 system colorScheme → 決定實際顏色。
 *
 * 常見錯誤：
 *   - 只改 Redux 狀態而未更新 StatusBar 顏色 → 在 RootNavigator 監聽 themeMode。
 *   - 以為 'system' 等於 'light'，但深夜切換後不更新 → 需訂閱 Appearance.addChangeListener。
 *
 * 平台差異：
 *   - Android: 需 API 29+ 才有原生 dark mode 系統層支援。
 *   - iOS: 所有 iOS 13+ 均支援。
 */
import {createSlice, PayloadAction} from '@reduxjs/toolkit';

/** 用戶可選的主題模式 */
export type ThemeMode = 'light' | 'dark' | 'system';

export interface ThemeState {
  /** 用戶選擇的主題偏好，'system' 代表跟隨裝置設定 */
  mode: ThemeMode;
}

const initialState: ThemeState = {
  mode: 'system',
};

const themeSlice = createSlice({
  name: 'theme',
  initialState,
  reducers: {
    /**
     * 設定主題模式
     * @example dispatch(setThemeMode('dark'))
     */
    setThemeMode(state, action: PayloadAction<ThemeMode>) {
      state.mode = action.payload;
    },
  },
});

export const {setThemeMode} = themeSlice.actions;
export default themeSlice.reducer;
