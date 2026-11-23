export const palette = {
   'ink-950': '#0C0A10',
   'ink-900': '#141119',
   'ink-850': '#1A1621',
   'ink-800': '#221D2A',
   'ink-700': '#2F2939',
   'ink-600': '#453D51',
   'ink-400': '#7F768C',
   'ink-300': '#A9A1B5',
   bone: '#F3EEE5',
   'bone-dim': '#D8D1C4',
   signal: '#FF4A36',
   'signal-soft': '#FF6A58',
   danger: '#FF8787',
   mint: '#8FE3B9',
   gold: '#FFC35A',
   silver: '#C9CCD6',
   bronze: '#D99A6C',
} as const;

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
export const typeSize = { label: 11, caption: 13, body: 15, action: 17, section: 22, display: 44 };
export const easing = {
   entrance: [0.2, 0.8, 0.2, 1],
   pop: [0.2, 1.3, 0.4, 1],
} as const;

export const loadingMotion = { duration: 1100 } as const;
export const screenMotion = { duration: 300, offset: space.xs } as const;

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
