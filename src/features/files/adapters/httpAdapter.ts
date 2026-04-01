/**
 * httpAdapter — HTTP / HTTPS 協議 Adapter
 *
 * 用途：透過 fetch API（React Native 內建）存取 HTTP/HTTPS 伺服器目錄與檔案。
 * 前提：伺服器須提供 JSON 格式的目錄列表 API（見下方說明）。
 *
 * 預期 API 格式（/api/files/list?path=/dir）：
 * ```json
 * {
 *   "entries": [
 *     { "name": "readme.txt", "isDirectory": false, "size": 1024,
 *       "modifiedAt": "2024-01-01T12:00:00Z", "mimeType": "text/plain" },
 *     { "name": "docs/", "isDirectory": true, "size": null, ... }
 *   ]
 * }
 * ```
 *
 * 安全注意：
 *   - 路徑由 normalizePath() 過濾 path traversal（../）
 *   - credentialHeader 透過 Basic Auth 帶入（不存放在 URL）
 *   - FIXME: 正式環境應加入 HTTPS 憑證 pinning 防中間人攻擊
 *
 * 教學重點：
 *   - fetch 為 React Native 內建，不需安裝 axios 即可完成 HTTP 請求。
 *   - AbortController 搭配 signal 可實現請求取消（timeout / 使用者取消）。
 */
import type {FileBrowserAdapter, DirectoryEntry, ProgressCallback} from './types';

/** 清理路徑：去除 ../ 防 path traversal，確保從根路徑開始 */
function normalizePath(path: string): string {
  const segments = path.split('/').filter(s => s !== '' && s !== '.');
  const result: string[] = [];
  for (const seg of segments) {
    if (seg === '..') {
      result.pop(); // 移除上層目錄，不允許越過根目錄
    } else {
      result.push(seg);
    }
  }
  return '/' + result.join('/');
}

class HttpAdapter implements FileBrowserAdapter {
  readonly protocol = 'http';

  /**
   * 列出目錄內容
   * 嘗試策略：
   *   1. 先嘗試 JSON API（/api/files/list?path=...）
   *   2. 失敗後嘗試直接 GET 並解析（相容部分自訂伺服器）
   */
  async listDirectory(
    url: string,
    credential?: {username: string; password: string},
  ): Promise<DirectoryEntry[]> {
    const safePath = normalizePath(new URL(url).pathname);
    const origin = new URL(url).origin;
    const apiUrl = `${origin}/api/files/list?path=${encodeURIComponent(safePath)}`;

    const headers: Record<string, string> = {
      Accept: 'application/json',
    };
    // Basic Auth：憑證以 Header 帶入，避免出現在 URL（安全最佳實作）
    if (credential?.username) {
      // React Native 執行時提供 btoa 全域函式；使用 globalThis 讓 TypeScript 滿足型別檢查
      const encoded = (globalThis as any).btoa(
        `${credential.username}:${credential.password ?? ''}`,
      );
      headers.Authorization = `Basic ${encoded}`;
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15_000);

    try {
      const response = await fetch(apiUrl, {headers, signal: controller.signal});
      clearTimeout(timeout);

      if (!response.ok) {
        throw new Error(`HTTP ${response.status} ${response.statusText}`);
      }

      const data: {entries: DirectoryEntry[]} = await response.json();
      // 將相對路徑補全為完整 URI
      return data.entries.map(entry => ({
        ...entry,
        uri: entry.isDirectory
          ? `${origin}${normalizePath(safePath + '/' + entry.name)}`
          : `${origin}${normalizePath(safePath + '/' + entry.name)}`,
      }));
    } finally {
      clearTimeout(timeout);
    }
  }

  /**
   * 下載檔案
   * 目前使用 fetch 下載完整 Response body，不支援 resumable download。
   * FIXME: 正式環境改用 react-native-blob-util 以支援：
   *   - 下載進度（onDownloadProgress / onReceiveData）
   *   - 斷點續傳（Range header）
   *   - 背景下載
   *
   * @returns 下載完成後（目前展示用途），直接回傳原始 URL
   */
  async downloadFile(
    url: string,
    onProgress?: ProgressCallback,
  ): Promise<string> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 60_000);

    try {
      const response = await fetch(url, {signal: controller.signal});
      clearTimeout(timeout);

      if (!response.ok) {
        throw new Error(`Download failed: HTTP ${response.status}`);
      }

      // 讀取 content-length 預估總大小（部分伺服器不回傳此 header）
      const contentLength = response.headers.get('content-length');
      const total = contentLength ? parseInt(contentLength, 10) : 0;

      // 串流讀取（簡化版：讀完再回傳）
      // FIXME: 目前無法將 Response body 寫入本地檔案（需 react-native-blob-util）
      //        此處直接回傳遠端 URL 供預覽使用
      await response.blob(); // 觸發傳輸完成，回傳 URL 供 DocumentViewer 使用
      if (onProgress && total > 0) {
        onProgress(total, total); // 模擬 100% 完成
      }
      // 教學展示：回傳原始 URL（正式環境應寫入 RNFS.DocumentDirectoryPath）
      return url;
    } finally {
      clearTimeout(timeout);
    }
  }
}

/** 共享單例（無需重複建立） */
export const httpAdapter = new HttpAdapter();
