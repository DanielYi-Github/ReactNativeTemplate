/**
 * PhotoGalleryScreen — 相簿列表畫面（FlashList 展示）
 *
 * 用途：從 SQLite photoRepository 載入照片，以 FlashList 高效渲染縮圖網格。
 * 套件：@shopify/flash-list（高效能清單）
 * 依賴：photoRepository.listPhotos、photoRepository.softDeletePhoto
 *
 * 為何使用 FlashList？
 *   - React Native 原生 FlatList 在 5k+ 項目時有 JS-thread 瓶頸（layout 每項都計算）。
 *   - FlashList 採「回收框架」方式，大幅降低 CPU 與記憶體消耗。
 *   - estimatedItemSize：必填，應盡量接近實際高度，越精確效能越好。
 *
 * 呼叫順序：
 *   1. 畫面 focus 時 → listPhotos() 重新載入（isFocused hook）
 *   2. 長按照片 → Alert 確認 → softDeletePhoto(id)
 *
 * 常見錯誤：
 *   - FlashList 的 renderItem 不可用 inline function（每次 render 都新建函式），
 *     需用 useCallback 包裹以穩定引用，避免不必要的 cell 重渲染。
 *
 * 教學重點：
 *   - FlashList numColumns 搭配 keyExtractor 用 id 而非 index，讓刪除後清單平滑重算。
 *   - 軟刪除後不直接 mutate state，而是重新呼叫 loadPhotos() 讓資料層為單一來源。
 */
import React, {useCallback, useState} from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  Alert,
  useColorScheme,
  Pressable,
  Dimensions,
} from 'react-native';
import {FlashList} from '@shopify/flash-list';
import {useFocusEffect} from '@react-navigation/native';
import {
  listPhotos,
  softDeletePhoto,
  type PhotoRecord,
} from '../../../services/database/repositories/photoRepository';
import {palette} from '../../../theme/tokens';

const COLUMNS = 3;
const THUMB_SIZE = Math.floor(Dimensions.get('window').width / COLUMNS) - 4;

export function PhotoGalleryScreen({navigation}: {navigation: any}) {
  const isDark = useColorScheme() === 'dark';
  const bg = isDark ? palette.darkBg : palette.lightBg;
  const text = isDark ? palette.textDark : palette.textLight;

  const [photos, setPhotos] = useState<PhotoRecord[]>([]);

  const loadPhotos = useCallback(() => {
    try {
      const rows = listPhotos(200);
      setPhotos(rows);
    } catch (err) {
      Alert.alert('載入失敗', (err as Error).message);
    }
  }, []);

  // 每次畫面獲得焦點時重新載入（拍照後返回此頁會刷新）
  useFocusEffect(loadPhotos);

  const onLongPress = useCallback(
    (item: PhotoRecord) => {
      Alert.alert('刪除照片', `確定要刪除這張照片嗎？`, [
        {text: '取消', style: 'cancel'},
        {
          text: '刪除',
          style: 'destructive',
          onPress: () => {
            softDeletePhoto(item.id);
            loadPhotos();
          },
        },
      ]);
    },
    [loadPhotos],
  );

  /** 渲染單張縮圖（useCallback 確保引用穩定，FlashList 優化要求） */
  const renderItem = useCallback(
    ({item}: {item: PhotoRecord}) => (
      <Pressable
        style={styles.thumbWrap}
        onLongPress={() => onLongPress(item)}>
        <Image source={{uri: item.uri}} style={styles.thumb} resizeMode="cover" />
      </Pressable>
    ),
    [onLongPress],
  );

  return (
    <View style={[styles.container, {backgroundColor: bg}]}>
      {/* 標題列 */}
      <View style={styles.header}>
        <Text style={[styles.title, {color: text}]}>
          📸 相簿（{photos.length} 張）
        </Text>
        <Pressable onPress={() => navigation.navigate('Camera')}>
          <Text style={[styles.addBtn, {color: palette.accent}]}>＋ 拍照</Text>
        </Pressable>
      </View>

      {/* 空狀態提示 */}
      {photos.length === 0 && (
        <View style={styles.empty}>
          <Text style={[styles.emptyText, {color: palette.muted}]}>
            尚無照片，點擊右上角「＋ 拍照」新增。
          </Text>
        </View>
      )}

      {/*
        FlashList 教學：
        - estimatedItemSize 應接近實際項目高度（THUMB_SIZE），越準確效能越好
        - numColumns 搭配 estimatedItemSize 計算行高
        - keyExtractor 務必用唯一 id，不要用 index（刪除後 index 錯位）
      */}
      <FlashList
        data={photos}
        renderItem={renderItem}
        keyExtractor={item => item.id}
        numColumns={COLUMNS}
        estimatedItemSize={THUMB_SIZE}
        contentContainerStyle={styles.list}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1},
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 8,
  },
  title: {fontSize: 18, fontWeight: '700'},
  addBtn: {fontSize: 16, fontWeight: '600'},
  empty: {flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32},
  emptyText: {fontSize: 14, textAlign: 'center'},
  list: {paddingHorizontal: 2},
  thumbWrap: {margin: 2},
  thumb: {width: THUMB_SIZE, height: THUMB_SIZE, borderRadius: 4},
});
