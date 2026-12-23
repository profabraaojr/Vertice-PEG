// Gera dist/vertice.html: jogo completo em um único arquivo, que abre direto no navegador (file://).
import { build } from 'esbuild';
import fs from 'node:fs';

const result = await build({
  entryPoints: ['js/main.js'],
  bundle: true,
  minify: true,
  format: 'iife',
  target: 'es2020',
  write: false,
  legalComments: 'none',
});
const js = result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const css = fs.readFileSync('css/style.css', 'utf8');
let html = fs.readFileSync('index.html', 'utf8');
html = html.replace('<link rel="stylesheet" href="css/style.css">', () => `<style>\n${css}\n</style>`);
html = html.replace(/\s*<script type="importmap">[\s\S]*?<\/script>/, '');
// o arquivo único usa scripts embutidos: a política de segurança do site (CSP) não se aplica a ele
html = html.replace(/\s*<!-- política de segurança de conteúdo[^>]*-->\s*<meta http-equiv="Content-Security-Policy"[^>]*>/, '');
html = html.replace('<script type="module" src="js/main.js"></script>', () => `<script>\n${js}\n</script>`);
// biblioteca de salas (PeerJS) embutida para o arquivo único funcionar sem os outros arquivos
const peer = fs.readFileSync('vendor/peerjs.min.js', 'utf8').replace(/<\/script/gi, '<\\/script');
html = html.replace('<script src="vendor/peerjs.min.js"></script>', () => `<script>\n${peer}\n</script>`);
// foto do professor embutida (o arquivo único não tem a pasta assets ao lado)
const prof = fs.readFileSync('assets/professor.jpg').toString('base64');
for (const q of ["'", '"', '`']) html = html.split(`${q}assets/professor.jpg${q}`).join(`${q}data:image/jpeg;base64,${prof}${q}`);
// personagens: malhas e texturas embutidas
for (const [f, mime] of [...fs.readdirSync('assets/historia').map((f) => [`historia/${f}`, 'image/webp']), ...fs.readdirSync('assets/mapas').map((f) => [`mapas/${f}`, f.endsWith('.webp') ? 'image/webp' : 'application/octet-stream']), ['comandante.bin', 'application/octet-stream'], ['equipamentos.bin', 'application/octet-stream'], ['corpo.bin', 'application/octet-stream'], ['maos.bin', 'application/octet-stream'], ['manoplas.bin', 'application/octet-stream'], ...['cor', 'relevo', 'orm'].map((k) => [`manoplas_${k}.webp`, 'image/webp']), ['civis.bin', 'application/octet-stream'], ['rostos.bin', 'application/octet-stream'], ['comandante.jpg', 'image/jpeg'], ...['m1', 'm2', 'f1', 'f2'].map((k) => [`rosto_${k}.jpg`, 'image/jpeg'])]) {
  const d = fs.readFileSync(`assets/${f}`).toString('base64');
  for (const q of ["'", '"', '`']) html = html.split(`${q}assets/${f}${q}`).join(`${q}data:${mime};base64,${d}${q}`);
}
const dev = fs.readFileSync('assets/desenvolvedor.jpg').toString('base64');
html = html.split('"assets/desenvolvedor.jpg"').join(`"data:image/jpeg;base64,${dev}"`);
fs.mkdirSync('dist', { recursive: true });
fs.writeFileSync('dist/vertice.html', html);
console.log(`dist/vertice.html gerado (${(html.length / 1024).toFixed(0)} KB)`);
