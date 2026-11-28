// hud.js — HUD and menus, drawn on the canvas so every screen is one
// render (and every screenshot is a real render of the game). Rules from the
// brief: score large top-left on a cream panel, feathers top-right with the
// stage name, power-ups and dash bottom-left, big comic glyphs centre-screen
// only when relevant, no text under ~14 px, walnut on cream everywhere.
// Buttons are hit-tested by game.js against the rects returned here.
import { GAME_WIDTH, GAME_HEIGHT, PALETTE, MISSIONS } from './config.js';

export function panel(ctx, x, y, w, h, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha === undefined ? 0.88 : alpha;
  ctx.fillStyle = PALETTE.cream;
  ctx.fillRect(x, y, w, h);
  ctx.globalAlpha = 1;
  ctx.strokeStyle = PALETTE.walnut;
  ctx.lineWidth = 3;
  ctx.strokeRect(x, y, w, h);
  ctx.restore();
}

export function drawButton(ctx, rect, label, opts) {
  const o = opts || {};
  const hover = o.hover || false;
  ctx.save();
  ctx.fillStyle = hover ? '#F08A3A' : PALETTE.pumpkin;
  ctx.beginPath();
  const r = 12;
  ctx.moveTo(rect.x + r, rect.y);
  ctx.lineTo(rect.x + rect.w - r, rect.y);
  ctx.quadraticCurveTo(rect.x + rect.w, rect.y, rect.x + rect.w, rect.y + r);
  ctx.lineTo(rect.x + rect.w, rect.y + rect.h - r);
  ctx.quadraticCurveTo(rect.x + rect.w, rect.y + rect.h, rect.x + rect.w - r, rect.y + rect.h);
  ctx.lineTo(rect.x + r, rect.y + rect.h);
  ctx.quadraticCurveTo(rect.x, rect.y + rect.h, rect.x, rect.y + rect.h - r);
  ctx.lineTo(rect.x, rect.y + r);
  ctx.quadraticCurveTo(rect.x, rect.y, rect.x + r, rect.y);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = PALETTE.walnut;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = `bold ${o.fontSize || 30}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 1);
  ctx.restore();
  return rect;
}

export function drawFeatherIcon(ctx, x, y, filled, scale) {
  const s = scale || 1;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.rotate(-0.5);
  ctx.fillStyle = filled ? '#7A4A22' : 'rgba(59,42,32,0.25)';
  ctx.beginPath(); ctx.ellipse(0, 0, 7, 13, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = PALETTE.walnut; ctx.lineWidth = 2; ctx.stroke();
  ctx.strokeStyle = filled ? '#C98A2E' : 'rgba(59,42,32,0.4)';
  ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(0, 12); ctx.stroke();
  ctx.restore();
}

// The in-run HUD. Returns the mute button rect for hit-testing.
export function drawHUD(ctx, G) {
  const t = G.turkey;
  // Top-left: score, distance, best distance.
  panel(ctx, 16, 14, 250, 108);
  ctx.fillStyle = PALETTE.walnut;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.font = 'bold 15px Georgia, serif';
  ctx.fillText('SCORE', 30, 38);
  ctx.font = 'bold 40px Georgia, serif';
  ctx.fillStyle = PALETTE.pumpkin;
  ctx.fillText(String(Math.floor(G.score)), 30, 76);
  ctx.font = 'bold 18px Georgia, serif';
  ctx.fillStyle = PALETTE.walnut;
  ctx.fillText(`${Math.floor(G.distance)} m  ·  best ${Math.floor(G.save.bestDistance)} m`, 30, 104);
  // Combo badge when the multiplier is live.
  if (G.combo > 1) {
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 24px Georgia, serif';
    ctx.fillText(`COMBO ×${G.combo}`, 286, 52);
  }
  // Top-right: feathers + stage name, stacked so they never overlap.
  panel(ctx, GAME_WIDTH - 266, 14, 250, 64);
  ctx.fillStyle = PALETTE.walnut;
  ctx.font = 'bold 17px Georgia, serif';
  ctx.textAlign = 'right';
  ctx.fillText(G.stage.name, GAME_WIDTH - 30, 38);
  for (let i = 0; i < 3; i++) drawFeatherIcon(ctx, GAME_WIDTH - 240 + i * 34, 60, i < G.feathers, 1);
  // Farmer gap bar: the tug-of-war, top centre.
  ctx.fillStyle = 'rgba(59,42,32,0.55)';
  ctx.fillRect(GAME_WIDTH / 2 - 130, 20, 260, 14);
  const gapFrac = Math.max(0, Math.min(1, G.farmer.gap / 260));
  ctx.fillStyle = gapFrac < 0.25 ? '#C1272D' : gapFrac < 0.5 ? '#DA9100' : '#8A9A73';
  ctx.fillRect(GAME_WIDTH / 2 - 129, 21, 258 * gapFrac, 12);
  ctx.fillStyle = PALETTE.walnut;
  ctx.font = 'bold 13px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('FARMER', GAME_WIDTH / 2, 48);
  // Bottom-left: power-ups + dash cooldown.
  panel(ctx, 16, GAME_HEIGHT - 86, 330, 70);
  ctx.textAlign = 'left';
  ctx.font = 'bold 15px Georgia, serif';
  ctx.fillStyle = PALETTE.walnut;
  ctx.fillText(`HIDE ×${t.hidesLeft}  (E)`, 30, GAME_HEIGHT - 58);
  ctx.fillText(t.decoysLeft > 0 ? `DECOY ×${t.decoysLeft}  (Q)` : t.shield ? 'FEATHER SHIELD ✓' : t.magnetUntil > performance.now() ? 'CORN MAGNET ✓' : '—', 30, GAME_HEIGHT - 34);
  // Dash bar.
  ctx.fillStyle = 'rgba(59,42,32,0.3)';
  ctx.fillRect(180, GAME_HEIGHT - 66, 120, 12);
  ctx.fillStyle = t.dashReady ? PALETTE.pumpkin : PALETTE.gold;
  ctx.fillRect(180, GAME_HEIGHT - 66, 120 * t.dashFrac, 12);
  ctx.fillStyle = PALETTE.walnut;
  ctx.font = 'bold 13px Georgia, serif';
  ctx.fillText(t.dashReady ? 'DASH READY' : 'DASH…', 180, GAME_HEIGHT - 40);
  // Mute button, always visible, top-right under the feathers panel.
  const muteRect = { x: GAME_WIDTH - 56, y: 90, w: 40, h: 40 };
  panel(ctx, muteRect.x, muteRect.y, muteRect.w, muteRect.h, 0.9);
  ctx.font = 'bold 22px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.walnut;
  ctx.fillText(G.audio.muted ? '✕' : '♪', muteRect.x + 20, muteRect.y + 29);
  // Pause button beside it.
  const pauseRect = { x: GAME_WIDTH - 106, y: 90, w: 40, h: 40 };
  panel(ctx, pauseRect.x, pauseRect.y, pauseRect.w, pauseRect.h, 0.9);
  ctx.font = 'bold 18px Georgia, serif';
  ctx.fillText('II', pauseRect.x + 20, pauseRect.y + 28);
  return { muteRect, pauseRect };
}

// ---- menus (appended): title, end screens, pause ----

// Title screen: turkey centre-frame with fan spread, farmer shaking a fist
// behind the fence, huge orange title, missions, best distance, START button.
export function drawTitle(ctx, G, now) {
  const save = G.save;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  // Title.
  ctx.font = 'bold 84px Georgia, serif';
  ctx.lineWidth = 12; ctx.strokeStyle = PALETTE.walnut;
  ctx.strokeText('THE GREAT', GAME_WIDTH / 2, 120);
  ctx.fillStyle = PALETTE.cream;
  ctx.fillText('THE GREAT', GAME_WIDTH / 2, 120);
  ctx.font = 'bold 96px Georgia, serif';
  ctx.strokeText('FARMYARD DASH', GAME_WIDTH / 2, 210);
  ctx.fillStyle = PALETTE.pumpkin;
  ctx.fillText('FARMYARD DASH', GAME_WIDTH / 2, 210);
  ctx.font = 'italic bold 26px Georgia, serif';
  ctx.fillStyle = PALETTE.walnut;
  ctx.fillText('One turkey. One farmer. One very sharp carving knife.', GAME_WIDTH / 2, 250);
  // Best distance + daily run.
  ctx.font = 'bold 20px Georgia, serif';
  const daily = save.dailyBest[G.dailyKey] || 0;
  ctx.fillText(save.bestDistance > 0 ? `Best escape: ${Math.floor(save.bestDistance)} m  ·  Best score: ${Math.floor(save.bestScore)}` : 'Your first escape starts here — good luck, bird.', GAME_WIDTH / 2, 284);
  ctx.fillStyle = PALETTE.cranberry;
  ctx.fillText(`Daily run ${G.dailyKey} — daily best ${Math.floor(daily)} pts`, GAME_WIDTH / 2, 312);
  // Missions.
  panel(ctx, GAME_WIDTH / 2 - 250, 330, 500, 118, 0.92);
  ctx.fillStyle = PALETTE.walnut;
  ctx.font = 'bold 18px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText("TODAY'S MISSIONS", GAME_WIDTH / 2 - 232, 358);
  ctx.font = '17px Georgia, serif';
  MISSIONS.forEach((m, i) => {
    const done = !!save.missionsDone[m.id];
    ctx.fillStyle = done ? '#5E7A45' : PALETTE.walnut;
    ctx.fillText(`${done ? '✓' : '○'}  ${m.text}`, GAME_WIDTH / 2 - 232, 386 + i * 22);
  });
  // Cosmetics earned.
  const hats = [];
  if (save.hats.scarf) hats.push('Autumn Scarf');
  if (save.hats.pilgrim) hats.push('Pilgrim Hat');
  if (save.hats.golden) hats.push('Golden Feathers');
  if (hats.length) {
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 16px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(`Unlocked: ${hats.join('  ·  ')}  —  lifetime corn ${save.lifetimeCorn}`, GAME_WIDTH / 2, 470);
  }
  // START button sits between the missions panel and the turkey below it,
  // so the bird is never covered by the UI.
  const startRect = drawButton(ctx, { x: GAME_WIDTH / 2 - 160, y: 466, w: 320, h: 60 }, '▶  START THE ESCAPE', { hover: G.hoverStart });
  return { startRect };
}

// End screen, caught or escaped. Returns the restart button rect.
export function drawEnd(ctx, G) {
  const r = G.lastRun;
  const escaped = r.escaped;
  ctx.save();
  ctx.fillStyle = escaped ? 'rgba(246,217,168,0.35)' : 'rgba(123,30,43,0.30)';
  ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
  ctx.restore();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.font = 'bold 88px Georgia, serif';
  ctx.lineWidth = 12; ctx.strokeStyle = PALETTE.walnut;
  const title = escaped ? 'ESCAPED!' : 'CAUGHT!';
  ctx.strokeText(title, GAME_WIDTH / 2, 150);
  ctx.fillStyle = escaped ? PALETTE.pumpkin : PALETTE.cranberry;
  ctx.fillText(title, GAME_WIDTH / 2, 150);
  ctx.font = 'italic bold 26px Georgia, serif';
  ctx.fillStyle = PALETTE.walnut;
  ctx.fillText(escaped ? 'Out the cat flap and into the sunset. Dinner is cancelled!' : r.reason, GAME_WIDTH / 2, 192);
  if (r.newBest) {
    ctx.font = 'bold 30px Georgia, serif';
    ctx.fillStyle = PALETTE.gold;
    ctx.fillText('★  NEW BEST!  ★', GAME_WIDTH / 2, 236);
  }
  // Run statistics panel.
  panel(ctx, GAME_WIDTH / 2 - 260, 258, 520, 210, 0.94);
  ctx.fillStyle = PALETTE.walnut;
  ctx.font = 'bold 22px Georgia, serif';
  ctx.textAlign = 'left';
  const rows = [
    ['Score', String(Math.floor(r.score))],
    ['Distance', `${Math.floor(r.distance)} m  (best ${Math.floor(G.save.bestDistance)} m)`],
    ['Corn collected', String(r.corn)],
    ['Near-misses', `${r.nearMisses}  ·  best combo ×${r.bestCombo}`],
    ['Stage reached', r.stageName],
    ['Missions done', r.missionsDone.length ? r.missionsDone.map((m) => m.short).join('  ·  ') : 'none this run'],
  ];
  rows.forEach(([k, v], i) => {
    ctx.fillText(k, GAME_WIDTH / 2 - 240, 296 + i * 30);
    ctx.textAlign = 'right';
    ctx.fillText(v, GAME_WIDTH / 2 + 240, 296 + i * 30);
    ctx.textAlign = 'left';
  });
  const restartRect = drawButton(ctx, { x: GAME_WIDTH / 2 - 170, y: 500, w: 340, h: 70 }, '↻  RUN AGAIN  (R)', { hover: G.hoverRestart });
  ctx.fillStyle = PALETTE.walnut;
  ctx.font = '16px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('Press R or Space for an instant restart — no waiting around.', GAME_WIDTH / 2, 606);
  ctx.fillText('Escapes this save: ' + G.save.escapes + '  ·  Runs: ' + G.save.runs, GAME_WIDTH / 2, 634);
  return { restartRect };
}

export function drawPause(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(59,42,32,0.55)';
  ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
  ctx.textAlign = 'center';
  ctx.font = 'bold 64px Georgia, serif';
  ctx.lineWidth = 8; ctx.strokeStyle = PALETTE.walnut;
  ctx.strokeText('PAUSED', GAME_WIDTH / 2, 330);
  ctx.fillStyle = PALETTE.cream;
  ctx.fillText('PAUSED', GAME_WIDTH / 2, 330);
  ctx.font = '20px Georgia, serif';
  ctx.fillText('P to resume  ·  R to restart  ·  M to mute', GAME_WIDTH / 2, 380);
  ctx.restore();
}

// Small centre-screen toast ("CLOSE!", "HIDDEN!", stage hints).
export function drawToast(ctx, text, frac, color) {
  if (frac <= 0) return;
  ctx.save();
  ctx.globalAlpha = Math.min(1, frac * 2);
  ctx.textAlign = 'center';
  ctx.font = 'bold 40px Georgia, serif';
  ctx.lineWidth = 8; ctx.strokeStyle = PALETTE.walnut;
  ctx.strokeText(text, GAME_WIDTH / 2, 300);
  ctx.fillStyle = color || PALETTE.gold;
  ctx.fillText(text, GAME_WIDTH / 2, 300);
  ctx.restore();
}
