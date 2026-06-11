import { Platform } from 'react-native';

/** True when running in the browser via react-native-web. */
export const isWeb = Platform.OS === 'web';
