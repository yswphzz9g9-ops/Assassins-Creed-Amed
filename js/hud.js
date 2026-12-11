// ============================================================
// Assassin's Creed: Amed — js/hud.js
// HUD: Gesundheit, Punkte, Missionsziel, Kompass, Minimap,
// Alarm-Anzeige, Untertitel, Toasts, Rang-Bildschirm,
// Touch-Steuerung (Joystick + Buttons), Pause.
// ============================================================

export class HUD {
  constructor(state) {
    this.state = state;
    this.el = {
      healthFill: document.getElementById('health-fill'),
      healthText: document.getElementById('health-text'),
      score: document.getElementById('score-value'),
      akce: document.getElementById('akce-value'),
      feathers: document.getElementById('feather-value'),
      objective: document.getElementById('objective-text'),
      compass: document.getElementById('compass-strip'),
      minimap: document.getElementById('minimap'),
      alert: document.getElementById('alert-indicator'),
      subtitle: document.getElementById('subtitle'),
      subtitleSpeaker: document.getElementById('subtitle-speaker'),
      subtitleText: document.getElementById('subtitle-text'),
      toast: document.getElementById('toast'),
      skipBtn: document.getElementById('skip-btn'),
      rankPanel: document.getElementById('rank-panel'),
      rankTitle: document.getElementById('rank-title'),
      rankStats: document.getElementById('rank-stats'),
      damage: document.getElementById('damage-flash'),
      pauseMenu: document.getElementById('pause-menu'),
    };
    this._toastTimer = null;
    this._minimapCtx = this.el.minimap.getContext('2d');
    this.input = {
      forward: false, back: false, left: false, right: false,
      sprint: false, sneak: false, jumpPressed: false,
      joyX: 0, joyY: 0,
    };
    this._buildTouch();
  }

  setHealth(hp, max) {
    const pct = Math.max(0, Math.round((hp / max) * 100));
    this.el.healthFill.style.width = pct + '%';
    this.el.healthText.textContent = `❤ ${Math.max(0, Math.round(hp))}`;
    this.el.healthFill.style.background = pct > 50 ? '#2e7d32' : pct > 25 ? '#e6a817' : '#c0392b';
  }

  setScore(score) {
    this.el.score.textContent = score;
  }

  setCounts(akce, feathers) {
    this.el.akce.textContent = `🪙 ${akce}/16`;
    this.el.feathers.textContent = `🪶 ${feathers}/5`;
  }

  setObjective(text) {
    this.el.objective.textContent = text;
  }

  showSubtitle(speaker, text) {
    if (!speaker) {
      this.el.subtitle.classList.remove('visible');
      return;
    }
    this.el.subtitleSpeaker.textContent = speaker;
    this.el.subtitleText.textContent = text;
    this.el.subtitle.classList.add('visible');
  }

  toast(msg, ms) {
    this.el.toast.textContent = msg;
    this.el.toast.classList.add('visible');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => this.el.toast.classList.remove('visible'), ms || 3600);
  }

  showSkip(show) {
    this.el.skipBtn.classList.toggle('visible', !!show);
  }

  flashDamage() {
    this.el.damage.classList.add('visible');
    setTimeout(() => this.el.damage.classList.remove('visible'), 220);
  }

  showRank(score, rank, stats) {
    this.el.rankTitle.textContent = `Akt I abgeschlossen — Rang ${rank}`;
    this.el.rankStats.innerHTML =
      `Punkte: <b>${score}</b><br>` +
      `Adlerfedern: <b>${stats.feathers}/5</b> · Akçe: <b>${stats.akce}/16</b> · Strophen: <b>${stats.verses}/4</b><br>` +
      `Lautlose Eliminierungen: <b>${stats.stealth}</b> · Tode: <b>${stats.deaths}</b><br><br>` +
      `Die Stadt gehört dir. Erkunde Amed frei — oder spiele Akt I erneut.`;
    this.el.rankPanel.classList.add('visible');
  }

  hideRank() {
    this.el.rankPanel.classList.remove('visible');
  }

  showPause(show) {
    this.el.pauseMenu.classList.toggle('visible', !!show);
  }

  updateCompass(camYaw) {
    // Kompassband: N/O/S/W je nach Blickrichtung
    const dirs = ['N', 'NO', 'O', 'SO', 'S', 'SW', 'W', 'NW'];
    const deg = ((camYaw * 180) / Math.PI % 360 + 360) % 360;
    const idx = Math.round(deg / 45) % 8;
    let html = '';
    for (let o = -3; o <= 3; o++) {
      const d = dirs[((idx + o) % 8 + 8) % 8];
      html += `<span class="${o === 0 ? 'compass-center' : ''}">${d}</span>`;
    }
    this.el.compass.innerHTML = html;
    // Alarm-Anzeige
    const a = this.state.alertLevel;
    if (a >= 100) {
      this.el.alert.textContent = '👁 ALARM — Sie jagen dich!';
      this.el.alert.className = 'alert-chase';
    } else if (a >= 40) {
      this.el.alert.textContent = '👁 Misstrauisch …';
      this.el.alert.className = 'alert-suspicious';
    } else if (a > 0) {
      this.el.alert.textContent = '👁 …';
      this.el.alert.className = 'alert-low';
    } else {
      this.el.alert.textContent = '';
      this.el.alert.className = '';
    }
  }

  drawMinimap(world, player, guards, missions) {
    const ctx = this._minimapCtx;
    const S = 150;
    ctx.clearRect(0, 0, S, S);
    ctx.fillStyle = 'rgba(20, 18, 16, 0.85)';
    ctx.fillRect(0, 0, S, S);
    // Weltbereich x -110..260, z -110..110 -> Minimap
    const px = (x) => ((x + 115) / 380) * S;
    const pz = (z) => ((z + 115) / 230) * S;
    // Tigris
    ctx.fillStyle = '#3d7a8a';
    ctx.fillRect(px(186), 0, px(238) - px(186), S);
    // Hevsel-Gärten
    ctx.fillStyle = '#3d6b35';
    ctx.fillRect(px(106), pz(-70), px(176) - px(106), pz(70) - pz(-70));
    // Stadtmauer
    ctx.strokeStyle = '#d4af37';
    ctx.lineWidth = 2;
    ctx.strokeRect(px(-100), pz(-100), px(100) - px(-100), pz(100) - pz(-100));
    // Brücke
    ctx.strokeStyle = '#b8a888';
    ctx.beginPath(); ctx.moveTo(px(176), pz(0)); ctx.lineTo(px(238), pz(0)); ctx.stroke();
    // Sammelobjekte
    const dot = (x, z, color, r) => {
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.arc(px(x), pz(z), r, 0, Math.PI * 2); ctx.fill();
    };
    for (const f of world.collectibles.feathers) if (!f.taken) dot(f.x, f.z, '#d4af37', 2.5);
    for (const c of world.collectibles.coins) if (!c.taken) dot(c.x, c.z, '#b87333', 2);
    for (const v of world.collectibles.verses) if (!v.taken) dot(v.x, v.z, '#9b7ede', 2.5);
    // Wachen
    for (const g of guards.guards) {
      if (g.mode === 'dead') continue;
      dot(g.pos.x, g.pos.z, g.mode === 'chase' ? '#ff2222' : '#ff8800', 3);
    }
    // Missionsziel
    const m = missions.current;
    if (m) {
      let tx = null, tz = null;
      if (m.id === 'sync' || m.id === 'leap') { tx = 100; tz = 20; }
      else if (m.id === 'feathers') {
        const n = world.collectibles.feathers.find((f) => !f.taken);
        if (n) { tx = n.x; tz = n.z; }
      } else if (m.id === 'guards') {
        const a = guards.guards.find((g) => g.mode !== 'dead');
        if (a) { tx = a.pos.x; tz = a.pos.z; }
      }
      if (tx !== null) {
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 12px sans-serif';
        ctx.fillText('★', px(tx) - 5, pz(tz) + 4);
      }
    }
    // Spieler (Pfeil)
    ctx.save();
    ctx.translate(px(player.pos.x), pz(player.pos.z));
    ctx.rotate(player.yaw);
    ctx.fillStyle = '#4da3ff';
    ctx.beginPath();
    ctx.moveTo(0, -6); ctx.lineTo(4.5, 5); ctx.lineTo(0, 2.5); ctx.lineTo(-4.5, 5);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.stroke();
    ctx.restore();
  }

  // ---------- Touch-Steuerung ----------
  _buildTouch() {
    const joy = document.getElementById('joystick');
    const knob = document.getElementById('joystick-knob');
    if (!joy) return;
    let joyId = null;
    const setKnob = (dx, dy) => {
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
    };
    const onMove = (e) => {
      const rect = joy.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      let dx = e.clientX - cx;
      let dy = e.clientY - cy;
      const max = rect.width / 2 - 8;
      const len = Math.hypot(dx, dy);
      if (len > max) { dx = (dx / len) * max; dy = (dy / len) * max; }
      setKnob(dx, dy);
      this.input.joyX = dx / max;
      this.input.joyY = dy / max;
    };
    joy.addEventListener('pointerdown', (e) => {
      joyId = e.pointerId;
      joy.setPointerCapture(joyId);
      onMove(e);
    });
    joy.addEventListener('pointermove', (e) => { if (e.pointerId === joyId) onMove(e); });
    const endJoy = (e) => {
      if (e.pointerId !== joyId) return;
      joyId = null;
      setKnob(0, 0);
      this.input.joyX = 0;
      this.input.joyY = 0;
    };
    joy.addEventListener('pointerup', endJoy);
    joy.addEventListener('pointercancel', endJoy);

    const holdBtn = (id, down, up) => {
      const b = document.getElementById(id);
      if (!b) return;
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); down(); });
      b.addEventListener('pointerup', () => { if (up) up(); });
      b.addEventListener('pointerleave', () => { if (up) up(); });
    };
    // Die eigentlichen Aktionen werden in main.js über Custom-Events verdrahtet
    holdBtn('btn-jump', () => { this.input.jumpPressed = true; });
    holdBtn('btn-attack', () => { window.dispatchEvent(new CustomEvent('game-attack')); });
    holdBtn('btn-eagle', () => { window.dispatchEvent(new CustomEvent('game-eagle')); });
    holdBtn('btn-interact', () => { window.dispatchEvent(new CustomEvent('game-interact')); });
    holdBtn('btn-map', () => { window.dispatchEvent(new CustomEvent('game-map')); });
    holdBtn('btn-sneak', () => { window.dispatchEvent(new CustomEvent('game-sneak')); });
    holdBtn('btn-baz', () => { window.dispatchEvent(new CustomEvent('game-baz')); });
  }
}
