/**
 * useCameraPermission — 相機權限狀態管理 Hook
 *
 * 用途：在元件掛載時自動請求相機權限，並提供當前授權狀態。
 * 依賴：permissionService.requestCameraPermission
 *
 * 使用方式：
 *   const { granted, requesting, requestPermission } = useCameraPermission();
 *   if (!granted) return <PermissionDeniedView onRetry={requestPermission} />;
 *
 * 教學重點：
 *   - 將「請求 → 回饋 → 重試」邏輯封裝在 Hook 中，Screen 只關心「有沒有授權」。
 */
import {useState, useCallback} from 'react';
import {requestCameraPermission} from '../../../services/permission/permissionService';

export interface CameraPermissionState {
  /** 是否已獲得相機權限 */
  granted: boolean;
  /** 是否正在等待使用者回應系統對話框 */
  requesting: boolean;
  /** 手動觸發權限請求（使用者拒絕後可再次呼叫） */
  requestPermission: () => Promise<void>;
}

export function useCameraPermission(): CameraPermissionState {
  const [granted, setGranted] = useState(false);
  const [requesting, setRequesting] = useState(false);

  const requestPermission = useCallback(async () => {
    setRequesting(true);
    try {
      const ok = await requestCameraPermission();
      setGranted(ok);
    } finally {
      setRequesting(false);
    }
  }, []);

  return {granted, requesting, requestPermission};
}
