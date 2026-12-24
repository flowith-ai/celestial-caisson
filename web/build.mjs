import { build } from 'esbuild';
import { readFileSync, statSync } from 'fs';
await build({
  entryPoints: ['src/main.js'],
  bundle: true,
  define: { FILM: 'false' },
  minify: true,
  format: 'iife',
  target: 'es2022',
  outfile: 'dist/app.js',
  legalComments: 'none',
  plugins: [
    {
      // keep the shader sources out of the syntax lowering
      name: 'glsl',
      setup(b) {
        b.onLoad({ filter: /src\/shaders\.js$/ }, (a) => ({ contents: readFileSync(a.path, 'utf8'), loader: 'js' }));
      },
    },
  ],
});
console.log('dist/app.js', statSync('dist/app.js').size >> 10, 'KB');
