/**
 * otaSlice — OTA 熱更新狀態管理
 *
 * 用途：追蹤 OTA 更新檢查、下載進度、驗簽結果與回滾計數。
 * 初始化：App 進入前景時呼叫 OTAService.checkForUpdate()，由服務層寫入此 slice。
 * 呼叫順序：
 *   1. App 啟動/進入前景 → OTAService.checkForUpdate()
 *   2. 有更新 → dispatch(setUpdateAvailable({ version, url, checksum }))
 *   3. 用戶確認 → OTAService.downloadAndApply() → dispatch(setDownloadProgress(n))
 *   4. 驗簽成功 → dispatch(setLastUpdateAt(ts)) → 熱重載
 *   5. 驗簽失敗 → dispatch(incrementRollbackCount()) → 回滾上一版本
 *   6. 連續失敗 >= 3 → OTAService 熔斷，不再自動更新（防止壞包循環）
 *
 * 常見錯誤：
 *   - 更新失敗但未 rollback → App 啟動後白屏。解法：OTAService 檢測啟動失敗次數並自動回滾。
 *   - checksum 欄位留空 → 驗簽永遠通過，喪失安全保護。
 *
 * 平台差異：
 *   - Android: 使用 react-native-ota-hot-update，熱更新無審核限制。
 *   - iOS: 熱更新受 App Store Review Guidelines 2.5.2 約束，僅限 JS/資源。
 */
import {createSlice, PayloadAction} from '@reduxjs/toolkit';

export interface OtaUpdateInfo {
  /** 遠端版本號 */
  version: string;
  /** JS bundle 下載 URL */
  url: string;
  /** hex 或 base64 格式的 bundle checksum（用於驗簽） */
  checksum: string;
  /** 版本說明 */
  description?: string;
}

export type OtaStatus =
  | 'idle'
  | 'checking'
  | 'update_available'
  | 'downloading'
  | 'verifying'
  | 'applying'
  | 'up_to_date'
  | 'error';

export interface OtaState {
  status: OtaStatus;
  /** 可用更新資訊（尚未下載） */
  availableUpdate: OtaUpdateInfo | null;
  /** 下載進度 0–100 */
  downloadProgress: number;
  /** 最後一次成功更新的 timestamp（ms） */
  lastUpdateAt: number | null;
  /** 本機目前 JS bundle 版本 */
  currentVersion: string | null;
  /** 連續失敗回滾次數（≥ 3 時熔斷） */
  rollbackCount: number;
  /** 最後錯誤訊息 */
  errorMessage: string | null;
  /** OTA 功能整體開關 */
  enabled: boolean;
}

const initialState: OtaState = {
  status: 'idle',
  availableUpdate: null,
  downloadProgress: 0,
  lastUpdateAt: null,
  currentVersion: null,
  rollbackCount: 0,
  errorMessage: null,
  enabled: true,
};

const otaSlice = createSlice({
  name: 'ota',
  initialState,
  reducers: {
    setOtaStatus(state, action: PayloadAction<OtaStatus>) {
      state.status = action.payload;
    },
    setUpdateAvailable(state, action: PayloadAction<OtaUpdateInfo>) {
      state.availableUpdate = action.payload;
      state.status = 'update_available';
    },
    clearAvailableUpdate(state) {
      state.availableUpdate = null;
      state.status = 'idle';
    },
    setDownloadProgress(state, action: PayloadAction<number>) {
      state.downloadProgress = action.payload;
      state.status = 'downloading';
    },
    setLastUpdateAt(state, action: PayloadAction<number>) {
      state.lastUpdateAt = action.payload;
      state.currentVersion = state.availableUpdate?.version ?? state.currentVersion;
      state.availableUpdate = null;
      state.rollbackCount = 0;
      state.downloadProgress = 0;
      state.status = 'idle';
    },
    setCurrentVersion(state, action: PayloadAction<string>) {
      state.currentVersion = action.payload;
    },
    /** 回滾計數+1；OTAService 根據此值決定是否熔斷 */
    incrementRollbackCount(state) {
      state.rollbackCount += 1;
    },
    setOtaError(state, action: PayloadAction<string>) {
      state.errorMessage = action.payload;
      state.status = 'error';
    },
    clearOtaError(state) {
      state.errorMessage = null;
    },
    setOtaEnabled(state, action: PayloadAction<boolean>) {
      state.enabled = action.payload;
    },
  },
});

export const {
  setOtaStatus,
  setUpdateAvailable,
  clearAvailableUpdate,
  setDownloadProgress,
  setLastUpdateAt,
  setCurrentVersion,
  incrementRollbackCount,
  setOtaError,
  clearOtaError,
  setOtaEnabled,
} = otaSlice.actions;
export default otaSlice.reducer;
