import {createSlice, PayloadAction} from '@reduxjs/toolkit';

export type ConfigState = {
  apiBaseUrl: string;
  environment: 'dev' | 'stage' | 'prod';
};

const initialState: ConfigState = {
  apiBaseUrl: 'http://10.0.2.2:3000',
  environment: 'dev',
};

const configSlice = createSlice({
  name: 'config',
  initialState,
  reducers: {
    setApiBaseUrl: (state, action: PayloadAction<string>) => {
      state.apiBaseUrl = action.payload.trim();
    },
    setEnvironment: (
      state,
      action: PayloadAction<'dev' | 'stage' | 'prod'>,
    ) => {
      state.environment = action.payload;
    },
  },
});

export const {setApiBaseUrl, setEnvironment} = configSlice.actions;
export default configSlice.reducer;
