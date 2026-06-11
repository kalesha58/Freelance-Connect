import glyphMap from 'react-native-vector-icons/glyphmaps/MaterialCommunityIcons.json';
import { createWebIcon } from './createWebIcon';

export default createWebIcon(
    'MaterialCommunityIcons',
    glyphMap as Record<string, number>
);
