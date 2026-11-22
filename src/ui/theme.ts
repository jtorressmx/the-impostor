import {
   color as themeColor,
   palette,
   radius as themeRadius,
   space as themeSpace,
} from '../theme/tokens';

export const color = {
   background: palette['ink-950'],
   surface: palette['ink-900'],
   card: palette['ink-850'],
   raised: palette['ink-800'],
   border: palette['ink-700'],
   outline: palette['ink-600'],
   subtle: palette['ink-400'],
   muted: palette['ink-300'],
   text: palette.bone,
   dim: palette['bone-dim'],
   accent: palette.signal,
   primaryAction: '#C43224',
   primaryActionPressed: '#A82920',
   onPrimaryAction: '#FFFFFF',
   accentSurface: `${palette.signal}14`,
   accentBadge: `${palette.signal}26`,
   danger: palette.danger,
   dangerBadge: `${palette.danger}26`,
   success: palette.mint,
   successBadge: `${palette.mint}26`,
   gold: palette.gold,
   silver: palette.silver,
   bronze: palette.bronze,
   overlay: themeColor.overlay,
   scrim: themeColor.paleChip,
};
export const space = {
   xs: 6,
   sm: themeSpace.xs,
   md: themeSpace.md,
   lg: themeSpace.lg,
   xl: themeSpace.xl,
};
export const radius = {
   control: themeRadius.button,
   panel: themeRadius.panel,
   pill: themeRadius.pill,
};
