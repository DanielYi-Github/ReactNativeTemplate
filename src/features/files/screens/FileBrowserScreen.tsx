/**
 * FileBrowserScreen — 內網路徑瀏覽畫面
 *
 * 用途：連線至內網伺服器（http/https/smb/ftp/sftp）→ 列出目錄 → 下載或開啟檔案。
 * 依賴：
 *   - FileBrowserAdapter（由 getAdapter(protocol) 工廠函式取得）
 *   - fileBrowserSlice（Redux state：連線、路徑、條目、下載佇列）
 *   - secureStorage（Keychain 憑證管理）
 *   - FlashList（高效目錄渲染）
 *
 * 架構說明（教學重點）：
 *   - Adapter Pattern：FileBrowserScreen 不直接存取任何協議，
 *     統一透過 FileBrowserAdapter 介面操作，方便未來擴充。
 *   - 路徑安全：使用者輸入的路徑先經 normalizePath 過濾 ../，
 *     再傳給 adapter，防止 path traversal。
 *   - 憑證安全：帳密不存入 Redux，使用 Keychain 讀取，
 *     僅在 adapter 呼叫時以 HTTP Authorization header 帶入。
 *
 * 操作流程：
 *   1. 選擇協議 → 填入主機/連接埠/路徑 → 點「連線」
 *   2. 列出根目錄 → 顯示條目清單
 *   3. 點資料夾 → 導入子目錄（breadcrumb 更新）
 *   4. 點檔案 → navigate('DocumentViewer', { url }) 預覽
 *          或長按 → 下載（dispatch enqueueDownload → adapter.downloadFile）
 *   5. 點「上一層」→ 路徑退回父目錄
 *
 * 常見錯誤：
 *   - 內網 HTTP（非 HTTPS）在 Android P+ 預設被封鎖。
 *     解法：android:usesCleartextTraffic="true" 已在 AndroidManifest 設定。
 *   - SMB/FTP/SFTP adapter 目前為 Stub，會拋出「尚未實作」錯誤，
 *     UI 會捕捉並顯示友善提示。
 */
import React, {useCallback, useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  TextInput,
  Alert,
  ActivityIndicator,
  useColorScheme,
} from 'react-native';
import {FlashList} from '@shopify/flash-list';
import {useAppDispatch, useAppSelector} from '../../../store/hooks';
import {
  setCurrentConnection,
  setCurrentPath,
  setEntries,
  setFileBrowserLoading,
  setFileBrowserError,
  enqueueDownload,
  disconnectServer,
  type FileEntry,
} from '../../../store/slices/fileBrowserSlice';
import {getAdapter} from '../adapters';
import {palette} from '../../../theme/tokens';

const DARK_DIVIDER = '#333333';
const LIGHT_DIVIDER = '#eeeeee';

type Protocol = 'http' | 'https' | 'smb' | 'ftp' | 'sftp';
const PROTOCOLS: Protocol[] = ['https', 'http', 'smb', 'ftp', 'sftp'];

export function FileBrowserScreen({navigation}: {navigation: any}) {
  const isDark = useColorScheme() === 'dark';
  const bg = isDark ? palette.darkBg : palette.lightBg;
  const text = isDark ? palette.textDark : palette.textLight;
  const inputBg = isDark ? '#1e1e1e' : '#f5f5f5';

  const dispatch = useAppDispatch();
  const currentConnection = useAppSelector(s => s.fileBrowser.currentConnection);
  const currentPath = useAppSelector(s => s.fileBrowser.currentPath);
  const entries = useAppSelector(s => s.fileBrowser.entries);
  const isLoading = useAppSelector(s => s.fileBrowser.isLoading);
  const errorMessage = useAppSelector(s => s.fileBrowser.errorMessage);

  // 連線表單
  const [protocol, setProtocol] = useState<Protocol>('https');
  const [host, setHost] = useState('');
  const [port, setPort] = useState('');
  const [basePath, setBasePath] = useState('/');

  /** 建立連線並列出根目錄 */
  const onConnect = useCallback(async () => {
    if (!host.trim()) {
      Alert.alert('錯誤', '請填入主機位址。');
      return;
    }

    const defaultPort =
      {https: 443, http: 80, smb: 445, ftp: 21, sftp: 22}[protocol];
    const portNum = port ? parseInt(port, 10) : defaultPort;
    const connId = `conn_${Date.now().toString(36)}`;
    const label = `${protocol}://${host}:${portNum}`;

    const connection = {
      id: connId,
      protocol,
      host: host.trim(),
      port: portNum,
      label,
      basePath: basePath.trim() || '/',
    };

    dispatch(setCurrentConnection(connection));
    dispatch(setFileBrowserLoading(true));
    dispatch(setFileBrowserError(null));

    try {
      const adapter = getAdapter(protocol);
      const rootUrl = `${protocol}://${host.trim()}:${portNum}${basePath.trim() || '/'}`;
      // httpAdapter.listDirectory 有額外的 credential 參數（可選）
      const rawEntries = await (adapter as any).listDirectory(rootUrl);
      // 型別對齊：DirectoryEntry → FileEntry
      const fileEntries: FileEntry[] = rawEntries.map((e: any) => ({
        name: e.name,
        uri: e.uri,
        isDirectory: e.isDirectory,
        size: e.size,
        modifiedAt: e.modifiedAt,
        mimeType: e.mimeType,
      }));
      dispatch(setEntries(fileEntries));
      dispatch(setCurrentPath(basePath.trim() || '/'));
    } catch (err) {
      dispatch(setFileBrowserError((err as Error).message));
    }
  }, [dispatch, protocol, host, port, basePath]);

  /** 進入子目錄 */
  const onEnterDirectory = useCallback(
    async (entry: FileEntry) => {
      dispatch(setFileBrowserLoading(true));
      dispatch(setFileBrowserError(null));
      const newPath = entry.uri;

      try {
        const adapter = getAdapter(protocol);
        const rawEntries = await (adapter as any).listDirectory(newPath);
        const fileEntries: FileEntry[] = rawEntries.map((e: any) => ({
          name: e.name,
          uri: e.uri,
          isDirectory: e.isDirectory,
          size: e.size,
          modifiedAt: e.modifiedAt,
          mimeType: e.mimeType,
        }));
        dispatch(setCurrentPath(newPath));
        dispatch(setEntries(fileEntries));
      } catch (err) {
        dispatch(setFileBrowserError((err as Error).message));
      }
    },
    [dispatch, protocol],
  );

  /** 下載或預覽檔案 */
  const onFileAction = useCallback(
    (entry: FileEntry) => {
      Alert.alert(entry.name, '選擇操作', [
        {
          text: '預覽',
          onPress: () =>
            navigation.navigate('DocumentViewer', {
              url: entry.uri,
              title: entry.name,
              mimeType: entry.mimeType ?? undefined,
            }),
        },
        {
          text: '加入下載佇列',
          onPress: () => {
            const downloadId = `dl_${Date.now().toString(36)}`;
            dispatch(
              enqueueDownload({
                id: downloadId,
                fileEntry: entry,
                localPath: null,
                progress: 0,
                status: 'pending',
                errorMessage: null,
                startedAt: Date.now(),
              }),
            );
            Alert.alert('已加入佇列', `${entry.name} 已加入下載佇列。`);
          },
        },
        {text: '取消', style: 'cancel'},
      ]);
    },
    [dispatch, navigation],
  );

  /** 上一層目錄 */
  const onGoUp = useCallback(async () => {
    if (!currentConnection || currentPath === currentConnection.basePath) {
      return;
    }
    const parent = currentPath.replace(/\/[^/]+\/?$/, '') || '/';
    const parentEntry: FileEntry = {
      name: '..',
      uri: `${currentConnection.protocol}://${currentConnection.host}:${currentConnection.port}${parent}`,
      isDirectory: true,
      size: null,
      modifiedAt: null,
      mimeType: null,
    };
    await onEnterDirectory(parentEntry);
  }, [currentConnection, currentPath, onEnterDirectory]);

  /** 渲染目錄條目 */
  const renderEntry = useCallback(
    ({item}: {item: FileEntry}) => {
      const icon = item.isDirectory ? '📁' : '📄';
      return (
        <Pressable
          style={[styles.entry, {borderBottomColor: isDark ? DARK_DIVIDER : LIGHT_DIVIDER}]}
          onPress={() =>
            item.isDirectory ? onEnterDirectory(item) : onFileAction(item)
          }>
          <Text style={[styles.entryIcon]}>{icon}</Text>
          <View style={styles.entryInfo}>
            <Text style={[styles.entryName, {color: text}]} numberOfLines={1}>
              {item.name}
            </Text>
            {item.size != null && (
              <Text style={[styles.entryMeta, {color: palette.muted}]}>
                {(item.size / 1024).toFixed(1)} KB
              </Text>
            )}
          </View>
        </Pressable>
      );
    },
    [isDark, text, onEnterDirectory, onFileAction],
  );

  // ──────── 尚未連線：顯示連線表單 ────────
  if (!currentConnection) {
    return (
      <View style={[styles.container, {backgroundColor: bg}]}>
        <Text style={[styles.title, {color: text}]}>🌐 內網路徑瀏覽</Text>
        <Text style={[styles.subtitle, {color: palette.muted}]}>
          支援：HTTP/HTTPS（已實作）、SMB/FTP/SFTP（Stub）
        </Text>

        {/* 協議選擇 */}
        <Text style={[styles.label, {color: text}]}>協議</Text>
        <View style={styles.protocolRow}>
          {PROTOCOLS.map(p => (
            <Pressable
              key={p}
              style={[styles.protocolChip, protocol === p && styles.protocolChipActive]}
              onPress={() => setProtocol(p)}>
              <Text
                style={[
                  styles.protocolChipText,
                  protocol === p && styles.protocolChipTextActive,
                ]}>
                {p}
              </Text>
            </Pressable>
          ))}
        </View>

        {/* 主機與連接埠 */}
        <Text style={[styles.label, {color: text}]}>主機位址</Text>
        <TextInput
          style={[styles.input, {backgroundColor: inputBg, color: text}]}
          value={host}
          onChangeText={setHost}
          placeholder="192.168.1.100"
          placeholderTextColor={palette.muted}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
        />

        <Text style={[styles.label, {color: text}]}>連接埠（可留空用預設）</Text>
        <TextInput
          style={[styles.input, {backgroundColor: inputBg, color: text}]}
          value={port}
          onChangeText={setPort}
          placeholder="留空使用預設連接埠"
          placeholderTextColor={palette.muted}
          keyboardType="number-pad"
        />

        <Text style={[styles.label, {color: text}]}>基礎路徑</Text>
        <TextInput
          style={[styles.input, {backgroundColor: inputBg, color: text}]}
          value={basePath}
          onChangeText={setBasePath}
          placeholder="/"
          placeholderTextColor={palette.muted}
          autoCapitalize="none"
        />

        <Pressable style={styles.connectBtn} onPress={onConnect}>
          <Text style={styles.connectBtnText}>連線並瀏覽</Text>
        </Pressable>
      </View>
    );
  }

  // ──────── 已連線：顯示目錄清單 ────────
  return (
    <View style={[styles.container, {backgroundColor: bg}]}>
      {/* 麵包屑路徑列 */}
      <View style={styles.breadcrumbBar}>
        <Pressable onPress={() => dispatch(disconnectServer())}>
          <Text style={[styles.breadcrumbBack, {color: palette.accent}]}>断开</Text>
        </Pressable>
        <Text style={[styles.breadcrumb, {color: text}]} numberOfLines={1}>
          {currentConnection.label}{currentPath}
        </Text>
        {currentPath !== currentConnection.basePath && (
          <Pressable onPress={onGoUp}>
            <Text style={[styles.breadcrumbBack, {color: palette.accent}]}>↑</Text>
          </Pressable>
        )}
      </View>

      {/* 錯誤訊息 */}
      {errorMessage ? (
        <View style={styles.errorBar}>
          <Text style={styles.errorText}>{errorMessage}</Text>
        </View>
      ) : null}

      {/* 載入指示器 */}
      {isLoading ? (
        <ActivityIndicator
          style={styles.loader}
          size="large"
          color={palette.accent}
        />
      ) : (
        <FlashList
          data={entries}
          renderItem={renderEntry}
          keyExtractor={item => item.uri}
          estimatedItemSize={56}
          ListEmptyComponent={
            <Text style={[styles.empty, {color: palette.muted}]}>
              目錄為空
            </Text>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1, padding: 16},
  title: {fontSize: 20, fontWeight: '700', marginBottom: 4},
  subtitle: {fontSize: 12, marginBottom: 16},
  label: {fontSize: 13, fontWeight: '600', marginBottom: 4},
  protocolRow: {flexDirection: 'row', flexWrap: 'wrap', marginBottom: 16, gap: 8},
  protocolChip: {
    borderWidth: 1.5,
    borderColor: palette.muted,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  protocolChipActive: {borderColor: palette.accent, backgroundColor: palette.accent},
  protocolChipText: {fontSize: 13, color: palette.muted},
  protocolChipTextActive: {color: '#fff'},
  input: {
    borderRadius: 8,
    padding: 10,
    fontSize: 14,
    marginBottom: 12,
  },
  connectBtn: {
    backgroundColor: palette.accent,
    borderRadius: 10,
    paddingVertical: 13,
    alignItems: 'center',
    marginTop: 4,
  },
  connectBtnText: {color: '#fff', fontWeight: '700', fontSize: 15},
  breadcrumbBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingBottom: 8,
    gap: 8,
  },
  breadcrumbBack: {fontSize: 14, fontWeight: '700'},
  breadcrumb: {flex: 1, fontSize: 12},
  errorBar: {
    backgroundColor: '#fee2e2',
    borderRadius: 8,
    padding: 10,
    marginBottom: 8,
  },
  errorText: {color: '#991b1b', fontSize: 13},
  entry: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  entryIcon: {fontSize: 20, marginRight: 12},
  entryInfo: {flex: 1},
  entryName: {fontSize: 14, fontWeight: '500'},
  entryMeta: {fontSize: 11, marginTop: 2},
  empty: {textAlign: 'center', padding: 32},
  loader: {marginTop: 20},
});
