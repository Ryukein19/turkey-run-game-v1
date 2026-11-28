// main.js — bootstrap: creates the game, wires the ?shot= and ?auto=
// query parameters (used for screenshots and self-verification), exposes
// window.__game for scripted play-tests, and starts the loop.
import { Game } from './game.js';
import { GAME_WIDTH, GAME_HEIGHT } from './config.js';

const canvas = document.getElementById('game');
canvas.width = GAME_WIDTH;
canvas.height = GAME_HEIGHT;

const game = new Game(canvas);
window.__game = game; // play-test hook: autopilot and shot scenes drive it

const params = new URLSearchParams(location.search);
if (params.get('auto') === '1') game.auto = true;
const shot = params.get('shot');
if (shot) game.applyShot(shot);

game.start();

// First user gesture unlocks audio (browsers require it).
window.addEventListener('pointerdown', () => game.audio.ensure(), { once: true });
window.addEventListener('keydown', () => game.audio.ensure(), { once: true });

// Right-click does nothing in the game: keep the menu out of the way.
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
