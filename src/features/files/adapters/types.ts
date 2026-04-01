/**
 * types.ts — 內網路徑瀏覽協議 Adapter 共用類型定義
 *
 * 用途：定義所有協議 adapter 必須遵循的介面（Interface），
 *       讓 FileBrowserScreen 只依賴此介面而非具體實作（依賴反轉原則）。
 *
 * 支援協議：http / https / smb / ftp / sftp
 *
 * 延伸方向（教學）：
 *   - 新增協議只需實作 FileBrowserAdapter 介面並在 adapterFactory 中註冊。
 *   - 不需修改 FileBrowserScreen 或任何現有 adapter。
 */

/** 目錄中的一個條目（檔案或資料夾） */
export interface DirectoryEntry {
  name: string;
  /** 完整路徑（含協議和主機）URL */
  uri: string;
  isDirectory: boolean;
  size: number | null;
  modifiedAt: string | null;
  mimeType: string | null;
}

/** 下載進度回呼 */
export type ProgressCallback = (receivedBytes: number, totalBytes: number) => void;

/**
 * 協議 Adapter 介面
 * 每個協議（http/smb/ftp/sftp）各自實作此介面。
 */
export interface FileBrowserAdapter {
  /** 協議識別符，用於工廠函式路由 */
  readonly protocol: string;
  /**
   * 列出指定 URL / 路徑下的目錄內容
   * @param url 目錄 URL（含協議頭）
   * @returns 目錄條目清單
   */
  listDirectory(url: string): Promise<DirectoryEntry[]>;
  /**
   * 下載指定 URL 的檔案
   * @param url 檔案 URL
   * @param onProgress 進度回呼（目前 fetch 無原生 downloadProgress，為未來擴充預留）
   * @returns 下載成功後的本地 file:// URI（目前回傳遠端 URL 作展示用）
   */
  downloadFile(url: string, onProgress?: ProgressCallback): Promise<string>;
}

/** 伺服器連線資訊（用於認證） */
export interface ServerCredential {
  username?: string;
  password?: string;
  /** SSH 私鑰（SFTP 用） */
  privateKey?: string;
}
