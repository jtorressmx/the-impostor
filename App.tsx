import type { ReactElement } from 'react';
import { StatusBar } from 'react-native';
import { initialWindowMetrics, SafeAreaProvider } from 'react-native-safe-area-context';

import { ThemeGallery } from './src/theme/ThemeGallery';
import { ThemeFonts } from './src/theme/fonts';

/**
 * Starts the Expo theme gallery without inputs.
 * @returns The gallery inside the safe-area and font providers.
 */
export default function App(): ReactElement {
   return (
      <SafeAreaProvider initialMetrics={initialWindowMetrics}>
         <StatusBar barStyle="light-content" />
         <ThemeFonts>
            <ThemeGallery />
         </ThemeFonts>
      </SafeAreaProvider>
   );
}
