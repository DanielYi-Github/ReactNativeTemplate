/**
 * BLEScreen — 藍牙低功耗（BLE）掃描與連線畫面
 *
 * 用途：請求 BLE 權限 → 掃描附近裝置 → 顯示清單 → 連線 / 斷線。
 * 套件：react-native-ble-plx（由 useBle Hook 封裝）
 * 依賴：useBle、requestBlePermissions、bleSlice（Redux state）
 *
 * 呼叫順序：
 *   1. 掛載 → requestBlePermissions()
 *   2. 點「開始掃描」→ useBle.scan()（10 秒後自動停止）
 *   3. 發現裝置 → Redux discoveredDevices 更新 → FlashList 自動刷新
 *   4. 點「連線」→ useBle.connect(id) → Redux connectedDevice 更新
 *   5. 點「斷線」→ useBle.disconnect(id)
 *
 * 教學重點：
 *   - Redux state 是唯一資料來源，BLE 事件 → dispatch → UI 讀取 state，
 *     不直接在 callback 中更新 local state。
 *   - RSSI（接收訊號強度）越接近 0 訊號越強，例如 -60 優於 -85。
 *
 * 常見錯誤：
 *   - 未停止掃描就離開頁面 → Hook useEffect cleanup 已處理。
 *   - 連線中斷（裝置關閉）→ BleError.errorCode 會拋出，catch 後 dispatch(clearConnectedDevice)。
 */
import React, {useCallback, useEffect, useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Alert,
  useColorScheme,
} from 'react-native';
import {FlashList} from '@shopify/flash-list';
import {useAppSelector} from '../../../store/hooks';
import {type BleDevice} from '../../../store/slices/bleSlice';
import {useBle} from '../hooks/useBle';
import {requestBlePermissions} from '../../../services/permission/permissionService';
import {palette} from '../../../theme/tokens';

// 分隔線顏色常數（避免 inline style 觸發 ESLint react-native/no-inline-styles 規則）
const DARK_DIVIDER = '#333333';
const LIGHT_DIVIDER = '#e8e8e8';

export function BLEScreen() {
  const isDark = useColorScheme() === 'dark';
  const bg = isDark ? palette.darkBg : palette.lightBg;
  const text = isDark ? palette.textDark : palette.textLight;

  // BLE 狀態來自 Redux
  const adapterState = useAppSelector(state => state.ble.adapterState);
  const isScanning = useAppSelector(state => state.ble.isScanning);
  const devices = useAppSelector(state => state.ble.discoveredDevices);
  const connectedDevice = useAppSelector(state => state.ble.connectedDevice);
  const errorMessage = useAppSelector(state => state.ble.errorMessage);

  const [permissionGranted, setPermissionGranted] = useState(false);
  const {scan, stopScan, connect, disconnect} = useBle();

  // 掛載時請求 BLE 權限
  useEffect(() => {
    requestBlePermissions().then(ok => setPermissionGranted(ok));
  }, []);

  const onScan = async () => {
    if (!permissionGranted) {
      const ok = await requestBlePermissions();
      setPermissionGranted(ok);
      if (!ok) {
        Alert.alert('BLE 權限', '請在設定中開啟藍牙相關權限後重試。');
        return;
      }
    }
    if (adapterState !== 'PoweredOn') {
      Alert.alert('藍牙未開啟', '請開啟裝置藍牙後再試。');
      return;
    }
    scan(10_000);
  };

  const onConnect = useCallback(
    (device: BleDevice) => {
      Alert.alert(`連線至 ${device.name ?? device.id}`, '確定要建立連線嗎？', [
        {text: '取消', style: 'cancel'},
        {text: '連線', onPress: () => connect(device.id)},
      ]);
    },
    [connect],
  );

  const onDisconnect = useCallback(() => {
    if (connectedDevice) {
      disconnect(connectedDevice.id);
    }
  }, [connectedDevice, disconnect]);

  /** 渲染單個 BLE 裝置列表項目 */
  const renderDevice = useCallback(
    ({item}: {item: BleDevice}) => {
      const isConnected = connectedDevice?.id === item.id;
      return (
        <View style={[styles.deviceRow, {borderBottomColor: isDark ? DARK_DIVIDER : LIGHT_DIVIDER}]}>
          <View style={styles.deviceInfo}>
            <Text style={[styles.deviceName, {color: text}]}>
              {item.name ?? item.localName ?? '(未知裝置)'}
            </Text>
            <Text style={[styles.deviceMeta, {color: palette.muted}]}>
              {item.id.slice(0, 17)}  RSSI: {item.rssi ?? '--'}
            </Text>
          </View>
          {isConnected ? (
            <Pressable style={styles.disconnectBtn} onPress={onDisconnect}>
              <Text style={styles.disconnectBtnText}>斷線</Text>
            </Pressable>
          ) : (
            <Pressable style={styles.connectBtn} onPress={() => onConnect(item)}>
              <Text style={styles.connectBtnText}>連線</Text>
            </Pressable>
          )}
        </View>
      );
    },
    [connectedDevice, isDark, text, onConnect, onDisconnect],
  );

  return (
    <View style={[styles.container, {backgroundColor: bg}]}>
      {/* 硬體狀態列 */}
      <View style={styles.statusBar}>
        <Text style={[styles.statusText, {color: text}]}>
          BLE 狀態: {adapterState}
        </Text>
        {connectedDevice && (
          <Text style={[styles.connectedBadge]}>
            已連線: {connectedDevice.name ?? connectedDevice.id.slice(0, 8)}
          </Text>
        )}
      </View>

      {/* 錯誤訊息 */}
      {errorMessage ? (
        <View style={styles.errorBar}>
          <Text style={styles.errorText}>{errorMessage}</Text>
        </View>
      ) : null}

      {/* 操作按鈕 */}
      <View style={styles.btnRow}>
        <Pressable
          style={[styles.btn, isScanning && styles.btnActive]}
          onPress={isScanning ? stopScan : onScan}>
          <Text style={styles.btnText}>
            {isScanning ? '⏹ 停止掃描' : '🔍 開始掃描（10s）'}
          </Text>
        </Pressable>
      </View>

      {/* 裝置清單 */}
      <Text style={[styles.sectionTitle, {color: text}]}>
        發現裝置（{devices.length}）
      </Text>
      <FlashList
        data={devices}
        renderItem={renderDevice}
        keyExtractor={item => item.id}
        estimatedItemSize={64}
        ListEmptyComponent={
          <Text style={[styles.emptyText, {color: palette.muted}]}>
            {isScanning ? '掃描中，請稍候…' : '尚未掃描，點擊上方按鈕開始。'}
          </Text>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1},
  statusBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  statusText: {fontSize: 13},
  connectedBadge: {
    backgroundColor: '#22c55e20',
    color: '#22c55e',
    fontSize: 12,
    fontWeight: '600',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  errorBar: {
    marginHorizontal: 16,
    backgroundColor: '#fee2e2',
    borderRadius: 8,
    padding: 10,
    marginBottom: 8,
  },
  errorText: {color: '#991b1b', fontSize: 13},
  btnRow: {padding: 16},
  btn: {
    backgroundColor: palette.accent,
    borderRadius: 10,
    paddingVertical: 13,
    alignItems: 'center',
  },
  btnActive: {backgroundColor: '#ef4444'},
  btnText: {color: '#fff', fontWeight: '700', fontSize: 15},
  sectionTitle: {
    fontSize: 14,
    fontWeight: '600',
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  deviceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  deviceInfo: {flex: 1},
  deviceName: {fontSize: 15, fontWeight: '500', marginBottom: 2},
  deviceMeta: {fontSize: 11},
  connectBtn: {
    borderWidth: 1.5,
    borderColor: palette.accent,
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  connectBtnText: {color: palette.accent, fontWeight: '600', fontSize: 13},
  disconnectBtn: {
    borderWidth: 1.5,
    borderColor: '#ef4444',
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  disconnectBtnText: {color: '#ef4444', fontWeight: '600', fontSize: 13},
  emptyText: {textAlign: 'center', padding: 32, fontSize: 14},
});
