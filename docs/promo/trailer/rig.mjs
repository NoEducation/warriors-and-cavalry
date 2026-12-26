// Filming rig: serves the film page with the game's own Vite and opens it in a headless Chrome with a GPU.
//   node rig.mjs <out-folder>            keep running; then, from another shell:
//   node rig.mjs eval "<js expression>"  evaluate in the film page and print the result
import { spawn } from 'node:child_process';
import { createWriteStream, existsSync, mkdirSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const repo = resolve(here, '../../..');
const engine = join(repo, 'game-engine');
const PORT = 5190;
const DEBUG = 9333;
const PAGE = `http://localhost:${PORT}/docs/promo/trailer/film.html`;

async function evaluate(expression) {
  const tabs = await (await fetch(`http://127.0.0.1:${DEBUG}/json`)).json();
  const tab = tabs.find((t) => t.type === 'page');
  const ws = new WebSocket(tab.webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r));
  const send = (id, method, params) => ws.send(JSON.stringify({ id, method, params }));
  const reply = new Promise((r) => ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.id === 1) r(m); }));
  if (expression === 'reload') await fetch(`http://localhost:${PORT}/__fresh`);
  if (expression === 'reload') send(1, 'Page.navigate', { url: `${PAGE}?${Date.now()}` });
  else send(1, 'Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  const { result, error } = await reply;
  ws.close();
  if (error || result.exceptionDetails) throw new Error(error?.message ?? result.exceptionDetails.exception?.description ?? 'failed');
  return result.result?.value;
}

async function serve(out) {
  mkdirSync(out, { recursive: true });
  const { createServer, loadConfigFromFile } = await import(pathToFileURL(join(engine, 'node_modules/vite/dist/node/index.js')).href);
  // The game's own plugins, so its `.glsl` files load here too.
  const { config: game } = await loadConfigFromFile({ command: 'serve', mode: 'development' }, join(engine, 'vite.config.ts'), engine);
  const save = {
    name: 'save',
    configureServer(server) {
      // Files are not watched; a reload asks for fresh ones.
      server.middlewares.use('/__fresh', (_req, res) => { server.moduleGraph.invalidateAll(); res.end('ok'); });
      server.middlewares.use('/__save', (req, res) => {
        const name = basename(new URL(req.url, PAGE).searchParams.get('f') ?? 'x');
        req.pipe(createWriteStream(join(out, name))).on('finish', () => res.end('ok'));
      });
    },
  };
  const server = await createServer({
    configFile: false, root: repo, publicDir: join(engine, 'public'), cacheDir: join(out, 'vite'),
    plugins: [save, ...game.plugins], define: { __DEV_AIDS__: 'false', __BUILD_ID__: '"film"' },
    resolve: { alias: [{ find: /^three$/, replacement: join(engine, 'node_modules/three/build/three.module.js') }, { find: /^three\/addons/, replacement: join(engine, 'node_modules/three/examples/jsm') }] },
    optimizeDeps: { noDiscovery: true }, server: { port: PORT, strictPort: true, hmr: false, watch: null },
  });
  await server.listen();
  const chrome = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find((p) => p && existsSync(p));
  const child = spawn(chrome, ['--headless=new', `--remote-debugging-port=${DEBUG}`, `--user-data-dir=${join(out, 'profile')}`,
    '--no-first-run', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required',
    '--window-size=1920,1080', PAGE], { stdio: 'ignore' });
  child.on('exit', () => process.exit());
  console.log('rig ready');
}

const [mode, text] = process.argv.slice(2);
if (mode === 'eval') console.log(JSON.stringify(await evaluate(text), null, 1));
else await serve(resolve(mode ?? 'out'));
