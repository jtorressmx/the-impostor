import type { ReactElement, ReactNode } from 'react';
import Svg from 'react-native-svg';

import { palette, size as dimensions } from '../../theme/tokens';

export type IconProps = { size?: number; color?: string; strokeWidth?: number };
export type IconComponent = (props: IconProps) => ReactElement;

/**
 * Renders a decorative vector in the game's rounded line style.
 * @param props The vector appearance and original shapes.
 * @param props.size The rendered width and height.
 * @param props.color The foreground color.
 * @param props.strokeWidth The outline width in the view box.
 * @param props.children The SVG drawing primitives.
 * @returns An accessibility-hidden SVG.
 */
export function IconBase({
   size = dimensions.icon,
   color = palette.bone,
   strokeWidth = 2.2,
   children,
}: IconProps & { children: ReactNode }): ReactElement {
   return (
      <Svg
         width={size}
         height={size}
         viewBox="0 0 24 24"
         fill="none"
         color={color}
         stroke={color}
         strokeWidth={strokeWidth}
         strokeLinecap="round"
         strokeLinejoin="round"
         accessible={false}
         aria-hidden
      >
         {children}
      </Svg>
   );
}
