import { copyFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';

import sharp from 'sharp';

const output = process.argv[2];
if (!output) throw new Error('Missing remote display asset directory');
await mkdir(output, { recursive: true });

const widths = {
   ciudad: 1600,
   impostor: 800,
   portada: 820,
   turno: 820,
   civiles_ganan: 820,
   impostores_ganan: 820,
};
for (const [name, width] of Object.entries(widths)) {
   await sharp(`src/assets/${name}.png`)
      .resize({ width, withoutEnlargement: true })
      .webp({ quality: 86, effort: 5 })
      .toFile(join(output, name + '.webp'));
}

const fonts = {
   body: 'bricolage-grotesque/500Medium/BricolageGrotesque_500Medium.ttf',
   display: 'bricolage-grotesque/800ExtraBold/BricolageGrotesque_800ExtraBold.ttf',
   timer: 'jetbrains-mono/700Bold/JetBrainsMono_700Bold.ttf',
};
for (const [name, file] of Object.entries(fonts)) {
   await copyFile(join('node_modules/@expo-google-fonts', file), join(output, name + '.ttf'));
}
