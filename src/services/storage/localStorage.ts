import AsyncStorage from '@react-native-async-storage/async-storage';

// 教學註解: 統一本地 KV 存取，避免在各功能模組分散操作。
export const localStorage = {
  async setItem(key: string, value: string) {
    await AsyncStorage.setItem(key, value);
  },
  async getItem(key: string) {
    return AsyncStorage.getItem(key);
  },
  async removeItem(key: string) {
    await AsyncStorage.removeItem(key);
  },
};
