import {
   createContext,
   useContext,
   useId,
   type ComponentRef,
   type ReactElement,
   type RefObject,
} from 'react';
import {
   Image,
   StyleSheet,
   type ImageSourcePropType,
   type ImageStyle,
   type StyleProp,
   View,
} from 'react-native';
import Svg, { Defs, Image as SvgImage, LinearGradient, Mask, Rect, Stop } from 'react-native-svg';

import civilExit from '../assets/adios_civil.png';
import impostorExit from '../assets/adios_impostor.png';
import logo from '../assets/impostor.png';
import cover from '../assets/portada.png';
import { size } from '../theme/tokens';
import { Entrance } from './ScreenTransition';

export const IntroLogoTarget = createContext<RefObject<ComponentRef<typeof View> | null> | null>(
   null
);

/**
 * Displays a decorative game illustration without cropping it.
 * @param props The illustration and its available space.
 * @param props.source The bundled image to render.
 * @param props.style Optional overrides for the image dimensions.
 * @param props.fadeBottom Whether to blend the lower edge into the game background.
 * @returns The native image.
 */
export function GameIllustration({
   source,
   style,
   fadeBottom = false,
}: {
   source: ImageSourcePropType;
   style?: StyleProp<ImageStyle>;
   fadeBottom?: boolean;
}): ReactElement {
   const fade = 'illustration-fade-' + useId().replace(/[^a-z0-9-]/gi, '');
   const dimensions = StyleSheet.flatten([styles.illustration, style]) ?? styles.illustration;
   if (!fadeBottom) {
      return (
         <Image
            source={source}
            resizeMode="contain"
            fadeDuration={0}
            accessible={false}
            aria-hidden
            style={dimensions}
         />
      );
   }
   return (
      <View
         style={{
            width: dimensions.width,
            height: dimensions.height,
            maxWidth: dimensions.maxWidth,
            alignSelf: dimensions.alignSelf,
         }}
         pointerEvents="none"
         aria-hidden
      >
         <Svg width="100%" height="100%">
            <Defs>
               <LinearGradient id={fade} x2="0%" y2="100%">
                  <Stop offset="78%" stopColor="white" />
                  <Stop offset="100%" stopColor="white" stopOpacity={0} />
               </LinearGradient>
               <Mask
                  id={fade + '-mask'}
                  x="0"
                  y="0"
                  width="100%"
                  height="100%"
                  maskUnits="userSpaceOnUse"
                  maskType="alpha"
               >
                  <Rect width="100%" height="100%" fill={`url(#${fade})`} />
               </Mask>
            </Defs>
            <SvgImage
               href={source}
               width="100%"
               height="100%"
               preserveAspectRatio="xMidYMax meet"
               mask={`url(#${fade}-mask)`}
            />
         </Svg>
      </View>
   );
}

/**
 * Displays the scene associated with a revealed expulsion.
 * @param props The expelled role.
 * @param props.impostor Whether the expelled player was an impostor.
 * @param props.style Optional illustration size overrides.
 * @returns The native illustration for the revealed role.
 */
export function ExpulsionIllustration({
   impostor,
   style,
}: {
   impostor: boolean;
   style?: StyleProp<ImageStyle>;
}): ReactElement {
   return <GameIllustration source={impostor ? impostorExit : civilExit} style={style} />;
}

/**
 * Renders the game's cover illustration and wordmark.
 * @param props The cover sizing options.
 * @param props.artHeight The height of the illustration.
 * @returns The game cover.
 */
export function GameCover({ artHeight = 240 }: { artHeight?: number }): ReactElement {
   const target = useContext(IntroLogoTarget);
   return (
      <View
         style={[styles.cover, { height: artHeight }]}
         accessible
         accessibilityRole="header"
         accessibilityLabel="Impostor"
      >
         <Entrance style={styles.cast}>
            <GameIllustration source={cover} style={styles.characters} />
         </Entrance>
         <View ref={target} collapsable={false} style={[styles.brand, target && styles.hidden]}>
            <Entrance style={styles.logo} variant="pop" order={1}>
               <GameIllustration source={logo} style={styles.logo} />
            </Entrance>
         </View>
      </View>
   );
}

const styles = StyleSheet.create({
   illustration: { alignSelf: 'center', width: '100%', height: 216, maxWidth: 360 },
   cover: {
      alignSelf: 'center',
      alignItems: 'center',
      aspectRatio: size.coverRatio,
      maxWidth: '100%',
   },
   cast: { width: '100%', height: '83%', overflow: 'hidden' },
   characters: { height: '125%', maxWidth: '100%' },
   brand: { position: 'absolute', bottom: 0, width: '100%', height: '41%' },
   hidden: { opacity: 0 },
   logo: { height: '100%', maxWidth: '100%' },
});
