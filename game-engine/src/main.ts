// Entry point: finds the page elements and runs the launcher (start menu, loader, then the game) with the app's
// services: the world loader (with its world-generation worker), the hub connection and the match link live as long
// as the page.
import './ui/ui.css';
import './ui/materials.css';
import './ui/build-bar.css';
import './ui/build-popup.css';
import './ui/resource-bar.css';
import './ui/minimap.css';
import './ui/building-panel.css';
import './ui/worker-signs.css';
import './ui/training.css';
import './ui/technology.css';
import './ui/action-menu.css';
import './ui/admin-panel.css';
import './ui/match-lobby.css';
import './ui/match-roster.css';
import { installMetalwork } from './ui/metalwork';
import * as Effect from 'effect/Effect';
import * as Layer from 'effect/Layer';
import { GameAudio } from './game/game-audio';
import { GameLauncher, type LauncherElements } from './game/game-launcher';
import { followPageLanguage, pageStorage, savedLanguage } from './game/page-language';
import { chooseLanguage } from './i18n/language';
import { Translator } from './i18n/translator';
import { WorldLoader } from './game/world-loader';
import { GAME_CONFIG } from './game/game-config';
import { PageRenderer } from './game/page-renderer';
import { PixelRenderer } from './render/pixel-renderer';
import { HubConnection } from './multiplayer/hub-connection';
import { MatchLink } from './multiplayer/match-link';

function showError(message: string): void {
  const el = document.getElementById('error');
  if (!el) return;
  el.textContent = message;
  el.hidden = false;
}

/** The page elements the launcher needs; throws when index.html lacks one. */
function findElements(audio: GameAudio): LauncherElements {
  installMetalwork(document.documentElement);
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
  const renderer = new PageRenderer(() => new PixelRenderer(canvas, GAME_CONFIG.pixelScale));
  return { canvas, hudRoot, resourceRoot, buildBarRoot, renderer, audio, menuRoot, loadingRoot, showError };
}

/**
 * Starts the launcher in the player's language with the world loader, the hub connection and the match link, and
 * keeps their services for the life of the page.
 */
const app: Effect.Effect<never, never, WorldLoader | HubConnection | MatchLink> = Effect.gen(function* () {
  const loader = yield* WorldLoader;
  const hub = yield* HubConnection;
  const link = yield* MatchLink;
  const storage = pageStorage(() => localStorage);
  const translator = new Translator(chooseLanguage(savedLanguage(storage), navigator.language));
  followPageLanguage(translator, {
    root: document.documentElement,
    get title(): string {
      return document.title;
    },
    set title(text: string) {
      document.title = text;
    },
    storage,
  });
  const audio = new GameAudio(storage, () => translator.language);
  yield* Effect.forkDetach(Effect.scoped(Effect.andThen(audio.start(), Effect.never)));
  new GameLauncher(findElements(audio), loader, hub, link, translator).start();
  return yield* Effect.never;
});

const services = Layer.mergeAll(WorldLoader.layer, MatchLink.layer).pipe(Layer.provideMerge(HubConnection.layer));
Effect.runFork(app.pipe(Effect.provide(services)));
