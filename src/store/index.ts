import AsyncStorage from '@react-native-async-storage/async-storage';
import {combineReducers, configureStore} from '@reduxjs/toolkit';
import {
  persistReducer,
  persistStore,
  FLUSH,
  REHYDRATE,
  PAUSE,
  PERSIST,
  PURGE,
  REGISTER,
} from 'redux-persist';
import authReducer from './slices/authSlice';
import configReducer from './slices/configSlice';
import themeReducer from './slices/themeSlice';
import notificationReducer from './slices/notificationSlice';
import otaReducer from './slices/otaSlice';
import fileBrowserReducer from './slices/fileBrowserSlice';
import bleReducer from './slices/bleSlice';

const rootReducer = combineReducers({
  auth: authReducer,
  config: configReducer,
  theme: themeReducer,
  notification: notificationReducer,
  ota: otaReducer,
  fileBrowser: fileBrowserReducer,
  ble: bleReducer,
});

const persistConfig = {
  key: 'root',
  storage: AsyncStorage,
  // 僅持久化需要跨 session 保留的 slice；
  // notification/ble/fileBrowser 為暫態，不需要持久化
  whitelist: ['auth', 'config', 'theme', 'ota'],
};

const persistedReducer = persistReducer(persistConfig, rootReducer);

export const store = configureStore({
  reducer: persistedReducer,
  middleware: getDefaultMiddleware =>
    getDefaultMiddleware({
      serializableCheck: {
        ignoredActions: [FLUSH, REHYDRATE, PAUSE, PERSIST, PURGE, REGISTER],
      },
    }),
});

export const persistor = persistStore(store);

export type RootState = ReturnType<typeof rootReducer>;
export type AppDispatch = typeof store.dispatch;
