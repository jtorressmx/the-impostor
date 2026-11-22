import type { ReactElement, ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, Ellipse, Path, Pattern, Rect } from 'react-native-svg';

import { ThemeText } from './fonts';
import { color, radius, size, space, typeSize } from './tokens';

export type ButtonVariant = 'primary' | 'secondary' | 'light' | 'ghost';

const buttonColors = {
   primary: { fill: color.accent, ink: color.background },
   secondary: { fill: color.control, ink: color.text },
   light: { fill: color.text, ink: color.background },
   ghost: { fill: 'transparent', ink: color.muted },
};

type IconName = 'close' | 'minus' | 'plus';
const iconPaths: Record<IconName, string> = {
   close: 'M6 6l12 12M18 6 6 18',
   minus: 'M5 12h14',
   plus: 'M12 5v14M5 12h14',
};

/**
 * Renders an action icon from the prototype.
 * @param props The action glyph.
 * @param props.name The icon to display.
 * @returns A decorative icon inside a labeled control.
 */
function ActionIcon({ name }: { name: IconName }): ReactElement {
   return (
      <Svg width={size.icon} height={size.icon} viewBox="0 0 24 24" accessible={false}>
         <Path d={iconPaths[name]} stroke={color.text} strokeWidth={1.8} strokeLinecap="round" />
      </Svg>
   );
}

/**
 * Renders a themed action.
 * @param props The action configuration.
 * @param props.label The visible button label.
 * @param props.onPress Runs when the button is activated.
 * @param props.variant The button appearance.
 * @param props.disabled Whether the action is unavailable.
 * @returns A native pressable with its current state.
 */
export function ThemeButton({
   label,
   onPress,
   variant = 'primary',
   disabled = false,
}: {
   label: string;
   onPress: () => void;
   variant?: ButtonVariant;
   disabled?: boolean;
}): ReactElement {
   const { fill, ink } = buttonColors[variant];
   return (
      <Pressable
         accessibilityRole="button"
         accessibilityState={{ disabled }}
         disabled={disabled}
         onPress={onPress}
         style={({ pressed }) => [
            styles.button,
            variant === 'primary' && styles.primary,
            variant === 'secondary' && styles.outlined,
            { backgroundColor: fill },
            (pressed || disabled) && { opacity: disabled ? 0.35 : 0.85 },
         ]}
      >
         <ThemeText face="sans600" style={{ color: ink, fontSize: typeSize.action }}>
            {label}
         </ThemeText>
      </Pressable>
   );
}

/**
 * Renders a labeled icon button.
 * @param props The action configuration.
 * @param props.icon The visible glyph.
 * @param props.label The accessible action name.
 * @param props.onPress Runs when the button is activated.
 * @param props.disabled Whether the action is unavailable.
 * @returns A circular native pressable.
 */
function IconButton({
   icon,
   label,
   onPress,
   disabled = false,
}: {
   icon: IconName;
   label: string;
   onPress: () => void;
   disabled?: boolean;
}): ReactElement {
   return (
      <Pressable
         accessibilityLabel={label}
         accessibilityRole="button"
         accessibilityState={{ disabled }}
         disabled={disabled}
         onPress={onPress}
         style={({ pressed }) => [
            styles.iconButton,
            (pressed || disabled) && { opacity: disabled ? 0.3 : 0.85 },
         ]}
      >
         <ActionIcon name={icon} />
      </Pressable>
   );
}

/**
 * Renders a bounded stepper.
 * @param props The stepper configuration.
 * @param props.value The current number.
 * @param props.min The lowest selectable number.
 * @param props.max The highest selectable number.
 * @param props.onChange Receives the next selectable number.
 * @returns The current value and its two adjustment controls.
 */
export function Stepper({
   value,
   min,
   max,
   onChange,
}: {
   value: number;
   min: number;
   max: number;
   onChange: (value: number) => void;
}): ReactElement {
   return (
      <View style={styles.row}>
         <IconButton
            icon="minus"
            label="Quitar uno"
            disabled={value <= min}
            onPress={() => onChange(value - 1)}
         />
         <ThemeText face="mono600" accessibilityLiveRegion="polite" style={styles.number}>
            {value}
         </ThemeText>
         <IconButton
            icon="plus"
            label="Añadir uno"
            disabled={value >= max}
            onPress={() => onChange(value + 1)}
         />
      </View>
   );
}

/**
 * Renders a themed on/off control.
 * @param props The switch configuration.
 * @param props.value Whether the switch is on.
 * @param props.onChange Receives the next setting.
 * @returns A labeled native switch.
 */
export function ThemeSwitch({
   value,
   onChange,
}: {
   value: boolean;
   onChange: (value: boolean) => void;
}): ReactElement {
   return (
      <Pressable
         accessibilityRole="switch"
         accessibilityState={{ checked: value }}
         aria-checked={value}
         accessibilityLabel="Mostrar categoría"
         onPress={() => onChange(!value)}
         style={styles.switchRow}
      >
         <ThemeText face="sans600">Mostrar categoría</ThemeText>
         <View style={[styles.track, value && styles.trackActive]}>
            <View style={styles.thumb} />
         </View>
      </Pressable>
   );
}

/**
 * Renders the prototype category chip in either tone.
 * @param props The category appearance.
 * @param props.light Whether to use the chip on a light surface.
 * @returns The category name beside its original icon.
 */
export function CategoryChip({ light = false }: { light?: boolean }): ReactElement {
   const ink = light ? color.background : color.text;
   return (
      <View style={[styles.chip, light ? styles.chipLight : styles.outlined]}>
         <Svg
            width={16}
            height={16}
            viewBox="0 0 24 24"
            accessible={false}
            stroke={ink}
            strokeWidth={1.6}
            fill="none"
         >
            <Path
               fill={ink}
               fillOpacity={0.2}
               d="M12 12.5c-2.6 0-5 2.9-5 5.2 0 1.6 1.2 2.3 2.6 2.3 1 0 1.6-.5 2.4-.5s1.4.5 2.4.5c1.4 0 2.6-.7 2.6-2.3 0-2.3-2.4-5.2-5-5.2Z"
            />
            <Ellipse cx={5.2} cy={10.6} rx={1.7} ry={2.2} transform="rotate(-20 5.2 10.6)" />
            <Ellipse cx={9.2} cy={6.4} rx={1.8} ry={2.4} transform="rotate(-8 9.2 6.4)" />
            <Ellipse cx={14.8} cy={6.4} rx={1.8} ry={2.4} transform="rotate(8 14.8 6.4)" />
            <Ellipse cx={18.8} cy={10.6} rx={1.7} ry={2.2} transform="rotate(20 18.8 10.6)" />
         </Svg>
         <ThemeText face="sans600" style={{ color: ink, fontSize: typeSize.caption }}>
            Animales
         </ThemeText>
      </View>
   );
}

/**
 * Draws the prototype stripe texture as a scalable overlay.
 * @returns A decorative pattern that does not intercept touches.
 */
export function Stripes(): ReactElement {
   return (
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
         <Svg width="100%" height="100%" accessible={false}>
            <Defs>
               <Pattern
                  id="theme-stripes"
                  width={20}
                  height={20}
                  patternUnits="userSpaceOnUse"
                  patternTransform="rotate(45)"
               >
                  <Rect width={10} height={20} fill={color.stripe} />
               </Pattern>
            </Defs>
            <Rect width="100%" height="100%" fill="url(#theme-stripes)" />
         </Svg>
      </View>
   );
}

/**
 * Presents a modal sheet using the theme surface.
 * @param props The sheet configuration.
 * @param props.open Whether the sheet is visible.
 * @param props.title The heading displayed inside the sheet.
 * @param props.onClose Dismisses the sheet.
 * @param props.children The sheet content.
 * @returns The accessible modal and its dismiss controls.
 */
export function ThemeSheet({
   open,
   title,
   onClose,
   children,
}: {
   open: boolean;
   title: string;
   onClose: () => void;
   children: ReactNode;
}): ReactElement {
   const { bottom } = useSafeAreaInsets();
   return (
      <Modal visible={open} transparent onRequestClose={onClose}>
         <View style={styles.sheetRoot}>
            <Pressable
               accessibilityRole="button"
               accessibilityLabel="Cerrar fondo del panel"
               onPress={onClose}
               style={StyleSheet.absoluteFill}
            />
            <View
               style={[styles.sheet, { paddingBottom: Math.max(bottom, space.xl) }]}
               accessibilityViewIsModal
            >
               <View style={styles.sheetHeader}>
                  <ThemeText
                     accessibilityRole="header"
                     aria-level={2}
                     face="sans700"
                     style={styles.sheetTitle}
                  >
                     {title}
                  </ThemeText>
                  <IconButton icon="close" label="Cerrar panel" onPress={onClose} />
               </View>
               <ScrollView bounces={false} contentContainerStyle={styles.sheetContent}>
                  {children}
               </ScrollView>
            </View>
         </View>
      </Modal>
   );
}

const styles = StyleSheet.create({
   row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
   button: {
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: size.button,
      paddingHorizontal: space.lg,
      borderRadius: radius.button,
   },
   primary: { minHeight: size.primaryButton },
   outlined: { borderWidth: 1, borderColor: color.border },
   iconButton: {
      width: size.button,
      height: size.button,
      borderRadius: radius.pill,
      borderWidth: 1,
      borderColor: color.border,
      backgroundColor: color.control,
      alignItems: 'center',
      justifyContent: 'center',
   },
   number: { minWidth: space.lg, textAlign: 'center' },
   switchRow: {
      minHeight: size.button,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: space.sm,
   },
   track: {
      width: size.switchWidth,
      height: size.switchHeight,
      borderRadius: radius.pill,
      paddingHorizontal: 2,
      justifyContent: 'center',
      backgroundColor: color.borderStrong,
   },
   trackActive: { backgroundColor: color.accent, alignItems: 'flex-end' },
   thumb: {
      width: size.switchThumb,
      height: size.switchThumb,
      borderRadius: radius.pill,
      backgroundColor: color.text,
   },
   chip: {
      minHeight: size.chip,
      alignSelf: 'flex-start',
      flexDirection: 'row',
      alignItems: 'center',
      gap: space.xs,
      paddingHorizontal: space.sm,
      borderRadius: radius.pill,
      backgroundColor: color.control,
   },
   chipLight: { backgroundColor: color.paleChip },
   sheetRoot: {
      flex: 1,
      justifyContent: 'flex-end',
      alignItems: 'center',
      backgroundColor: color.overlay,
   },
   sheet: {
      width: '100%',
      maxWidth: size.sheet,
      maxHeight: '88%',
      padding: space.xl,
      backgroundColor: color.surface,
      borderTopLeftRadius: radius.panel,
      borderTopRightRadius: radius.panel,
      borderColor: color.border,
      borderWidth: 1,
   },
   sheetHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: space.sm,
      marginBottom: space.md,
   },
   sheetTitle: { flex: 1, fontSize: typeSize.section },
   sheetContent: { gap: space.md },
});
