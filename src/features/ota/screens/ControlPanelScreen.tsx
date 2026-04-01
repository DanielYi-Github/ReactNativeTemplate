/**
 * ControlPanelScreen — OTA 與推播控制台
 *
 * 用途：展示 OTA 更新進度、推播狀態、診斷資訊；提供手動檢查、開關等操作。
 * 依賴：otaService, notificationService, otaSlice, notificationSlice
 *
 * 功能區塊：
 *   1. OTA 更新管理：版本、狀態、進度、手動檢查、自動更新開關
 *   2. 推播通知管理：FCM Token、權限狀態、開關
 *   3. 診斷資訊：rollbackCount、最後更新時間、裝置 ID
 *   4. 頻道與偏好設定（預留給未來）
 */
import React, {useCallback, useEffect, useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  useColorScheme,
  ActivityIndicator,
  Alert,
} from 'react-native';
import {useAppDispatch, useAppSelector} from '../../../store/hooks';
import {palette} from '../../../theme/tokens';
import {performOtaUpdate} from '../../ota/services/otaService';
import {
  refreshFcmToken,
  checkNotificationPermission,
} from '../../notifications/services/notificationService';

const CURRENT_VERSION = '1.0.0'; // FIXME: 應從類似 react-native-config 讀取

export function ControlPanelScreen() {
  const isDark = useColorScheme() === 'dark';
  const bg = isDark ? palette.darkBg : palette.lightBg;
  const text = isDark ? palette.textDark : palette.textLight;

  const dispatch = useAppDispatch();

  // 動態樣式
  const sectionBgStyle = {backgroundColor: isDark ? '#1e1e1e' : '#f9f9f9'};
  const notificationStatusColor = {color: notificationEnabled ? '#22c55e' : '#ef4444'};

  // OTA 狀態
  const otaStatus = useAppSelector(s => s.ota.status);
  const downloadProgress = useAppSelector(s => s.ota.downloadProgress);
  const lastUpdateAt = useAppSelector(s => s.ota.lastUpdateAt);
  const rollbackCount = useAppSelector(s => s.ota.rollbackCount);
  const otaError = useAppSelector(s => s.ota.errorMessage);
  const otaEnabled = useAppSelector(s => s.ota.enabled);

  // Firebase 推播狀態
  const fcmToken = useAppSelector(s => s.notification.fcmToken);
  const notificationEnabled = useAppSelector(s => s.notification.enabled);

  const [isCheckingOta, setIsCheckingOta] = useState(false);
  const [isRefreshingToken, setIsRefreshingToken] = useState(false);

  // 判斷 OTA 是否應禁用（熔斷：3 次失敗）
  const isOtaDisabledByCircuitBreaker = rollbackCount >= 3;

  const onCheckOta = useCallback(async () => {
    if (isCheckingOta || !otaEnabled) return;
    setIsCheckingOta(true);
    try {
      const success = await performOtaUpdate(dispatch, CURRENT_VERSION);
      if (success) {
        Alert.alert('✅ OTA 成功', '新版本已應用，app 將在下次啟動時生效。');
      } else if (otaError) {
        Alert.alert('❌ OTA 失敗', otaError);
      } else {
        Alert.alert('✓ 已是最新', '目前已是最新版本。');
      }
    } finally {
      setIsCheckingOta(false);
    }
  }, [dispatch, isCheckingOta, otaEnabled, otaError]);

  const onRefreshToken = useCallback(async () => {
    if (isRefreshingToken) return;
    setIsRefreshingToken(true);
    try {
      const token = await refreshFcmToken(dispatch);
      if (token) {
        Alert.alert('✅ Token 已刷新', `${token.slice(0, 30)}...`);
      }
    } finally {
      setIsRefreshingToken(false);
    }
  }, [dispatch, isRefreshingToken]);

  const onCheckPermission = useCallback(async () => {
    const granted = await checkNotificationPermission(dispatch);
    Alert.alert(
      '推播權限',
      granted ? '✅ 已獲得通知權限' : '❌ 未獲得通知權限',
    );
  }, [dispatch]);

  useEffect(() => {
    // 掛載時自動取得最新 token
    refreshFcmToken(dispatch);
    checkNotificationPermission(dispatch);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <ScrollView
      style={[styles.scroll, {backgroundColor: bg}]}
      contentContainerStyle={styles.content}>
      <Text style={[styles.title, {color: text}]}>⚙️ OTA 與推播控制台</Text>

      {/* ━━━━━━━━━━━━━━━━━ OTA 更新區塊 ━━━━━━━━━━━━━━━━━ */}
      <View style={[styles.section, sectionBgStyle]}>
        <Text style={[styles.sectionTitle, {color: text}]}>🔄 OTA 更新管理</Text>

        {/* 版本與狀態 */}
        <View style={styles.infoRow}>
          <Text style={[styles.label, {color: palette.muted}]}>目前版本</Text>
          <Text style={[styles.value, {color: text}]}>{CURRENT_VERSION}</Text>
        </View>

        <View style={styles.infoRow}>
          <Text style={[styles.label, {color: palette.muted}]}>狀態</Text>
          <Text style={[styles.value, {color: text}]}>
            {otaStatus === 'idle' ? '就緒' : otaStatus === 'checking' ? '檢查中…' : otaStatus === 'downloading' ? '下載中…' : otaStatus === 'up_to_date' ? '✓ 最新' : otaStatus === 'error' ? '❌ 錯誤' : otaStatus}
          </Text>
        </View>

        {/* 進度條（下載中時顯示） */}
        {otaStatus === 'downloading' && (
          <View style={styles.progressBar}>
            <View
              style={[
                styles.progressFill,
                {width: `${downloadProgress}%`, backgroundColor: palette.accent},
              ]}
            />
            <Text style={styles.progressText}>{Math.round(downloadProgress)}%</Text>
          </View>
        )}

        {/* 熔斷警告 */}
        {isOtaDisabledByCircuitBreaker && (
          <View style={styles.warningBox}>
            <Text style={styles.warningText}>
              ⚠️ 更新已禁用：連續失敗 {rollbackCount} 次。
              {'\n'}請檢查網路或聯繫支援。
            </Text>
          </View>
        )}

        {/* 錯誤訊息 */}
        {otaError && (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>❌ {otaError}</Text>
          </View>
        )}

        {/* 手動檢查按鈕 */}
        <Pressable
          style={[
            styles.btn,
            (isCheckingOta || !otaEnabled || isOtaDisabledByCircuitBreaker) &&
              styles.btnDisabled,
          ]}
          onPress={onCheckOta}
          disabled={isCheckingOta || !otaEnabled || isOtaDisabledByCircuitBreaker}>
          {isCheckingOta ? (
            <>
              <ActivityIndicator size="small" color="#fff" />
              <Text style={styles.btnText}> 檢查中…</Text>
            </>
          ) : (
            <Text style={styles.btnText}>🔍 手動檢查更新</Text>
          )}
        </Pressable>

        {/* 自動更新開關 */}
        <View style={styles.toggleRow}>
          <Text style={[styles.toggleLabel, {color: text}]}>自動後台檢查</Text>
          <Pressable
            style={[
              styles.toggleBtn,
              otaEnabled && styles.toggleBtnActive,
            ]}>
            <Text style={styles.toggleText}>
              {otaEnabled ? '✓ ON' : '○ OFF'}
            </Text>
          </Pressable>
        </View>

        {/* 最後更新時間 */}
        {lastUpdateAt && lastUpdateAt > 0 && (
          <Text style={[styles.timestamp, {color: palette.muted}]}>
            上次更新：{new Date(lastUpdateAt).toLocaleString('zh-TW')}
          </Text>
        )}
      </View>

      {/* ━━━━━━━━━━━━━━━━━ Firebase 推播區塊 ━━━━━━━━━━━━━━━━━ */}
      <View style={[styles.section, sectionBgStyle]}>
        <Text style={[styles.sectionTitle, {color: text}]}>🔔 推播通知管理</Text>

        {/* 權限狀態 */}
        <View style={styles.infoRow}>
          <Text style={[styles.label, {color: palette.muted}]}>權限狀態</Text>
          <Text style={[styles.value, notificationStatusColor]}>
            {notificationEnabled ? '✅ 已授權' : '❌ 已禁用'}
          </Text>
        </View>

        {/* FCM Token 預覽 */}
        <View style={styles.infoRow}>
          <Text style={[styles.label, {color: palette.muted}]}>FCM Token</Text>
          <Text
            style={[styles.value, {color: text}]}
            numberOfLines={1}
            ellipsizeMode="tail">
            {fcmToken ? `${fcmToken.slice(0, 25)}...` : '(未獲得)'}
          </Text>
        </View>

        {/* 檢查權限按鈕 */}
        <Pressable
          style={styles.btn}
          onPress={onCheckPermission}>
          <Text style={styles.btnText}>🔐 檢查權限</Text>
        </Pressable>

        {/* 刷新 Token 按鈕 */}
        <Pressable
          style={[styles.btn, isRefreshingToken && styles.btnDisabled]}
          onPress={onRefreshToken}
          disabled={isRefreshingToken}>
          {isRefreshingToken ? (
            <>
              <ActivityIndicator size="small" color="#fff" />
              <Text style={styles.btnText}> 刷新中…</Text>
            </>
          ) : (
            <Text style={styles.btnText}>🔄 刷新 Token</Text>
          )}
        </Pressable>

        {/* 推播開關 */}
        <View style={styles.toggleRow}>
          <Text style={[styles.toggleLabel, {color: text}]}>啟用推播</Text>
          <Pressable
            style={[
              styles.toggleBtn,
              notificationEnabled && styles.toggleBtnActive,
            ]}>
            <Text style={styles.toggleText}>
              {notificationEnabled ? '✓ ON' : '○ OFF'}
            </Text>
          </Pressable>
        </View>
      </View>

      {/* ━━━━━━━━━━━━━━━━━ 診斷資訊區塊 ━━━━━━━━━━━━━━━━━ */}
      <View style={[styles.section, sectionBgStyle]}>
        <Text style={[styles.sectionTitle, {color: text}]}>🔧 診斷資訊</Text>

        <View style={styles.diagRow}>
          <Text style={[styles.diagLabel, {color: palette.muted}]}>回滾計數</Text>
          <Text style={[styles.diagValue, {color: text}]}>{rollbackCount}/3</Text>
        </View>

        {rollbackCount > 0 && (
          <Text style={[styles.diagHint, {color: palette.muted}]}>
            💡 累計 {rollbackCount} 次失敗。達到 3 次後自動禁用自動更新。
          </Text>
        )}

        <View style={styles.diagRow}>
          <Text style={[styles.diagLabel, {color: palette.muted}]}>App 版本</Text>
          <Text style={[styles.diagValue, {color: text}]}>1.0.0 (build 1)</Text>
        </View>

        <View style={styles.diagRow}>
          <Text style={[styles.diagLabel, {color: palette.muted}]}>平台</Text>
          <Text style={[styles.diagValue, {color: text}]}>Android</Text>
        </View>

        {/* 清除本地開發數據（僅 DEV） */}
        <Pressable
          style={styles.btnSecondary}
          onPress={() =>
            Alert.alert('開發用', '清除本地快取。正式版本不提供此功能。')
          }>
          <Text style={[styles.btnSecondaryText, {color: palette.muted}]}>
            🗑️ 清除快取（開發用）
          </Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: {flex: 1},
  content: {padding: 16, paddingBottom: 32},
  title: {fontSize: 20, fontWeight: '700', marginBottom: 16},
  section: {borderRadius: 12, padding: 16, marginBottom: 16},
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 12,
    paddingBottom: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#ccc',
  },
  infoRow: {flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10},
  label: {fontSize: 13},
  value: {fontSize: 13, fontWeight: '600', textAlign: 'right'},
  progressBar: {
    height: 24,
    backgroundColor: '#e5e5e5',
    borderRadius: 4,
    marginVertical: 10,
    position: 'relative',
    overflow: 'hidden',
  },
  progressFill: {height: '100%'},
  progressText: {
    position: 'absolute',
    top: 4,
    left: 8,
    fontSize: 11,
    fontWeight: '700',
    color: '#fff',
  },
  warningBox: {
    backgroundColor: '#fef3c7',
    borderLeftWidth: 4,
    borderLeftColor: '#f59e0b',
    padding: 12,
    borderRadius: 4,
    marginVertical: 10,
  },
  warningText: {color: '#92400e', fontSize: 13},
  errorBox: {
    backgroundColor: '#fee2e2',
    borderLeftWidth: 4,
    borderLeftColor: '#ef4444',
    padding: 12,
    borderRadius: 4,
    marginVertical: 10,
  },
  errorText: {color: '#991b1b', fontSize: 13},
  btn: {
    backgroundColor: palette.accent,
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    marginBottom: 10,
  },
  btnDisabled: {opacity: 0.5},
  btnText: {color: '#fff', fontWeight: '700', fontSize: 14},
  btnSecondary: {
    borderWidth: 1,
    borderColor: palette.muted,
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
    marginTop: 8,
  },
  btnSecondaryText: {fontSize: 13, fontWeight: '600'},
  toggleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginVertical: 10,
    paddingVertical: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#e5e5e5',
  },
  toggleLabel: {fontSize: 14, fontWeight: '600'},
  toggleBtn: {
    borderWidth: 1.5,
    borderColor: '#ccc',
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  toggleBtnActive: {borderColor: palette.accent, backgroundColor: palette.accent},
  toggleText: {fontSize: 12, fontWeight: '700', color: palette.accent},
  timestamp: {fontSize: 11, marginTop: 8, textAlign: 'right'},
  diagRow: {flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8},
  diagLabel: {fontSize: 12},
  diagValue: {fontSize: 12, fontWeight: '600'},
  diagHint: {fontSize: 11, marginBottom: 10, paddingLeft: 12},
});
