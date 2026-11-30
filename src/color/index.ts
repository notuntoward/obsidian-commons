export { srgbToLinear, relativeLuminance, colorContrast, contrastingBlackOrWhite, type RGB } from './contrast';
export { HIGHLIGHT_PALETTE, getHighlightColor, getHighlightTextColor, getHighlightContrast, type HighlightColorName, type HighlightTheme } from './highlight-palette';
export {
    getFilePageColor,
    getPageColorRuleProperties,
    matchesPageColorRuleValue,
    applyFilePageColor,
    clearFilePageColor,
    type PageColorPluginLike,
    type PageColorFrontmatter,
    type PageColorFrontmatterValue,
} from './page-color';
