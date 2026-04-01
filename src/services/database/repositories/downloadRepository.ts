/**
 * downloadRepository — 下載記錄 Repository
 *
 * 用途：管理檔案下載的持久化狀態，讓用戶關閉 App 重開後仍能看到下載歷史。
 * 依賴：getDB()（需先呼叫 initializeDatabase()）
 *
 * 狀態機：
 *   pending → downloading → completed
 *                        ↘ failed
 *
 * 教學重點：
 *   - Redux（fileBrowserSlice）持有「即時下載進度」（揮發性），
 *     本 Repository 持有「完成後的歷史記錄」（持久性）。
 *   - 設計上兩者互補：下載完成時 service 層同步寫入 DB，供歷史頁面查詢。
 */
import {getDB} from '../sqlite';

export type DownloadStatus = 'pending' | 'downloading' | 'completed' | 'failed';

export interface DownloadRecord {
  id: string;
  sourceUri: string;
  localPath: string | null;
  fileName: string;
  fileSize: number | null;
  mimeType: string | null;
  status: DownloadStatus;
  progress: number;
  errorMessage: string | null;
  startedAt: number;
  completedAt: number | null;
}

type DownloadRow = {
  id: string;
  source_uri: string;
  local_path: string | null;
  file_name: string;
  file_size: number | null;
  mime_type: string | null;
  status: string;
  progress: number;
  error_message: string | null;
  started_at: number;
  completed_at: number | null;
};

function rowToRecord(row: DownloadRow): DownloadRecord {
  return {
    id: row.id,
    sourceUri: row.source_uri,
    localPath: row.local_path,
    fileName: row.file_name,
    fileSize: row.file_size,
    mimeType: row.mime_type,
    status: row.status as DownloadStatus,
    progress: row.progress,
    errorMessage: row.error_message,
    startedAt: row.started_at,
    completedAt: row.completed_at,
  };
}

/**
 * 新增一筆下載記錄（狀態 pending）
 */
export function insertDownload(
  record: Pick<
    DownloadRecord,
    'id' | 'sourceUri' | 'fileName' | 'fileSize' | 'mimeType' | 'startedAt'
  >,
): void {
  const db = getDB();
  db.executeSync(
    `INSERT INTO downloads
       (id, source_uri, local_path, file_name, file_size, mime_type, status, progress, error_message, started_at, completed_at)
     VALUES (?, ?, NULL, ?, ?, ?, 'pending', 0, NULL, ?, NULL)`,
    [
      record.id,
      record.sourceUri,
      record.fileName,
      record.fileSize ?? null,
      record.mimeType ?? null,
      record.startedAt,
    ],
  );
}

/**
 * 更新下載進度與狀態
 */
export function updateDownloadProgress(
  id: string,
  progress: number,
  status: DownloadStatus = 'downloading',
): void {
  const db = getDB();
  db.executeSync(
    'UPDATE downloads SET progress = ?, status = ? WHERE id = ?',
    [progress, status, id],
  );
}

/**
 * 標記下載成功
 */
export function completeDownload(id: string, localPath: string): void {
  const db = getDB();
  db.executeSync(
    `UPDATE downloads SET status = 'completed', progress = 100, local_path = ?, completed_at = ? WHERE id = ?`,
    [localPath, Date.now(), id],
  );
}

/**
 * 標記下載失敗
 */
export function failDownload(id: string, errorMessage: string): void {
  const db = getDB();
  db.executeSync(
    `UPDATE downloads SET status = 'failed', error_message = ? WHERE id = ?`,
    [errorMessage, id],
  );
}

/**
 * 查詢下載歷史（依開始時間倒序）
 */
export function listDownloads(limit = 50): DownloadRecord[] {
  const db = getDB();
  const result = db.executeSync(
    'SELECT * FROM downloads ORDER BY started_at DESC LIMIT ?',
    [limit],
  );
  return (result.rows as DownloadRow[]).map(rowToRecord);
}

/**
 * 刪除指定記錄（僅刪除 DB 記錄，不刪除本地檔案）
 */
export function deleteDownloadRecord(id: string): void {
  const db = getDB();
  db.executeSync('DELETE FROM downloads WHERE id = ?', [id]);
}
