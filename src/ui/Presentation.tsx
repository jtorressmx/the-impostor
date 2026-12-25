import { lockAsync, OrientationLock } from 'expo-screen-orientation';
import {
   createContext,
   useContext,
   useEffect,
   useRef,
   useState,
   type ReactElement,
   type ReactNode,
} from 'react';
import { Platform, StyleSheet, useWindowDimensions, View } from 'react-native';

import { ThemeText as Text } from '../theme/fonts';
import { size } from '../theme/tokens';
import { IconAction, layout } from './components';
import { ClockwiseIcon } from './icons/UiIcons';

type PresentationState = {
   rotated: boolean;
   wideLandscape: boolean;
   requestedLandscape: boolean;
   setRequestedLandscape: (enabled: boolean) => void;
   error: string | null;
   setError: (message: string | null) => void;
};
const PresentationContext = createContext<PresentationState | null>(null);

/**
 * Provides the native display preference and actual viewport orientation.
 * @param props The application content.
 * @param props.children The application screens.
 * @returns The presentation state provider.
 */
export function PresentationProvider({ children }: { children: ReactNode }): ReactElement {
   const [requestedLandscape, setRequestedLandscape] = useState(false);
   const [error, setError] = useState<string | null>(null);
   const { width, height } = useWindowDimensions();
   return (
      <PresentationContext.Provider
         value={{
            rotated: width > height,
            wideLandscape: width > height && width >= size.splitMenu,
            requestedLandscape,
            setRequestedLandscape,
            error,
            setError,
         }}
      >
         {children}
      </PresentationContext.Provider>
   );
}

/**
 * Reads the native orientation preference and actual screen dimensions.
 * @returns The shared presentation state.
 */
export function usePresentation(): PresentationState {
   const state = useContext(PresentationContext);
   if (!state) throw new Error('PresentationProvider is required.');
   return state;
}

/**
 * Applies native orientation locks without transforming or enlarging the app view.
 * @param props The screen eligibility and application surface.
 * @param props.enabled Whether the current screen supports landscape presentation.
 * @param props.children The actual device-sized app surface.
 * @returns The unchanged application viewport.
 */
export function PresentationViewport({
   enabled,
   children,
}: {
   enabled: boolean;
   children: ReactNode;
}): ReactElement {
   const { requestedLandscape, setRequestedLandscape, setError } = usePresentation();
   const pending = useRef(Promise.resolve());
   useEffect(() => {
      if (!enabled) setRequestedLandscape(false);
      if (Platform.OS === 'web') return;
      let active = true;
      const target =
         enabled && requestedLandscape
            ? OrientationLock.LANDSCAPE_RIGHT
            : OrientationLock.PORTRAIT_UP;
      pending.current = pending.current.then(async () => {
         try {
            await lockAsync(target);
            if (active) setError(null);
         } catch {
            if (active) {
               setError('No se pudo cambiar la orientación en este dispositivo.');
               setRequestedLandscape(false);
            }
         }
      });
      return () => {
         active = false;
      };
   }, [enabled, requestedLandscape, setError, setRequestedLandscape]);
   return <View style={styles.fill}>{children}</View>;
}

/**
 * Displays the native rotation control with clearance below the status bar. Takes no input.
 * @returns The native rotation action or nothing in a browser.
 */
export function PresentationControls(): ReactElement | null {
   const { rotated, setRequestedLandscape, error } = usePresentation();
   if (Platform.OS === 'web') return null;
   return (
      <View style={!rotated && styles.portraitControl}>
         <IconAction
            icon={ClockwiseIcon}
            label={rotated ? 'Volver a vertical' : 'Rotar a horizontal'}
            framed
            onPress={() => setRequestedLandscape(!rotated)}
         />
         {error ? (
            <Text accessibilityRole="alert" style={layout.error}>
               {error}
            </Text>
         ) : null}
      </View>
   );
}

const styles = StyleSheet.create({
   fill: { flex: 1 },
   portraitControl: { minHeight: size.primaryButton, justifyContent: 'center' },
});
