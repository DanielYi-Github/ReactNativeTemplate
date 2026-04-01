import React from 'react';
import {NavigationContainer} from '@react-navigation/native';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import {useAppSelector} from '../../store/hooks';
import {LoginScreen} from '../../features/auth/screens/LoginScreen';
import {FeaturePlaygroundScreen} from '../../features/playground/screens/FeaturePlaygroundScreen';
import {ApiConfigScreen} from '../../features/config/screens/ApiConfigScreen';
// Phase C 畫面
import {CameraScreen} from '../../features/camera/screens/CameraScreen';
import {PhotoGalleryScreen} from '../../features/camera/screens/PhotoGalleryScreen';
import {QRScannerScreen} from '../../features/qr/screens/QRScannerScreen';
import {QRHistoryScreen} from '../../features/qr/screens/QRHistoryScreen';
import {BLEScreen} from '../../features/ble/screens/BLEScreen';
import {DocumentViewerScreen} from '../../features/documents/screens/DocumentViewerScreen';
import {FileBrowserScreen} from '../../features/files/screens/FileBrowserScreen';
// Phase D 畫面
import {ControlPanelScreen} from '../../features/ota/screens/ControlPanelScreen';

export type RootStackParamList = {
  Login: undefined;
  Home: undefined;
  ApiConfig: undefined;
  // Phase C
  Camera: undefined;
  PhotoGallery: undefined;
  QRScanner: undefined;
  QRHistory: undefined;
  BLE: undefined;
  DocumentViewer: {url: string; title?: string; mimeType?: string};
  FileBrowser: undefined;
  // Phase D
  ControlPanel: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();

export function RootNavigator() {
  const isAuthenticated = useAppSelector(state => state.auth.isAuthenticated);

  return (
    <NavigationContainer>
      <Stack.Navigator>
        {!isAuthenticated ? (
          <Stack.Screen
            name="Login"
            component={LoginScreen}
            options={{headerShown: false}}
          />
        ) : (
          <>
            <Stack.Screen name="Home" component={FeaturePlaygroundScreen} />
            <Stack.Screen
              name="ApiConfig"
              component={ApiConfigScreen}
              options={{title: 'API 設定'}}
            />
            {/* Phase C 畫面 */}
            <Stack.Screen
              name="Camera"
              component={CameraScreen}
              options={{title: '相機'}}
            />
            <Stack.Screen
              name="PhotoGallery"
              component={PhotoGalleryScreen}
              options={{title: '相簿'}}
            />
            <Stack.Screen
              name="QRScanner"
              component={QRScannerScreen}
              options={{
                title: 'QR 掃描',
                headerTransparent: true,
                headerTintColor: '#fff',
              }}
            />
            <Stack.Screen
              name="QRHistory"
              component={QRHistoryScreen}
              options={{title: 'QR 歷史記錄'}}
            />
            <Stack.Screen
              name="BLE"
              component={BLEScreen}
              options={{title: 'BLE 藍牙'}}
            />
            <Stack.Screen
              name="DocumentViewer"
              component={DocumentViewerScreen}
              options={({route}) => ({title: route.params.title ?? '文件檢視'})}
            />
            <Stack.Screen
              name="FileBrowser"
              component={FileBrowserScreen}
              options={{title: '內網路徑瀏覽'}}
            />
            {/* Phase D 畫面 */}
            <Stack.Screen
              name="ControlPanel"
              component={ControlPanelScreen}
              options={{title: 'OTA 與推播控制台'}}
            />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
