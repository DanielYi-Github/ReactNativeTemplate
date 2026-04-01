import React, {useMemo, useState} from 'react';
import {View, Text, TextInput, Pressable, StyleSheet, Alert} from 'react-native';
import {useAppDispatch, useAppSelector} from '../../../store/hooks';
import {setApiBaseUrl, setEnvironment} from '../../../store/slices/configSlice';

export function ApiConfigScreen() {
  const dispatch = useAppDispatch();
  const currentBaseUrl = useAppSelector(state => state.config.apiBaseUrl);
  const environment = useAppSelector(state => state.config.environment);
  const [baseUrl, setBaseUrlInput] = useState(currentBaseUrl);

  const environments = useMemo(() => ['dev', 'stage', 'prod'] as const, []);

  // 教學註解: 透過 Redux Persist，設定會自動保存到本地 storage。
  const onSave = () => {
    dispatch(setApiBaseUrl(baseUrl));
    Alert.alert('Saved', 'API base URL updated.');
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>API Config</Text>
      <Text style={styles.label}>Base URL</Text>
      <TextInput
        value={baseUrl}
        onChangeText={setBaseUrlInput}
        style={styles.input}
        autoCapitalize="none"
      />

      <Text style={styles.label}>Environment</Text>
      <View style={styles.row}>
        {environments.map(env => (
          <Pressable
            key={env}
            onPress={() => dispatch(setEnvironment(env))}
            style={[styles.chip, environment === env && styles.chipSelected]}>
            <Text style={environment === env ? styles.chipTextSelected : undefined}>
              {env}
            </Text>
          </Pressable>
        ))}
      </View>

      <Pressable style={styles.button} onPress={onSave}>
        <Text style={styles.buttonText}>Save</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
    gap: 10,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    marginBottom: 8,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
  },
  input: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  row: {
    flexDirection: 'row',
    gap: 8,
  },
  chip: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  chipSelected: {
    backgroundColor: '#0EA5E9',
    borderColor: '#0EA5E9',
  },
  chipTextSelected: {
    color: '#FFFFFF',
  },
  button: {
    marginTop: 8,
    backgroundColor: '#111827',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  buttonText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
});
