/**
 * photoRepository — 照片記錄 Repository
 *
 * 用途：封裝所有對 photos 資料表的 CRUD 操作，呼叫端不需直接寫 SQL。
 * 依賴：getDB()（需先呼叫 initializeDatabase()）
 *
 * 資料模型：
 *   - id: UUID，由呼叫端產生（e.g. uuid.v4()）
 *   - uri: 裝置本地 file:// URI
 *   - thumbnail: 縮圖 URI（可選，由 Phase C 拍照流程產生）
 *   - deleted_at: 軟刪除 timestamp（null 代表未刪除）
 *
 * 教學重點：
 *   - Repository Pattern：Service 層只依賴此介面，不需了解 SQL 或資料庫結構。
 *   - 軟刪除 vs 硬刪除：預設軟刪除（保留資料供稽核），提供 hardDelete 作例外處理。
 */
import {getDB} from '../sqlite';

export interface PhotoRecord {
  id: string;
  uri: string;
  thumbnail: string | null;
  width: number | null;
  height: number | null;
  fileSize: number | null;
  mimeType: string;
  createdAt: number;
  deletedAt: number | null;
}

type PhotoRow = {
  id: string;
  uri: string;
  thumbnail: string | null;
  width: number | null;
  height: number | null;
  file_size: number | null;
  mime_type: string;
  created_at: number;
  deleted_at: number | null;
};

function rowToRecord(row: PhotoRow): PhotoRecord {
  return {
    id: row.id,
    uri: row.uri,
    thumbnail: row.thumbnail,
    width: row.width,
    height: row.height,
    fileSize: row.file_size,
    mimeType: row.mime_type,
    createdAt: row.created_at,
    deletedAt: row.deleted_at,
  };
}

/**
 * 插入一筆照片記錄
 */
export function insertPhoto(photo: Omit<PhotoRecord, 'deletedAt'>): void {
  const db = getDB();
  db.executeSync(
    `INSERT INTO photos (id, uri, thumbnail, width, height, file_size, mime_type, created_at, deleted_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
    [
      photo.id,
      photo.uri,
      photo.thumbnail ?? null,
      photo.width ?? null,
      photo.height ?? null,
      photo.fileSize ?? null,
      photo.mimeType,
      photo.createdAt,
    ],
  );
}

/**
 * 取得全部未刪除照片（依建立時間倒序）
 * @param limit 最多回傳幾筆，預設 200
 */
export function listPhotos(limit = 200): PhotoRecord[] {
  const db = getDB();
  const result = db.executeSync(
    'SELECT * FROM photos WHERE deleted_at IS NULL ORDER BY created_at DESC LIMIT ?',
    [limit],
  );
  return (result.rows as PhotoRow[]).map(rowToRecord);
}

/**
 * 軟刪除（設定 deleted_at）
 */
export function softDeletePhoto(id: string): void {
  const db = getDB();
  db.executeSync('UPDATE photos SET deleted_at = ? WHERE id = ?', [Date.now(), id]);
}

/**
 * 硬刪除（完全從 DB 移除）
 */
export function hardDeletePhoto(id: string): void {
  const db = getDB();
  db.executeSync('DELETE FROM photos WHERE id = ?', [id]);
}
