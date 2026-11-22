import type { ReactElement } from 'react';
import {
   Image,
   StyleSheet,
   type ImageSourcePropType,
   type ImageStyle,
   type StyleProp,
} from 'react-native';

import civilExit from '../assets/adios_civil.png';
import impostorExit from '../assets/adios_impostor.png';

/**
 * Displays a decorative game illustration without cropping it.
 * @param props The illustration and its available space.
 * @param props.source The bundled image to render.
 * @param props.style Optional overrides for the image dimensions.
 * @returns The native image.
 */
export function GameIllustration({
   source,
   style,
}: {
   source: ImageSourcePropType;
   style?: StyleProp<ImageStyle>;
}): ReactElement {
   return (
      <Image
         source={source}
         resizeMode="contain"
         fadeDuration={0}
         accessible={false}
         aria-hidden
         style={[styles.illustration, style]}
      />
   );
}

/**
 * Displays the scene associated with a revealed expulsion.
 * @param props The expelled role.
 * @param props.impostor Whether the expelled player was an impostor.
 * @returns The native illustration for the revealed role.
 */
export function ExpulsionIllustration({ impostor }: { impostor: boolean }): ReactElement {
   return <GameIllustration source={impostor ? impostorExit : civilExit} />;
}

const styles = StyleSheet.create({
   illustration: { alignSelf: 'center', width: '100%', height: 216, maxWidth: 360 },
});
