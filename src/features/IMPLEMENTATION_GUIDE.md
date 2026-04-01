# React Native Template Feature Guide

本文件對應需求 1-17，提供每個功能的教學註解入口與下一步實作指引。

## 1. 基本登入登出功能
- 位置: `src/features/auth/screens/LoginScreen.tsx`
- 現況: 已完成 mock 登入，登入後可進入首頁，首頁可登出。
- 下一步: 建立 `src/services/api/authService.ts` 串接真實 API。

## 2. 可自由設定 API 連接位置
- 位置: `src/features/config/screens/ApiConfigScreen.tsx`
- 現況: 已可編輯 Base URL、切換 dev/stage/prod。
- 下一步: 接入 axios client 與請求攔截器。

## 3. 本地 localstorage 功能
- 位置: `src/services/storage/localStorage.ts`
- 現況: 已建立統一 KV API。
- 下一步: 補充 key namespace 與資料過期策略。

## 4. 本地數據庫存儲功能
- 位置: `src/services/database/sqlite.ts`
- 現況: 已建立 DB 初始化接口。
- 下一步: 導入 sqlite 套件與 migration。

## 5. 拍照功能
- 現況: 未開始。
- 下一步: 建立 `src/features/camera`，接入相機權限與拍照。

## 6. 顯示照片功能
- 現況: 未開始。
- 下一步: 建立照片列表與詳情頁，優先採 FlashList。

## 7. 藍芽連接功能
- 現況: 未開始。
- 下一步: 建立 `src/features/bluetooth` 並接入 BLE 管理器。

## 8. OTA 熱更新（react-native-ota-hot-update）
- 現況: 未開始。
- 下一步: 建立 `src/features/ota`，完成檢查、下載、回滾。

## 9. 全域狀態管理
- 位置: `src/store/index.ts`
- 現況: 已完成 Redux Toolkit + Persist。
- 下一步: 擴充 feature slices（BLE、QR、下載、通知）。

## 10. Firebase 消息推播
- 現況: 未開始。
- 下一步: 建立 `src/features/notifications` 並串接 FCM token lifecycle。

## 11. FlashList 長清單滾動
- 現況: 未開始。
- 下一步: 在相簿與檔案列表先導入。

## 12. QRCode 掃描功能
- 現況: 未開始。
- 下一步: 建立 `src/features/qr`，完成掃描與歷史紀錄。

## 13. 依系統展示亮色/暗色模式
- 現況: 已有基礎 useColorScheme（StatusBar 與登入頁）。
- 下一步: 全頁 token 化與元件主題切換。

## 14. 顯示文檔功能
- 現況: 未開始。
- 下一步: 建立 PDF/圖片/影片預覽器共用容器。

## 15. 內網路徑目錄瀏覽、開啟、下載
- 現況: 未開始。
- 下一步: 建立 `src/features/files` 協議 adapter（http/https/smb/ftp/sftp）。

## 16. 每個功能提供教學註解
- 現況: 已在核心檔案加入教學註解與本指南。
- 下一步: 各 feature README 與 screen 頁首加上使用說明。

## 17. APP 審美基本要求
- 現況: 已有基礎色彩 token 與卡片式登入。
- 下一步: 建立完整 Design Tokens（字級、間距、陰影、元件態）。
