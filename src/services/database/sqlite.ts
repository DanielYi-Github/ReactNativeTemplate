/**
 * sqlite — SQLite 資料庫核心服務
 *
 * 用途：管理資料庫生命週期（開啟、migration、關閉）。
 * 套件：@op-engineering/op-sqlite
 *
 * 初始化：App 啟動時呼叫 initializeDatabase()，等待 Promise resolve 後再使用 repository。
 * 呼叫順序：
 *   1. src/app/App.tsx 中 await initializeDatabase()
 *   2. 之後可使用任何 repository（photoRepository、scanHistoryRepository 等）
 *
 * 常見錯誤：
 *   - 在 initializeDatabase() resolve 前存取 getDB() → 拋出 "DB not initialized" 例外。
 *     解法：App 中用 isReady state，待 DB 初始化完成後才渲染主路由。
 *   - migration 腳本有 syntax error → migration runner 已包含事務回滾，
 *     錯誤會冒泡至呼叫端，App 啟動時應顯示錯誤畫面而不是靜默失敗。
 *
 * 平台差異：
 *   - Android：DB 檔案存於 /data/data/<packageName>/databases/app.db
 *   - iOS：DB 檔案存於 Library/Application Support/app.db
 */
import {open, type DB} from '@op-engineering/op-sqlite';
import {MIGRATIONS} from './migrations';

const DB_NAME = 'app.db';

let _db: DB | null = null;

/**
 * 取得已開啟的 DB 實例；若尚未初始化會拋出例外。
 * 所有 repository 都透過此函式取得 DB，不直接持有引用。
 */
export function getDB(): DB {
  if (!_db) {
    throw new Error(
      '[SQLite] DB not initialized. Call initializeDatabase() first.',
    );
  }
  return _db;
}

/**
 * 初始化資料庫：開啟檔案 → 讀取歷史 schema 版本 → 執行待執行的 migration。
 * 已冪等：多次呼叫僅執行第一次（_db 已存在時直接回傳目前版本）。
 *
 * @returns 升級後的 schema 版本號
 */
export async function initializeDatabase(): Promise<{schemaVersion: number}> {
  if (_db) {
    const versionResult = _db.executeSync('PRAGMA user_version');
    const currentVersion =
      (versionResult.rows[0]?.user_version as number) ?? 0;
    return {schemaVersion: currentVersion};
  }

  _db = open({name: DB_NAME});

  // 讀取目前 schema 版本（user_version 由 SQLite pragma 管理）
  const versionResult = _db.executeSync('PRAGMA user_version');
  let currentVersion =
    (versionResult.rows[0]?.user_version as number) ?? 0;

  // 找出所有尚未執行的 migration（version > currentVersion），從小到大執行
  const pending = MIGRATIONS.filter(m => m.version > currentVersion).sort(
    (a, b) => a.version - b.version,
  );

  for (const migration of pending) {
    console.log(
      `[SQLite] Running migration v${migration.version}: ${migration.description}`,
    );
    // 每個 migration 包在事務中，失敗時自動回滾
    _db.executeSync('BEGIN TRANSACTION');
    try {
      for (const sql of migration.up) {
        _db.executeSync(sql);
      }
      // 升級 user_version pragma
      _db.executeSync(`PRAGMA user_version = ${migration.version}`);
      _db.executeSync('COMMIT');
      currentVersion = migration.version;
    } catch (err) {
      _db.executeSync('ROLLBACK');
      throw new Error(
        `[SQLite] Migration v${migration.version} failed: ${String(err)}`,
      );
    }
  }

  console.log(`[SQLite] Ready. Schema version: ${currentVersion}`);
  return {schemaVersion: currentVersion};
}

/**
 * 關閉資料庫連線（通常在測試結束後使用）。
 * 生產環境中不需要手動關閉。
 */
export function closeDatabase(): void {
  if (_db) {
    _db.close();
    _db = null;
  }
}

