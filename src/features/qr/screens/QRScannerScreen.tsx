/**
 * QRScannerScreen — QR / Barcode 即時掃描畫面
 *
 * 用途：開啟相機即時辨識 QR/條碼 → 60 秒去重 → 存入 SQLite scan_history → 顯示結果。
 * 套件：react-native-camera-kit（內建 QR/barcode 辨識，無需額外 ML 套件）
 * 依賴：
 *   - scanHistoryRepository.isDuplicate（去重檢查）
 *   - scanHistoryRepository.insertScan（寫入歷史）
 *   - requestCameraPermission（相機授權）
 *
 * 去重策略：
 *   同一個 rawValue 在 60 秒內只存一筆，防止連續掃描同一條碼刷屏資料庫。
 *   isDuplicate() 回傳 true → 振動提示但不存入，避免干擾使用者。
 *
 * 呼叫順序：
 *   1. 掛載 → requestCameraPermission()
 *   2. Camera.onReadCode → isDuplicate? → no → insertScan → setLastScan
 *   3. 點「查看歷史」→ navigate('QRHistory')
 *
 * 常見錯誤：
 *   - onReadCode 觸發非常頻繁（每幀都掃），去重不做好就會大量寫入 DB。
 *     本例用 isDuplicate + isProcessingRef 雙重防護。
 *   - Android 模擬器掃碼支援不佳，建議以實機測試。
 *
 * 平台差異：
 *   - iOS 需要在 Info.plist 加入 NSCameraUsageDescription（本期不實作）。
 *
 * 教學重點：
 *   - useRef(false) 作為 isProcessing 旗標：useRef 更新不觸發 re-render，
 *     適合用來鎖定連續觸發（相較 useState 效能好）。
 */
import React, {useEffect, useRef, useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  useColorScheme,
} from 'react-native';
import {Camera} from 'react-native-camera-kit';
import {requestCameraPermission} from '../../../services/permission/permissionService';
import {
  isDuplicate,
  insertScan,
} from '../../../services/database/repositories/scanHistoryRepository';
import {palette} from '../../../theme/tokens';

export function QRScannerScreen({navigation}: {navigation: any}) {
  const isDark = useColorScheme() === 'dark';
  const text = isDark ? palette.textDark : palette.textLight;

  const [permissionGranted, setPermissionGranted] = useState(false);
  const [lastScan, setLastScan] = useState<string | null>(null);
  // useRef 旗標：防止同一幀掃描結果被重複處理
  const isProcessingRef = useRef(false);

  useEffect(() => {
    requestCameraPermission().then(ok => setPermissionGranted(ok));
  }, []);

  /**
   * react-native-camera-kit 掃碼回調
   * 觸發頻率非常高（每幀），雙重防護確保不重複寫入：
   *   1. isProcessingRef：鎖定同一異步批次
   *   2. isDuplicate()：60 秒窗口內同值不重複存入
   */
  const onReadCode = (event: {nativeEvent: {codeStringValue: string}}) => {
    const rawValue = event.nativeEvent.codeStringValue;
    if (!rawValue || isProcessingRef.current) {
      return;
    }
    isProcessingRef.current = true;

    if (isDuplicate(rawValue)) {
      // 60 秒內已掃過：不存入，只更新畫面提示
      setLastScan(`(重複) ${rawValue}`);
      setTimeout(() => {
        isProcessingRef.current = false;
      }, 2000);
      return;
    }

    const id = `scan_${Date.now().toString(36)}`;
    insertScan({
      id,
      rawValue,
      format: 'QR_CODE', // react-native-camera-kit 不回傳格式，固定帶入
      scannedAt: Date.now(),
    });
    setLastScan(rawValue);

    // 2 秒後解鎖，允許下一次掃描
    setTimeout(() => {
      isProcessingRef.current = false;
    }, 2000);
  };

  if (!permissionGranted) {
    return (
      <View style={styles.center}>
        <Text style={[styles.msg, {color: text}]}>
          需要相機權限才能使用掃描功能。
        </Text>
        <Pressable
          style={styles.btn}
          onPress={() =>
            requestCameraPermission().then(ok => setPermissionGranted(ok))
          }>
          <Text style={styles.btnText}>申請相機權限</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* 全螢幕相機預覽 */}
      <Camera
        style={StyleSheet.absoluteFill}
        scanBarcode
        onReadCode={onReadCode}
        showFrame
        laserColor={palette.accent}
        frameColor={palette.accent}
      />

      {/* 掃描結果浮層（底部條） */}
      <View style={styles.overlay}>
        {lastScan ? (
          <>
            <Text style={styles.scanLabel}>掃描結果：</Text>
            <Text style={styles.scanValue} numberOfLines={2}>
              {lastScan}
            </Text>
            <Pressable
              style={styles.historyBtn}
              onPress={() => navigation.navigate('QRHistory')}>
              <Text style={styles.historyBtnText}>📋 查看歷史記錄</Text>
            </Pressable>
          </>
        ) : (
          <Text style={styles.scanLabel}>請將鏡頭對準 QR / 條碼</Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: '#000'},
  center: {flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24},
  msg: {fontSize: 16, textAlign: 'center', marginBottom: 16},
  btn: {
    backgroundColor: palette.accent,
    borderRadius: 10,
    paddingHorizontal: 24,
    paddingVertical: 12,
  },
  btnText: {color: '#fff', fontWeight: '600', fontSize: 15},
  overlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(0,0,0,0.75)',
    padding: 20,
    paddingBottom: 32,
  },
  scanLabel: {color: '#ccc', fontSize: 13, marginBottom: 4},
  scanValue: {color: '#fff', fontSize: 16, fontWeight: '600', marginBottom: 12},
  historyBtn: {
    borderWidth: 1,
    borderColor: palette.accent,
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
  },
  historyBtnText: {color: palette.accent, fontWeight: '600'},
});
