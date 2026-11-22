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
import { IconAction, layout } from './components';
import { ClockwiseIcon } from './icons/UiIcons';

type PresentationState = {
   rotated: boolean;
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
 * @param props.scope The screen identity whose orientation preference is active.
 * @param props.children The actual device-sized app surface.
 * @returns The unchanged application viewport.
 */
export function PresentationViewport({
   enabled,
   scope,
   children,
}: {
   enabled: boolean;
   scope: string;
   children: ReactNode;
}): ReactElement {
   const { requestedLandscape, setRequestedLandscape, setError } = usePresentation();
   const pending = useRef(Promise.resolve());
   const previousScope = useRef(scope);
   useEffect(() => {
      const changedScreen = previousScope.current !== scope;
      previousScope.current = scope;
      if (changedScreen || !enabled) setRequestedLandscape(false);
      if (Platform.OS === 'web') return;
      let active = true;
      const target =
         enabled && !changedScreen && requestedLandscape
            ? OrientationLock.LANDSCAPE_LEFT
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
   }, [enabled, scope, requestedLandscape, setError, setRequestedLandscape]);
   return <View style={styles.fill}>{children}</View>;
}

/**
 * Displays a compact native orientation toggle.
 * @returns The rotation icon and any controlled orientation error.
 */
export function PresentationControls(): ReactElement {
   const { rotated, setRequestedLandscape, error } = usePresentation();
   return (
      <View>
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

const styles = StyleSheet.create({ fill: { flex: 1 } });
