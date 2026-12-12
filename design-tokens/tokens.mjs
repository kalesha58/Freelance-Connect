/**
 * Kaam Hub Connect design tokens: the one source of truth for the mobile app (client/)
 * and the website (website/).
 *
 * Edit values here, then run `node design-tokens/build.mjs` from the repo root.
 * That regenerates:
 *   - client/src/theme/tokens.generated.ts      (React Native theme)
 *   - website/app/tokens.generated.css     (CSS variables + Tailwind theme)
 *   - website/lib/tokens.generated.ts      (same values for website TypeScript)
 * Never edit the generated files by hand: CI runs `node design-tokens/build.mjs --check`.
 */

/**
 * Colours shared by the app and the website. Each token has a light and a dark value.
 * Keys are the app's names (camelCase); the website gets them as kebab-case
 * Tailwind colours, e.g. `mutedForeground` -> `text-muted-foreground`.
 */
export const color = {
  primary: { light: '#1E63A9', dark: '#60A5FA', description: 'Brand blue: links, icons, active tabs' },
  headerBackground: { light: '#1E63A9', dark: '#000000', description: 'Top app bars / screen headers' },
  buttonPrimary: { light: '#1E63A9', dark: '#E2E8F0', description: 'Filled primary actions (CTAs)' },
  onButtonPrimary: { light: '#FFFFFF', dark: '#0F172A', description: 'Label/icon on filled primary buttons' },
  navyDeep: { light: '#1E1B4B', dark: '#020617' },
  navyMid: { light: '#312E81', dark: '#1E1B4B' },
  background: { light: '#F5F7FA', dark: '#0F1318', description: 'Screen background' },
  foreground: { light: '#13202F', dark: '#EEF2F6', description: 'Main text' },
  card: { light: '#FFFFFF', dark: '#181D24', description: 'Cards, sheets, raised surfaces' },
  border: { light: '#DFE5EC', dark: '#28303B' },
  muted: { light: '#EDF1F6', dark: '#1D232C', description: 'Input fills, subtle backgrounds' },
  mutedForeground: { light: '#5A6878', dark: '#8C97A6', description: 'Secondary text' },
  destructive: { light: '#D14343', dark: '#F87171' },
  success: { light: '#1E9E5A', dark: '#4ADE80' },
  warning: { light: '#D98A04', dark: '#F59E0B' },
  blueLight: { light: '#E5EEF8', dark: '#172536' },
  purpleAccent: { light: '#7C3AED', dark: '#A78BFA', description: 'Hiring partner accent' },
  text: { light: '#13202F', dark: '#EEF2F6' },
  textSecondary: { light: '#5A6878', dark: '#8C97A6' },
  textTertiary: { light: '#8A96A5', dark: '#5F6B7A' },
  surface: { light: '#F5F7FA', dark: '#0F1318', description: 'Same as background (legacy app name)' },
  primaryLight: { light: '#E5EEF8', dark: '#172536' },
  error: { light: '#D14343', dark: '#F87171' },
  white: { light: '#FFFFFF', dark: '#FFFFFF' },
  secondary: { light: '#1E9E5A', dark: '#4ADE80' },
  secondaryLight: { light: '#F0FDF4', dark: '#064E3B' },
};

/**
 * Website-only names. Each one points at a shared colour token, so the website
 * never invents its own palette.
 */
export const webColorAliases = {
  primaryForeground: 'onButtonPrimary',
  accent: 'purpleAccent',
  ring: 'primary',
};

/** Decorative website-only colours (hero background glow). Not used by the app. */
export const webColor = {
  accentSoft: { light: '#EDE9FE', dark: '#2A2350' },
  heroMesh1: { light: '#E5EEF8', dark: '#172536' },
  heroMesh2: { light: '#EDE9FE', dark: '#1E1B4B' },
};

/** Spacing scale in px (app: `Spacing`). */
export const spacing = {
  xs: 4,
  sm: 8,
  base: 16,
  md: 12,
  lg: 20,
  xl: 24,
  '2xl': 32,
  '3xl': 40,
  '4xl': 48,
};

/** Font sizes in px (app: `Typography.xs` ... `Typography['4xl']`). */
export const fontSize = {
  xs: 12,
  sm: 14,
  base: 16,
  md: 18,
  lg: 20,
  xl: 24,
  '2xl': 28,
  '3xl': 32,
  '4xl': 40,
};

/** Font weights (app: `Typography.bold` ...). */
export const fontWeight = {
  bold: '700',
  semibold: '600',
  medium: '500',
  regular: '400',
  extrabold: '800',
};

/** Line-height multipliers (app: `Typography.tight`, `Typography.relaxed`). */
export const lineHeight = {
  tight: 1.1,
  relaxed: 1.5,
};

/** Corner radius scale in px (app: `BorderRadius`). */
export const radius = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
};

/**
 * What each kind of element uses, so the website matches the app component by component.
 * Values are keys of `radius`, or 'full' for pills.
 */
export const radiusRole = {
  control: 'md', // buttons, inputs
  card: 'lg', // cards, list rows
  sheet: 'xl', // bottom sheets, modals, the floating tab bar
  chip: 'full', // filter chips, badges
};

/** Fixed component sizes in px, taken from the app's components. */
export const size = {
  control: 52, // Button and Input height
  chip: 36, // filter chip height
  tabBar: 64, // floating tab bar height (Android/web)
};

/**
 * Fonts. Headings use Bricolage Grotesque (files in client/assets/fonts);
 * body text uses the platform's system font, as the app does.
 */
export const font = {
  heading: { family: 'Bricolage Grotesque', native: 'BricolageGrotesque-Bold', weight: '700' },
  headingHeavy: { family: 'Bricolage Grotesque', native: 'BricolageGrotesque-ExtraBold', weight: '800' },
  bodyStack:
    'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
};

/** Elevation, matched to the app's floating tab bar and cards. */
export const shadow = {
  card: '0 1px 2px rgba(0, 0, 0, 0.05)',
  floating: '0 4px 12px rgba(0, 0, 0, 0.1)',
};
