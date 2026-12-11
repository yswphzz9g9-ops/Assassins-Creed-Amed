// ============================================================
// Assassin's Creed: Amed — js/guards.js
// Janitscharen-Wachen des Ordens: Patrouille, Sichtkegel,
// Alarmstufen (ruhig / misstrauisch / Alarm), Verfolgung,
// Nahkampf. Im Adlerblick leuchten sie rot.
// ============================================================
import * as THREE from 'three';
import { bus } from './state.js';

const GUARD_PATROLS = [
  [[-14, -6], [14, -6], [14, 24], [-14, 24]],     // Basar (um die Stände herum)
  [[14, -30], [26, -30], [26, -10], [14, -10]],   // Hasan Paşa Hanı
  [[-46, 20], [-34, 20], [-34, 38], [-46, 38]],   // Surp Giragos
  [[-6, -92], [6, -92], [6, 92], [-6, 92]],       // Südtor <-> Nordtor (Straße)
  [[92, -40], [92, 40], [84, 40], [84, -40]],     // Ostmauer / Keçi Burcu
  [[-60, -60], [-30, -60], [-30, -30], [-60, -30]], // Nordwest-Viertel
];

function guardMesh() {
  const g = new THREE.Group();
  const red = new THREE.MeshLambertMaterial({ color: 0x7a1f1a });
  const dark = new THREE.MeshLambertMaterial({ color: 0x2a2a2e });
  const skin = new THREE.MeshLambertMaterial({ color: 0xc89878 });
  const steel = new THREE.MeshLambertMaterial({ color: 0xb8b8c0 });
  const mk = (w, h, d, mat, x, y, z) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    g.add(m);
    return m;
  };
  mk(0.22, 0.85, 0.22, dark, -0.16, 0.45, 0);
  mk(0.22, 0.85, 0.22, dark, 0.16, 0.45, 0);
  mk(0.66, 0.75, 0.38, red, 0, 1.28, 0);
  mk(0.68, 0.14, 0.4, steel, 0, 0.95, 0); // Gürtel
  mk(0.18, 0.7, 0.18, red, -0.42, 1.25, 0);
  mk(0.18, 0.7, 0.18, red, 0.42, 1.25, 0);
  mk(0.3, 0.32, 0.3, skin, 0, 1.85, 0);
  // Börk (Janitscharen-Mütze, weiß, hoch)
  const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.55, 8), new THREE.MeshLambertMaterial({ color: 0xe8e0cc }));
  hat.position.y = 2.2;
  g.add(hat);
  // Speer in der rechten Hand
  const spear = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.2, 6), steel);
  spear.position.set(0.55, 1.3, 0.1);
  g.add(spear);
  // Sichtkegel (transparent, wird je nach Alarm eingefärbt).
  // Geometrie: Spitze am Wächter (Ursprung), Öffnung nach vorn (+Z).
  const coneGeo = new THREE.ConeGeometry(6, 16, 20, 1, true);
  coneGeo.translate(0, -8, 0);      // Spitze auf den Ursprung legen
  coneGeo.rotateX(-Math.PI / 2);    // Achse von -Y auf +Z drehen
  const coneMat = new THREE.MeshBasicMaterial({
    color: 0xffcc33, transparent: true, opacity: 0.10,
    side: THREE.DoubleSide, depthWrite: false,
  });
  const cone = new THREE.Mesh(coneGeo, coneMat);
  cone.position.set(0, 1.1, 0);
  g.add(cone);
  g.userData.cone = cone;
  g.userData.coneMat = coneMat;
  return g;
}

class Guard {
  constructor(scene, patrol, id) {
    this.id = id;
    this.patrol = patrol;
    this.wp = 0;
    this.pos = new THREE.Vector3(patrol[0][0], 0, patrol[0][1]);
    this.yaw = 0;
    this.alert = 0; // 0..100
    this.mode = 'patrol'; // patrol | suspicious | chase | dead
    this.speed = 2;
    this.attackCd = 0;
    this.lastSeen = null;
    this.markedUntil = 0;
    this.mesh = guardMesh();
    this.mesh.position.copy(this.pos);
    scene.add(this.mesh);
    this.walkPhase = Math.random() * 6;
  }

  _seesPlayer(player, state) {
    if (this.mode === 'dead') return false;
    const dx = player.pos.x - this.pos.x;
    const dz = player.pos.z - this.pos.z;
    const dist = Math.hypot(dx, dz);
    const range = player.sneak ? 9 : 18;
    if (dist > range) return false;
    // Höhenunterschied: Wer auf einem Dach steht, wird schwerer gesehen
    if (player.pos.y > this.pos.y + 4) return false;
    const ang = Math.atan2(dx, dz);
    let diff = Math.abs(ang - this.yaw);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    return diff < 1.0; // ~57° Sichtfeld
  }

  kill(stealth) {
    if (this.mode === 'dead') return;
    this.mode = 'dead';
    this.mesh.rotation.x = Math.PI / 2 - 0.15; // fällt um
    this.mesh.position.y = 0.4;
    this.mesh.userData.cone.visible = false;
    bus.emit('guardKilled', { id: this.id, stealth });
  }

  update(dt, player, state) {
    if (this.mode === 'dead') return;
    this.attackCd = Math.max(0, this.attackCd - dt);
    const seen = this._seesPlayer(player, state);
    if (seen) {
      this.alert = Math.min(100, this.alert + 65 * dt);
      this.lastSeen = { x: player.pos.x, z: player.pos.z };
    } else {
      this.alert = Math.max(0, this.alert - 12 * dt);
    }
    if (this.alert >= 100) this.mode = 'chase';
    else if (this.alert >= 40) this.mode = 'suspicious';
    else this.mode = 'patrol';

    let tx, tz, spd;
    if (this.mode === 'chase' && this.lastSeen) {
      tx = this.lastSeen.x; tz = this.lastSeen.z; spd = 4.6;
      // Sichtkontakt halten: Position des Spielers aktualisieren, solange nah
      const d = Math.hypot(player.pos.x - this.pos.x, player.pos.z - this.pos.z);
      if (d < 20) { tx = player.pos.x; tz = player.pos.z; this.lastSeen = { x: tx, z: tz }; }
      if (d < 1.7 && this.attackCd <= 0) {
        this.attackCd = 1.0;
        player.hurt(12);
      }
    } else if (this.mode === 'suspicious' && this.lastSeen) {
      tx = this.lastSeen.x; tz = this.lastSeen.z; spd = 3.2;
      if (Math.hypot(tx - this.pos.x, tz - this.pos.z) < 1) this.mode = 'patrol';
    } else {
      const wp = this.patrol[this.wp];
      tx = wp[0]; tz = wp[1]; spd = 2;
      if (Math.hypot(tx - this.pos.x, tz - this.pos.z) < 1.2) {
        this.wp = (this.wp + 1) % this.patrol.length;
      }
    }
    const dx = tx - this.pos.x, dz = tz - this.pos.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 0.05) {
      const targetYaw = Math.atan2(dx, dz);
      let dy = targetYaw - this.yaw;
      while (dy > Math.PI) dy -= Math.PI * 2;
      while (dy < -Math.PI) dy += Math.PI * 2;
      this.yaw += dy * Math.min(1, dt * 6);
      this.pos.x += (dx / dist) * spd * dt;
      this.pos.z += (dz / dist) * spd * dt;
      this.walkPhase += dt * spd * 2.4;
      const s = Math.sin(this.walkPhase) * 0.4;
      this.mesh.children.forEach((c, i) => {
        if (i === 0) c.rotation.x = s;
        if (i === 1) c.rotation.x = -s;
      });
    }
    this.mesh.position.set(this.pos.x, 0, this.pos.z);
    this.mesh.rotation.y = this.yaw;
    // Sichtkegel-Farbe nach Alarm
    const cone = this.mesh.userData.cone;
    const mat = this.mesh.userData.coneMat;
    if (state.eagleVision || state.time < this.markedUntil) {
      mat.color.setHex(0xff2222);
      mat.opacity = 0.22;
    } else if (this.mode === 'chase') {
      mat.color.setHex(0xff2222);
      mat.opacity = 0.18;
    } else if (this.mode === 'suspicious') {
      mat.color.setHex(0xff8800);
      mat.opacity = 0.14;
    } else {
      mat.color.setHex(0xffcc33);
      mat.opacity = 0.09;
    }
    cone.visible = this.mode !== 'dead';
  }
}

export class GuardManager {
  constructor(scene, player, state) {
    this.scene = scene;
    this.player = player;
    this.state = state;
    this.guards = GUARD_PATROLS.map((p, i) => new Guard(scene, p, i));
    bus.on('playerAttack', (d) => this.tryAssassinate(d));
    bus.on('bazMark', () => {
      const until = this.state.time + 6;
      for (const g of this.guards) g.markedUntil = until;
    });
  }

  tryAssassinate(d) {
    for (const g of this.guards) {
      if (g.mode === 'dead') continue;
      const dist = Math.hypot(g.pos.x - d.x, g.pos.z - d.z);
      if (dist < 2.4) {
        const ang = Math.atan2(g.pos.x - d.x, g.pos.z - d.z);
        let diff = Math.abs(ang - d.yaw);
        if (diff > Math.PI) diff = Math.PI * 2 - diff;
        if (diff < 1.6) {
          const stealth = g.alert < 40;
          g.kill(stealth);
          return true;
        }
      }
    }
    return false;
  }

  update(dt) {
    let maxAlert = 0;
    for (const g of this.guards) {
      g.update(dt, this.player, this.state);
      if (g.mode !== 'dead') maxAlert = Math.max(maxAlert, g.alert);
    }
    this.state.alertLevel = maxAlert;
  }

  aliveCount() {
    return this.guards.filter((g) => g.mode !== 'dead').length;
  }
}
