/**
 * sftpAdapter — SFTP 協議 Adapter（Stub）
 *
 * 目前狀態：Stub（未實作）
 * 原因：SFTP（SSH File Transfer Protocol）需 libssh2 原生函式庫，
 *       React Native 目前無官方支援套件。
 *
 * PoC 研究路線：
 *   選項 A（SFTP over WebDAV）：
 *     - 在 SSH 伺服器旁以 rclone 或 sshfs 掛載後開 WebDAV，改用 httpAdapter。
 *     - 優點：零原生依賴，實務上最可行。
 *
 *   選項 B（原生 SFTP 模組）：
 *     - Android：整合 JSch（Java）或 sshlib 撰寫 NativeModule。
 *     - 工作量：較 FTP/SMB 更複雜，需處理 host key verification、金鑰管理。
 *     - 私鑰需存入 Keychain（secureStorage.setServerCredential）。
 *
 *   安全提醒：
 *     - 私鑰絕對不能存於 Redux / SQLite 明文，必須使用 Keychain。
 *     - 連線時應驗證伺服器 host key 防中間人攻擊（TOFU 或固定指紋）。
 */
import type {FileBrowserAdapter, DirectoryEntry, ProgressCallback} from './types';

class SftpAdapter implements FileBrowserAdapter {
  readonly protocol = 'sftp';

  async listDirectory(_url: string): Promise<DirectoryEntry[]> {
    throw new Error(
      '[SFTP] 尚未實作。請參考 sftpAdapter.ts 中的 PoC 研究路線。' +
        '推薦方案：rclone serve webdav 搭配 httpAdapter。',
    );
  }

  async downloadFile(
    _url: string,
    _onProgress?: ProgressCallback,
  ): Promise<string> {
    throw new Error('[SFTP] 尚未實作。');
  }
}

export const sftpAdapter = new SftpAdapter();
