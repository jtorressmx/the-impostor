import { useState, type ReactElement, type ReactNode } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
   CategoryChip,
   Stepper,
   Stripes,
   ThemeButton,
   ThemeSheet,
   ThemeSwitch,
   type ButtonVariant,
} from './components';
import { ThemeText, type Face } from './fonts';
import { MotionGallery } from './MotionGallery';
import { color, palette, radius, size, space, typeSize } from './tokens';

const colorGroups = [
   {
      label: 'Superficies',
      names: [
         'ink-950',
         'ink-900',
         'ink-850',
         'ink-800',
         'ink-700',
         'ink-600',
         'ink-400',
         'ink-300',
      ],
   },
   { label: 'Texto y acento', names: ['bone', 'bone-dim', 'signal', 'signal-soft'] },
   { label: 'Estados y podio', names: ['mint', 'gold', 'silver', 'bronze'] },
] as const satisfies readonly { label: string; names: readonly (keyof typeof palette)[] }[];

const fontGroups = [
   {
      label: 'Bricolage Grotesque',
      sample: 'Aa',
      faces: ['sans400', 'sans500', 'sans600', 'sans700', 'sans800'],
   },
   {
      label: 'JetBrains Mono',
      sample: '00:45',
      faces: ['mono400', 'mono500', 'mono600', 'mono700'],
   },
] as const satisfies readonly { label: string; sample: string; faces: readonly Face[] }[];

const buttons: ReadonlyArray<{ variant: ButtonVariant; label: string }> = [
   { variant: 'primary', label: 'Principal' },
   { variant: 'secondary', label: 'Secundario' },
   { variant: 'light', label: 'Claro' },
   { variant: 'ghost', label: 'Texto' },
];

/**
 * Groups related theme samples under a heading.
 * @param props The section content.
 * @param props.title The section name.
 * @param props.children The samples to display.
 * @returns The section and its heading.
 */
function Section({ title, children }: { title: string; children: ReactNode }): ReactElement {
   return (
      <View style={styles.section}>
         <ThemeText
            accessibilityRole="header"
            aria-level={2}
            face="sans700"
            style={styles.sectionTitle}
         >
            {title}
         </ThemeText>
         {children}
      </View>
   );
}

/**
 * Displays every prototype palette token and its exact value without inputs.
 * @returns The color swatches grouped by role.
 */
function PaletteGallery(): ReactElement {
   const { width } = useWindowDimensions();
   const available = Math.min(width, size.content) - space.lg * 2;
   const columns = available >= 840 ? 8 : available >= 440 ? 4 : 2;
   return (
      <Section title="Paleta">
         {colorGroups.map(({ label, names }) => {
            const swatchWidth = 100 / Math.min(columns, names.length) - 2;
            return (
               <View key={label} style={styles.group}>
                  <ThemeText face="sans600" style={styles.subtitle}>
                     {label}
                  </ThemeText>
                  <View style={styles.grid}>
                     {names.map((name) => (
                        <View key={name} style={[styles.swatch, { flexBasis: `${swatchWidth}%` }]}>
                           <View style={[styles.swatchFill, { backgroundColor: palette[name] }]} />
                           <ThemeText face="mono500" style={styles.token}>
                              {name}
                           </ThemeText>
                           <ThemeText face="mono400" style={[styles.token, styles.muted]}>
                              {palette[name]}
                           </ThemeText>
                        </View>
                     ))}
                  </View>
               </View>
            );
         })}
      </Section>
   );
}

/**
 * Shows the font families and weights defined by the prototype without inputs.
 * @returns The local font samples.
 */
function TypographyGallery(): ReactElement {
   return (
      <Section title="Tipografía">
         {fontGroups.map(({ label, sample, faces }) => (
            <View key={label} style={styles.specimen}>
               <ThemeText face="sans600" style={styles.subtitle}>
                  {label}
               </ThemeText>
               <View style={styles.grid}>
                  {faces.map((face) => (
                     <View key={face} style={styles.fontSample}>
                        <ThemeText face={face} style={styles.glyph}>
                           {sample}
                        </ThemeText>
                        <ThemeText face="mono400" style={[styles.token, styles.muted]}>
                           {face.slice(-3)}
                        </ThemeText>
                     </View>
                  ))}
               </View>
            </View>
         ))}
      </Section>
   );
}

/**
 * Demonstrates shared controls and their states without inputs.
 * @returns The interactive component samples.
 */
function ControlsGallery(): ReactElement {
   const [sheet, setSheet] = useState<string>();
   const [players, setPlayers] = useState(4);
   const [showCategory, setShowCategory] = useState(true);
   const closeSheet = () => setSheet(undefined);

   return (
      <Section title="Componentes">
         <View style={styles.specimen}>
            <ThemeText face="sans600" style={styles.subtitle}>
               Botones
            </ThemeText>
            <View style={styles.actions}>
               {buttons.map(({ variant, label }) => (
                  <ThemeButton
                     key={variant}
                     variant={variant}
                     label={label}
                     onPress={() => setSheet(label)}
                  />
               ))}
               <ThemeButton label="Deshabilitado" disabled onPress={() => undefined} />
            </View>
         </View>
         <View style={styles.controlsGrid}>
            <View style={[styles.specimen, styles.controlSample]}>
               <ThemeText face="sans600" style={styles.subtitle}>
                  Jugadores
               </ThemeText>
               <Stepper min={3} max={12} value={players} onChange={setPlayers} />
            </View>
            <View style={[styles.specimen, styles.controlSample]}>
               <ThemeSwitch value={showCategory} onChange={setShowCategory} />
               <View style={styles.chips}>
                  {showCategory ? (
                     <>
                        <CategoryChip />
                        <View style={styles.lightSample}>
                           <CategoryChip light />
                        </View>
                     </>
                  ) : null}
               </View>
            </View>
         </View>
         <ThemeSheet open={sheet !== undefined} title="Panel inferior" onClose={closeSheet}>
            <ThemeText>Variante del botón: {sheet}.</ThemeText>
            <ThemeButton label="Cerrar" variant="secondary" onPress={closeSheet} />
         </ThemeSheet>
      </Section>
   );
}

/**
 * Displays the prototype theme in Expo without inputs.
 * @returns A scrollable gallery with the design tokens and interactive samples.
 */
export function ThemeGallery(): ReactElement {
   return (
      <SafeAreaView style={styles.root}>
         <ScrollView contentContainerStyle={styles.scroll}>
            <View style={styles.hero}>
               <Stripes />
               <ThemeText face="mono500" style={styles.eyebrow}>
                  IMPOSTOR
               </ThemeText>
               <ThemeText accessibilityRole="header" face="sans800" style={styles.title}>
                  Galería del tema
               </ThemeText>
            </View>
            <PaletteGallery />
            <TypographyGallery />
            <ControlsGallery />
            <Section title="Movimiento">
               <MotionGallery />
            </Section>
         </ScrollView>
      </SafeAreaView>
   );
}

const styles = StyleSheet.create({
   root: { flex: 1, backgroundColor: color.background },
   scroll: {
      width: '100%',
      maxWidth: size.content,
      alignSelf: 'center',
      paddingHorizontal: space.lg,
      paddingTop: space.xl,
      paddingBottom: space.xxxl,
      gap: space.xxl,
   },
   hero: {
      position: 'relative',
      overflow: 'hidden',
      minHeight: size.primaryButton * 3,
      justifyContent: 'flex-end',
      gap: space.xs,
      padding: space.xl,
      borderWidth: 1,
      borderColor: color.border,
      borderRadius: radius.panel,
      backgroundColor: color.surface,
   },
   eyebrow: { fontSize: typeSize.label, letterSpacing: 2.2, color: color.accent },
   title: { fontSize: typeSize.display, letterSpacing: -1.5 },
   section: { gap: space.md },
   sectionTitle: { fontSize: typeSize.section, letterSpacing: -0.4 },
   group: { gap: space.xs },
   subtitle: { color: color.muted },
   grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
   swatch: {
      flexGrow: 1,
      gap: space.xxs,
      borderRadius: radius.control,
      borderWidth: 1,
      borderColor: color.border,
      backgroundColor: color.surface,
      padding: space.xs,
   },
   swatchFill: {
      height: size.swatch,
      borderRadius: space.xs,
      borderWidth: 1,
      borderColor: color.border,
   },
   token: { fontSize: typeSize.label },
   muted: { color: color.muted },
   specimen: {
      padding: space.md,
      gap: space.sm,
      borderColor: color.border,
      borderWidth: 1,
      borderRadius: radius.button,
      backgroundColor: color.surface,
   },
   fontSample: {
      flexGrow: 1,
      flexBasis: 88,
      gap: space.xxs,
      padding: space.xs,
      borderRadius: radius.control,
      backgroundColor: color.control,
   },
   glyph: { fontSize: typeSize.section },
   actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.xs },
   controlsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
   controlSample: { flexBasis: 220, flexGrow: 1 },
   chips: {
      minHeight: size.chip + space.xs,
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: space.xs,
   },
   lightSample: { padding: space.xxs, backgroundColor: color.text, borderRadius: radius.pill },
});
