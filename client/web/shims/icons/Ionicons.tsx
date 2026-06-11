import glyphMap from 'react-native-vector-icons/glyphmaps/Ionicons.json';
import { createWebIcon } from './createWebIcon';

export default createWebIcon('Ionicons', glyphMap as Record<string, number>);
