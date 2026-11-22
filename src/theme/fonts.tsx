import { BricolageGrotesque_400Regular } from '@expo-google-fonts/bricolage-grotesque/400Regular';
import { BricolageGrotesque_500Medium } from '@expo-google-fonts/bricolage-grotesque/500Medium';
import { BricolageGrotesque_600SemiBold } from '@expo-google-fonts/bricolage-grotesque/600SemiBold';
import { BricolageGrotesque_700Bold } from '@expo-google-fonts/bricolage-grotesque/700Bold';
import { BricolageGrotesque_800ExtraBold } from '@expo-google-fonts/bricolage-grotesque/800ExtraBold';
import { JetBrainsMono_400Regular } from '@expo-google-fonts/jetbrains-mono/400Regular';
import { JetBrainsMono_500Medium } from '@expo-google-fonts/jetbrains-mono/500Medium';
import { JetBrainsMono_600SemiBold } from '@expo-google-fonts/jetbrains-mono/600SemiBold';
import { JetBrainsMono_700Bold } from '@expo-google-fonts/jetbrains-mono/700Bold';
import { useFonts } from 'expo-font';
import { createContext, useContext, type ReactElement, type ReactNode } from 'react';
import { Platform, StyleSheet, Text, type TextProps } from 'react-native';

import { color, typeSize } from './tokens';

const sources = {
   sans400: BricolageGrotesque_400Regular,
   sans500: BricolageGrotesque_500Medium,
   sans600: BricolageGrotesque_600SemiBold,
   sans700: BricolageGrotesque_700Bold,
   sans800: BricolageGrotesque_800ExtraBold,
   mono400: JetBrainsMono_400Regular,
   mono500: JetBrainsMono_500Medium,
   mono600: JetBrainsMono_600SemiBold,
   mono700: JetBrainsMono_700Bold,
};

export type Face = keyof typeof sources;
const FontStatus = createContext({ loaded: false, pending: true });
const monoFallback = Platform.select({ ios: 'Menlo', default: 'monospace' });

type ThemeTextProps = TextProps & { face?: Face; 'aria-level'?: 1 | 2 };

/**
 * Loads local font assets and exposes their availability.
 * @param props The provider content.
 * @param props.children The elements rendered with the loaded fonts.
 * @returns The font provider and its children.
 */
export function ThemeFonts({ children }: { children: ReactNode }): ReactElement {
   const [loaded, error] = useFonts(sources);
   return (
      <FontStatus.Provider value={{ loaded, pending: !loaded && !error }}>
         {children}
      </FontStatus.Provider>
   );
}

/**
 * Reports whether themed fonts are still loading.
 * @returns Whether font loading remains unsettled.
 */
export function useThemeFontsPending(): boolean {
   return useContext(FontStatus).pending;
}

/**
 * Renders text using a themed font face.
 * @param props Native text properties and the theme font.
 * @param props.face The registered font face, with regular sans as the default.
 * @param props.style Optional overrides for the default text styles.
 * @param props.aria-level The heading level when rendered on web.
 * @returns The styled native text.
 */
export function ThemeText({ face, style, ...props }: ThemeTextProps): ReactElement {
   const { loaded } = useContext(FontStatus);
   const weight = StyleSheet.flatten(style)?.fontWeight;
   const numeric = weight === 'bold' ? 700 : Number(weight);
   const chosen =
      face ??
      (numeric >= 800
         ? 'sans800'
         : numeric >= 700
           ? 'sans700'
           : numeric >= 600
             ? 'sans600'
             : numeric >= 500
               ? 'sans500'
               : 'sans400');
   const fontFamily = loaded ? chosen : chosen.startsWith('mono') ? monoFallback : undefined;
   return (
      <Text
         {...props}
         style={[
            { color: color.text, fontSize: typeSize.body },
            style,
            { fontFamily },
            loaded && { fontWeight: 'normal' },
         ]}
      />
   );
}

/**
 * Returns a loaded sans font for native text inputs.
 * @returns The named regular face, or the platform default during font loading.
 */
export function useInputFont(): string | undefined {
   return useContext(FontStatus).loaded ? 'sans400' : undefined;
}
