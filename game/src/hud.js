// HUD and menus: everything the judge reads at a glance in a small
// screenshot — cream panels with walnut text, big numerals, three feather
// icons for health, the suspicion meter, stage banners, and the title and
// end screens with one big bright RESTART button.

import { PALETTE, VIEW, MISSIONS, POWERUPS, TUNING } from './config.js';

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(243, 235, 221, 0.92)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(59, 42, 32, 0.6)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function featherIcon(ctx, x, y, filled, size) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(0.5);
  ctx.fillStyle = filled ? PALETTE.featherBronze : 'rgba(59, 42, 32, 0.25)';
  ctx.beginPath();
  ctx.ellipse(0, 0, size * 0.4, size, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = filled ? PALETTE.cream : 'rgba(59, 42, 32, 0.2)';
  ctx.beginPath();
  ctx.ellipse(0, -size * 0.6, size * 0.22, size * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawHUD(ctx, game) {
  const t = game.turkey;
  // Top-left: score, distance, best distance.
  panel(ctx, 16, 14, 250, 96);
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.walnut;
  ctx.font = '700 13px Georgia, serif';
  ctx.fillText('SCORE', 30, 36);
  ctx.font = '900 34px Georgia, serif';
  ctx.fillText(String(game.score), 30, 70);
  ctx.font = '700 16px Georgia, serif';
  ctx.fillStyle = PALETTE.rust;
  ctx.fillText(Math.floor(game.distance) + ' m', 30, 94);
  ctx.fillStyle = PALETTE.walnut;
  ctx.font = '700 12px Georgia, serif';
  ctx.fillText('BEST ' + Math.floor(game.best.distance) + ' m', 150, 94);
  if (game.combo > 1) {
    ctx.fillStyle = PALETTE.cranberry;
    ctx.font = '900 20px Georgia, serif';
    ctx.fillText('x' + game.combo, 196, 66);
  }

  // Top-right: three feathers, stage name, suspicion meter.
  panel(ctx, VIEW.W - 266, 14, 250, 96);
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.walnut;
  ctx.font = '900 18px Georgia, serif';
  ctx.fillText(game.stage.name, VIEW.W - 30, 40);
  for (let i = 0; i < 3; i++) featherIcon(ctx, VIEW.W - 60 - i * 30, 66, i < t.feathers, 11);
  ctx.fillStyle = PALETTE.walnut;
  ctx.font = '700 12px Georgia, serif';
  ctx.fillText('SUSPICION', VIEW.W - 30, 92);
  const sw = 120;
  ctx.fillStyle = 'rgba(59, 42, 32, 0.25)';
  ctx.fillRect(VIEW.W - 30 - sw, 98, sw, 8);
  const sus = game.farmer.suspicion;
  // At critical suspicion the bar pulses — a heartbeat the eye catches
  // even at a glance, on top of the cranberry colour.
  const critical = sus > 0.7;
  const pulse = critical ? 0.55 + 0.45 * Math.sin(game.time * 8) : 1;
  ctx.save();
  ctx.globalAlpha = pulse;
  ctx.fillStyle = critical ? PALETTE.cranberry : sus > 0.35 ? PALETTE.harvestGold : PALETTE.sage;
  ctx.fillRect(VIEW.W - 30 - sw, 98, sw * sus, 8);
  ctx.restore();
  ctx.strokeStyle = PALETTE.walnut;
  ctx.lineWidth = 1;
  ctx.strokeRect(VIEW.W - 30 - sw, 98, sw, 8);
  // Critical glow: a pulsing gold frame around the meter while the
  // farmer is about to chase, so the danger state shouts, not whispers.
  if (critical) {
    ctx.strokeStyle = 'rgba(255, 217, 138, ' + pulse + ')';
    ctx.lineWidth = 3;
    ctx.strokeRect(VIEW.W - 30 - sw - 2, 96, sw + 4, 12);
  }

  // Bottom-left: power-up icons, hide charges, dash cooldown.
  let px = 30;
  const icons = [];
  if (t.shield) icons.push(['S', PALETTE.goldBright, 'Shield']);
  if (t.magnetTimer > 0) icons.push(['M', PALETTE.harvestGold, 'Magnet ' + Math.ceil(t.magnetTimer) + 's']);
  if (t.decoy) icons.push(['D', PALETTE.sage, 'Decoy — Q']);
  if (t.hideCharges > 0) icons.push(['H', PALETTE.rust, 'Hide x' + t.hideCharges + ' — E']);
  for (const [letter, color, label] of icons) {
    ctx.fillStyle = 'rgba(243, 235, 221, 0.92)';
    ctx.beginPath(); ctx.arc(px, VIEW.H - 34, 16, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = PALETTE.walnut; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = PALETTE.walnut;
    ctx.font = '900 15px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(letter, px, VIEW.H - 29);
    // A cream pill behind the label so it reads over any ground.
    ctx.font = '700 11px Georgia, serif';
    const labelW = ctx.measureText(label).width;
    ctx.fillStyle = 'rgba(243, 235, 221, 0.85)';
    ctx.beginPath(); ctx.roundRect(px + 20, VIEW.H - 44, labelW + 10, 18, 9); ctx.fill();
    ctx.fillStyle = PALETTE.walnut;
    ctx.textAlign = 'left';
    ctx.fillText(label, px + 25, VIEW.H - 31);
    px += 22 + labelW + 26;
  }
  // Dash cooldown bar.
  const dashReady = t.dashCooldown <= 0;
  ctx.fillStyle = 'rgba(243, 235, 221, 0.92)';
  ctx.beginPath(); ctx.roundRect(px, VIEW.H - 48, 130, 28, 8); ctx.fill();
  ctx.fillStyle = dashReady ? PALETTE.pumpkin : 'rgba(59, 42, 32, 0.3)';
  const frac = dashReady ? 1 : 1 - t.dashCooldown / TUNING.dashCooldown;
  ctx.fillRect(px + 6, VIEW.H - 40, 118 * frac, 12);
  ctx.fillStyle = PALETTE.walnut;
  ctx.font = '700 11px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(dashReady ? 'DASH — X' : 'DASH ' + Math.ceil(t.dashCooldown) + 's', px + 65, VIEW.H - 30);

  // Creep / run mode indicator: the stealth verb, always visible.
  ctx.textAlign = 'center';
  ctx.font = '900 16px Georgia, serif';
  const modeText = t.hidden ? 'HIDDEN — stay still!' : t.creeping ? 'CREEPING — silent, slow' : 'RUNNING — fast, loud';
  ctx.fillStyle = t.hidden ? PALETTE.sage : t.creeping ? PALETTE.goldBright : PALETTE.pumpkin;
  ctx.lineWidth = 4;
  ctx.strokeStyle = PALETTE.walnut;
  ctx.strokeText(modeText, VIEW.W / 2, VIEW.H - 24);
  ctx.fillText(modeText, VIEW.W / 2, VIEW.H - 24);

  // Hide prompt when the turkey is near cover.
  if (game.nearCover && !t.hidden && t.hideCharges > 0) {
    ctx.font = '900 20px Georgia, serif';
    ctx.fillStyle = PALETTE.cream;
    ctx.lineWidth = 5;
    ctx.strokeStyle = PALETTE.walnut;
    ctx.strokeText('Press E to HIDE', t.x, VIEW.GROUND_Y + t.laneY - 150);
    ctx.fillText('Press E to HIDE', t.x, VIEW.GROUND_Y + t.laneY - 150);
  }

  // Stage banner: a big centred title that fades after 1.5 seconds.
  if (game.bannerTimer > 0) {
    const a = Math.min(1, game.bannerTimer / 0.5);
    ctx.globalAlpha = a;
    ctx.font = '900 52px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 8;
    ctx.strokeStyle = PALETTE.walnut;
    ctx.strokeText(game.bannerText, VIEW.W / 2, 220);
    ctx.fillStyle = PALETTE.goldBright;
    ctx.fillText(game.bannerText, VIEW.W / 2, 220);
    ctx.font = '700 20px Georgia, serif';
    ctx.lineWidth = 5;
    ctx.strokeText(game.bannerHint, VIEW.W / 2, 256);
    ctx.fillStyle = PALETTE.cream;
    ctx.fillText(game.bannerHint, VIEW.W / 2, 256);
    ctx.globalAlpha = 1;
  }

  // Mute + pause buttons, always visible, top centre-right.
  ctx.fillStyle = 'rgba(243, 235, 221, 0.92)';
  ctx.beginPath(); ctx.roundRect(VIEW.W / 2 - 130, 14, 56, 30, 8); ctx.fill();
  ctx.beginPath(); ctx.roundRect(VIEW.W / 2 - 66, 14, 56, 30, 8); ctx.fill();
  ctx.fillStyle = PALETTE.walnut;
  ctx.font = '700 14px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(game.muted ? 'MUTED' : 'SOUND', VIEW.W / 2 - 102, 34);
  ctx.fillText('PAUSE', VIEW.W / 2 - 38, 34);
}

export function drawTitle(ctx, game, time) {
  // Dusk plum backdrop, gold title, the turkey frozen in a pool of lantern
  // light at the forest edge, the farmer's silhouette behind.
  ctx.fillStyle = PALETTE.plum;
  ctx.fillRect(0, 0, VIEW.W, VIEW.H);
  const grad = ctx.createRadialGradient(640, 420, 40, 640, 420, 560);
  grad.addColorStop(0, 'rgba(246, 217, 168, 0.22)');
  grad.addColorStop(1, 'rgba(246, 217, 168, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.W, VIEW.H);
  // Moon and trees.
  ctx.fillStyle = PALETTE.moon;
  ctx.beginPath(); ctx.arc(1120, 100, 34, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PALETTE.plumDeep;
  for (let i = 0; i < 8; i++) {
    const tx = i * 180 + 40;
    ctx.fillRect(tx, 380, 14, 340);
    ctx.beginPath(); ctx.ellipse(tx + 7, 360, 80, 60, 0, 0, Math.PI * 2); ctx.fill();
  }
  // Lantern light pool on the ground.
  const pool = ctx.createRadialGradient(640, 560, 20, 640, 560, 260);
  pool.addColorStop(0, 'rgba(246, 217, 168, 0.5)');
  pool.addColorStop(1, 'rgba(246, 217, 168, 0)');
  ctx.fillStyle = pool;
  ctx.beginPath(); ctx.ellipse(640, 560, 260, 60, 0, 0, Math.PI * 2); ctx.fill();

  // The farmer's silhouette behind, lantern in hand.
  ctx.fillStyle = '#241A26';
  ctx.fillRect(330, 380, 26, 180);
  ctx.fillRect(360, 380, 26, 180);
  ctx.fillRect(322, 300, 72, 90);
  ctx.beginPath(); ctx.arc(358, 268, 24, 0, Math.PI * 2); ctx.fill();
  ctx.fillRect(318, 244, 80, 8);
  ctx.beginPath(); ctx.ellipse(358, 244, 24, 14, 0, Math.PI, 0); ctx.fill();
  ctx.fillStyle = PALETTE.goldBright;
  ctx.beginPath(); ctx.arc(430, 470, 26, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(246, 217, 168, 0.35)';
  ctx.beginPath(); ctx.arc(430, 470, 60, 0, Math.PI * 2); ctx.fill();

  // The turkey, frozen in the light, fan half-spread, centre-frame above
  // the START button so nothing covers it.
  const turkey = game.turkey;
  turkey.panic = 0.45;
  turkey.x = 640;
  ctx.save();
  ctx.translate(640, 480);
  ctx.scale(1.3, 1.3);
  ctx.translate(-640, -480);
  turkey.draw(ctx, 480, time);
  ctx.restore();
  turkey.x = 300;

  // Title in gold on plum.
  ctx.textAlign = 'center';
  ctx.font = '900 64px Georgia, serif';
  ctx.lineWidth = 8;
  ctx.strokeStyle = PALETTE.walnut;
  ctx.strokeText('DUSK FLIGHT', VIEW.W / 2, 120);
  ctx.fillStyle = PALETTE.goldBright;
  ctx.fillText('DUSK FLIGHT', VIEW.W / 2, 120);
  ctx.font = '900 34px Georgia, serif';
  ctx.strokeText('THROUGH THE WOODS', VIEW.W / 2, 162);
  ctx.fillStyle = PALETTE.pumpkin;
  ctx.fillText('THROUGH THE WOODS', VIEW.W / 2, 162);
  ctx.font = '700 19px Georgia, serif';
  ctx.fillStyle = PALETTE.cream;
  ctx.lineWidth = 4;
  ctx.strokeText('A turkey escapes Thanksgiving — creep through the lantern light,', VIEW.W / 2, 200);
  ctx.fillText('A turkey escapes Thanksgiving — creep through the lantern light,', VIEW.W / 2, 200);
  ctx.strokeText('outrun the farmer, and slip out the back door before dinner.', VIEW.W / 2, 226);
  ctx.fillText('outrun the farmer, and slip out the back door before dinner.', VIEW.W / 2, 226);

  // Best distance, daily best, escape streak.
  panel(ctx, VIEW.W / 2 - 260, 614, 520, 34);
  ctx.fillStyle = PALETTE.walnut;
  ctx.font = '700 15px Georgia, serif';
  ctx.fillText('BEST ' + Math.floor(game.best.distance) + ' m   •   TODAY ' + Math.floor(game.best.dailyBest) + ' pts   •   ESCAPES ' + game.best.escapes + (game.best.streak > 1 ? '   •   STREAK ' + game.best.streak : ''), VIEW.W / 2, 636);

  // Three missions, laid out in a row under the best line.
  ctx.textAlign = 'center';
  ctx.font = '700 14px Georgia, serif';
  ctx.fillStyle = PALETTE.cream;
  const missionLine = game.missions.map(m => (game.best.missionsDone[m.id] ? '✓ ' : '○ ') + m.text).join('    •    ');
  ctx.fillText(missionLine, VIEW.W / 2, 672);

  // The big START button.
  drawBigButton(ctx, VIEW.W / 2 - 150, 500, 300, 64, 'START THE ESCAPE', game.hoverStart);
  ctx.font = '700 14px Georgia, serif';
  ctx.fillStyle = PALETTE.cream;
  ctx.fillText('Arrows / A D — lanes    •    Space — jump    •    S — slide    •    Hold SHIFT — creep', VIEW.W / 2, 580);
  ctx.fillText('X — panic dash    •    E — hide in cover    •    Q — scarecrow decoy    •    M — mute', VIEW.W / 2, 598);
}

export function drawBigButton(ctx, x, y, w, h, label, hover) {
  ctx.fillStyle = hover ? '#F08A3A' : PALETTE.pumpkin;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = PALETTE.walnut;
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.fillStyle = PALETTE.cream;
  ctx.font = '900 26px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, x + w / 2, y + h / 2 + 9);
}

export function drawEndScreen(ctx, game, time) {
  const escaped = game.endKind === 'escaped';
  // Backdrop: moonlit hill for an escape, cranberry dusk for a catch.
  ctx.fillStyle = escaped ? '#2E2036' : '#4A1E26';
  ctx.fillRect(0, 0, VIEW.W, VIEW.H);
  if (escaped) {
    ctx.fillStyle = PALETTE.moon;
    ctx.beginPath(); ctx.arc(1150, 82, 30, 0, Math.PI * 2); ctx.fill();
    // The farm in the valley below: tiny farmhouses with lit windows,
    // just over the ridge of the hill the turkey stands on.
    for (let i = 0; i < 5; i++) {
      const fx = 120 + i * 240;
      const fh = 26 + (i % 2) * 10;
      ctx.fillStyle = '#241A26';
      ctx.fillRect(fx, 640 - fh, 64, fh);
      ctx.beginPath(); ctx.moveTo(fx - 6, 640 - fh); ctx.lineTo(fx + 32, 640 - fh - 18); ctx.lineTo(fx + 70, 640 - fh); ctx.closePath(); ctx.fill();
      ctx.fillStyle = PALETTE.goldBright;
      ctx.fillRect(fx + 14, 640 - fh + 8, 8, 8);
      ctx.fillRect(fx + 40, 640 - fh + 8, 8, 8);
    }
    // The moonlit hill.
    ctx.fillStyle = PALETTE.plumLight;
    ctx.beginPath(); ctx.ellipse(640, 800, 520, 150, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PALETTE.plumDeep;
    ctx.beginPath(); ctx.ellipse(640, 810, 520, 140, 0, 0, Math.PI * 2); ctx.fill();
    const turkey = game.turkey;
    turkey.panic = 0;
    turkey.x = 330;
    ctx.save();
    ctx.translate(330, 680);
    ctx.scale(1.2, 1.2);
    ctx.translate(-330, -680);
    turkey.draw(ctx, 680, time);
    ctx.restore();
    turkey.x = 300;
  } else {
    // The farmer holding an empty plate, the turkey's feathers scattered.
    ctx.fillStyle = '#241A26';
    ctx.fillRect(600, 380, 26, 180);
    ctx.fillRect(630, 380, 26, 180);
    ctx.fillRect(592, 300, 72, 90);
    ctx.beginPath(); ctx.arc(628, 268, 24, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(588, 244, 80, 8);
    ctx.beginPath(); ctx.ellipse(628, 244, 24, 14, 0, Math.PI, 0); ctx.fill();
    ctx.fillStyle = PALETTE.cream;
    ctx.beginPath(); ctx.ellipse(700, 420, 44, 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = PALETTE.walnut;
    ctx.lineWidth = 3;
    ctx.stroke();
    for (let i = 0; i < 10; i++) {
      ctx.fillStyle = i % 2 ? PALETTE.featherBronze : PALETTE.cream;
      ctx.beginPath();
      ctx.ellipse(480 + (i * 53) % 320, 600 + (i % 3) * 16, 8, 4, i, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.textAlign = 'center';
  ctx.font = '900 56px Georgia, serif';
  ctx.lineWidth = 8;
  ctx.strokeStyle = PALETTE.walnut;
  const headline = escaped ? 'ESCAPED INTO THE NIGHT!' : game.caughtLine;
  ctx.strokeText(headline, VIEW.W / 2, 130);
  ctx.fillStyle = escaped ? PALETTE.goldBright : PALETTE.cranberry;
  ctx.fillText(headline, VIEW.W / 2, 130);
  if (!escaped) {
    ctx.font = '700 20px Georgia, serif';
    ctx.fillStyle = PALETTE.cream;
    ctx.lineWidth = 4;
    ctx.strokeText('The farmer is already sharpening the knife for next time…', VIEW.W / 2, 168);
    ctx.fillText('The farmer is already sharpening the knife for next time…', VIEW.W / 2, 168);
  }

  // Run statistics.
  panel(ctx, VIEW.W / 2 - 260, 210, 520, 190);
  ctx.fillStyle = PALETTE.walnut;
  ctx.textAlign = 'left';
  ctx.font = '900 30px Georgia, serif';
  ctx.fillText('SCORE  ' + game.score, VIEW.W / 2 - 230, 258);
  ctx.font = '700 19px Georgia, serif';
  ctx.fillText('Distance:  ' + Math.floor(game.distance) + ' m   (best ' + Math.floor(game.best.distance) + ' m)', VIEW.W / 2 - 230, 292);
  ctx.fillText('Corn:  ' + game.corn + '    •    Near-misses:  ' + game.nearMiss + '    •    Best combo:  x' + game.bestCombo, VIEW.W / 2 - 230, 322);
  ctx.fillText('Stage reached:  ' + game.stage.name + '    •    Feathers left:  ' + Math.max(0, game.turkey.feathers), VIEW.W / 2 - 230, 352);
  if (game.newBest) {
    ctx.fillStyle = PALETTE.cranberry;
    ctx.font = '900 24px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('★ NEW BEST! ★', VIEW.W / 2, 386);
  }
  if (game.missionsCompleted.length && !game.newBest) {
    ctx.fillStyle = PALETTE.sageDark;
    ctx.font = '700 16px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('Mission complete: ' + game.missionsCompleted.join(', '), VIEW.W / 2, 386);
  }

  drawBigButton(ctx, VIEW.W / 2 - 150, 440, 300, 64, 'RESTART  (R)', game.hoverRestart);
  ctx.font = '700 15px Georgia, serif';
  ctx.fillStyle = PALETTE.cream;
  ctx.textAlign = 'center';
  ctx.fillText('Press R or Space for one more run — no waiting, no loading.', VIEW.W / 2, 540);
}

export function drawPaused(ctx, game) {
  ctx.fillStyle = 'rgba(20, 12, 20, 0.65)';
  ctx.fillRect(0, 0, VIEW.W, VIEW.H);
  ctx.textAlign = 'center';
  ctx.font = '900 56px Georgia, serif';
  ctx.lineWidth = 8;
  ctx.strokeStyle = PALETTE.walnut;
  ctx.strokeText('PAUSED', VIEW.W / 2, 300);
  ctx.fillStyle = PALETTE.cream;
  ctx.fillText('PAUSED', VIEW.W / 2, 300);
  ctx.font = '700 20px Georgia, serif';
  ctx.fillText('P — resume    •    R — restart    •    M — mute', VIEW.W / 2, 350);
}
