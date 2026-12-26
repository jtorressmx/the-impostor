export const palette = {
   'ink-950': '#100C29',
   'ink-900': '#20193F',
   'ink-850': '#2E245B',
   'ink-800': '#44347E',
   'ink-700': '#5E4D99',
   'ink-600': '#7964B9',
   'ink-400': '#B3A3E1',
   'ink-300': '#D5CBF4',
   bone: '#FFFCFF',
   'bone-dim': '#ECE6FF',
   signal: '#FFD341',
   'signal-soft': '#FFE683',
   'signal-deep': '#C87B14',
   danger: '#FF939C',
   mint: '#8FE3B9',
   gold: '#FFC35A',
   silver: '#C9CCD6',
   bronze: '#D99A6C',
} as const;

export const statusBarStyle = 'light-content';

export const color = {
   background: palette['ink-950'],
   surface: palette['ink-900'],
   control: palette['ink-850'],
   elevated: palette['ink-800'],
   border: palette['ink-700'],
   borderStrong: palette['ink-400'],
   muted: palette['ink-300'],
   text: palette.bone,
   accent: palette.signal,
   overlay: `${palette['ink-950']}CC`,
   paleChip: `${palette['ink-950']}1A`,
   stripe: '#FFFFFF07',
} as const;

export const curtain = {
   top: palette['ink-850'],
   middle: palette['ink-800'],
   base: palette['ink-900'],
   glow: palette['ink-600'],
} as const;

export const space = { xxs: 4, xs: 8, sm: 12, md: 16, lg: 20, xl: 24, xxl: 32, xxxl: 48 };
export const radius = { control: 12, button: 16, panel: 28, pill: 999 };
export const size = {
   table: 800,
   menu: 480,
   splitMenu: 680,
   coverRatio: 1.22,
   menuControls: 344,
   touch: 44,
   menuRow: 62,
   menuAction: 66,
   compactHeight: 500,
   toolbar: 52,
   iconLarge: 26,
   icon: 20,
   iconSmall: 16,
   chip: 32,
   button: 48,
   primaryButton: 56,
   swatch: 56,
   switchWidth: 48,
   switchHeight: 28,
   switchThumb: 24,
   content: 960,
   sheet: 440,
};
export const typeSize = {
   label: 11,
   caption: 13,
   body: 15,
   action: 17,
   section: 22,
   title: 32,
   display: 44,
};
export const easing = {
   entrance: [0.2, 0.8, 0.2, 1],
   pop: [0.2, 1.3, 0.4, 1],
} as const;

export const depth = {
   outline: 1,
   edge: 4,
   action: 6,
   panel: '0px 4px 0px #100929B3',
   key: '0px 2px 0px #10092999',
} as const;
export const loadingMotion = { width: 168, lift: 1.12, duration: 480 } as const;
export const screenMotion = { duration: 350, offset: space.md, stagger: 85, tap: 180 } as const;

export const motion = {
   rise: { label: 'Ascenso', duration: 450, offset: 14 },
   deal: { label: 'Reparto', duration: 550, offset: 48, angle: '5deg' },
   pop: { label: 'Aparición', duration: 500, scale: 0.8 },
   float: { label: 'Flotación', duration: 4000, offset: -6 },
   sheet: { label: 'Panel inferior', duration: 400 },
   fade: { label: 'Fundido', duration: 300 },
   flip: { label: 'Giro de carta', duration: 700, perspective: 1400 },
} as const;

export type MotionName = keyof typeof motion;
