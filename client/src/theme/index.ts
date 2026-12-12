import { COLORS_LIGHT, FONTS, FONT_SIZE, FONT_WEIGHT, LINE_HEIGHT, RADIUS, SIZE, SPACING } from './tokens.generated';

/*
 * Theme values come from design-tokens/tokens.mjs, shared with the website (website/).
 * Change them there and run `node design-tokens/build.mjs`; don't hard-code new values here.
 */

/**
 * @deprecated Use the `useColors()` hook instead for theme-aware colors.
 * This static object only provides light mode colors and will not update when the theme changes.
 */
export const Colors = {
    ...COLORS_LIGHT,
    background: COLORS_LIGHT.background,
    white: '#FFFFFF',
};

/**
 * Heading typeface (Bricolage Grotesque). Body text stays on the system font.
 * Use instead of fontWeight: on Android a custom family plus fontWeight can fall back to the system font.
 */
export const Fonts = FONTS;

export const Spacing = SPACING;

export const Typography = {
    ...FONT_SIZE,
    ...FONT_WEIGHT,
    ...LINE_HEIGHT,
};

export const BorderRadius = RADIUS;

/** Fixed component sizes (button/input height, chip height, tab bar height). */
export const Sizes = SIZE;
