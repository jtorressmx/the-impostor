declare module '*.wav' {
   const asset: number;
   export default asset;
}

declare module '*.png' {
   import type { ImageSourcePropType } from 'react-native';

   const asset: ImageSourcePropType;
   export default asset;
}
