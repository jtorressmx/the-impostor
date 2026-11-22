import Svg, { Circle, Ellipse, Path, Rect } from 'react-native-svg';

import { palette } from '../../theme/tokens';
import { IconBase, type IconProps } from './base';

/**
 * Draws the prototype plus icon.
 * @param props The inherited icon size, color and stroke width.
 * @param props.size The rendered width and height.
 * @param props.color The foreground color.
 * @param props.strokeWidth The outline width in the view box.
 * @returns The decorative icon SVG.
 */
export const PlusIcon = (props: IconProps) => (
   <IconBase {...props}>
      <Path d="M12 5v14M5 12h14" />
   </IconBase>
);

/**
 * Draws the prototype minus icon.
 * @param props The inherited icon size, color and stroke width.
 * @param props.size The rendered width and height.
 * @param props.color The foreground color.
 * @param props.strokeWidth The outline width in the view box.
 * @returns The decorative icon SVG.
 */
export const MinusIcon = (props: IconProps) => (
   <IconBase {...props}>
      <Path d="M5 12h14" />
   </IconBase>
);

/**
 * Draws the prototype close icon.
 * @param props The inherited icon size, color and stroke width.
 * @param props.size The rendered width and height.
 * @param props.color The foreground color.
 * @param props.strokeWidth The outline width in the view box.
 * @returns The decorative icon SVG.
 */
export const CloseIcon = (props: IconProps) => (
   <IconBase {...props}>
      <Path d="M6 6l12 12M18 6 6 18" />
   </IconBase>
);

/**
 * Draws the prototype trash icon.
 * @param props The inherited icon size, color and stroke width.
 * @param props.size The rendered width and height.
 * @param props.color The foreground color.
 * @param props.strokeWidth The outline width in the view box.
 * @returns The decorative icon SVG.
 */
export const TrashIcon = (props: IconProps) => (
   <IconBase {...props}>
      <Path d="M4 7h16M10 11v6M14 11v6" />
      <Path d="m6 7 1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12" />
      <Path d="M9 7V4.5A1.5 1.5 0 0 1 10.5 3h3A1.5 1.5 0 0 1 15 4.5V7" />
   </IconBase>
);

/**
 * Draws the prototype trophy icon.
 * @param props The inherited icon size, color and stroke width.
 * @param props.size The rendered width and height.
 * @param props.color The foreground color.
 * @param props.strokeWidth The outline width in the view box.
 * @returns The decorative icon SVG.
 */
export const TrophyIcon = (props: IconProps) => (
   <IconBase {...props}>
      <Path d="M7 4h10v5a5 5 0 0 1-10 0V4Z" />
      <Path d="M7 6H4.5v1.5a3 3 0 0 0 3 3M17 6h2.5v1.5a3 3 0 0 1-3 3" />
      <Path d="M12 14v4M8.5 20.5h7M9.5 18h5" />
   </IconBase>
);

/**
 * Draws the prototype users icon.
 * @param props The inherited icon size, color and stroke width.
 * @param props.size The rendered width and height.
 * @param props.color The foreground color.
 * @param props.strokeWidth The outline width in the view box.
 * @returns The decorative icon SVG.
 */
export const UsersIcon = (props: IconProps) => (
   <IconBase {...props}>
      <Circle cx="9" cy="8" r="3.5" />
      <Path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6" />
      <Path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.2c1.8.8 3 2.7 3 4.8" />
   </IconBase>
);

/**
 * Draws the prototype clock icon.
 * @param props The inherited icon size, color and stroke width.
 * @param props.size The rendered width and height.
 * @param props.color The foreground color.
 * @param props.strokeWidth The outline width in the view box.
 * @returns The decorative icon SVG.
 */
export const ClockIcon = (props: IconProps) => (
   <IconBase {...props}>
      <Circle cx="12" cy="12" r="9" />
      <Path d="M12 7v5l3 2" />
   </IconBase>
);

/**
 * Draws the prototype mask icon.
 * @param props The inherited icon size, color and stroke width.
 * @param props.size The rendered width and height.
 * @param props.color The foreground color.
 * @param props.strokeWidth The outline width in the view box.
 * @returns The decorative icon SVG.
 */
export const MaskIcon = (props: IconProps) => (
   <IconBase {...props}>
      <Path d="M3 8.5c0-1 .8-1.6 1.7-1.3 2.3.7 4.8 1 7.3 1s5-.3 7.3-1c.9-.3 1.7.3 1.7 1.3V11c0 3.6-2.5 6-5.5 6-1.6 0-2.6-.8-3.5-2-.9 1.2-1.9 2-3.5 2C5.5 17 3 14.6 3 11V8.5Z" />
      <Path d="M6.3 11.6c.8-.9 2.6-.9 3.4 0M14.3 11.6c.8-.9 2.6-.9 3.4 0" />
   </IconBase>
);

/**
 * Draws the prototype replay icon.
 * @param props The inherited icon size, color and stroke width.
 * @param props.size The rendered width and height.
 * @param props.color The foreground color.
 * @param props.strokeWidth The outline width in the view box.
 * @returns The decorative icon SVG.
 */
export const ReplayIcon = (props: IconProps) => (
   <IconBase {...props}>
      <Path d="M4 12a8 8 0 1 0 2.34-5.66" />
      <Path d="M4 4v4.5h4.5" />
   </IconBase>
);

/**
 * Draws the prototype clockwise icon.
 * @param props The inherited icon size, color and stroke width.
 * @param props.size The rendered width and height.
 * @param props.color The foreground color.
 * @param props.strokeWidth The outline width in the view box.
 * @returns The decorative icon SVG.
 */
export const ClockwiseIcon = (props: IconProps) => (
   <IconBase {...props}>
      <Path d="M20 12a8 8 0 1 1-2.34-5.66" />
      <Path d="M20 4v4.5h-4.5" />
   </IconBase>
);

/**
 * Draws the prototype arrowleft icon.
 * @param props The inherited icon size, color and stroke width.
 * @param props.size The rendered width and height.
 * @param props.color The foreground color.
 * @param props.strokeWidth The outline width in the view box.
 * @returns The decorative icon SVG.
 */
export const ArrowLeftIcon = (props: IconProps) => (
   <IconBase {...props}>
      <Path d="M19 12H5M11 6l-6 6 6 6" />
   </IconBase>
);

/**
 * Draws the prototype arrowright icon.
 * @param props The inherited icon size, color and stroke width.
 * @param props.size The rendered width and height.
 * @param props.color The foreground color.
 * @param props.strokeWidth The outline width in the view box.
 * @returns The decorative icon SVG.
 */
export const ArrowRightIcon = (props: IconProps) => (
   <IconBase {...props}>
      <Path d="M5 12h14M13 6l6 6-6 6" />
   </IconBase>
);

/**
 * Draws the prototype check icon.
 * @param props The inherited icon size, color and stroke width.
 * @param props.size The rendered width and height.
 * @param props.color The foreground color.
 * @param props.strokeWidth The outline width in the view box.
 * @returns The decorative icon SVG.
 */
export const CheckIcon = (props: IconProps) => (
   <IconBase {...props}>
      <Path d="m5 12.5 4.5 4.5L19 7.5" />
   </IconBase>
);

/**
 * Draws the prototype eye icon.
 * @param props The inherited icon size, color and stroke width.
 * @param props.size The rendered width and height.
 * @param props.color The foreground color.
 * @param props.strokeWidth The outline width in the view box.
 * @returns The decorative icon SVG.
 */
export const EyeIcon = (props: IconProps) => (
   <IconBase {...props}>
      <Path d="M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12Z" />
      <Circle cx="12" cy="12" r="3" />
   </IconBase>
);

/**
 * Draws the prototype help icon.
 * @param props The inherited icon size, color and stroke width.
 * @param props.size The rendered width and height.
 * @param props.color The foreground color.
 * @param props.strokeWidth The outline width in the view box.
 * @returns The decorative icon SVG.
 */
export const HelpIcon = (props: IconProps) => (
   <IconBase {...props}>
      <Circle cx="12" cy="12" r="9" />
      <Path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.6M12 17h.01" />
   </IconBase>
);

/**
 * Draws the prototype bulb icon.
 * @param props The inherited icon size, color and stroke width.
 * @param props.size The rendered width and height.
 * @param props.color The foreground color.
 * @param props.strokeWidth The outline width in the view box.
 * @returns The decorative icon SVG.
 */
export const BulbIcon = (props: IconProps) => (
   <IconBase {...props}>
      <Path d="M9 18h6M10 21h4" />
      <Path d="M12 3a6 6 0 0 0-3.6 10.8c.4.3.6.8.6 1.3V16h6v-.9c0-.5.2-1 .6-1.3A6 6 0 0 0 12 3Z" />
   </IconBase>
);

/**
 * Draws the prototype tag icon.
 * @param props The inherited icon size, color and stroke width.
 * @param props.size The rendered width and height.
 * @param props.color The foreground color.
 * @param props.strokeWidth The outline width in the view box.
 * @returns The decorative icon SVG.
 */
export const TagIcon = (props: IconProps) => (
   <IconBase {...props}>
      <Path d="M3.5 3.5h7.6l9.4 9.4-7.6 7.6-9.4-9.4V3.5Z" />
      <Circle cx="8" cy="8" r="1.3" />
   </IconBase>
);

/**
 * Draws the prototype crown icon.
 * @param props The inherited icon size, color and stroke width.
 * @param props.size The rendered width and height.
 * @param props.color The foreground color.
 * @param props.strokeWidth The outline width in the view box.
 * @returns The decorative icon SVG.
 */
export const CrownIcon = (props: IconProps) => (
   <IconBase {...props}>
      <Path d="m3.5 8 4.5 4 4-6.5 4 6.5 4.5-4-1.8 10.5H5.3Z" />
   </IconBase>
);

/**
 * Draws the prototype sliders icon.
 * @param props The inherited icon size, color and stroke width.
 * @param props.size The rendered width and height.
 * @param props.color The foreground color.
 * @param props.strokeWidth The outline width in the view box.
 * @returns The decorative icon SVG.
 */
export const SlidersIcon = (props: IconProps) => (
   <IconBase {...props}>
      <Path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1" />
      <Circle cx="15" cy="6" r="2" />
      <Circle cx="9" cy="12" r="2" />
      <Circle cx="17" cy="18" r="2" />
   </IconBase>
);

/**
 * Draws the prototype shuffle icon.
 * @param props The inherited icon size, color and stroke width.
 * @param props.size The rendered width and height.
 * @param props.color The foreground color.
 * @param props.strokeWidth The outline width in the view box.
 * @returns The decorative icon SVG.
 */
export const ShuffleIcon = (props: IconProps) => (
   <IconBase {...props}>
      <Path d="M3 7h3.5c2 0 3.3 1 4.5 2.8l2 3.4c1.2 1.8 2.5 2.8 4.5 2.8H21" />
      <Path d="M3 17h3.5c1.4 0 2.4-.5 3.3-1.4M14.2 8.4C15.1 7.5 16.1 7 17.5 7H21" />
      <Path d="M18.5 4.5 21 7l-2.5 2.5M18.5 14.5 21 17l-2.5 2.5" />
   </IconBase>
);

/**
 * Draws the prototype ban icon.
 * @param props The inherited icon size, color and stroke width.
 * @param props.size The rendered width and height.
 * @param props.color The foreground color.
 * @param props.strokeWidth The outline width in the view box.
 * @returns The decorative icon SVG.
 */
export const BanIcon = (props: IconProps) => (
   <IconBase {...props}>
      <Circle cx="12" cy="12" r="9" />
      <Path d="m5.6 5.6 12.8 12.8" />
   </IconBase>
);

/**
 * Draws the prototype chevrondown icon.
 * @param props The inherited icon size, color and stroke width.
 * @param props.size The rendered width and height.
 * @param props.color The foreground color.
 * @param props.strokeWidth The outline width in the view box.
 * @returns The decorative icon SVG.
 */
export const ChevronDownIcon = (props: IconProps) => (
   <IconBase {...props}>
      <Path d="m6 9 6 6 6-6" />
   </IconBase>
);

/**
 * Draws the prototype pencil icon.
 * @param props The inherited icon size, color and stroke width.
 * @param props.size The rendered width and height.
 * @param props.color The foreground color.
 * @param props.strokeWidth The outline width in the view box.
 * @returns The decorative icon SVG.
 */
export const PencilIcon = (props: IconProps) => (
   <IconBase {...props}>
      <Path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4Z" />
      <Path d="m13.5 6.5 4 4" />
   </IconBase>
);

/**
 * Draws the prototype undo icon.
 * @param props The inherited icon size, color and stroke width.
 * @param props.size The rendered width and height.
 * @param props.color The foreground color.
 * @param props.strokeWidth The outline width in the view box.
 * @returns The decorative icon SVG.
 */
export const UndoIcon = (props: IconProps) => (
   <IconBase {...props}>
      <Path d="M9 14 4 9l5-5" />
      <Path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
   </IconBase>
);

/**
 * Draws the prototype Impostor mark.
 * @param props The rendered mark size.
 * @param props.size The width and height of the mark.
 * @returns The decorative logo SVG.
 */
export function LogoMark({ size = 40 }: { size?: number }) {
   return (
      <Svg width={size} height={size} viewBox="0 0 40 40" aria-hidden>
         <Rect width="40" height="40" rx="12" fill={palette.signal} />
         <Ellipse cx="13.5" cy="21" rx="6" ry="5" fill={palette.bone} />
         <Ellipse cx="26.5" cy="21" rx="6" ry="5" fill={palette.bone} />
         <Circle cx="11.2" cy="22.2" r="2.6" fill={palette['ink-950']} />
         <Circle cx="24.2" cy="22.2" r="2.6" fill={palette['ink-950']} />
         <Path d="M6.5 15h14v5.2h-14zM19.5 15h14v5.2h-14z" fill={palette.signal} />
         <Path
            d="M7.5 20.2h12M20.5 20.2h12"
            stroke={palette['ink-950']}
            strokeWidth="1.8"
            strokeLinecap="round"
         />
      </Svg>
   );
}
