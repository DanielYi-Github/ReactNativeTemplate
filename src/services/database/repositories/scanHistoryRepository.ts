/**
 * scanHistoryRepository — QR / Barcode 掃描歷史 Repository
 *
 * 用途：存放掃描結果，提供歷史清單與去重查詢。
 * 依賴：getDB()（需先呼叫 initializeDatabase()）
 *
 * 去重策略：
 *   - 同一 rawValue 在 60 秒內不重複記錄（防止連續掃描刷屏）。
 *   - 由呼叫端先呼叫 isDuplicate 判斷，再決定是否 insert。
 *
 * 教學重點：
 *   - 在 Repository 層封裝去重邏輯，畫面層（Screen）不需要關心時間窗口計算。
 */
import {getDB} from '../sqlite';

export interface ScanRecord {
  id: string;
  rawValue: string;
  format: string;
  scannedAt: number;
}

type ScanRow = {
  id: string;
  raw_value: string;
  format: string;
  scanned_at: number;
};

function rowToRecord(row: ScanRow): ScanRecord {
  return {
    id: row.id,
    rawValue: row.raw_value,
    format: row.format,
    scannedAt: row.scanned_at,
  };
}

/**
 * 插入一筆掃描記錄
 */
export function insertScan(record: ScanRecord): void {
  const db = getDB();
  db.executeSync(
    'INSERT INTO scan_history (id, raw_value, format, scanned_at) VALUES (?, ?, ?, ?)',
    [record.id, record.rawValue, record.format, record.scannedAt],
  );
}

/**
 * 判斷是否為重複掃描（同一 rawValue 在指定時間窗口內已存在）
 * @param rawValue 掃描到的原始字串
 * @param windowMs 時間窗口（毫秒），預設 60 秒
 */
export function isDuplicate(rawValue: string, windowMs = 60_000): boolean {
  const db = getDB();
  const since = Date.now() - windowMs;
  const result = db.executeSync(
    'SELECT id FROM scan_history WHERE raw_value = ? AND scanned_at >= ? LIMIT 1',
    [rawValue, since],
  );
  return result.rows.length > 0;
}

/**
 * 取得掃描歷史清單（依時間倒序）
 * @param limit 最多回傳幾筆，預設 100
 */
export function listScans(limit = 100): ScanRecord[] {
  const db = getDB();
  const result = db.executeSync(
    'SELECT * FROM scan_history ORDER BY scanned_at DESC LIMIT ?',
    [limit],
  );
  return (result.rows as ScanRow[]).map(rowToRecord);
}

/**
 * 清除全部掃描歷史
 */
export function clearScanHistory(): void {
  const db = getDB();
  db.executeSync('DELETE FROM scan_history');
}
