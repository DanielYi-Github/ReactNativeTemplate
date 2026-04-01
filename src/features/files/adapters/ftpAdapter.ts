/**
 * ftpAdapter — FTP 協議 Adapter（Stub）
 *
 * 目前狀態：Stub（未實作）
 * 原因：RN 生態系無成熟 FTP 套件（net 模組不可用）。
 *
 * PoC 研究路線：
 *   選項 A（FTPS over WebDAV）：
 *     - 在 FTP 伺服器旁架設 WebDAV Gateway（例如 rclone serve webdav），
 *       改用 httpAdapter。
 *
 *   選項 B（原生 FTP 模組）：
 *     - Android：使用 Apache Commons Net（Java FTP 客戶端）撰寫 NativeModule。
 *     - 工作量：約 1-2 週，需處理 Passive / Active 模式切換。
 *
 *   選項 C（Expo FileSystem + 自訂 fetch）：
 *     - 若伺服器支援 HTTP 方式存取 FTP 目錄，可直接用 httpAdapter。
 */
import type {FileBrowserAdapter, DirectoryEntry, ProgressCallback} from './types';

class FtpAdapter implements FileBrowserAdapter {
  readonly protocol = 'ftp';

  async listDirectory(_url: string): Promise<DirectoryEntry[]> {
    throw new Error(
      '[FTP] 尚未實作。請參考 ftpAdapter.ts 中的 PoC 研究路線，' +
        '或在 FTP 伺服器旁架設 rclone WebDAV Gateway。',
    );
  }

  async downloadFile(
    _url: string,
    _onProgress?: ProgressCallback,
  ): Promise<string> {
    throw new Error('[FTP] 尚未實作。');
  }
}

export const ftpAdapter = new FtpAdapter();
