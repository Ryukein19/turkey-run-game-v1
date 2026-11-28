// enemies.js — the farmer's helpers: the barn dog, the forest fox and the
// forest hawk. Each one telegraphs before it strikes (bark, rustle, shadow),
// each has exactly one fair dodge, and each is drawn as its own character.
// The dog is a grab (caught on contact); the fox nip and the hawk dive cost
// a feather. They never spawn in the first 15 seconds of a run.
import { ROWS, PALETTE } from './config.js';

export class EnemyManager {
  constructor() { this.list = []; }

  reset() { this.list = []; }

  spawnDog(x, row) {
    this.list.push({ kind: 'dog', x, row, state: 'warn', t: 0.55, vx: 0, yOff: 0, vy: 0, phase: Math.random() * 6 });
  }

  spawnFox(x, row) {
    this.list.push({ kind: 'fox', x, row, state: 'stalk', t: 0.9, vx: 0, yOff: 0, vy: 0, phase: Math.random() * 6 });
  }

  spawnHawk(x, row) {
    // The hawk circles overhead; its moving ground shadow is the warning.
    this.list.push({ kind: 'hawk', x, row, state: 'shadow', t: 1.0, vx: 0, yOff: -260, vy: 0, phase: Math.random() * 6, diveX: x });
  }

  update(dt, speed, G) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const e = this.list[i];
      e.phase += dt * 10;
      const scroll = speed * dt;
      if (e.kind === 'dog') {
        if (e.state === 'warn') {
          e.t -= dt; e.x -= scroll * 0.25;
          if (e.t <= 0) { e.state = 'charge'; if (G.audio) G.audio.bark(); }
        } else if (e.state === 'charge') {
          e.x -= (speed + 260) * dt; // faster than the turkey, straight line
        }
      } else if (e.kind === 'fox') {
        if (e.state === 'stalk') {
          e.t -= dt; e.x -= scroll;
          if (e.t <= 0) { e.state = 'pounce'; e.vy = -560; e.vx = -380; if (G.audio) G.audio.foxRustle(); }
        } else if (e.state === 'pounce') {
          e.vy += 1500 * dt;
          e.yOff += e.vy * dt;
          e.x += e.vx * dt;
          if (e.yOff >= 0) { e.yOff = 0; e.state = 'recover'; e.t = 0.8; }
        } else {
          e.t -= dt; e.x -= scroll;
          if (e.t <= 0) this.list.splice(i, 1);
        }
      } else if (e.kind === 'hawk') {
        if (e.state === 'shadow') {
          e.t -= dt; e.x -= scroll * 0.6;
          // The shadow eases toward the turkey's position with a lag: keep moving.
          e.x += (G.turkey.x + 140 - e.x) * Math.min(1, dt * 0.9);
          e.diveX = e.x; // the shadow tracks the turkey's row position with a lag
          if (e.t <= 0) { e.state = 'dive'; if (G.audio) G.audio.hawkCry(); }
        } else if (e.state === 'dive') {
          e.yOff += 900 * dt; // dives at where the turkey WAS
          e.x -= scroll * 0.4;
          if (e.yOff >= -30) { e.state = 'recover'; e.t = 0.5; e.yOff = -30; }
        } else {
          e.t -= dt; e.yOff -= 500 * dt; e.x -= scroll;
          if (e.t <= 0) this.list.splice(i, 1);
        }
      }
      if (e.x < -180) this.list.splice(i, 1);
    }
  }

  // Returns 'caught' | 'feather' | null for the turkey this frame.
  checkHits(turkey) {
    if (turkey.invulnerable || turkey.hidden) return null;
    for (const e of this.list) {
      const feetY = ROWS[e.row] + (e.yOff || 0);
      const sameRow = e.row === turkey.row;
      const dx = Math.abs(e.x - turkey.x);
      if (e.kind === 'dog' && e.state === 'charge' && sameRow && dx < 62 && Math.abs(feetY - turkey.feetY) < 70) return 'caught';
      if (e.kind === 'fox' && e.state === 'pounce' && sameRow && dx < 58 && turkey.yOff > -50) return 'feather';
      if (e.kind === 'hawk' && e.state === 'dive' && sameRow && dx < 70 && turkey.yOff > -60) return 'feather';
    }
    return null;
  }
}

// ---- enemy drawing (appended) ----
import { PALETTE as _PE } from './config.js';

// Draw one enemy. Dog: brown, ears flopping, tongue out in a charge.
// Fox: russet, white chest, tail sweeping. Hawk: broad wings circling above.
export function drawEnemy(ctx, e) {
  const feetY = ROWS[e.row] + (e.yOff || 0);
  ctx.save();
  ctx.translate(e.x, feetY);
  ctx.lineWidth = 3;
  ctx.strokeStyle = _PE.walnut;
  ctx.lineJoin = 'round';
  if (e.kind === 'dog') {
    const run = Math.sin(e.phase) * 8;
    const warn = e.state === 'warn';
    ctx.fillStyle = '#8A5A2E';
    ctx.beginPath(); ctx.ellipse(0, -26, 34, 18, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#8A5A2E'; ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-22, -14); ctx.lineTo(-28 + run * 0.5, 0);
    ctx.moveTo(-8, -12); ctx.lineTo(-12 - run * 0.5, 0);
    ctx.moveTo(10, -12); ctx.lineTo(14 + run * 0.5, 0);
    ctx.moveTo(22, -14); ctx.lineTo(28 - run * 0.5, 0);
    ctx.stroke();
    ctx.strokeStyle = _PE.walnut; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(30, -30); ctx.quadraticCurveTo(44, -26, 38, -12); ctx.stroke();
    ctx.fillStyle = '#8A5A2E';
    ctx.beginPath(); ctx.arc(34, -34, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#5E3A1E';
    ctx.beginPath(); ctx.ellipse(26, -42, 5, 9, -0.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(40, -42, 5, 9, 0.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#E8B88A';
    ctx.beginPath(); ctx.arc(46, -30, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = _PE.walnut;
    ctx.beginPath(); ctx.arc(38, -38, 2.5, 0, Math.PI * 2); ctx.fill();
    if (!warn) { // tongue out while charging
      ctx.fillStyle = '#E87A8A';
      ctx.fillRect(44, -26, 10, 8);
    }
    if (warn) {
      ctx.font = 'bold 30px Georgia, serif'; ctx.textAlign = 'center';
      ctx.lineWidth = 5; ctx.strokeStyle = '#fff';
      ctx.strokeText('!', 34, -64);
      ctx.fillStyle = '#C1272D'; ctx.fillText('!', 34, -64);
    }
  } else if (e.kind === 'fox') {
    const crouch = e.state === 'stalk' ? 0.75 : 1;
    ctx.scale(1, crouch);
    ctx.fillStyle = '#C96F32';
    ctx.beginPath(); ctx.ellipse(0, -22, 32, 15, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#F3EBDD';
    ctx.beginPath(); ctx.ellipse(18, -16, 12, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#C96F32';
    ctx.beginPath(); ctx.moveTo(-28, -28); ctx.quadraticCurveTo(-52, -34, -50, -8); ctx.quadraticCurveTo(-40, -14, -28, -14); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#F3EBDD';
    ctx.beginPath(); ctx.ellipse(-48, -12, 6, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(32, -30, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(24, -40); ctx.lineTo(27, -50); ctx.lineTo(32, -40); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(34, -40); ctx.lineTo(38, -50); ctx.lineTo(42, -39); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#F3EBDD';
    ctx.beginPath(); ctx.moveTo(40, -30); ctx.lineTo(48, -26); ctx.lineTo(40, -22); ctx.closePath(); ctx.fill();
    ctx.fillStyle = _PE.walnut;
    ctx.beginPath(); ctx.arc(36, -33, 2.5, 0, Math.PI * 2); ctx.fill();
    if (e.state === 'stalk') {
      ctx.font = 'bold 26px Georgia, serif'; ctx.textAlign = 'center';
      ctx.fillStyle = '#C1272D';
      ctx.fillText('…', 30, -62);
    }
  } else if (e.kind === 'hawk') {
    if (e.state === 'shadow') {
      // The ground shadow is the warning: a moving dark ellipse.
      ctx.fillStyle = 'rgba(59,42,32,0.4)';
      ctx.beginPath(); ctx.ellipse(0, 4, 34, 8, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(59,42,32,0.25)';
      ctx.beginPath(); ctx.ellipse(-26, 2, 16, 5, -0.4, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(26, 2, 16, 5, 0.4, 0, Math.PI * 2); ctx.fill();
    }
    // The hawk itself, high above, wings spread.
    const hy = e.yOff;
    const flap = Math.sin(e.phase * 0.7) * 0.25;
    ctx.save();
    ctx.translate(0, hy);
    ctx.fillStyle = '#5E4A3A';
    ctx.save(); ctx.rotate(-0.5 - flap);
    ctx.beginPath(); ctx.ellipse(-22, -6, 26, 7, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.restore();
    ctx.save(); ctx.rotate(0.5 + flap);
    ctx.beginPath(); ctx.ellipse(22, -6, 26, 7, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.restore();
    ctx.beginPath(); ctx.ellipse(0, 0, 12, 7, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(11, -3, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#DA9100';
    ctx.beginPath(); ctx.moveTo(15, -4); ctx.lineTo(22, -2); ctx.lineTo(15, 0); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}
