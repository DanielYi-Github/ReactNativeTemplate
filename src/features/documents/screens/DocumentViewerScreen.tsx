/**
 * DocumentViewerScreen — 統一文件顯示畫面
 *
 * 用途：依檔案類型選擇合適的渲染策略，將遠端 URL 或本地 URI 以 WebView 顯示。
 * 套件：react-native-webview（WebView）
 *
 * 支援檔案類型：
 *   - PDF：透過 Google Docs Viewer（https://docs.google.com/viewer?url=...）在線預覽。
 *     教學注意：Google Docs Viewer 僅支援公開 URL，私有/內網 URL 無法使用。
 *     替代方案：react-native-pdf 套件（需安裝並設定原生依賴）。
 *   - 圖片（jpg/png/gif/webp）：直接在 HTML img 標籤中顯示，支援縮放。
 *   - 影片（mp4/webm）：HTML5 video 標籤，啟用原生控制項。
 *   - HTML / 純文字：直接載入 WebView URL 或 HTML 字串。
 *
 * 導覽參數：
 *   - url: string    → 遠端 URL（http/https）
 *   - title?: string → 頁面標題（選填）
 *   - mimeType?: string → 強制指定類型（選填；未提供時由 URL 副檔名推斷）
 *
 * 呼叫順序：
 *   呼叫端 → navigation.navigate('DocumentViewer', { url: 'https://...', title: '文件' })
 *   本畫面 → detectMimeType(url) → renderWithStrategy(mimeType, url)
 *
 * 常見錯誤：
 *   - 混合內容（https 頁面載入 http 資源）→ Android 預設封鎖。
 *     解法：後端改用 HTTPS，或在 build.gradle 新增 usesCleartextTraffic。
 *   - 本地 file:// URI 在 WebView 有 CORS 限制 → 使用 allowFileAccessFromFileURLs。
 *
 * 教學重點：
 *   - 一個 URL 入口，依 MIME 類型策略分叉（Strategy Pattern）。
 *   - 程式碼中的「FIXME: 正式環境…」標註告訴維護者哪些需要強化。
 */
import React, {useMemo, useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  useColorScheme,
} from 'react-native';
import {WebView} from 'react-native-webview';
import {palette} from '../../../theme/tokens';

type DocumentViewerParams = {
  route: {
    params: {
      url: string;
      title?: string;
      mimeType?: string;
    };
  };
};

/** 由 URL 副檔名推斷 MIME 類型 */
function detectMimeFromUrl(url: string): string {
  const ext = url.split('?')[0].split('#')[0].split('.').pop()?.toLowerCase();
  const map: Record<string, string> = {
    pdf: 'application/pdf',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
    gif: 'image/gif',
    webp: 'image/webp',
    mp4: 'video/mp4',
    webm: 'video/webm',
    html: 'text/html',
    htm: 'text/html',
    txt: 'text/plain',
  };
  return map[ext ?? ''] ?? 'text/html';
}

/** 根據 MIME 產生 WebView 使用的最終 URL 或 HTML */
function buildViewerSource(
  url: string,
  mimeType: string,
): {uri: string} | {html: string} {
  if (mimeType === 'application/pdf') {
    // FIXME: 正式環境考慮自架 PDF viewer 或使用 react-native-pdf，
    //        Google Docs Viewer 不支援私有/內網 URL。
    const encoded = encodeURIComponent(url);
    return {uri: `https://docs.google.com/viewer?url=${encoded}&embedded=true`};
  }

  if (mimeType.startsWith('image/')) {
    return {
      html: `<!DOCTYPE html><html><body style="margin:0;background:#000;display:flex;justify-content:center;align-items:center;height:100vh;">
        <img src="${url}" style="max-width:100%;max-height:100%;object-fit:contain;" />
      </body></html>`,
    };
  }

  if (mimeType.startsWith('video/')) {
    return {
      html: `<!DOCTYPE html><html><body style="margin:0;background:#000;">
        <video src="${url}" controls autoplay style="width:100%;height:100vh;" ></video>
      </body></html>`,
    };
  }

  // HTML / 純文字 / 其他：直接載入 URL
  return {uri: url};
}

export function DocumentViewerScreen({route}: DocumentViewerParams) {
  const isDark = useColorScheme() === 'dark';
  const bg = isDark ? palette.darkBg : palette.lightBg;

  const {url, title, mimeType: forcedMime} = route.params;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const mimeType = useMemo(
    () => forcedMime ?? detectMimeFromUrl(url),
    [url, forcedMime],
  );

  const source = useMemo(
    () => buildViewerSource(url, mimeType),
    [url, mimeType],
  );

  return (
    <View style={[styles.container, {backgroundColor: bg}]}>
      {/* 頁面標題 */}
      {title ? (
        <Text style={[styles.title, {color: isDark ? palette.textDark : palette.textLight}]}>
          {title}
        </Text>
      ) : null}

      {/* 錯誤狀態 */}
      {error ? (
        <View style={styles.errorWrap}>
          <Text style={styles.errorText}>⚠️ 無法載入文件</Text>
          <Text style={[styles.errorDetail, {color: palette.muted}]}>{error}</Text>
        </View>
      ) : null}

      {/* WebView 文件檢視 */}
      <WebView
        style={[styles.webview, error ? styles.hidden : null]}
        source={source}
        // 允許行內 HTML 顯示（圖片 / 影片模式使用）
        originWhitelist={['*']}
        // 允許 file:// URI 存取（本地文件）
        allowFileAccess
        // 支援訊息從頁面回傳（如需與 JS 互動）
        javaScriptEnabled
        onLoadStart={() => setLoading(true)}
        onLoadEnd={() => setLoading(false)}
        onError={syntheticEvent => {
          const {nativeEvent} = syntheticEvent;
          setError(nativeEvent.description ?? '未知錯誤');
          setLoading(false);
        }}
      />

      {/* 載入中 Overlay */}
      {loading && !error && (
        <View style={styles.loadingOverlay}>
          <ActivityIndicator size="large" color={palette.accent} />
          <Text style={[styles.loadingText, {color: palette.muted}]}>
            載入中 ({mimeType})…
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1},
  title: {
    fontSize: 15,
    fontWeight: '600',
    padding: 12,
  },
  webview: {flex: 1},
  hidden: {opacity: 0},
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.1)',
  },
  loadingText: {marginTop: 10, fontSize: 13},
  errorWrap: {padding: 24, alignItems: 'center'},
  errorText: {fontSize: 18, fontWeight: '700', color: '#e55', marginBottom: 8},
  errorDetail: {fontSize: 13, textAlign: 'center'},
});
