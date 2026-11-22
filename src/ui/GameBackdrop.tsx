import { memo, useId, type ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

import { color } from './theme';

const dust = [
   [5, 7],
   [16, 4],
   [29, 9],
   [45, 5],
   [60, 9],
   [74, 4],
   [91, 8],
   [9, 16],
   [22, 14],
   [37, 19],
   [55, 14],
   [68, 18],
   [82, 13],
   [96, 21],
   [4, 27],
   [13, 34],
   [31, 26],
   [49, 31],
   [65, 23],
   [78, 29],
   [90, 34],
   [8, 45],
   [23, 41],
   [41, 46],
   [58, 37],
   [73, 43],
   [95, 48],
   [4, 58],
   [18, 54],
   [33, 61],
   [55, 57],
   [75, 55],
   [88, 60],
   [9, 70],
   [25, 66],
   [47, 70],
   [64, 64],
   [81, 69],
   [94, 74],
   [6, 84],
   [19, 89],
   [36, 79],
   [63, 85],
   [80, 82],
   [89, 91],
   [11, 97],
   [31, 94],
   [48, 88],
   [68, 94],
   [95, 98],
];
const glints = [
   [11, 9, 14],
   [71, 8, 11],
   [89, 21, 14],
   [19, 28, 11],
   [5, 38, 14],
   [82, 39, 12],
   [12, 57, 11],
   [91, 65, 14],
   [23, 77, 12],
   [67, 76, 11],
   [8, 90, 12],
   [82, 91, 12],
];

/**
 * Scatters static red pinpoints and softly lit stars across its parent.
 * @returns A decorative layer that ignores pointer and accessibility input.
 */
export const Starlight = memo(function Starlight(): ReactElement {
   const halo = 'star-halo-' + useId().replace(/[^a-z0-9-]/gi, '');
   return (
      <View pointerEvents="none" style={StyleSheet.absoluteFill} aria-hidden>
         <Svg width="100%" height="100%" accessible={false}>
            {dust.map(([x, y], index) => (
               <Circle
                  key={x + ':' + y}
                  cx={x + '%'}
                  cy={y + '%'}
                  r={index % 4 === 0 ? 1.5 : 0.9}
                  fill={color.accent}
                  opacity={0.19 + (index % 4) * 0.07}
               />
            ))}
         </Svg>
         {glints.map(([x, y, size], index) => (
            <View
               key={x + ':' + y}
               style={{
                  position: 'absolute',
                  left: `${x}%`,
                  top: `${y}%`,
                  width: size,
                  height: size,
               }}
            >
               <Svg width={size} height={size} viewBox="0 0 16 16" accessible={false}>
                  <Defs>
                     <RadialGradient id={`${halo}-${index}`}>
                        <Stop offset="0%" stopColor={color.accent} stopOpacity={0.32} />
                        <Stop offset="100%" stopColor={color.accent} stopOpacity={0} />
                     </RadialGradient>
                  </Defs>
                  <Circle cx={8} cy={8} r={8} fill={`url(#${halo}-${index})`} />
                  <Path
                     d="M8 3Q8.8 7.2 12 8Q8.8 8.8 8 13Q7.2 8.8 4 8Q7.2 7.2 8 3Z"
                     fill={color.accent}
                     opacity={0.56}
                  />
               </Svg>
            </View>
         ))}
      </View>
   );
});

/**
 * Draws the game's top vignette and field of stars.
 * @returns A decorative background out of the touch and accessibility trees.
 */
export function GameBackdrop(): ReactElement {
   return (
      <View pointerEvents="none" style={StyleSheet.absoluteFill} aria-hidden>
         <Svg width="100%" height={440}>
            <Defs>
               <RadialGradient id="game-glow" cx="50%" cy="0%" rx="60%" ry="70%">
                  <Stop offset="0%" stopColor={color.accent} stopOpacity={0.14} />
                  <Stop offset="72%" stopColor={color.accent} stopOpacity={0} />
               </RadialGradient>
            </Defs>
            <Rect width="100%" height="100%" fill="url(#game-glow)" />
         </Svg>
         <Starlight />
      </View>
   );
}
