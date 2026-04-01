/**
 * smbAdapter — SMB（Server Message Block）協議 Adapter（Stub）
 *
 * 目前狀態：Stub（未實作）
 * 原因：React Native 生態系中尚無成熟、維護中的 SMB 原生套件。
 *
 * PoC 研究路線：
 *   選項 A（WebDAV over SMB）：
 *     - 在 NAS 上啟用 WebDAV 介面（Synology/QNAP 均支援），改用 httpAdapter。
 *     - 優點：零原生依賴；缺點：需要 NAS 支援 WebDAV。
 *
 *   選項 B（原生模組橋接）：
 *     - Android：透過 JCIFS-NG（Java SMB 函式庫）撰寫 Native Module。
 *     - 需建立 RN New Architecture TurboModule 或舊版 NativeModule。
 *     - 工作量：約 1-2 週。
 *
 *   選項 C（第三方套件）：
 *     - 關注 react-native-smb / rn-smb 等社群套件，但目前大多未維護。
 *
 * 教學重點：
 *   - 介面先定義、實作後填入（Interface Segregation Principle）。
 *   - 呼叫端（FileBrowserScreen）不需知道 adapter 是否已實作，
 *     拋出 NotImplementedError 由 UI 顯示友善提示。
 */
import type {FileBrowserAdapter, DirectoryEntry, ProgressCallback} from './types';

class SmbAdapter implements FileBrowserAdapter {
  readonly protocol = 'smb';

  async listDirectory(_url: string): Promise<DirectoryEntry[]> {
    throw new Error(
      '[SMB] 尚未實作。請參考 smbAdapter.ts 中的 PoC 研究路線，' +
        '或改用 WebDAV over httpAdapter。',
    );
  }

  async downloadFile(
    _url: string,
    _onProgress?: ProgressCallback,
  ): Promise<string> {
    throw new Error('[SMB] 尚未實作。');
  }
}

export const smbAdapter = new SmbAdapter();
