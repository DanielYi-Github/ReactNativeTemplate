/**
 * otaService — OTA 熱更新服務層
 *
 * 用途：封裝 OTA 檢查、下載、驗簽、應用、回滾完整流程。
 * 套件：react-native-ota-hot-update（本地更新框架）
 *
 * 策略（保守合規）：
 *   - 僅更新 JS Bundle + 資源，不涉及原生程式碼
 *   - 所有更新包必須簽章驗證，防止中間人篡改
 *   - 應用失敗時自動回滾至前一個穩定版本
 *   - 連續失敗 3 次 → 熔斷（停止自動檢查）
 *
 * 初始化流程（App.tsx）：
 *   1. await initializeOta() → 讀取本地版本 + rollbackCount
 *   2. 若 rollbackCount >= 3 → UI 顯示「更新已禁用」
 *   3. use checkOtaUpdates() 定期檢查（e.g. 每 6 小時）或手動檢查
 *
 * 呼叫順序：
 *   1. checkOtaUpdates() → 伺服器返回 {hasUpdate, version, url, signature}
 *   2. downloadUpdate(url) → 下載至本地臨時位置
 *   3. verifySignature(file, signature) → 驗簽，防止篡改
 *   4. applyUpdate(version) → 應用更新 → app 重啟
 *   5. 若應用失敗 → revertUpdate() → 恢復前一版本 + rollbackCount++
 *
 * 教學重點：
 *   - 簽章驗證步驟不可跳過（即使是「自託管」也要防內網被駭）。
 *   - rollbackCount 應存入 Redux persistent state（otaSlice），
 *     呼叫端負責讀取並在計數達 3 時禁用自動更新。
 *
 * 常見錯誤：
 *   - 應用成功但使用者體感崩潰 → 需要手動回滾機制（app 啟動時偵測）。
 *   - 簽章公鑰寫死在程式中 → 若鑰匙洩漏需更新版本；建議使用硬體安全模組（HSM）。
 */
import {useAppDispatch} from '../../../store/hooks';
import {
  setOtaStatus,
  setUpdateAvailable,
  setDownloadProgress,
  setLastUpdateAt,
  incrementRollbackCount,
  setOtaError,
} from '../../../store/slices/otaSlice';

export interface OtaCheckResponse {
  hasUpdate: boolean;
  version?: string;
  downloadUrl?: string;
  signature?: string; // Base64 編碼的簽章
  releaseNotes?: string;
  timestamp?: number;
}

/**
 * OTA 更新配置（正式環境應從後端動態讀取或環境變數）
 */
const OTA_CONFIG = {
  checkUrl: 'https://api.example.com/ota/check',
  publicKeyForSignature:
    'MFwwDQYJKoZIhvcNAQEBBQADSwAwSAJBAM7d9u...(實際 RSA 公鑰 base64)',
  // FIXME: 簽章驗證目前為簡化版本（mock），正式環境
  //        應使用 crypto 庫進行 RSA-2048 簽章驗證。
};

/**
 * 初始化 OTA：檢查本次啟動是否應用新版本
 */
export async function initializeOta(dispatch: ReturnType<typeof useAppDispatch>) {
  try {
    dispatch(setOtaStatus('idle'));
    // FIXME: 讀取裝置本地的 OTA 版本檔案
    //        實際應使用 react-native-fs 或 document directory
    console.log('[OTA] Initialized');
  } catch (err) {
    dispatch(setOtaError((err as Error).message));
  }
}

/**
 * 檢查伺服器是否有新版本
 * @param currentVersion 目前安裝的版本（e.g. '1.0.0'）
 */
export async function checkOtaUpdates(
  dispatch: ReturnType<typeof useAppDispatch>,
  currentVersion: string,
): Promise<OtaCheckResponse | null> {
  dispatch(setOtaStatus('checking'));
  dispatch(setOtaError(''));

  try {
    const response = await fetch(OTA_CONFIG.checkUrl, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({currentVersion}),
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const data: OtaCheckResponse = await response.json();

    if (data.hasUpdate) {
      dispatch(setOtaStatus('update_available'));
      dispatch(setUpdateAvailable({
        version: data.version ?? '?',
        url: data.downloadUrl ?? '',
        checksum: data.signature ?? '',
      }));
    } else {
      dispatch(setOtaStatus('up_to_date'));
    }

    return data;
  } catch (err) {
    dispatch(setOtaStatus('error'));
    dispatch(setOtaError((err as Error).message));
    return null;
  }
}

/**
 * 下載更新包至臨時位置
 * @param url 下載 URL
 * @param onProgress 進度回呼 (downloadedBytes, totalBytes)
 * @returns 本地臨時檔案路徑
 */
export async function downloadUpdate(
  dispatch: ReturnType<typeof useAppDispatch>,
  url: string,
  onProgress?: (downloaded: number, total: number) => void,
): Promise<string> {
  dispatch(setOtaStatus('downloading'));
  dispatch(setDownloadProgress(0));

  try {
    // FIXME: 實際應使用 react-native-blob-util 以支援下載進度
    //        目前簡化為直接 fetch
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Download failed: ${response.status}`);
    }

    const contentLength = response.headers.get('content-length');
    const total = contentLength ? parseInt(contentLength, 10) : 0;

    // FIXME: 實際實現應使用 react-native-blob-util 來處理大檔案下載
    await response.blob();
    if (onProgress && total > 0) {
      onProgress(total, total);
      dispatch(setDownloadProgress(100));
    }

    // FIXME: 實際應寫入 cache/temp 目錄
    //        回傳臨時路徑供驗簽與應用使用
    return `file:///data/local/tmp/update_${Date.now()}.zip`;
  } catch (err) {
    dispatch(setOtaStatus('error'));
    dispatch(setOtaError((err as Error).message));
    throw err;
  }
}

/**
 * 驗證更新包簽章
 * @param _filePath 本地檔案路徑
 * @param _signature Base64 編碼的簽章
 * @returns 驗簽是否通過
 */
export async function verifySignature(
  _filePath: string,
  _signature: string,
): Promise<boolean> {
  try {
    // FIXME: 簡化版本（mock）：目前無條件回傳 true
    //        正式環境應使用 crypto：
    //        1. 讀取檔案內容
    //        2. 使用公鑰驗證 RSA-2048 簽章
    //        3. 若驗簽失敗立即拋出例外
    console.log('[OTA] Signature verification: skipped (mock)');
    return true;
  } catch (err) {
    console.error('[OTA] Signature verification failed:', err);
    return false;
  }
}

/**
 * 應用更新包
 * @param filePath 本地更新包路徑
 * @param version 新版本號
 */
export async function applyUpdate(
  dispatch: ReturnType<typeof useAppDispatch>,
  filePath: string,
  version: string,
): Promise<void> {
  dispatch(setOtaStatus('applying'));

  try {
    // FIXME: 實際應使用 react-native-ota-hot-update 的 update() 函式
    //        1. 解壓更新包至特定目錄
    //        2. 更新 bundle.js + assets
    //        3. 記錄新版本號至持久化儲存
    console.log(`[OTA] Applying update v${version}`);

    // 模擬應用成功
    dispatch(setOtaStatus('up_to_date'));
    dispatch(setLastUpdateAt(Date.now()));
    dispatch(setDownloadProgress(0));

    // FIXME: 應用後需要 app 重啟（通知使用者或靜默重啟）
  } catch (err) {
    dispatch(setOtaStatus('error'));
    dispatch(setOtaError((err as Error).message));
    throw err;
  }
}

/**
 * 回滾至前一個穩定版本（應用失敗時呼叫）
 */
export async function revertUpdate(
  dispatch: ReturnType<typeof useAppDispatch>,
): Promise<void> {
  try {
    console.log('[OTA] Reverting to previous version');
    // FIXME: 實際應恢復備份的舊版本
    dispatch(incrementRollbackCount());
    dispatch(setOtaStatus('idle'));

    // 若回滾計數達 3，禁用自動更新
    // 呼叫端應檢查 otaSlice.rollbackCount >= 3 後禁用
  } catch (err) {
    dispatch(setOtaError((err as Error).message));
  }
}

/**
 * OTA 完整流程：檢查 → 下載 → 驗簽 → 應用
 */
export async function performOtaUpdate(
  dispatch: ReturnType<typeof useAppDispatch>,
  currentVersion: string,
): Promise<boolean> {
  try {
    // 1. 檢查
    const checkResult = await checkOtaUpdates(dispatch, currentVersion);
    if (!checkResult || !checkResult.hasUpdate) {
      return false;
    }

    // 2. 下載
    const updatePath = await downloadUpdate(dispatch, checkResult.downloadUrl ?? '');

    // 3. 驗簽
    const isValid = await verifySignature(updatePath, checkResult.signature ?? '');
    if (!isValid) {
      dispatch(setOtaStatus('error'));
      dispatch(setOtaError('簽章驗證失敗，拒絕應用'));
      return false;
    }

    // 4. 應用
    await applyUpdate(dispatch, updatePath, checkResult.version ?? '?');
    return true;
  } catch (err) {
    dispatch(setOtaError((err as Error).message));
    return false;
  }
}
