// input.js — keyboard + mouse input with the two forgiveness rules the genre
// depends on: jump buffering (a jump pressed just before landing still fires)
// and a coyote window (a jump pressed just after leaving the ground still fires).
// The game polls `pressed('jump')` once per frame; this class owns the edges.
export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.edge = new Set(); // keys pressed since the last poll
    this.jumpBufferUntil = 0;
    this.mouse = { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 };
    this._onKeyDown = (e) => this._key(e, true);
    this._onKeyUp = (e) => this._key(e, false);
    this._onMouse = (e) => this._mouse(e);
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    canvas.addEventListener('mousedown', this._onMouse);
    canvas.addEventListener('mousemove', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
      this.mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
    });
  }

  _key(e, down) {
    const gameKeys = ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyE', 'KeyQ', 'KeyR', 'KeyP', 'KeyM', 'ShiftLeft', 'ShiftRight', 'Enter', 'Escape'];
    if (gameKeys.includes(e.code)) e.preventDefault();
    if (down) {
      if (!this.keys.has(e.code)) this.edge.add(e.code);
      this.keys.add(e.code);
      if (e.code === 'Space' || e.code === 'KeyW' || e.code === 'ArrowUp') {
        this.jumpBufferUntil = performance.now() + 140; // 140 ms jump buffer
      }
    } else {
      this.keys.delete(e.code);
    }
  }

  _mouse(e) {
    const r = this.canvas.getBoundingClientRect();
    this.mouse.clickX = (e.clientX - r.left) * (this.canvas.width / r.width);
    this.mouse.clickY = (e.clientY - r.top) * (this.canvas.height / r.height);
    this.mouse.clicked = true;
  }

  // True once, on the frame the key went down. Call once per frame per action.
  pressed(...codes) {
    for (const c of codes) if (this.edge.has(c)) { this.edge.delete(c); return true; }
    return false;
  }

  held(...codes) {
    return codes.some((c) => this.keys.has(c));
  }

  jumpBuffered() {
    return performance.now() <= this.jumpBufferUntil;
  }

  consumeJumpBuffer() {
    this.jumpBufferUntil = 0;
  }

  click() {
    if (!this.mouse.clicked) return null;
    this.mouse.clicked = false;
    return { x: this.mouse.clickX, y: this.mouse.clickY };
  }

  // True when the last click landed inside a UI rect ({x, y, w, h}).
  clickedIn(rect) {
    if (!rect || !this.mouse.clicked) return false;
    const c = this.click();
    return c && c.x >= rect.x && c.x <= rect.x + rect.w && c.y >= rect.y && c.y <= rect.y + rect.h;
  }

  // Clear stale edges at the end of each frame so a press is never read twice.
  endFrame() {
    this.edge.clear();
  }
}
