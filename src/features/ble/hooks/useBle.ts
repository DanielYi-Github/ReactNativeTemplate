/**
 * useBle — BLE 藍牙低功耗管理 Hook
 *
 * 用途：封裝 react-native-ble-plx 的掃描、連線、斷線生命週期，
 *       並同步更新 Redux bleSlice 狀態。
 * 套件：react-native-ble-plx
 *
 * 設計原則（教學重點）：
 *   1. BleManager 單例模式：避免多次建立造成資源洩漏。
 *      使用模組層級 _manager 變數，而非每次 Hook 呼叫重新建立。
 *   2. 掃描超時自動停止：預設 10 秒，防止電池無謂消耗。
 *   3. useEffect cleanup：組件卸載時停止掃描，防止「殭屍掃描」。
 *   4. 錯誤全部存入 bleSlice.errorMessage，UI 統一讀取不散落各處。
 *
 * 呼叫順序：
 *   1. BLEScreen 掛載 → useEffect → manager.onStateChange 開始監聽
 *   2. 使用者點「掃描」→ scan() → dispatch(startScanning)
 *   3. 每發現裝置 → dispatch(addOrUpdateDevice)
 *   4. 10 秒後 / 使用者點停止 → stopScan()
 *   5. 使用者點「連線」→ connect(deviceId) → dispatch(setConnectedDevice)
 *   6. 使用者點「斷線」→ disconnect(deviceId) → dispatch(clearConnectedDevice)
 *
 * 常見錯誤：
 *   - Android 12+ 未授予 BLUETOOTH_SCAN → BleManager 回傳 Unauthorized state。
 *     解法：掃描前先呼叫 requestBlePermissions()。
 *   - 掃描中離開頁面未呼叫 stopDeviceScan → 耗電 + 可能崩潰。
 *     解法：useEffect cleanup 中呼叫 stopScan()（本 Hook 已處理）。
 */
import {useCallback, useEffect, useRef} from 'react';
import {BleManager, State} from 'react-native-ble-plx';
import {useAppDispatch} from '../../../store/hooks';
import {
  setBleAdapterState,
  startScanning,
  stopScanning,
  addOrUpdateDevice,
  setConnectedDevice,
  clearConnectedDevice,
  setBleError,
  clearBleError,
  type BleAdapterState,
  type BleDevice,
} from '../../../store/slices/bleSlice';

// ────────────────────────────────────────────────
// BleManager 單例：模組層級變數，避免每次 Hook 呼叫重建
// ────────────────────────────────────────────────
let _manager: BleManager | null = null;

function getBleManager(): BleManager {
  if (!_manager) {
    _manager = new BleManager();
  }
  return _manager;
}

/** react-native-ble-plx State → Redux BleAdapterState 轉換 */
function mapBleState(state: State): BleAdapterState {
  const mapping: Record<State, BleAdapterState> = {
    [State.Unknown]: 'Unknown',
    [State.Resetting]: 'Resetting',
    [State.Unsupported]: 'Unsupported',
    [State.Unauthorized]: 'Unauthorized',
    [State.PoweredOff]: 'PoweredOff',
    [State.PoweredOn]: 'PoweredOn',
  };
  return mapping[state] ?? 'Unknown';
}

export function useBle() {
  const dispatch = useAppDispatch();
  const manager = getBleManager();
  // useRef 用來追蹤「目前是否正在掃描」，更新不觸發 re-render
  const isScanningRef = useRef(false);
  const scanTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    // 監聽 BLE 硬體狀態變化（第二個參數 true = 立即取得目前狀態）
    const subscription = manager.onStateChange(state => {
      dispatch(setBleAdapterState(mapBleState(state)));
    }, true);

    return () => {
      // 組件卸載：停止監聽 + 停止掃描（防止資源洩漏）
      subscription.remove();
      if (isScanningRef.current) {
        manager.stopDeviceScan();
        isScanningRef.current = false;
      }
      if (scanTimerRef.current) {
        clearTimeout(scanTimerRef.current);
      }
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** 開始 BLE 掃描（含自動停止計時器） */
  const scan = useCallback(
    (durationMs = 10_000) => {
      if (isScanningRef.current) {
        return;
      }
      dispatch(clearBleError());
      dispatch(startScanning());
      isScanningRef.current = true;

      manager.startDeviceScan(
        null, // serviceUUIDs：null = 掃描全部裝置
        {allowDuplicates: false},
        (error, device) => {
          if (error) {
            dispatch(setBleError(error.message));
            dispatch(stopScanning());
            isScanningRef.current = false;
            return;
          }
          if (device) {
            const bleDevice: BleDevice = {
              id: device.id,
              name: device.name ?? null,
              localName: device.localName ?? null,
              rssi: device.rssi ?? null,
              isConnectable: device.isConnectable ?? null,
              serviceUUIDs: device.serviceUUIDs ?? [],
            };
            dispatch(addOrUpdateDevice(bleDevice));
          }
        },
      );

      // 自動停止計時器
      scanTimerRef.current = setTimeout(() => {
        if (isScanningRef.current) {
          manager.stopDeviceScan();
          dispatch(stopScanning());
          isScanningRef.current = false;
        }
      }, durationMs);
    },
    [dispatch, manager],
  );

  /** 手動停止掃描 */
  const stopScan = useCallback(() => {
    if (isScanningRef.current) {
      manager.stopDeviceScan();
      dispatch(stopScanning());
      isScanningRef.current = false;
    }
    if (scanTimerRef.current) {
      clearTimeout(scanTimerRef.current);
      scanTimerRef.current = null;
    }
  }, [dispatch, manager]);

  /** 連線至指定裝置 */
  const connect = useCallback(
    async (deviceId: string) => {
      dispatch(clearBleError());
      try {
        const device = await manager.connectToDevice(deviceId);
        // discoverAllServicesAndCharacteristics：完整服務探索，才能讀寫特徵值
        await device.discoverAllServicesAndCharacteristics();
        const bleDevice: BleDevice = {
          id: device.id,
          name: device.name ?? null,
          localName: device.localName ?? null,
          rssi: device.rssi ?? null,
          isConnectable: true,
          serviceUUIDs: device.serviceUUIDs ?? [],
        };
        dispatch(setConnectedDevice(bleDevice));
      } catch (err) {
        dispatch(setBleError((err as Error).message));
      }
    },
    [dispatch, manager],
  );

  /** 斷開連線 */
  const disconnect = useCallback(
    async (deviceId: string) => {
      try {
        await manager.cancelDeviceConnection(deviceId);
        dispatch(clearConnectedDevice());
      } catch (err) {
        dispatch(setBleError((err as Error).message));
      }
    },
    [dispatch, manager],
  );

  return {scan, stopScan, connect, disconnect};
}
