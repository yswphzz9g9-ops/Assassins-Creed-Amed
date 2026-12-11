// ============================================================
// Assassin's Creed: Amed — js/map.js
// Aufklappbare Weltkarte (Taste M / Karten-Button):
// Pergament-Look, Stadtviertel, Tigris, Brücke, Hevsel-Gärten,
// Spielerposition mit Blickrichtung, Ziele, Wachen,
// Sammelobjekte, Zoom, Schnellreise zu synchronisierten Türmen.
// ============================================================
import { bus } from './state.js';

export class WorldMap {
  constructor(deps) {
    this.world = deps.world;
    this.player = deps.player;
    this.guards = deps.guards;
    this.missions = deps.missions;
    this.hud = deps.hud;
    this.state = deps.state;
    this.zoom = 1;
    this.canvas = document.getElementById('map-canvas');
    this.overlay = document.getElementById('map-overlay');
    this.ctx = this.canvas.getContext('2d');
    this._bind();
  }

  _bind() {
    document.getElementById('map-close').addEventListener('click', () => this.close());
    document.getElementById('map-zoom-in').addEventListener('click', () => { this.zoom = Math.min(2.2, this.zoom + 0.3); this.render(); });
    document.getElementById('map-zoom-out').addEventListener('click', () => { this.zoom = Math.max(0.7, this.zoom - 0.3); this.render(); });
    this.canvas.addEventListener('click', (e) => this._onClick(e));
    this.canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.zoom = Math.max(0.7, Math.min(2.2, this.zoom + (e.deltaY < 0 ? 0.2 : -0.2)));
      this.render();
    }, { passive: false });
  }

  open() {
    this.state.mapOpen = true;
    this.overlay.classList.add('open');
    this.render();
  }

  close() {
    this.state.mapOpen = false;
    this.overlay.classList.remove('open');
  }

  toggle() {
    if (this.state.mapOpen) this.close();
    else this.open();
  }

  // Welt (x: -110..310, z: -110..110) -> Canvas
  _project(x, z) {
    const w = this.canvas.width, h = this.canvas.height;
    const scale = Math.min(w / 460, h / 260) * this.zoom;
    const cx = w / 2, cy = h / 2;
    return [cx + (x - 95) * scale, cy + z * scale, scale];
  }

  _onClick(e) {
    const rect = this.canvas.getBoundingClientRect();
    const mx = (e.clientX - rect.left) * (this.canvas.width / rect.width);
    const my = (e.clientY - rect.top) * (this.canvas.height / rect.height);
    // Schnellreise: Klick in die Nähe eines synchronisierten Turms
    for (const sp of this.world.syncPoints) {
      const [sx, sy] = this._project(sp.x, sp.z);
      if (Math.hypot(mx - sx, my - sy) < 22) {
        if (this.state.synced.has(sp.id)) {
          bus.emit('fastTravel', { syncId: sp.id, x: sp.x, z: sp.z });
          this.close();
          this.hud.toast(`Schnellreise: ${sp.name}`);
        } else {
          this.hud.toast(`${sp.name} ist noch nicht synchronisiert.`);
        }
        return;
      }
    }
  }

  render() {
    const ctx = this.ctx;
    const W = this.canvas.width, H = this.canvas.height;
    // Pergament
    ctx.fillStyle = '#e8d9a8';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#8a6d3b';
    ctx.lineWidth = 4;
    ctx.strokeRect(6, 6, W - 12, H - 12);
    ctx.fillStyle = '#5a4632';
    ctx.font = 'bold 20px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('AMED — KARÂ AMİD · 1578', W / 2, 34);
    ctx.font = '12px Georgia, serif';
    ctx.fillText('Die schwarze Stadt · Hevsel-Gärten · Tigris', W / 2, 52);

    const P = (x, z) => this._project(x, z);

    // Tigris (Fluss im Osten)
    ctx.fillStyle = '#7fb8c8';
    let [rx, ry, rs] = P(212, 0);
    ctx.fillRect(rx - 27 * rs, 10, 54 * rs, H - 20);
    // Hevsel-Gärten
    ctx.fillStyle = '#9dbb7a';
    [rx, ry, rs] = P(142, 0);
    ctx.fillRect(rx - 37 * rs, ry - 73 * rs, 74 * rs, 146 * rs);
    ctx.fillStyle = '#5a4632';
    ctx.font = 'italic 12px Georgia, serif';
    ctx.fillText('Hevsel-Gärten', rx, ry);
    // Kırklar Dağı
    ctx.fillStyle = '#8a8a92';
    [rx, ry] = P(300, 0);
    ctx.beginPath();
    ctx.moveTo(rx - 26, ry + 20); ctx.lineTo(rx, ry - 26); ctx.lineTo(rx + 26, ry + 20);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#5a4632';
    ctx.fillText('Kırklar Dağı', rx, ry + 34);

    // Stadtmauer (Quadrat) + Tore
    ctx.strokeStyle = '#232326';
    ctx.lineWidth = 5;
    let [x1, y1] = P(-100, -100);
    let [x2, y2] = P(100, 100);
    ctx.strokeRect(x1, y1, x2 - x1, y2 - y1);
    // Tore (goldene Lücken)
    ctx.fillStyle = '#d4af37';
    for (const [gx, gz] of [[0, -100], [0, 100], [-100, 0], [100, 0]]) {
      const [px, py] = P(gx, gz);
      ctx.beginPath(); ctx.arc(px, py, 5, 0, Math.PI * 2); ctx.fill();
    }
    // On-Gözlü-Brücke
    ctx.strokeStyle = '#232326';
    ctx.lineWidth = 6;
    [x1, y1] = P(176, 0); [x2, y2] = P(238, 0);
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.fillStyle = '#5a4632';
    ctx.fillText('On Gözlü Köprü', (x1 + x2) / 2, y1 - 10);

    // Viertel / Wahrzeichen
    ctx.font = '11px Georgia, serif';
    ctx.fillStyle = '#3a2e20';
    for (const name of Object.keys(this.world.landmarks)) {
      const L = this.world.landmarks[name];
      const [lx, ly] = P(L.x, L.z);
      ctx.beginPath(); ctx.arc(lx, ly, 3, 0, Math.PI * 2); ctx.fill();
      ctx.fillText(name, lx, ly - 7);
    }

    // Synchronisationspunkte (Türme)
    for (const sp of this.world.syncPoints) {
      const [sx, sy] = P(sp.x, sp.z);
      ctx.fillStyle = this.state.synced.has(sp.id) ? '#2e7d32' : '#b0a080';
      ctx.beginPath(); ctx.arc(sx, sy, 8, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 10px Georgia, serif';
      ctx.fillText('◉', sx, sy + 3.5);
    }

    // Sammelobjekte
    const drawDots = (list, color, r) => {
      ctx.fillStyle = color;
      for (const c of list) {
        if (c.taken) continue;
        const [px, py] = P(c.x, c.z);
        ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fill();
      }
    };
    drawDots(this.world.collectibles.feathers, '#d4af37', 4);
    drawDots(this.world.collectibles.coins, '#b87333', 3);
    drawDots(this.world.collectibles.verses, '#7a5fd0', 4);

    // Wachen (rote Punkte)
    ctx.fillStyle = '#c0392b';
    for (const g of this.guards.guards) {
      if (g.mode === 'dead') continue;
      const [gx, gy] = P(g.pos.x, g.pos.z);
      ctx.beginPath(); ctx.arc(gx, gy, 4, 0, Math.PI * 2); ctx.fill();
    }

    // Missionsziel (pulsierender goldener Stern)
    const m = this.missions.current;
    if (m) {
      let tx = null, tz = null;
      if (m.id === 'sync' || m.id === 'leap') { tx = 100; tz = 20; }
      else if (m.id === 'feathers') {
        const next = this.world.collectibles.feathers.find((f) => !f.taken);
        if (next) { tx = next.x; tz = next.z; }
      } else if (m.id === 'guards') {
        const alive = this.guards.guards.find((g) => g.mode !== 'dead');
        if (alive) { tx = alive.pos.x; tz = alive.pos.z; }
      }
      if (tx !== null) {
        const [px, py] = P(tx, tz);
        const pulse = 8 + Math.sin(performance.now() / 300) * 3;
        ctx.strokeStyle = '#d4af37';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(px, py, pulse, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = '#d4af37';
        ctx.font = 'bold 14px Georgia, serif';
        ctx.fillText('★', px, py + 5);
      }
    }

    // Spieler (Pfeil mit Blickrichtung)
    const [px, py] = P(this.player.pos.x, this.player.pos.z);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(Math.atan2(Math.sin(this.player.yaw), Math.cos(this.player.yaw)) + Math.PI / 2);
    ctx.fillStyle = '#1a5fb4';
    ctx.beginPath();
    ctx.moveTo(0, -10); ctx.lineTo(7, 8); ctx.lineTo(0, 4); ctx.lineTo(-7, 8);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.restore();

    // Legende
    ctx.fillStyle = '#5a4632';
    ctx.font = '11px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillText('Legende:  ● Du bist hier    ★ Missionsziel    ● Wache    ● Feder    ● Akçe    ● Strophe    ◉ Turm (Klick = Schnellreise)', 16, H - 14);
    ctx.textAlign = 'center';
  }
}
