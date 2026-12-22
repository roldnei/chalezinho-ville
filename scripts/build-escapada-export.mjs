import {build} from 'esbuild';
import {copyFile, mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';

export async function buildEscapadaExport(directory = new URL('../dist/assets/escapada-export/', import.meta.url)) {
  await mkdir(directory, {recursive: true});
  await build({
    entryPoints: [fileURLToPath(new URL('browser/escapada-mp4.mjs', import.meta.url))],
    outfile: fileURLToPath(new URL('mp4.js', directory)),
    bundle: true, platform: 'browser', format: 'esm', target: 'es2022',
    minify: true, legalComments: 'linked',
  });
  await copyFile(new URL('../node_modules/mediabunny/LICENSE', import.meta.url), new URL('MEDIABUNNY-LICENSE', directory));
}
