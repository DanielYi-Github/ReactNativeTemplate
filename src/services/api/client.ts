import type {RootState} from '../../store';

// 教學註解: API client 目前先提供 base URL 解析。
// 後續可在此接 axios 與攔截器。
export function getApiBaseUrl(state: RootState): string {
  return state.config.apiBaseUrl;
}
