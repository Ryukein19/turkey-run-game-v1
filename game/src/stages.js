// Stages and scenery: one continuous escape from the farmyard at golden
// hour, through the barn at dusk and the forest at nightfall, into the
// warm lamplight of the kitchen. Each stage shifts the light, not the
// palette, and adds its own props and its own danger.

import { PALETTE, STAGES, stageAt, VIEW } from './config.js';

function skyGradient(ctx, stage) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.H);
  g.addColorStop(0, stage.sky[0]);
  g.addColorStop(0.55, stage.sky[1]);
  g.addColorStop(1, stage.sky[2]);
  return g;
}

// Deterministic scenery placement from a world x position: the same seed
// always draws the same tree, so the background never flickers.
function hash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

export function drawStageBackground(ctx, game, time) {
  const stage = game.stage;
  const worldX = game.worldX;
  ctx.fillStyle = skyGradient(ctx, stage);
  ctx.fillRect(0, 0, VIEW.W, VIEW.H);

  if (stage.id === 'farmyard') drawFarmyardSky(ctx, worldX, time);
  else if (stage.id === 'barn') drawBarnInterior(ctx, worldX, time);
  else if (stage.id === 'forest') drawForestSky(ctx, worldX, time);
  else drawKitchenWalls(ctx, worldX, time);

  // The ground: a dark band with a lighter track the turkey runs on.
  ctx.fillStyle = stage.ground;
  ctx.fillRect(0, VIEW.GROUND_Y - 150, VIEW.W, VIEW.H - VIEW.GROUND_Y + 150);
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.fillRect(0, VIEW.GROUND_Y - 150, VIEW.W, 6);
  // Lane guides: faint lines so the three rows read at a glance.
  ctx.strokeStyle = 'rgba(243, 235, 221, 0.10)';
  ctx.lineWidth = 2;
  for (const off of [-64, -128]) {
    ctx.beginPath();
    ctx.moveTo(0, VIEW.GROUND_Y + off + 2);
    ctx.lineTo(VIEW.W, VIEW.GROUND_Y + off + 2);
    ctx.stroke();
  }
}

function drawFarmyardSky(ctx, worldX, time) {
  // Low golden sun, a red barn on the horizon, drifting clouds.
  const sunX = 1050 - (worldX * 0.02) % 300;
  const glow = ctx.createRadialGradient(sunX, 150, 10, sunX, 150, 160);
  glow.addColorStop(0, 'rgba(255, 217, 138, 0.95)');
  glow.addColorStop(1, 'rgba(255, 217, 138, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(sunX, 150, 160, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#FFD98A';
  ctx.beginPath(); ctx.arc(sunX, 150, 42, 0, Math.PI * 2); ctx.fill();
  // The red barn in the distance.
  const barnX = 900 - (worldX * 0.12) % 1600;
  ctx.fillStyle = PALETTE.barnRed;
  ctx.fillRect(barnX, 300, 180, 150);
  ctx.fillStyle = '#7A2E2C';
  ctx.beginPath(); ctx.moveTo(barnX - 10, 300); ctx.lineTo(barnX + 90, 230); ctx.lineTo(barnX + 190, 300); ctx.closePath(); ctx.fill();
  ctx.fillStyle = PALETTE.cream;
  ctx.fillRect(barnX + 70, 360, 40, 90);
  // Clouds.
  ctx.fillStyle = 'rgba(243, 235, 221, 0.55)';
  for (let i = 0; i < 4; i++) {
    const cx = ((i * 420 - worldX * 0.05) % 1400 + 1400) % 1400 - 60;
    ctx.beginPath(); ctx.ellipse(cx, 90 + i * 26, 70, 16, 0, 0, Math.PI * 2); ctx.fill();
  }
  // A clothesline with a flapping shirt, by the porch.
  const lineX = 420 - (worldX * 0.12) % 1600;
  ctx.strokeStyle = '#3B2A20';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(lineX, 320); ctx.lineTo(lineX + 150, 320); ctx.stroke();
  ctx.fillStyle = PALETTE.cream;
  const flap = Math.sin(time * 3) * 6;
  ctx.beginPath();
  ctx.moveTo(lineX + 40, 320);
  ctx.lineTo(lineX + 40 + flap, 372);
  ctx.lineTo(lineX + 90 + flap, 372);
  ctx.lineTo(lineX + 90, 320);
  ctx.closePath(); ctx.fill();
}

function drawBarnInterior(ctx, worldX, time) {
  // Dark beams, and shafts of lantern light through the roof gaps.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillRect(0, 0, VIEW.W, 60);
  ctx.fillStyle = '#3A2A1C';
  for (let i = 0; i < 5; i++) {
    const bx = ((i * 320 - worldX * 0.3) % 1400 + 1400) % 1400 - 60;
    ctx.save();
    ctx.translate(bx, 0);
    ctx.rotate(0.5);
    ctx.fillRect(-14, -40, 28, 300);
    ctx.restore();
  }
  // Light shafts.
  for (let i = 0; i < 3; i++) {
    const sx = ((i * 460 + 120 - worldX * 0.3) % 1400 + 1400) % 1400 - 60;
    const grad = ctx.createLinearGradient(sx, 60, sx + 60, 460);
    grad.addColorStop(0, 'rgba(255, 217, 138, 0.20)');
    grad.addColorStop(1, 'rgba(255, 217, 138, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(sx, 60); ctx.lineTo(sx + 40, 60); ctx.lineTo(sx + 120, 460); ctx.lineTo(sx + 40, 460);
    ctx.closePath(); ctx.fill();
  }
  // Dust motes in the shafts.
  ctx.fillStyle = 'rgba(246, 217, 168, 0.5)';
  for (let i = 0; i < 24; i++) {
    const mx = ((i * 97 - worldX * 0.3) % 1280 + 1280) % 1280;
    const my = 80 + ((i * 61 + time * 12) % 360);
    ctx.fillRect(mx, my, 2, 2);
  }
}

function drawForestSky(ctx, worldX, time) {
  // Moon, a canopy of orange and red, and fireflies that mark the corn
  // lines — the prettiest stage, and the one that should make the best
  // screenshot.
  const mx = 1080, my = 110;
  const glow = ctx.createRadialGradient(mx, my, 8, mx, my, 130);
  glow.addColorStop(0, 'rgba(242, 233, 216, 0.9)');
  glow.addColorStop(1, 'rgba(242, 233, 216, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(mx, my, 130, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PALETTE.moon;
  ctx.beginPath(); ctx.arc(mx, my, 34, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(74, 47, 69, 0.5)';
  ctx.beginPath(); ctx.arc(mx - 12, my - 6, 8, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(mx + 8, my + 10, 5, 0, Math.PI * 2); ctx.fill();
  // Canopy trees: dark trunks, orange-red crowns.
  for (let i = 0; i < 7; i++) {
    const tx = ((i * 260 - worldX * 0.25) % 1500 + 1500) % 1500 - 80;
    const th = 150 + hash(i) * 80;
    ctx.fillStyle = '#2A1E1A';
    ctx.fillRect(tx - 8, 450 - th, 16, th);
    ctx.fillStyle = i % 2 ? '#A83E3B' : PALETTE.pumpkin;
    ctx.beginPath(); ctx.ellipse(tx, 430 - th, 70, 44, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#C96F32';
    ctx.beginPath(); ctx.ellipse(tx - 30, 450 - th, 40, 26, 0, 0, Math.PI * 2); ctx.fill();
  }
  // Falling leaves.
  ctx.fillStyle = 'rgba(232, 119, 34, 0.7)';
  for (let i = 0; i < 16; i++) {
    const lx = ((i * 173 - worldX * 0.4 + time * 20) % 1300 + 1300) % 1300 - 10;
    const ly = 60 + ((i * 89 + time * 35) % 380);
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(time * 2 + i);
    ctx.fillRect(-3, -2, 6, 4);
    ctx.restore();
  }
  // Fireflies.
  for (let i = 0; i < 14; i++) {
    const fx = ((i * 211 - worldX * 0.35) % 1280 + 1280) % 1280;
    const fy = 380 + Math.sin(time * 1.5 + i * 2) * 40 + (i % 5) * 18;
    const a = 0.35 + Math.sin(time * 3 + i) * 0.3;
    ctx.fillStyle = 'rgba(255, 217, 138, ' + Math.max(0.05, a) + ')';
    ctx.beginPath(); ctx.arc(fx, fy, 3, 0, Math.PI * 2); ctx.fill();
  }
}

function drawKitchenWalls(ctx, worldX, time) {
  // Warm lamplight, checkered floor, hanging pots, a window with evening
  // light, and the oven glowing orange at the far end.
  ctx.fillStyle = '#6B3A2E';
  ctx.fillRect(0, 0, VIEW.W, 240);
  ctx.fillStyle = '#5A2E24';
  ctx.fillRect(0, 240, VIEW.W, 8);
  // Checkered floor band.
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = i % 2 ? '#8A5A3A' : '#F3EBDD';
    ctx.fillRect(i * 80 - (worldX % 80), 448, 80, 4);
  }
  // Window with evening light.
  ctx.fillStyle = '#2E2036';
  ctx.fillRect(180, 60, 130, 110);
  ctx.fillStyle = '#E8A56B';
  ctx.fillRect(190, 70, 110, 90);
  ctx.strokeStyle = '#3B2A20';
  ctx.lineWidth = 4;
  ctx.strokeRect(180, 60, 130, 110);
  ctx.beginPath(); ctx.moveTo(245, 60); ctx.lineTo(245, 170); ctx.moveTo(180, 115); ctx.lineTo(310, 115); ctx.stroke();
  // Hanging pots and pans.
  ctx.strokeStyle = '#2E2118';
  ctx.lineWidth = 3;
  for (let i = 0; i < 4; i++) {
    const px = 520 + i * 130;
    ctx.beginPath(); ctx.moveTo(px, 20); ctx.lineTo(px, 60); ctx.stroke();
    ctx.fillStyle = '#4A4A52';
    ctx.beginPath(); ctx.arc(px, 78, 24, 0, Math.PI * 2); ctx.fill();
    ctx.stroke();
  }
  // The oven, glowing orange — the second lantern of the kitchen. The
  // glow breathes, so the oven feels alive even before it opens.
  const ox = 1120, oy = 330;
  const breathe = 0.42 + Math.sin(time * 2.2) * 0.08;
  const glow = ctx.createRadialGradient(ox, oy, 10, ox, oy, 130);
  glow.addColorStop(0, 'rgba(232, 119, 34, ' + breathe + ')');
  glow.addColorStop(1, 'rgba(232, 119, 34, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(ox, oy, 130, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3B2A20';
  ctx.fillRect(ox - 70, oy - 80, 140, 170);
  ctx.fillStyle = '#E87722';
  ctx.fillRect(ox - 50, oy - 40, 100, 70);
  ctx.fillStyle = '#FFD98A';
  ctx.fillRect(ox - 40, oy - 30, 80, 50);
  ctx.strokeStyle = '#241A12';
  ctx.lineWidth = 3;
  ctx.strokeRect(ox - 50, oy - 40, 100, 70);
}

// Foreground props that scroll with the world: fences, hay, trees, the
// farmhouse at the end. Kept sparse so the track stays readable.
export function drawForegroundProps(ctx, game) {
  const worldX = game.worldX;
  const stage = game.stage;
  if (stage.id === 'farmyard') {
    for (let i = 0; i < 8; i++) {
      const px = ((i * 340 - worldX) % 2700 + 2700) % 2700 - 100;
      if (px < -120 || px > 1400) continue;
      ctx.fillStyle = '#E8DCC8';
      ctx.fillRect(px, 430, 8, 40);
      ctx.fillRect(px + 40, 430, 8, 40);
      ctx.fillRect(px - 6, 436, 60, 6);
      ctx.fillRect(px - 6, 452, 60, 6);
    }
  } else if (stage.id === 'forest') {
    for (let i = 0; i < 6; i++) {
      const px = ((i * 420 - worldX) % 2500 + 2500) % 2500 - 100;
      if (px < -120 || px > 1400) continue;
      ctx.fillStyle = '#5F7050';
      ctx.beginPath(); ctx.ellipse(px, 500, 40, 14, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = PALETTE.cranberry;
      ctx.beginPath(); ctx.arc(px - 14, 488, 4, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(px + 10, 492, 4, 0, Math.PI * 2); ctx.fill();
    }
  }
}

// The kitchen's back door, with the farmer blocking it and the cat flap
// glowing in the low lane — the final corner of the run.
export function drawBackDoor(ctx, game, doorX) {
  const gy = VIEW.GROUND_Y;
  ctx.fillStyle = '#5A3A28';
  ctx.fillRect(doorX - 10, gy - 260, 130, 260);
  ctx.fillStyle = '#F3EBDD';
  ctx.fillRect(doorX + 10, gy - 230, 90, 230);
  ctx.strokeStyle = PALETTE.walnut;
  ctx.lineWidth = 4;
  ctx.strokeRect(doorX + 10, gy - 230, 90, 230);
  // The cat flap, low lane, glowing gold: the way out.
  const pulse = 0.6 + Math.sin(game.time * 5) * 0.3;
  ctx.fillStyle = 'rgba(246, 217, 168, ' + pulse + ')';
  ctx.fillRect(doorX + 30, gy - 46, 50, 46);
  ctx.strokeStyle = PALETTE.walnut;
  ctx.strokeRect(doorX + 30, gy - 46, 50, 46);
  ctx.fillStyle = PALETTE.walnut;
  ctx.font = '900 13px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('CAT FLAP', doorX + 55, gy - 52);
  // A roast-shaped empty space on the carving board — the joke is that the
  // space is empty because the turkey is running.
  ctx.fillStyle = '#8A6A42';
  ctx.fillRect(doorX - 190, gy - 120, 120, 14);
  ctx.fillStyle = 'rgba(243, 235, 221, 0.5)';
  ctx.beginPath(); ctx.ellipse(doorX - 130, gy - 128, 34, 10, 0, 0, Math.PI * 2); ctx.fill();
}
