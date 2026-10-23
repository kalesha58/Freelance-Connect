export const COLORS_LIGHT = {
  primary: '#1E63A9',
  /** Top app bars / screen headers */
  headerBackground: '#1E63A9',
  /** Filled primary actions (CTAs) */
  buttonPrimary: '#1E63A9',
  /** Label/icon on filled primary buttons */
  onButtonPrimary: '#FFFFFF',
  navyDeep: '#1E1B4B',
  navyMid: '#312E81',
  background: '#F5F7FA',
  foreground: '#13202F',
  card: '#FFFFFF',
  border: '#DFE5EC',
  muted: '#EDF1F6',
  mutedForeground: '#5A6878',
  destructive: '#D14343',
  success: '#1E9E5A',
  warning: '#D98A04',
  blueLight: '#E5EEF8',
  purpleAccent: '#7C3AED',
  // Additional tokens
  text: '#13202F',
  textSecondary: '#5A6878',
  textTertiary: '#8A96A5',
  surface: '#F5F7FA',
  primaryLight: '#E5EEF8',
  error: '#D14343',
  white: '#FFFFFF',
  secondary: '#1E9E5A',
  secondaryLight: '#F0FDF4',
};

export const COLORS_DARK = {
  /** Links, icons, tabs — readable blue on dark surfaces */
  primary: '#60A5FA',
  /** Black header as requested */
  headerBackground: '#000000',
  /** Neutral light gray buttons on dark surfaces */
  buttonPrimary: '#E2E8F0',
  onButtonPrimary: '#0F172A',
  navyDeep: '#020617',
  navyMid: '#1E1B4B',
  /** Gray background as requested */
  background: '#0F1318',
  foreground: '#EEF2F6',
  card: '#181D24',
  border: '#28303B',
  muted: '#1D232C',
  mutedForeground: '#8C97A6',
  destructive: '#F87171',
  success: '#4ADE80',
  warning: '#F59E0B',
  blueLight: '#172536',
  purpleAccent: '#A78BFA',
  // Additional tokens for dark mode
  text: '#EEF2F6',
  textSecondary: '#8C97A6',
  textTertiary: '#5F6B7A',
  surface: '#0F1318',
  primaryLight: '#172536',
  error: '#F87171',
  white: '#FFFFFF',
  secondary: '#4ADE80',
  secondaryLight: '#064E3B',
};

export type ColorsType = typeof COLORS_LIGHT;
