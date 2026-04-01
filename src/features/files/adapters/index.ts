/**
 * index.ts — 協議 Adapter 工廠函式
 *
 * 用途：根據協議字串回傳對應的 Adapter 實例。
 * FileBrowserScreen 只需呼叫 getAdapter(protocol)，不需 import 具體實作。
 *
 * 新增協議步驟：
 *   1. 實作 FileBrowserAdapter 介面（新建 xxxAdapter.ts）
 *   2. 在下方 ADAPTERS map 中新增一行
 *   3. 無需修改任何現有程式碼（Open/Closed Principle）
 */
import {httpAdapter} from './httpAdapter';
import {smbAdapter} from './smbAdapter';
import {ftpAdapter} from './ftpAdapter';
import {sftpAdapter} from './sftpAdapter';
import type {FileBrowserAdapter} from './types';

const ADAPTERS: Record<string, FileBrowserAdapter> = {
  http: httpAdapter,
  https: httpAdapter, // HTTPS 使用相同 adapter（fetch 自動處理 TLS）
  smb: smbAdapter,
  ftp: ftpAdapter,
  sftp: sftpAdapter,
};

/**
 * 取得指定協議的 Adapter
 * @param protocol 協議字串（'http' | 'https' | 'smb' | 'ftp' | 'sftp'）
 * @throws 若協議不支援則拋出錯誤
 */
export function getAdapter(protocol: string): FileBrowserAdapter {
  const adapter = ADAPTERS[protocol.toLowerCase()];
  if (!adapter) {
    throw new Error(
      `[FileBrowser] 不支援協議 "${protocol}"。支援: ${Object.keys(ADAPTERS).join(', ')}`,
    );
  }
  return adapter;
}

export type {FileBrowserAdapter, DirectoryEntry, ProgressCallback, ServerCredential} from './types';
