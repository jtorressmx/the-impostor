import { StyleSheet } from 'react-native';

import { color, radius, size, space, typeSize } from './tokens';

export const buttonColors = {
   primary: { fill: color.accent, ink: color.background },
   secondary: { fill: color.control, ink: color.text },
   light: { fill: color.text, ink: color.background },
   ghost: { fill: 'transparent', ink: color.muted },
};

export const componentStyles = StyleSheet.create({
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
   number: { minWidth: size.button, fontSize: typeSize.title, textAlign: 'center' },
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
