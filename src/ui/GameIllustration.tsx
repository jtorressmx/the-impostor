import { useId, type ReactElement } from 'react';
import {
   Image,
   StyleSheet,
   type ImageSourcePropType,
   type ImageStyle,
   type StyleProp,
   View,
} from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import civilExit from '../assets/adios_civil.png';
import impostorExit from '../assets/adios_impostor.png';
import cover from '../assets/portada.png';
import { ThemeText as Text } from '../theme/fonts';
import { typeSize } from '../theme/tokens';
import { color, space } from './theme';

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
   const illustration = (
      <Image
         source={source}
         resizeMode="contain"
         fadeDuration={0}
         accessible={false}
         aria-hidden
         style={fadeBottom ? styles.fadedImage : [styles.illustration, style]}
      />
   );
   if (!fadeBottom) return illustration;
   return (
      <View
         style={{
            width: dimensions.width,
            height: dimensions.height,
            maxWidth: dimensions.maxWidth,
            alignSelf: dimensions.alignSelf,
         }}
      >
         {illustration}
         <Svg pointerEvents="none" style={styles.coverFade} width="100%" height="40%" aria-hidden>
            <Defs>
               <LinearGradient id={fade} x2="0%" y2="100%">
                  <Stop offset="0%" stopColor={color.background} stopOpacity={0} />
                  <Stop offset="100%" stopColor={color.background} />
               </LinearGradient>
            </Defs>
            <Rect width="100%" height="100%" fill={`url(#${fade})`} />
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
   const fade = 'cover-fade-' + useId().replace(/[^a-z0-9-]/gi, '');
   return (
      <View style={styles.cover}>
         <GameIllustration source={cover} style={{ height: artHeight }} />
         <Svg pointerEvents="none" style={styles.coverFade} width="100%" height="40%" aria-hidden>
            <Defs>
               <LinearGradient id={fade} x2="0%" y2="100%">
                  <Stop offset="0%" stopColor={color.background} stopOpacity={0} />
                  <Stop offset="100%" stopColor={color.background} />
               </LinearGradient>
            </Defs>
            <Rect width="100%" height="100%" fill={`url(#${fade})`} />
         </Svg>
         <Text accessibilityRole="header" face="sans800" style={styles.brand}>
            IMPOSTOR
         </Text>
      </View>
   );
}

const styles = StyleSheet.create({
   fadedImage: { width: '100%', height: '100%' },
   illustration: { alignSelf: 'center', width: '100%', height: 216, maxWidth: 360 },
   cover: { alignSelf: 'center', alignItems: 'center', width: '100%' },
   coverFade: { position: 'absolute', bottom: 0 },
   brand: {
      position: 'absolute',
      bottom: space.sm,
      fontSize: typeSize.display,
      fontWeight: '800',
      letterSpacing: -1.7,
      textAlign: 'center',
      textShadowColor: color.background,
      textShadowRadius: 8,
   },
});
