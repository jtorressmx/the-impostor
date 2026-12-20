import type { ReactElement } from 'react';
import { Image, StyleSheet, View } from 'react-native';

import pieces from '../assets/piezas.png';
import themes from '../assets/temas.png';
import { size } from '../theme/tokens';

const columns = 4;
const cellsPerSheet = columns * columns;
const packageCells = new Map(
   [
      'familiar',
      'animales',
      'comida',
      'lugares',
      'profesiones',
      'deportes',
      'objetos',
      'cine',
      'famosos',
      'paises',
      'musica',
      'transporte',
      'videojuegos',
      'memes',
      'anime',
      'cuerpo-salud',
      'fantasia',
      'futbol',
      'juegos',
      'marcas',
      'moda',
      'nostalgia',
      'redes-sociales',
      'personajes',
      'tecnologia',
      'verano',
      'vida-cotidiana',
   ].map((id, index) => [id, index])
);
const menuCells = { deck: 27, player: 28, impostor: 29, trophy: 30, settings: 31 };
export type PieceName = keyof typeof menuCells;

type PieceProps = ({ name: PieceName; packageId?: never } | { packageId: string; name?: never }) & {
   side?: number;
};

/**
 * Displays a single illustrated game piece from the bundled sprite sheets.
 * @param props The piece and its size.
 * @param props.name The menu or role illustration.
 * @param props.packageId The package identifier, with the deck used for custom packages.
 * @param props.side The square viewport size in layout units.
 * @returns A non-interactive image with its neighboring cells clipped.
 */
export function GamePiece({ name, packageId, side = size.chip }: PieceProps): ReactElement {
   const index =
      name === undefined ? (packageCells.get(packageId) ?? menuCells.deck) : menuCells[name];
   const cell = index % cellsPerSheet;
   const edge = side * columns;
   return (
      <View pointerEvents="none" aria-hidden style={[styles.clip, { width: side, height: side }]}>
         <Image
            accessible={false}
            fadeDuration={0}
            source={index < cellsPerSheet ? themes : pieces}
            style={{
               position: 'absolute',
               width: edge,
               height: edge,
               left: -(cell % columns) * side,
               top: -Math.floor(cell / columns) * side,
            }}
         />
      </View>
   );
}

const styles = StyleSheet.create({ clip: { overflow: 'hidden' } });
