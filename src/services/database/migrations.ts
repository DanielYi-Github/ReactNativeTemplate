/**
 * migrations — SQLite schema 版本管理
 *
 * 用途：管理 DB schema 的版本升級腳本，確保資料庫結構在 App 更新時
 *       可以安全、可重複地升級，不遺失用戶資料。
 *
 * 設計原則：
 *   - 每個版本只新增 migration，絕不修改已存在的 migration 腳本（不可變性）。
 *   - migration 以 SQL 陣列形式提供，支援同版本多個 SQL 語句。
 *   - up() 為正向升級；down() 為回滾（本模板選擇只支援 up）。
 *
 * 新增 schema 時的步驟：
 *   1. 在 MIGRATIONS 陣列末尾加入新版本物件，version 遞增。
 *   2. 撰寫對應 SQL（CREATE TABLE / ALTER TABLE / CREATE INDEX 等）。
 *   3. 不要修改現有版本的 SQL。
 *
 * 常見錯誤：
 *   - ALTER TABLE ADD COLUMN 放在錯誤版本 → 舊裝置升級時少欄位。
 *     解法：migration 腳本按版本嚴格遞增，每次升級只執行未執行過的版本。
 *   - SQLite 不支援 DROP COLUMN（< SQLite 3.35）→ 用 CREATE TABLE + INSERT SELECT + DROP TABLE 替代。
 */

export interface Migration {
  version: number;
  description: string;
  /** 正向升級 SQL 語句陣列（依序執行） */
  up: string[];
}

export const MIGRATIONS: Migration[] = [
  {
    version: 1,
    description: '初始 schema：照片、QR 掃描歷史、下載記錄',
    up: [
      // ── 照片記錄 ──────────────────────────────────────────────────────
      `CREATE TABLE IF NOT EXISTS photos (
        id          TEXT PRIMARY KEY,
        uri         TEXT NOT NULL,
        thumbnail   TEXT,
        width       INTEGER,
        height      INTEGER,
        file_size   INTEGER,
        mime_type   TEXT NOT NULL DEFAULT 'image/jpeg',
        created_at  INTEGER NOT NULL,
        deleted_at  INTEGER
      )`,
      `CREATE INDEX IF NOT EXISTS idx_photos_created_at ON photos (created_at DESC)`,

      // ── QR 掃描歷史 ────────────────────────────────────────────────────
      `CREATE TABLE IF NOT EXISTS scan_history (
        id          TEXT PRIMARY KEY,
        raw_value   TEXT NOT NULL,
        format      TEXT NOT NULL,
        scanned_at  INTEGER NOT NULL
      )`,
      `CREATE INDEX IF NOT EXISTS idx_scan_history_scanned_at ON scan_history (scanned_at DESC)`,

      // ── 下載記錄 ────────────────────────────────────────────────────────
      `CREATE TABLE IF NOT EXISTS downloads (
        id            TEXT PRIMARY KEY,
        source_uri    TEXT NOT NULL,
        local_path    TEXT,
        file_name     TEXT NOT NULL,
        file_size     INTEGER,
        mime_type     TEXT,
        status        TEXT NOT NULL DEFAULT 'pending',
        progress      INTEGER NOT NULL DEFAULT 0,
        error_message TEXT,
        started_at    INTEGER NOT NULL,
        completed_at  INTEGER
      )`,
      `CREATE INDEX IF NOT EXISTS idx_downloads_started_at ON downloads (started_at DESC)`,
    ],
  },
  {
    version: 2,
    description: '新增伺服器連線紀錄（內網路徑瀏覽）',
    up: [
      `CREATE TABLE IF NOT EXISTS server_connections (
        id        TEXT PRIMARY KEY,
        protocol  TEXT NOT NULL,
        host      TEXT NOT NULL,
        port      INTEGER NOT NULL,
        label     TEXT NOT NULL,
        base_path TEXT NOT NULL DEFAULT '/',
        last_used INTEGER
      )`,
    ],
  },
];
