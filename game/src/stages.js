// stages.js — scenery and stage dressing: the farmyard, barn, woods and
// kitchen as flat storybook backdrops that scroll at different depths, plus
// the stage banners. Each stage shifts the light, never the core palette, so
// the turkey stays the warmest, highest-contrast object on screen.
import { STAGES, PALETTE, GAME_WIDTH, GAME_HEIGHT, ROWS } from './config.js';

// A tiny deterministic hash so scenery placement is stable per scroll position.
function hash(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

export function drawScenery(ctx, stage, scroll, now, G) {
  // Sky gradient.
  const grad = ctx.createLinearGradient(0, 0, 0, 460);
  grad.addColorStop(0, stage.sky);
  grad.addColorStop(1, stage.skyLow);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, GAME_WIDTH, 470);

  if (stage.id === 'farmyard') drawFarmyard(ctx, scroll, now);
  else if (stage.id === 'barn') drawBarn(ctx, scroll, now);
  else if (stage.id === 'forest') drawForest(ctx, scroll, now);
  else drawKitchen(ctx, scroll, now);

  // Ground: three running rows as soft dirt bands with a dark base.
  ctx.fillStyle = stage.ground;
  ctx.fillRect(0, 420, GAME_WIDTH, 300);
  ctx.fillStyle = stage.groundDark;
  ctx.fillRect(0, 420, GAME_WIDTH, 10);
  ctx.strokeStyle = 'rgba(59,42,32,0.35)';
  ctx.lineWidth = 2;
  for (const y of ROWS) {
    ctx.beginPath(); ctx.moveTo(0, y + 8); ctx.lineTo(GAME_WIDTH, y + 8); ctx.stroke();
  }
  // Ground texture: pebbles and tufts scrolling with the world.
  ctx.fillStyle = 'rgba(59,42,32,0.25)';
  for (let i = 0; i < 40; i++) {
    const wx = ((i * 173 - scroll) % 1320 + 1320) % 1320 - 20;
    const wy = 440 + hash(i) * 260;
    ctx.beginPath(); ctx.ellipse(wx, wy, 5 + hash(i * 3) * 6, 3, 0, 0, Math.PI * 2); ctx.fill();
  }
  if (stage.id === 'kitchen') drawKitchenFloor(ctx, scroll);
}

function drawFarmyard(ctx, scroll, now) {
  // Sun with a warm glow, clouds, red barn in the distance, pumpkins by the porch, clothesline.
  ctx.fillStyle = 'rgba(246,217,168,0.5)';
  ctx.beginPath(); ctx.arc(1080, 90, 64, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#F6D9A8';
  ctx.beginPath(); ctx.arc(1080, 90, 44, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(243,235,221,0.9)';
  for (const cx of [180, 520, 880]) {
    const x = ((cx - scroll * 0.15) % 1400 + 1400) % 1400 - 60;
    ctx.beginPath(); ctx.ellipse(x, 90, 70, 22, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x + 40, 100, 50, 18, 0, 0, Math.PI * 2); ctx.fill();
  }
  // Barn, far layer.
  const bx = 760 - (scroll * 0.3 % 1600);
  ctx.fillStyle = PALETTE.barnRed;
  ctx.fillRect(bx, 220, 220, 200);
  ctx.beginPath(); ctx.moveTo(bx - 14, 224); ctx.lineTo(bx + 110, 150); ctx.lineTo(bx + 234, 224); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#F3EBDD';
  ctx.fillRect(bx + 80, 300, 60, 120);
  ctx.strokeStyle = PALETTE.walnut; ctx.lineWidth = 3;
  ctx.strokeRect(bx + 80, 300, 60, 120);
  ctx.beginPath(); ctx.moveTo(bx + 80, 300); ctx.lineTo(bx + 140, 420); ctx.moveTo(bx + 140, 300); ctx.lineTo(bx + 80, 420); ctx.stroke();
  // White picket fence along the horizon.
  ctx.fillStyle = '#F3EBDD';
  for (let x = -((scroll * 0.6) % 46); x < GAME_WIDTH; x += 46) {
    ctx.fillRect(x, 380, 12, 42);
    ctx.beginPath(); ctx.moveTo(x, 380); ctx.lineTo(x + 6, 372); ctx.lineTo(x + 12, 380); ctx.closePath(); ctx.fill();
  }
  ctx.fillRect(0, 396, GAME_WIDTH, 6);
  // Pumpkins by the porch.
  for (const px of [120, 1180]) {
    ctx.fillStyle = '#E87722';
    ctx.beginPath(); ctx.ellipse(px, 408, 20, 15, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = PALETTE.walnut; ctx.lineWidth = 2; ctx.stroke();
  }
  // Clothesline with a flapping shirt.
  const cx = 420 - (scroll * 0.5 % 1400);
  ctx.strokeStyle = PALETTE.walnut; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(cx, 300); ctx.lineTo(cx + 180, 300); ctx.stroke();
  const flap = Math.sin(now / 300) * 6;
  ctx.fillStyle = '#A8C8D8';
  ctx.beginPath(); ctx.moveTo(cx + 60, 300); ctx.lineTo(cx + 100, 300); ctx.lineTo(cx + 96, 336 + flap); ctx.lineTo(cx + 64, 336 - flap); ctx.closePath(); ctx.fill();
}

function drawBarn(ctx, scroll, now) {
  // Darker, dustier: beams of light through roof gaps, hanging lantern, crates.
  ctx.fillStyle = 'rgba(246,217,168,0.13)';
  for (const bx of [200, 560, 940]) {
    const x = ((bx - scroll * 0.2) % 1400 + 1400) % 1400 - 60;
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + 90, 0); ctx.lineTo(x + 190, 420); ctx.lineTo(x + 60, 420); ctx.closePath(); ctx.fill();
  }
  // Wooden posts and beams.
  ctx.fillStyle = '#4A2E1A';
  for (const px of [140, 640, 1140]) {
    const x = ((px - scroll * 0.45) % 1400 + 1400) % 1400 - 60;
    ctx.fillRect(x, 60, 26, 360);
  }
  ctx.fillRect(0, 60, GAME_WIDTH, 18);
  // Hanging lantern, swaying gently; its glow breathes with the flame.
  const lx = 860 - (scroll * 0.35 % 1400);
  const sway = Math.sin(now / 900) * 8;
  ctx.strokeStyle = '#3B2A20'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(lx, 78); ctx.lineTo(lx + sway, 130); ctx.stroke();
  ctx.fillStyle = '#F6D9A8';
  ctx.beginPath(); ctx.arc(lx + sway, 142, 14, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(246,217,168,0.25)';
  ctx.beginPath(); ctx.arc(lx + sway, 142, 34 + Math.sin(now / 500) * 5, 0, Math.PI * 2); ctx.fill();
  // Hayloft ladder and stacked crates at the back, sitting on the ground.
  ctx.strokeStyle = '#6B4A2E'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(180, 180); ctx.lineTo(180, 420); ctx.moveTo(210, 180); ctx.lineTo(210, 420); ctx.stroke();
  ctx.fillStyle = '#A87B45';
  ctx.fillRect(1060, 360, 60, 60); ctx.fillRect(1120, 380, 60, 40);
}

function drawForest(ctx, scroll, now) {
  // Dusk light through orange and red canopy, falling leaves, a stream.
  ctx.fillStyle = 'rgba(74,47,69,0.55)';
  ctx.fillRect(0, 0, GAME_WIDTH, 200);
  // Canopy blobs along the top.
  const cols = ['#C96F32', '#A83E3B', '#DA9100', '#8A5A2E'];
  for (let i = 0; i < 9; i++) {
    const x = ((i * 173 - scroll * 0.25) % 1500 + 1500) % 1500 - 100;
    ctx.fillStyle = cols[i % cols.length];
    ctx.beginPath(); ctx.arc(x, 60 + hash(i) * 60, 70 + hash(i * 7) * 40, 0, Math.PI * 2); ctx.fill();
  }
  // Tree trunks.
  ctx.fillStyle = '#3B2A20';
  for (let i = 0; i < 6; i++) {
    const x = ((i * 251 - scroll * 0.5) % 1500 + 1500) % 1500 - 100;
    ctx.fillRect(x, 150, 22, 270);
  }
  // A stream with stepping stones at the back.
  ctx.fillStyle = '#7A9AB0';
  ctx.fillRect(0, 396, GAME_WIDTH, 24);
  ctx.fillStyle = '#8A8A7A';
  for (let i = 0; i < 5; i++) {
    const x = ((i * 271 - scroll * 0.6) % 1400 + 1400) % 1400 - 40;
    ctx.beginPath(); ctx.ellipse(x, 408, 18, 7, 0, 0, Math.PI * 2); ctx.fill();
  }
}

function drawKitchen(ctx, scroll, now) {
  // Warm lamplight, checkered cloth on the table, hanging pots and pans.
  ctx.fillStyle = '#8A5A3A';
  ctx.fillRect(0, 0, GAME_WIDTH, 420);
  // Window with evening light.
  ctx.fillStyle = '#F6D9A8';
  ctx.fillRect(120, 90, 150, 150);
  ctx.strokeStyle = PALETTE.walnut; ctx.lineWidth = 4;
  ctx.strokeRect(120, 90, 150, 150);
  ctx.beginPath(); ctx.moveTo(195, 90); ctx.lineTo(195, 240); ctx.moveTo(120, 165); ctx.lineTo(270, 165); ctx.stroke();
  ctx.fillStyle = '#E87722';
  ctx.beginPath(); ctx.arc(230, 210, 22, 0, Math.PI * 2); ctx.fill();
  // Hanging pots and pans.
  for (const px of [520, 640, 760, 880]) {
    ctx.strokeStyle = '#3B2A20'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(px, 60); ctx.lineTo(px, 110); ctx.stroke();
    ctx.fillStyle = '#5E5E5E';
    ctx.beginPath(); ctx.arc(px, 130, 24, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  // The table with the checkered cloth — and the roast-shaped empty space.
  ctx.fillStyle = '#F3EBDD';
  ctx.fillRect(980, 300, 260, 120);
  ctx.fillStyle = '#A83E3B';
  for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) if ((r + c) % 2 === 0) ctx.fillRect(980 + c * 65, 300 + r * 30, 65, 30);
  ctx.strokeStyle = PALETTE.walnut; ctx.lineWidth = 3;
  ctx.strokeRect(980, 300, 260, 120);
  // Carving board with the empty roast-shaped space: the joke is the turkey ran.
  ctx.fillStyle = '#C9A86A';
  ctx.fillRect(1030, 330, 120, 60);
  ctx.strokeStyle = '#8A6A4A'; ctx.strokeRect(1030, 330, 120, 60);
  ctx.strokeStyle = '#7B1E2B'; ctx.lineWidth = 2;
  ctx.setLineDash([5, 4]);
  ctx.beginPath(); ctx.ellipse(1090, 360, 34, 16, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  // The oven, glowing, at the back left.
  ctx.fillStyle = '#3B2A20';
  ctx.fillRect(330, 240, 130, 180);
  ctx.fillStyle = '#FF7A1A';
  ctx.fillRect(350, 280, 90, 60);
  ctx.fillStyle = '#FFB347';
  ctx.fillRect(360, 290, 70, 40);
}

function drawKitchenFloor(ctx, scroll) {
  // Checkered kitchen tiles on the ground bands.
  ctx.fillStyle = 'rgba(243,235,221,0.35)';
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 10; c++) {
      if ((r + c) % 2 === 0) ctx.fillRect(c * 128 + (r % 2) * 64 - (scroll % 128), 430 + r * 96, 128, 96);
    }
  }
}

// Stage banner: big centred title that fades after ~1.5 s.
export function drawStageBanner(ctx, banner, sub, frac) {
  if (frac <= 0) return;
  const a = frac > 0.8 ? (1 - frac) / 0.2 : 1;
  ctx.save();
  ctx.globalAlpha = a;
  ctx.textAlign = 'center';
  ctx.font = 'bold 64px Georgia, serif';
  ctx.lineWidth = 10; ctx.strokeStyle = '#3B2A20';
  ctx.strokeText(banner, GAME_WIDTH / 2, 190);
  ctx.fillStyle = '#E87722';
  ctx.fillText(banner, GAME_WIDTH / 2, 190);
  ctx.font = 'bold 26px Georgia, serif';
  ctx.lineWidth = 6;
  ctx.strokeText(sub, GAME_WIDTH / 2, 232);
  ctx.fillStyle = '#F3EBDD';
  ctx.fillText(sub, GAME_WIDTH / 2, 232);
  ctx.restore();
}
