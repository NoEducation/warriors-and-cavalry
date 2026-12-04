// Entry point: finds the page elements and runs the launcher (start menu, loader, then the game) with the app's
// services: the world loader and its world-generation worker live as long as the page.
import './ui/ui.css';
import * as Effect from 'effect/Effect';
import { GameLauncher, type LauncherElements } from './game/game-launcher';
import { WorldLoader } from './game/world-loader';

function showError(message: string): void {
  const el = document.getElementById('error');
  if (!el) return;
  el.textContent = message;
  el.hidden = false;
}

/** The page elements the launcher needs; throws when index.html lacks one. */
function findElements(): LauncherElements {
  const canvas = document.getElementById('game');
  const hudRoot = document.getElementById('hud');
  const resourceRoot = document.getElementById('resources');
  const buildBarRoot = document.getElementById('buildbar');
  const menuRoot = document.getElementById('menu');
  const loadingRoot = document.getElementById('loading');
  if (!(canvas instanceof HTMLCanvasElement) || !hudRoot || !resourceRoot || !buildBarRoot || !menuRoot || !loadingRoot) {
    throw new Error(
      'index.html must contain <canvas id="game">, <div id="hud">, <div id="resources">, <div id="buildbar">, ' +
        '<div id="menu"> and <div id="loading">',
    );
  }
  return { canvas, hudRoot, resourceRoot, buildBarRoot, menuRoot, loadingRoot, showError };
}

/** Starts the launcher with the world loader and keeps the loader's services for the life of the page. */
const app: Effect.Effect<never, never, WorldLoader> = Effect.gen(function* () {
  const loader = yield* WorldLoader;
  new GameLauncher(findElements(), loader).start();
  return yield* Effect.never;
});

Effect.runFork(app.pipe(Effect.provide(WorldLoader.layer)));
