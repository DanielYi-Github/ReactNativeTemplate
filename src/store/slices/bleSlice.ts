/**
 * bleSlice — 藍牙低功耗（BLE）狀態管理
 *
 * 用途：管理 BLE 掃描、裝置列表、連線狀態與特徵值讀寫。
 * 依賴套件：react-native-ble-plx（安裝於 Phase C 批次）。
 * 初始化：BleService.initialize() 在 App 啟動時呼叫，由服務層監聽狀態變化。
 *
 * 呼叫順序：
 *   1. App 啟動 → BleService.initialize() → dispatch(setBleState('PoweredOn/Off/...'))
 *   2. 開始掃描 → dispatch(startScanning()) + BleService.startScan(onDeviceFound)
 *   3. 找到裝置 → dispatch(addOrUpdateDevice(device))
 *   4. 停止掃描 → dispatch(stopScanning())
 *   5. 連線 → BleService.connect(id) → dispatch(setConnectedDevice(device))
 *   6. 斷線 → dispatch(clearConnectedDevice())
 *
 * 常見錯誤：
 *   - 掃描未停止就離開頁面 → 電池消耗。解法：useEffect cleanup 中呼叫 BleService.stopScan()。
 *   - Android 12+ 需要 BLUETOOTH_SCAN / CONNECT 權限（非 BLUETOOTH_ADMIN）。
 *   - iOS 需要 NSBluetoothAlwaysUsageDescription（即使只用前景）。
 *
 * 平台差異：
 *   - Android 6–11: 需要 ACCESS_FINE_LOCATION（掃描 BLE 的必要條件）。
 *   - Android 12+: ACCESS_FINE_LOCATION 可選，但大多數裝置仍需要。
 *   - iOS: 藍牙狀態由 CBCentralManager 控制，不需要 Location 權限。
 */
import {createSlice, PayloadAction} from '@reduxjs/toolkit';

export type BleAdapterState =
  | 'Unknown'
  | 'Resetting'
  | 'Unsupported'
  | 'Unauthorized'
  | 'PoweredOff'
  | 'PoweredOn';

export interface BleDevice {
  id: string;
  name: string | null;
  localName: string | null;
  rssi: number | null;
  /** 是否可連線 */
  isConnectable: boolean | null;
  /** 廣播的服務 UUID 清單 */
  serviceUUIDs: string[];
}

export interface BleState {
  /** BLE 硬體/軟體狀態 */
  adapterState: BleAdapterState;
  /** 是否正在掃描 */
  isScanning: boolean;
  /** 掃描到的裝置（以 id 去重） */
  discoveredDevices: BleDevice[];
  /** 目前已連線的裝置（同時只連一台） */
  connectedDevice: BleDevice | null;
  /** 連線錯誤訊息 */
  errorMessage: string | null;
}

const initialState: BleState = {
  adapterState: 'Unknown',
  isScanning: false,
  discoveredDevices: [],
  connectedDevice: null,
  errorMessage: null,
};

const bleSlice = createSlice({
  name: 'ble',
  initialState,
  reducers: {
    setBleAdapterState(state, action: PayloadAction<BleAdapterState>) {
      state.adapterState = action.payload;
    },
    startScanning(state) {
      state.isScanning = true;
      state.discoveredDevices = [];
      state.errorMessage = null;
    },
    stopScanning(state) {
      state.isScanning = false;
    },
    /** 發現裝置或更新訊號強度（以 id 去重） */
    addOrUpdateDevice(state, action: PayloadAction<BleDevice>) {
      const idx = state.discoveredDevices.findIndex(
        d => d.id === action.payload.id,
      );
      if (idx >= 0) {
        state.discoveredDevices[idx] = action.payload;
      } else {
        state.discoveredDevices.push(action.payload);
      }
    },
    setConnectedDevice(state, action: PayloadAction<BleDevice>) {
      state.connectedDevice = action.payload;
    },
    clearConnectedDevice(state) {
      state.connectedDevice = null;
    },
    setBleError(state, action: PayloadAction<string>) {
      state.errorMessage = action.payload;
    },
    clearBleError(state) {
      state.errorMessage = null;
    },
  },
});

export const {
  setBleAdapterState,
  startScanning,
  stopScanning,
  addOrUpdateDevice,
  setConnectedDevice,
  clearConnectedDevice,
  setBleError,
  clearBleError,
} = bleSlice.actions;
export default bleSlice.reducer;
