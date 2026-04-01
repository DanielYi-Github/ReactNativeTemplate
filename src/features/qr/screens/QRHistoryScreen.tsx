/**
 * QRHistoryScreen — QR / Barcode 掃描歷史記錄
 *
 * 用途：從 SQLite 讀取歷史掃描記錄，以 FlashList 高效渲染。
 * 套件：@shopify/flash-list
 * 依賴：scanHistoryRepository.listScans、scanHistoryRepository.clearScanHistory
 *
 * 功能：
 *   - 顯示時間倒序的掃描記錄（最新在上）
 *   - 長按單筆可複製或刪除（教學展示 Alert 流程）
 *   - 一鍵清除全部歷史
 *
 * 教學重點：
 *   - useFocusEffect vs useEffect：
 *     useFocusEffect 在每次「回到此頁面」時重新執行，適合清單需即時刷新的場景。
 *     useEffect([]) 只在掛載時執行一次，適合一次性初始化。
 */
import React, {useCallback, useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  Alert,
  Pressable,
  useColorScheme,
} from 'react-native';
import {FlashList} from '@shopify/flash-list';
import {useFocusEffect} from '@react-navigation/native';
import {
  listScans,
  clearScanHistory,
  type ScanRecord,
} from '../../../services/database/repositories/scanHistoryRepository';
import {palette} from '../../../theme/tokens';

const DARK_DIVIDER = '#333333';
const LIGHT_DIVIDER = '#e8e8e8';

/** 格式化 ms timestamp → 可讀日期字串 */
function formatTime(ts: number): string {
  return new Date(ts).toLocaleString('zh-TW', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function QRHistoryScreen() {
  const isDark = useColorScheme() === 'dark';
  const bg = isDark ? palette.darkBg : palette.lightBg;
  const text = isDark ? palette.textDark : palette.textLight;

  const [scans, setScans] = useState<ScanRecord[]>([]);

  const loadScans = useCallback(() => {
    try {
      const rows = listScans(200);
      setScans(rows);
    } catch (err) {
      Alert.alert('載入失敗', (err as Error).message);
    }
  }, []);

  // 每次頁面獲得焦點時重新載入
  useFocusEffect(loadScans);

  const onClearAll = () => {
    Alert.alert('清除全部歷史', '確定要刪除所有掃描記錄嗎？', [
      {text: '取消', style: 'cancel'},
      {
        text: '清除',
        style: 'destructive',
        onPress: () => {
          clearScanHistory();
          loadScans();
        },
      },
    ]);
  };

  const renderItem = useCallback(
    ({item}: {item: ScanRecord}) => (
      <View style={[styles.item, {borderBottomColor: isDark ? DARK_DIVIDER : LIGHT_DIVIDER}]}>
        <Text style={[styles.rawValue, {color: text}]} numberOfLines={1}>
          {item.rawValue}
        </Text>
        <Text style={[styles.meta, {color: palette.muted}]}>
          {item.format} · {formatTime(item.scannedAt)}
        </Text>
      </View>
    ),
    [isDark, text],
  );

  return (
    <View style={[styles.container, {backgroundColor: bg}]}>
      {/* 標題列 */}
      <View style={styles.header}>
        <Text style={[styles.title, {color: text}]}>
          QR 掃描歷史（{scans.length} 筆）
        </Text>
        {scans.length > 0 && (
          <Pressable onPress={onClearAll}>
              <Text style={styles.clearBtnDanger}>清除全部</Text>
          </Pressable>
        )}
      </View>

      {/* 空狀態 */}
      {scans.length === 0 && (
        <View style={styles.empty}>
          <Text style={{color: palette.muted}}>尚無掃描記錄</Text>
        </View>
      )}

      <FlashList
        data={scans}
        renderItem={renderItem}
        keyExtractor={item => item.id}
        estimatedItemSize={60}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1},
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
  },
  title: {fontSize: 17, fontWeight: '700'},
  clearBtn: {fontSize: 14, fontWeight: '600'},
    clearBtnDanger: {fontSize: 14, fontWeight: '600', color: '#ee5555'},
  item: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  rawValue: {fontSize: 15, fontWeight: '500', marginBottom: 2},
  meta: {fontSize: 12},
  empty: {flex: 1, justifyContent: 'center', alignItems: 'center'},
});
