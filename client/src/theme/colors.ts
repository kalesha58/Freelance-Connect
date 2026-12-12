/**
 * App colours. Values live in design-tokens/tokens.mjs (shared with the website);
 * run `node design-tokens/build.mjs` after changing them.
 */
export { COLORS_LIGHT, COLORS_DARK } from './tokens.generated';
import { COLORS_LIGHT } from './tokens.generated';

export type ColorsType = typeof COLORS_LIGHT;
