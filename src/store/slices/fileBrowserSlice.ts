/**
 * fileBrowserSlice — 內網路徑瀏覽狀態管理
 *
 * 用途：管理協議選擇、目前瀏覽路徑、目錄內容快取、下載佇列與錯誤狀態。
 * 支援協議：http / https / smb / ftp / sftp
 *
 * 初始化：FileBrowserScreen 掛載時讀取 savedConnections（SQLite），
 *          選擇連線後 dispatch(connectToServer(...)) 由 FileBrowserService 接管。
 *
 * 呼叫順序：
 *   1. 選擇協議與伺服器 → dispatch(setCurrentConnection(conn))
 *   2. 列目錄 → dispatch(setCurrentPath(path)) + dispatch(setEntries(list))
 *   3. 下載檔案 → dispatch(enqueueDownload(item)) → FileBrowserService 處理進度
 *   4. 更新進度 → dispatch(updateDownloadProgress({ id, progress }))
 *   5. 完成 → dispatch(completeDownload(id)) ；失敗 → dispatch(failDownload({ id, error }))
 *
 * 安全注意：
 *   - 路徑必須先經 PathUtils.normalize() 再 dispatch，防止 path traversal。
 *   - 憑證（帳密/私鑰）不可存入此 slice，應存於 Keychain（secureStorage）。
 *
 * 平台差異：
 *   - SMB/FTP/SFTP 在 Android 需要 INTERNET 權限（已在 AndroidManifest 宣告）。
 *   - iOS 需在 info.plist 加入 NSAppTransportSecurity 例外（內網 IP 使用 http）。
 */
import {createSlice, PayloadAction} from '@reduxjs/toolkit';

export type FileBrowserProtocol = 'http' | 'https' | 'smb' | 'ftp' | 'sftp';

export interface ServerConnection {
  id: string;
  protocol: FileBrowserProtocol;
  host: string;
  port: number;
  /** 顯示名稱（用戶自訂，e.g. "辦公室 NAS"） */
  label: string;
  /** SMB share name 或 FTP 根路徑 */
  basePath: string;
}

export interface FileEntry {
  name: string;
  /** 完整 URI（含協議頭） */
  uri: string;
  isDirectory: boolean;
  size: number | null;
  modifiedAt: string | null;
  mimeType: string | null;
}

export type DownloadStatus = 'pending' | 'downloading' | 'completed' | 'failed';

export interface DownloadItem {
  id: string;
  fileEntry: FileEntry;
  localPath: string | null;
  progress: number;
  status: DownloadStatus;
  errorMessage: string | null;
  startedAt: number;
}

export interface FileBrowserState {
  /** 目前連線的伺服器（null 代表尚未連線） */
  currentConnection: ServerConnection | null;
  /** 目前瀏覽的路徑（相對於 basePath） */
  currentPath: string;
  /** 目前路徑下的檔案/目錄條目 */
  entries: FileEntry[];
  /** 是否正在載入目錄內容 */
  isLoading: boolean;
  /** 載入/連線錯誤訊息 */
  errorMessage: string | null;
  /** 活動中的下載佇列 */
  downloads: DownloadItem[];
  /** 已儲存的伺服器連線清單（從 SQLite 載入） */
  savedConnections: ServerConnection[];
}

const initialState: FileBrowserState = {
  currentConnection: null,
  currentPath: '/',
  entries: [],
  isLoading: false,
  errorMessage: null,
  downloads: [],
  savedConnections: [],
};

const fileBrowserSlice = createSlice({
  name: 'fileBrowser',
  initialState,
  reducers: {
    setCurrentConnection(state, action: PayloadAction<ServerConnection>) {
      state.currentConnection = action.payload;
      state.currentPath = '/';
      state.entries = [];
      state.errorMessage = null;
    },
    disconnectServer(state) {
      state.currentConnection = null;
      state.currentPath = '/';
      state.entries = [];
    },
    setCurrentPath(state, action: PayloadAction<string>) {
      state.currentPath = action.payload;
    },
    setEntries(state, action: PayloadAction<FileEntry[]>) {
      state.entries = action.payload;
      state.isLoading = false;
    },
    setFileBrowserLoading(state, action: PayloadAction<boolean>) {
      state.isLoading = action.payload;
    },
    setFileBrowserError(state, action: PayloadAction<string | null>) {
      state.errorMessage = action.payload;
      state.isLoading = false;
    },
    setSavedConnections(state, action: PayloadAction<ServerConnection[]>) {
      state.savedConnections = action.payload;
    },
    /** 加入下載佇列 */
    enqueueDownload(state, action: PayloadAction<DownloadItem>) {
      state.downloads.push(action.payload);
    },
    updateDownloadProgress(
      state,
      action: PayloadAction<{id: string; progress: number}>,
    ) {
      const item = state.downloads.find(d => d.id === action.payload.id);
      if (item) {
        item.progress = action.payload.progress;
        item.status = 'downloading';
      }
    },
    completeDownload(
      state,
      action: PayloadAction<{id: string; localPath: string}>,
    ) {
      const item = state.downloads.find(d => d.id === action.payload.id);
      if (item) {
        item.status = 'completed';
        item.progress = 100;
        item.localPath = action.payload.localPath;
      }
    },
    failDownload(
      state,
      action: PayloadAction<{id: string; error: string}>,
    ) {
      const item = state.downloads.find(d => d.id === action.payload.id);
      if (item) {
        item.status = 'failed';
        item.errorMessage = action.payload.error;
      }
    },
    removeDownload(state, action: PayloadAction<string>) {
      state.downloads = state.downloads.filter(d => d.id !== action.payload);
    },
  },
});

export const {
  setCurrentConnection,
  disconnectServer,
  setCurrentPath,
  setEntries,
  setFileBrowserLoading,
  setFileBrowserError,
  setSavedConnections,
  enqueueDownload,
  updateDownloadProgress,
  completeDownload,
  failDownload,
  removeDownload,
} = fileBrowserSlice.actions;
export default fileBrowserSlice.reducer;
