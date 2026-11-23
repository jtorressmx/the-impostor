import { useEffect, useState, type ReactElement, type ReactNode, type Ref } from 'react';
import {
   KeyboardAvoidingView,
   Modal,
   Platform,
   Pressable,
   ScrollView,
   StyleSheet,
   type StyleProp,
   type NativeScrollEvent,
   type NativeSyntheticEvent,
   type TextStyle,
   type ViewStyle,
   TextInput,
   type TextInputInstance,
   useWindowDimensions,
   View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { ThemeText as Text, useInputFont } from '../theme/fonts';
import { size, space as spacing, typeSize } from '../theme/tokens';
import type { IconComponent } from './icons/base';
import { CloseIcon } from './icons/UiIcons';
import { color, radius, space } from './theme';
import { useReducedMotion } from './useReducedMotion';
import { ScreenTransition } from './ScreenTransition';

type PageProps = {
   children: ReactNode;
   footer?: ReactNode;
   onScroll?: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
   maxWidth?: number;
};

/**
 * Displays scrollable screen content with optional fixed actions.
 * @param props The screen content and actions.
 * @param props.children The scrollable content.
 * @param props.footer Actions displayed below the scrollable content, when provided.
 * @param props.onScroll Receives viewport updates while scrolling.
 * @param props.maxWidth Optional maximum width for content and footer.
 * @returns The native page layout.
 */
export function Page({ children, footer, onScroll, maxWidth = 440 }: PageProps): ReactElement {
   const { width, height } = useWindowDimensions();
   const landscape = width > height;
   return (
      <ScreenTransition>
         <KeyboardAvoidingView
            style={styles.fill}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
         >
            <ScrollView
               keyboardDismissMode="on-drag"
               keyboardShouldPersistTaps="handled"
               onScroll={onScroll}
               scrollEventThrottle={onScroll ? 32 : undefined}
               contentContainerStyle={[styles.page, { maxWidth }]}
            >
               {children}
            </ScrollView>
            {footer ? (
               <View style={[styles.footer, { maxWidth }, landscape && styles.compactFooter]}>
                  <View pointerEvents="none" style={styles.footerFade} aria-hidden>
                     <Svg width="100%" height="100%">
                        <Defs>
                           <LinearGradient id="footer-glow" x1="0%" y1="0%" x2="0%" y2="100%">
                              <Stop offset="0%" stopColor={color.background} stopOpacity={0} />
                              <Stop offset="100%" stopColor={color.background} />
                           </LinearGradient>
                        </Defs>
                        <Rect width="100%" height="100%" fill="url(#footer-glow)" />
                     </Svg>
                  </View>
                  {footer}
               </View>
            ) : null}
         </KeyboardAvoidingView>
      </ScreenTransition>
   );
}

type PanelProps = { children: ReactNode };

/**
 * Displays visually grouped content on a raised surface.
 * @param props The panel content.
 * @param props.children The grouped elements.
 * @returns The panel surface.
 */
export function Panel({ children }: PanelProps): ReactElement {
   return <View style={styles.panel}>{children}</View>;
}

type ActionProps = {
   label: string;
   onPress: () => void;
   variant?: 'primary' | 'secondary' | 'light' | 'dark' | 'quiet';
   icon?: IconComponent;
   trailing?: boolean;
   style?: StyleProp<ViewStyle>;
   disabled?: boolean;
   selected?: boolean;
   disabledStyle?: StyleProp<ViewStyle>;
};

/**
 * Renders a native button or selectable option.
 * @param props The action configuration.
 * @param props.label The visible action text.
 * @param props.onPress Invoked when the user activates the button.
 * @param props.variant The visual treatment for the action.
 * @param props.icon An optional decorative action icon.
 * @param props.trailing Whether the icon follows the text.
 * @param props.style Additional layout styles.
 * @param props.disabled Whether the action is unavailable.
 * @param props.selected Whether a selectable option is active.
 * @param props.disabledStyle Optional overrides for the disabled appearance.
 * @returns The native pressable control.
 */
export function Action({
   label,
   onPress,
   variant = 'secondary',
   icon: Icon,
   trailing = false,
   style,
   disabled = false,
   selected,
   disabledStyle,
}: ActionProps): ReactElement {
   const { width, height } = useWindowDimensions();
   const landscape = width > height;
   const primary = variant === 'primary';
   const foreground = primary
      ? color.onPrimaryAction
      : variant === 'light'
        ? color.background
        : color.text;
   const icon = Icon ? <Icon size={landscape ? size.iconSmall : 19} color={foreground} /> : null;
   return (
      <Pressable
         accessibilityRole="button"
         aria-pressed={selected}
         accessibilityState={{ disabled, selected }}
         disabled={disabled}
         onPress={onPress}
         style={({ pressed }) => [
            styles.action,
            primary && styles.primary,
            variant === 'quiet' && styles.quiet,
            variant === 'light' && styles.light,
            variant === 'dark' && styles.dark,
            style,
            landscape && styles.compactAction,
            selected && styles.selected,
            disabled && styles.disabled,
            disabled && disabledStyle,
            pressed && (primary ? styles.primaryPressed : styles.pressed),
         ]}
      >
         {trailing ? null : icon}
         <Text
            style={[
               styles.actionText,
               primary && styles.primaryText,
               landscape && styles.compactActionText,
               { color: foreground },
            ]}
         >
            {label}
         </Text>
         {trailing ? icon : null}
      </Pressable>
   );
}

type IconActionProps = {
   label: string;
   icon: IconComponent;
   onPress: () => void;
   ink?: string;
   disabled?: boolean;
   framed?: boolean;
};

/**
 * Provides an accessible icon-only action.
 * @param props The icon button configuration.
 * @param props.label The accessible action name.
 * @param props.icon The prototype vector displayed in the button.
 * @param props.onPress Runs on activation.
 * @param props.ink An optional icon color.
 * @param props.disabled Whether the control is unavailable.
 * @param props.framed Whether to show a bordered circular surface.
 * @returns The icon button.
 */
export function IconAction({
   label,
   icon: Icon,
   onPress,
   ink = color.muted,
   disabled,
   framed,
}: IconActionProps): ReactElement {
   const { width, height } = useWindowDimensions();
   const landscape = width > height;
   return (
      <Pressable
         accessibilityRole="button"
         accessibilityLabel={label}
         accessibilityState={{ disabled }}
         disabled={disabled}
         onPress={onPress}
         style={({ pressed }) => [
            styles.iconAction,
            framed && styles.iconFrame,
            landscape && styles.compactIconAction,
            disabled && styles.disabled,
            pressed && styles.pressed,
         ]}
      >
         <Icon size={landscape ? size.iconSmall : size.icon} color={ink} />
      </Pressable>
   );
}

/**
 * Renders the prototype's monospaced label.
 * @param props The label configuration.
 * @param props.children The label text.
 * @param props.style Optional overrides.
 * @returns The styled label.
 */
export function Eyebrow({
   children,
   style,
}: {
   children: ReactNode;
   style?: StyleProp<TextStyle>;
}): ReactElement {
   return (
      <Text face="mono500" style={[styles.context, style]}>
         {children}
      </Text>
   );
}

/**
 * Describes an action that requires two consecutive taps.
 * @param props The confirmation configuration.
 * @param props.label The initial action label.
 * @param props.confirmLabel The label visible while waiting for confirmation.
 * @param props.onConfirm Runs on the second activation.
 * @param props.icon The optional action glyph.
 * @returns A pressable that disarms automatically.
 */
export function ArmedAction({
   label,
   confirmLabel,
   onConfirm,
   icon,
}: {
   label: string;
   confirmLabel: string;
   onConfirm: () => void;
   icon?: IconComponent;
}): ReactElement {
   const [armed, setArmed] = useState(false);
   useEffect(() => {
      if (!armed) return;
      const timeout = setTimeout(() => setArmed(false), 2800);
      return () => clearTimeout(timeout);
   }, [armed]);

   return (
      <Action
         label={armed ? confirmLabel : label}
         icon={icon}
         variant={armed ? 'primary' : 'quiet'}
         onPress={() => {
            if (armed) {
               setArmed(false);
               onConfirm();
            } else setArmed(true);
         }}
      />
   );
}

type FieldProps = {
   multiline?: boolean;
   inputRef?: Ref<TextInputInstance>;
   label: string;
   value: string;
   onChange: (value: string) => void;
   maxLength: number;
   inputMode?: 'text' | 'numeric';
   placeholder?: string;
   onSubmit?: () => void;
   onBlur?: () => void;
   style?: StyleProp<TextStyle>;
};

/**
 * Renders a controlled native text field.
 * @param props The field configuration.
 * @param props.label The accessible name of the field.
 * @param props.inputRef Optional reference for focusing the native input.
 * @param props.multiline Whether the field accepts multiple lines of text.
 * @param props.value The current field value.
 * @param props.onChange Receives the edited text.
 * @param props.maxLength The maximum accepted input length.
 * @param props.inputMode The keyboard layout for the input.
 * @param props.placeholder A hint shown when the field is empty.
 * @param props.style Optional field layout styles.
 * @param props.onSubmit Invoked by the keyboard's submit action, when provided.
 * @param props.onBlur Invoked when the input loses focus.
 * @returns The editable field.
 */
export function Field({
   multiline = false,
   inputRef,
   label,
   value,
   onChange,
   maxLength,
   inputMode = 'text',
   placeholder,
   onSubmit,
   onBlur,
   style,
}: FieldProps): ReactElement {
   const fontFamily = useInputFont();
   return (
      <TextInput
         ref={inputRef}
         multiline={multiline}
         textAlignVertical={multiline ? 'top' : 'center'}
         accessibilityLabel={label}
         value={value}
         onChangeText={onChange}
         maxLength={maxLength}
         inputMode={inputMode}
         placeholder={placeholder}
         placeholderTextColor={color.subtle}
         selectionColor={color.accent}
         onSubmitEditing={onSubmit}
         onBlur={onBlur}
         returnKeyType={onSubmit ? 'done' : undefined}
         style={[styles.input, { fontFamily }, style]}
      />
   );
}

type SheetProps = {
   title: string;
   onClose: () => void;
   children: ReactNode;
   bottom?: boolean;
};

/**
 * Presents a scrollable native bottom sheet with a dismissal action.
 * @param props The sheet content.
 * @param props.title The heading of the sheet.
 * @param props.onClose Invoked when the sheet is dismissed.
 * @param props.children The content inside the sheet.
 * @param props.bottom Whether the sheet slides up from the bottom on every screen size.
 * @returns The modal sheet.
 */
export function Sheet({ title, onClose, children, bottom = false }: SheetProps): ReactElement {
   const wide = useWindowDimensions().width >= 640 && !bottom;
   const reduced = useReducedMotion();
   return (
      <Modal
         transparent
         animationType={reduced ? 'none' : bottom ? 'slide' : 'fade'}
         onRequestClose={onClose}
      >
         <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            style={[styles.modal, wide && styles.centerModal]}
         >
            <Pressable accessible={false} onPress={onClose} style={StyleSheet.absoluteFill} />
            <SafeAreaView
               edges={['bottom']}
               style={[styles.sheet, wide && styles.centerSheet]}
               accessibilityViewIsModal
            >
               <View style={styles.sheetHeader}>
                  <Text accessibilityRole="header" style={[styles.sectionText, styles.fill]}>
                     {title}
                  </Text>
                  <IconAction label="Cerrar" icon={CloseIcon} onPress={onClose} />
               </View>
               <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.stack}>
                  {children}
               </ScrollView>
            </SafeAreaView>
         </KeyboardAvoidingView>
      </Modal>
   );
}

/**
 * Confirms an action using the game's standard sheet.
 * @param props The prompt and available actions.
 * @param props.title The confirmation question.
 * @param props.description The consequence of confirming.
 * @param props.confirmLabel The label of the confirmation button.
 * @param props.onConfirm Runs when the action is confirmed.
 * @param props.onClose Cancels the action and closes the sheet.
 * @param props.bottom Whether to present the sheet at the bottom on every screen size.
 * @returns The confirmation sheet.
 */
export function ConfirmationSheet({
   title,
   description,
   confirmLabel,
   onConfirm,
   onClose,
   bottom,
}: {
   title: string;
   description: string;
   confirmLabel: string;
   onConfirm: () => void;
   onClose: () => void;
   bottom?: boolean;
}): ReactElement {
   return (
      <Sheet title={title} onClose={onClose} bottom={bottom}>
         <Text style={layout.muted}>{description}</Text>
         <Action label={confirmLabel} variant="primary" onPress={onConfirm} />
         <Action label="Cancelar" variant="quiet" onPress={onClose} />
      </Sheet>
   );
}

export const layout = StyleSheet.create({
   fill: { flex: 1 },
   stack: { gap: space.sm },
   row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
   spread: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: space.sm,
   },
   wrap: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.sm },
   text: { color: color.text, fontSize: 16 },
   muted: { color: color.muted, fontSize: 14, lineHeight: 20 },
   strong: { color: color.text, fontSize: 16, fontWeight: '700' },
   error: { color: color.danger, fontSize: 14, lineHeight: 20 },
});

const styles = StyleSheet.create({
   compactFooter: { paddingVertical: spacing.xs, gap: spacing.xxs },
   compactAction: {
      minHeight: size.chip,
      paddingVertical: spacing.xxs,
      paddingHorizontal: spacing.sm,
      gap: spacing.xxs,
   },
   compactActionText: { fontSize: typeSize.caption },
   compactIconAction: { width: size.chip, height: size.chip },
   fill: { flex: 1 },
   page: {
      flexGrow: 1,
      paddingHorizontal: space.lg,
      paddingBottom: space.lg,
      gap: space.md,
      width: '100%',
      maxWidth: 440,
      alignSelf: 'center',
   },
   footer: {
      width: '100%',
      maxWidth: 440,
      alignSelf: 'center',
      paddingHorizontal: space.lg,
      paddingVertical: space.md,
      backgroundColor: color.background,
      gap: space.sm,
   },
   footerFade: { position: 'absolute', top: -24, height: 24, right: 0, left: 0 },
   context: { color: color.subtle, fontSize: 11, letterSpacing: 2.2, textTransform: 'uppercase' },
   sectionText: { color: color.text, fontSize: 21, fontWeight: '800' },
   panel: {
      backgroundColor: color.surface,
      borderColor: color.border,
      borderWidth: 1,
      borderRadius: 24,
      padding: space.lg,
      gap: space.sm,
   },
   iconAction: {
      width: 44,
      height: 44,
      borderRadius: radius.pill,
      alignItems: 'center',
      justifyContent: 'center',
   },
   iconFrame: { borderWidth: 1, borderColor: color.border, backgroundColor: color.card },
   action: {
      minHeight: 48,
      flexDirection: 'row',
      gap: space.xs,
      paddingHorizontal: space.md,
      paddingVertical: space.sm,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: radius.control,
      borderWidth: 1,
      borderColor: color.border,
      backgroundColor: color.card,
   },
   primary: {
      borderColor: color.primaryAction,
      backgroundColor: color.primaryAction,
      minHeight: 56,
   },
   primaryPressed: {
      borderColor: color.primaryActionPressed,
      backgroundColor: color.primaryActionPressed,
   },
   light: { backgroundColor: color.text, borderColor: color.text, minHeight: 56 },
   dark: { borderColor: color.background, backgroundColor: color.background, minHeight: 56 },
   quiet: { borderColor: 'transparent', backgroundColor: 'transparent' },
   selected: { borderColor: color.accent, backgroundColor: color.accentSurface },
   disabled: { opacity: 0.42 },
   pressed: { opacity: 0.82 },
   actionText: {
      color: color.text,
      fontSize: 17,
      fontWeight: '600',
      textAlign: 'center',
      flexShrink: 1,
   },
   primaryText: { fontWeight: '800' },
   input: {
      minHeight: 48,
      paddingHorizontal: space.md,
      paddingVertical: space.sm,
      borderWidth: 1,
      borderColor: color.border,
      borderRadius: radius.control,
      backgroundColor: color.raised,
      color: color.text,
      fontSize: 16,
   },
   modal: { flex: 1, justifyContent: 'flex-end', backgroundColor: color.overlay },
   centerModal: { justifyContent: 'center' },
   centerSheet: { borderRadius: radius.panel },
   sheet: {
      maxHeight: '88%',
      width: '100%',
      maxWidth: 440,
      alignSelf: 'center',
      padding: space.lg,
      borderTopLeftRadius: radius.panel,
      borderTopRightRadius: radius.panel,
      backgroundColor: color.surface,
   },
   sheetHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: space.sm,
      marginBottom: space.md,
   },
   stack: { gap: space.sm },
});
