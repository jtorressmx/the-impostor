import { useEffect, useRef, useState, type ReactElement, type ReactNode, type Ref } from 'react';
import {
   Keyboard,
   KeyboardAvoidingView,
   Modal,
   Platform,
   Pressable,
   ScrollView,
   type ScrollViewInstance,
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
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { sheetModalProps } from '../theme/components';
import { ThemeText as Text, useInputFont } from '../theme/fonts';
import { depth, screenMotion, size, space as spacing, typeSize } from '../theme/tokens';
import { ScreenSurface } from './GameBackdrop';
import { GamePiece, type PieceName } from './GamePiece';
import type { IconComponent } from './icons/base';
import { CloseIcon } from './icons/UiIcons';
import { ScreenTransition } from './ScreenTransition';
import { color, radius, space } from './theme';
import { useReducedMotion } from './useReducedMotion';

type PageProps = {
   children: ReactNode;
   footer?: ReactNode;
   onScroll?: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
   maxWidth?: number;
   menu?: boolean;
   followInputs?: boolean;
};

/**
 * Displays scrollable content and optional fixed actions over the full-screen backdrop.
 * @param props The screen content and actions.
 * @param props.children The scrollable content.
 * @param props.footer Actions displayed below the scrollable content, when provided.
 * @param props.onScroll Receives viewport updates while scrolling.
 * @param props.menu Whether to keep the skyline fully visible behind the main menu.
 * @param props.maxWidth Optional maximum width for content and footer.
 * @param props.followInputs Whether to keep the focused row above the keyboard and footer.
 * @returns The native page layout.
 */
export function Page({
   children,
   footer,
   onScroll,
   menu = false,
   followInputs = false,
   maxWidth = size.sheet,
}: PageProps): ReactElement {
   const { width, height } = useWindowDimensions();
   const landscape = width > height && height < size.compactHeight;
   const framed = !menu && width >= maxWidth + spacing.xxxl && height > size.compactHeight;
   const insets = useSafeAreaInsets();
   const scroll = useRef<ScrollViewInstance>(null);
   const viewportHeight = useRef(0);
   const scrollTop = useRef(0);
   const trackInput = followInputs && Platform.OS !== 'web';

   /**
    * Scrolls the active field into the resized viewport. Takes no input.
    * @returns Nothing.
    */
   function revealInput(): void {
      const viewport = scroll.current;
      const content = viewport?.getInnerViewRef();
      const field = TextInput.State.currentlyFocusedInput();
      if (!viewport || !content || !field || !Keyboard.isVisible()) return;
      field.measureLayout(content, (_, top, _width, fieldHeight) => {
         if (field !== TextInput.State.currentlyFocusedInput() || !viewportHeight.current) return;
         const bottom = top + fieldHeight + space.md;
         if (bottom > scrollTop.current + viewportHeight.current) {
            viewport.scrollTo({ y: bottom - viewportHeight.current, animated: false });
         } else if (top < scrollTop.current) {
            viewport.scrollTo({ y: Math.max(0, top - space.md), animated: false });
         }
      });
   }

   useEffect(() => {
      if (!trackInput) return;
      const subscription = Keyboard.addListener('keyboardDidShow', revealInput);
      return () => subscription.remove();
   }, [trackInput]);

   return (
      <ScreenSurface
         variant={menu ? 'clear' : framed ? 'framed' : 'shaded'}
         insetBottom={!footer || framed}
      >
         <ScreenTransition>
            <KeyboardAvoidingView
               style={framed ? [styles.board, { maxWidth }] : styles.fill}
               behavior={Platform.OS === 'ios' || trackInput ? 'padding' : undefined}
               keyboardVerticalOffset={trackInput ? insets.top + (framed ? space.xl : 0) : 0}
            >
               <ScrollView
                  ref={scroll}
                  onFocus={trackInput ? revealInput : undefined}
                  onLayout={
                     trackInput
                        ? ({ nativeEvent }) => {
                             viewportHeight.current = nativeEvent.layout.height;
                             revealInput();
                          }
                        : undefined
                  }
                  onContentSizeChange={trackInput ? revealInput : undefined}
                  showsVerticalScrollIndicator={!menu}
                  keyboardDismissMode="on-drag"
                  keyboardShouldPersistTaps="handled"
                  onScroll={
                     trackInput
                        ? (event) => {
                             scrollTop.current = event.nativeEvent.contentOffset.y;
                             onScroll?.(event);
                          }
                        : onScroll
                  }
                  scrollEventThrottle={trackInput ? 16 : onScroll ? 32 : undefined}
                  contentContainerStyle={[styles.page, { maxWidth }]}
               >
                  {children}
               </ScrollView>
               {footer ? (
                  <SafeAreaView
                     edges={framed ? [] : ['bottom']}
                     style={[
                        styles.footer,
                        { maxWidth },
                        framed && styles.boardFooter,
                        landscape && styles.compactFooter,
                     ]}
                  >
                     {!framed ? (
                        <View pointerEvents="none" style={styles.footerFade} aria-hidden>
                           <Svg width="100%" height="100%">
                              <Defs>
                                 <LinearGradient id="footer-glow" x1="0%" y1="0%" x2="0%" y2="100%">
                                    <Stop
                                       offset="0%"
                                       stopColor={color.background}
                                       stopOpacity={0}
                                    />
                                    <Stop offset="100%" stopColor={color.background} />
                                 </LinearGradient>
                              </Defs>
                              <Rect width="100%" height="100%" fill="url(#footer-glow)" />
                           </Svg>
                        </View>
                     ) : null}
                     {footer}
                  </SafeAreaView>
               ) : null}
            </KeyboardAvoidingView>
         </ScreenTransition>
      </ScreenSurface>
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
   variant?: 'play' | 'primary' | 'secondary' | 'light' | 'dark' | 'quiet';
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
   const landscape = width > height && height < size.compactHeight;
   const [hovered, setHovered] = useState(false);
   const reduced = useReducedMotion();
   const primary = variant === 'primary' || variant === 'play';
   const foreground = primary
      ? color.onPrimaryAction
      : variant === 'light'
        ? color.background
        : color.text;
   const icon = Icon ? (
      <Icon
         size={variant === 'play' ? size.iconLarge : landscape ? size.iconSmall : size.icon}
         strokeWidth={primary ? 2.6 : 2}
         color={foreground}
      />
   ) : null;
   return (
      <Pressable
         accessibilityRole="button"
         aria-pressed={selected}
         onHoverIn={() => setHovered(true)}
         onHoverOut={() => setHovered(false)}
         accessibilityState={{ disabled, selected }}
         disabled={disabled}
         onPress={onPress}
         style={({ pressed }) => [
            styles.action,
            primary && styles.primary,
            variant === 'play' && styles.play,
            variant === 'quiet' && styles.quiet,
            variant === 'light' && styles.light,
            variant === 'dark' && styles.dark,
            style,
            landscape && styles.compactAction,
            selected && styles.selected,
            Platform.OS === 'web' && !reduced && hoverTransition,
            hovered && !disabled && styles.hovered,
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
               variant === 'play' && styles.playText,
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

type IconActionProps = (
   { icon: IconComponent; piece?: never } | { piece: PieceName; icon?: never }
) & {
   label: string;
   onPress: () => void;
   ink?: string;
   disabled?: boolean;
   framed?: boolean;
   large?: boolean;
};

/**
 * Provides an accessible icon-only action.
 * @param props The icon button configuration.
 * @param props.label The accessible action name.
 * @param props.icon The line icon displayed in the button.
 * @param props.piece The illustrated game icon for a menu shortcut.
 * @param props.onPress Runs on activation.
 * @param props.ink An optional icon color.
 * @param props.disabled Whether the control is unavailable.
 * @param props.framed Whether to show a bordered surface.
 * @param props.large Whether to use the main menu size.
 * @returns The icon button.
 */
export function IconAction({
   label,
   icon: Icon,
   piece,
   onPress,
   ink = color.muted,
   disabled,
   framed,
   large,
}: IconActionProps): ReactElement {
   const { width, height } = useWindowDimensions();
   const landscape = width > height && height < size.compactHeight;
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
            large && styles.largeIconAction,
            landscape && styles.compactIconAction,
            disabled && styles.disabled,
            pressed && styles.pressed,
         ]}
      >
         {Icon ? (
            <Icon
               size={landscape ? size.iconSmall : large ? size.iconLarge : size.icon}
               color={ink}
            />
         ) : (
            <GamePiece name={piece} side={landscape ? size.icon : size.chip} />
         )}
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
   onSubmit?: (text: string) => void;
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
 * @param props.onSubmit Receives the final native text when the keyboard submits the field.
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
         onSubmitEditing={onSubmit ? ({ nativeEvent }) => onSubmit(nativeEvent.text) : undefined}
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
 * Presents a scrollable native sheet over a full-window overlay.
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
         {...sheetModalProps}
         animationType={reduced ? 'none' : bottom ? 'slide' : 'fade'}
         onRequestClose={onClose}
      >
         <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            style={[styles.modal, wide && styles.centerModal]}
         >
            <Pressable accessible={false} onPress={onClose} style={StyleSheet.absoluteFill} />
            <SafeAreaView
               edges={['bottom', 'left', 'right']}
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

/**
 * Renders a setting that can be turned on or off.
 * @param props The switch content and value.
 * @param props.icon The glyph for the setting.
 * @param props.title The visible and accessible label.
 * @param props.description Explains what the setting changes.
 * @param props.showDescription Whether to display the hint under the label.
 * @param props.checked Whether the setting is enabled.
 * @param props.onChange Receives the next value.
 * @returns The pressable switch row.
 */
export function ToggleRow({
   icon: Icon,
   title,
   description,
   showDescription,
   checked,
   onChange,
}: {
   icon: IconComponent;
   title: string;
   description: string;
   showDescription?: boolean;
   checked: boolean;
   onChange: (value: boolean) => void;
}): ReactElement {
   return (
      <Pressable
         accessibilityRole="switch"
         accessibilityLabel={title}
         accessibilityHint={description}
         accessibilityState={{ checked }}
         aria-checked={checked}
         onPress={() => onChange(!checked)}
         style={({ pressed }) => [layout.settingRow, pressed && layout.pressed]}
      >
         <Icon size={size.icon} color={color.muted} />
         <View style={layout.fill}>
            <Text face="sans600" style={styles.switchLabel}>
               {title}
            </Text>
            {showDescription ? <Text style={layout.muted}>{description}</Text> : null}
         </View>
         <View style={[styles.track, checked && styles.trackActive]}>
            <View style={[styles.thumb, checked && styles.thumbActive]} />
         </View>
      </Pressable>
   );
}

export const layout = StyleSheet.create({
   settingRow: {
      minHeight: size.menuRow,
      paddingHorizontal: space.inset,
      paddingVertical: space.sm,
      flexDirection: 'row',
      alignItems: 'center',
      gap: space.sm,
   },
   settingLabel: { flex: 1, fontSize: typeSize.action },
   fill: { flex: 1 },
   stack: { gap: space.sm },
   pressed: { backgroundColor: color.raised },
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

const hoverTransition = {
   transitionProperty: 'opacity',
   transitionDuration: `${screenMotion.tap}ms`,
   opacity: 1,
};
const styles = StyleSheet.create({
   switchLabel: { fontSize: typeSize.action },
   track: {
      width: size.switchWidth,
      height: size.switchHeight,
      padding: (size.switchHeight - size.switchThumb) / 2,
      borderRadius: radius.pill,
      backgroundColor: color.outline,
   },
   thumbActive: { backgroundColor: color.onPrimaryAction },
   trackActive: { alignItems: 'flex-end', backgroundColor: color.accent },
   thumb: {
      width: size.switchThumb,
      height: size.switchThumb,
      borderRadius: radius.pill,
      backgroundColor: color.text,
   },
   hovered: { opacity: 0.9 },
   board: {
      width: '100%',
      alignSelf: 'center',
      maxHeight: '100%',
      flexShrink: 1,
      overflow: 'hidden',
      backgroundColor: color.window,
      borderWidth: depth.outline,
      borderColor: color.outline,
      borderRadius: radius.panel,
      boxShadow: depth.panel,
      paddingTop: space.sm,
   },
   boardFooter: {
      backgroundColor: color.surface,
      borderTopWidth: depth.outline,
      borderColor: color.border,
   },
   compactFooter: { paddingVertical: spacing.xs, gap: spacing.xxs },
   compactAction: {
      minHeight: size.chip,
      paddingVertical: spacing.xxs,
      paddingHorizontal: spacing.sm,
      gap: spacing.xxs,
   },
   compactActionText: { fontSize: typeSize.caption },
   largeIconAction: { width: size.toolbar, height: size.toolbar },
   compactIconAction: { width: size.chip, height: size.chip },
   fill: { flex: 1 },
   page: {
      flexGrow: 1,
      paddingHorizontal: space.lg,
      paddingBottom: space.lg,
      gap: space.md,
      width: '100%',
      maxWidth: size.sheet,
      alignSelf: 'center',
   },
   footer: {
      width: '100%',
      maxWidth: size.sheet,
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
      width: size.touch,
      height: size.touch,
      borderRadius: radius.pill,
      alignItems: 'center',
      justifyContent: 'center',
   },
   iconFrame: {
      borderWidth: depth.outline,
      borderColor: color.border,
      backgroundColor: color.glass,
      borderRadius: radius.control,
      boxShadow: depth.key,
   },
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
      minHeight: size.primaryButton,
      borderBottomColor: color.primaryEdge,
      borderBottomWidth: depth.edge,
   },
   play: { minHeight: size.menuAction, borderBottomWidth: depth.action, gap: space.inset },
   primaryPressed: {
      borderBottomColor: color.primaryEdge,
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
   playText: { fontSize: typeSize.section, letterSpacing: 0.4 },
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
      borderWidth: depth.outline,
      borderColor: color.border,
      maxHeight: '88%',
      width: '100%',
      maxWidth: size.sheet,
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
