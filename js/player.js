// ============================================================
// Assassin's Creed: Amed — js/player.js
// Rezan, Zaza-Kurde aus Genç. Third-Person-Steuerung,
// prozedurales Figurenmodell mit Lauf-/Kletter-/Angriffs-
// Animation, Springen, Schleichen, Klettern, Adler Baz.
// ============================================================
import * as THREE from 'three';
import { bus } from './state.js';

const SKIN = new THREE.MeshLambertMaterial({ color: 0xc89878 });
const TUNIC = new THREE.MeshLambertMaterial({ color: 0xe8e0cc });
const VEST = new THREE.MeshLambertMaterial({ color: 0x2e3a4a });
const HOOD = new THREE.MeshLambertMaterial({ color: 0x2e3a4a });
const SASH = new THREE.MeshLambertMaterial({ color: 0x8e2f28 });
const BOOT = new THREE.MeshLambertMaterial({ color: 0x4a3220 });
const BLADE = new THREE.MeshLambertMaterial({ color: 0xd8d8d8, emissive: 0x333333 });
const FEATHER = new THREE.MeshLambertMaterial({ color: 0x8e2f28 });

export class Player {
  constructor(scene, world, state) {
    this.scene = scene;
    this.world = world;
    this.state = state;
    this.pos = new THREE.Vector3(world.spawnPoint.x, 0, world.spawnPoint.z);
    this.vel = new THREE.Vector3();
    this.yaw = Math.PI; // Blickrichtung der Figur
    this.camYaw = Math.PI;
    this.camPitch = 0.32;
    this.onGround = true;
    this.climbing = false;
    this.climbCollider = null;
    this.sneak = false;
    this.hp = 100;
    this.attackCd = 0;
    this.attackAnim = 0;
    this.hurtCd = 0;
    this.fallStartY = 0;
    this.wasFalling = false;
    this.walkPhase = 0;
    this.moving = false;
    this.speed = 0;
    this._buildMesh();
    this._buildBaz();
  }

  _limb(w, h, d, mat, px, py, pz) {
    const pivot = new THREE.Group();
    pivot.position.set(px, py, pz);
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.y = -h / 2;
    m.castShadow = true;
    pivot.add(m);
    return pivot;
  }

  _buildMesh() {
    const g = new THREE.Group();
    // Beine
    this.legL = this._limb(0.22, 0.85, 0.22, BOOT, -0.16, 0.9, 0);
    this.legR = this._limb(0.22, 0.85, 0.22, BOOT, 0.16, 0.9, 0);
    // Torso (Tunika + Weste)
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.75, 0.36), TUNIC);
    torso.position.y = 1.28;
    torso.castShadow = true;
    g.add(torso);
    const vest = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.5, 0.4), VEST);
    vest.position.y = 1.38;
    g.add(vest);
    // Gürtel mit Schärpe + Xencer-Dolch
    const belt = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.12, 0.4), SASH);
    belt.position.y = 0.95;
    g.add(belt);
    const dagger = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.35, 0.05), BLADE);
    dagger.position.set(0.28, 0.9, 0.2);
    dagger.rotation.z = 0.3;
    g.add(dagger);
    // Arme (rechter Arm trägt die Versteckte Klinge)
    this.armL = this._limb(0.18, 0.7, 0.18, TUNIC, -0.4, 1.6, 0);
    this.armR = this._limb(0.18, 0.7, 0.18, TUNIC, 0.4, 1.6, 0);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.4, 0.05), BLADE);
    blade.position.set(0, -0.75, 0.08);
    this.armR.add(blade);
    // Kopf + Kapuze
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.32, 0.3), SKIN);
    head.position.y = 1.85;
    head.castShadow = true;
    g.add(head);
    const hood = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.5, 6), HOOD);
    hood.position.y = 2.05;
    g.add(hood);
    const feather = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.3, 0.12), FEATHER);
    feather.position.set(0.1, 2.2, -0.05);
    feather.rotation.z = -0.4;
    g.add(feather);
    g.add(this.legL, this.legR, this.armL, this.armR);
    this.mesh = g;
    this.mesh.position.copy(this.pos);
    this.scene.add(this.mesh);
  }

  _buildBaz() {
    // Baz, der Steinadler — kreist über Rezan
    const g = new THREE.Group();
    const bodyMat = new THREE.MeshLambertMaterial({ color: 0x5a4632 });
    const body = new THREE.Mesh(new THREE.ConeGeometry(0.22, 1.1, 6), bodyMat);
    body.rotation.x = Math.PI / 2;
    g.add(body);
    const wingMat = new THREE.MeshLambertMaterial({ color: 0x6b543a, side: THREE.DoubleSide });
    this.wingL = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.55), wingMat);
    this.wingL.position.x = -0.9;
    this.wingR = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.55), wingMat);
    this.wingR.position.x = 0.9;
    g.add(this.wingL, this.wingR);
    this.baz = g;
    this.bazAngle = 0;
    this.scene.add(this.baz);
  }

  respawn() {
    this.pos.set(this.world.spawnPoint.x, 0, this.world.spawnPoint.z);
    this.vel.set(0, 0, 0);
    this.hp = this.state.maxHealth;
    this.state.health = this.hp;
    this.climbing = false;
    this.state.deaths++;
    bus.emit('respawn');
  }

  hurt(amount) {
    if (this.hurtCd > 0) return;
    this.hp -= amount;
    this.state.health = this.hp;
    this.hurtCd = 1.0;
    bus.emit('playerHurt', { hp: this.hp });
    if (this.hp <= 0) this.respawn();
  }

  attack() {
    if (this.attackCd > 0) return;
    this.attackCd = 0.6;
    this.attackAnim = 0.35;
    bus.emit('playerAttack', { x: this.pos.x, z: this.pos.z, yaw: this.yaw });
  }

  update(dt, input) {
    const st = this.state;
    if (st.cutscene || st.mapOpen || st.paused || !st.started) {
      this._animate(dt, 0);
      this._updateBaz(dt);
      return;
    }
    this.attackCd = Math.max(0, this.attackCd - dt);
    this.attackAnim = Math.max(0, this.attackAnim - dt);
    this.hurtCd = Math.max(0, this.hurtCd - dt);

    // --- Kamera-relative Bewegungsrichtung ---
    const fx = Math.sin(this.camYaw), fz = Math.cos(this.camYaw);
    const rx = -Math.cos(this.camYaw), rz = Math.sin(this.camYaw);
    let mx = 0, mz = 0;
    if (input.forward) { mx += fx; mz += fz; }
    if (input.back) { mx -= fx; mz -= fz; }
    if (input.right) { mx += rx; mz += rz; }
    if (input.left) { mx -= rx; mz -= rz; }
    if (input.joyX || input.joyY) {
      mx += rx * input.joyX + fx * -input.joyY;
      mz += rz * input.joyX + fz * -input.joyY;
    }
    const len = Math.hypot(mx, mz);
    this.moving = len > 0.1;
    if (this.moving) {
      mx /= len; mz /= len;
      this.yaw = Math.atan2(mx, mz);
    }
    const speed = this.sneak ? 2.4 : input.sprint ? 8 : 5;
    this.speed = this.moving ? speed : 0;

    // --- Klettern ---
    if (!this.climbing && input.jumpPressed && this.moving) {
      const c = this.world.findClimbable(this.pos.x, this.pos.z, this.pos.y, this.yaw);
      if (c) {
        this.climbing = true;
        this.climbCollider = c;
        this.vel.set(0, 0, 0);
      }
    }
    if (this.climbing) {
      const c = this.climbCollider;
      this.vel.y = input.forward || input.joyY < -0.3 ? 2.6 : 0.4;
      this.pos.y += this.vel.y * dt;
      // An die Wand drücken
      const cx = Math.max(c.x1, Math.min(this.pos.x, c.x2));
      const cz = Math.max(c.z1, Math.min(this.pos.z, c.z2));
      const dx = this.pos.x - cx, dz = this.pos.z - cz;
      const d = Math.hypot(dx, dz) || 1;
      this.pos.x = cx + (dx / d) * 0.55;
      this.pos.z = cz + (dz / d) * 0.55;
      if (this.pos.y >= c.y2 - 0.05) {
        this.pos.y = c.y2;
        // Auf die Fläche oben ziehen (Manteln), damit man nicht daneben fällt
        const ccx = (c.x1 + c.x2) / 2, ccz = (c.z1 + c.z2) / 2;
        this.pos.x += Math.sign(ccx - this.pos.x) * 1.0;
        this.pos.z += Math.sign(ccz - this.pos.z) * 1.0;
        this.climbing = false;
        this.climbCollider = null;
        this.onGround = true;
      }
      if (input.back) {
        // Rückwärts = vom Fels lassen
        this.climbing = false;
        this.climbCollider = null;
        this.vel.y = 0;
      }
      this.mesh.position.copy(this.pos);
      this.mesh.rotation.y = this.yaw;
      this._animate(dt, 0.6);
      this._updateBaz(dt);
      return;
    }

    // --- Laufen / Springen (Schwerkraft) ---
    const prevY = this.pos.y;
    if (this.moving) {
      this.pos.x += mx * speed * dt;
      this.pos.z += mz * speed * dt;
    }
    // Horizontale Kollision
    this.world.collide(this.pos, 0.45, this.pos.y, 1.8);

    if (this.onGround) {
      // Stufe hoch? (Treppen à 1,5 m, niedrige Dächer) — Toleranz 1,6 m
      const sup = this.world.supportAt(this.pos.x, this.pos.z, this.pos.y, 1.6);
      if (sup > this.pos.y + 0.02) {
        this.pos.y = sup;
      } else if (sup < this.pos.y - 1.6) {
        // Abgrund / Kante: fallen
        this.onGround = false;
        this.vel.y = 0;
        this.fallStartY = this.pos.y;
      } else if (sup < this.pos.y - 0.05) {
        // Sanft eine Stufe hinab
        this.pos.y = sup;
      }
      if (input.jumpPressed) {
        this.vel.y = 11; // Sprunghöhe ca. 2,75 m
        this.onGround = false;
        this.fallStartY = this.pos.y;
      }
    }
    if (!this.onGround) {
      this.vel.y -= 22 * dt;
      this.pos.y += this.vel.y * dt;
      if (this.vel.y < -1) this.wasFalling = true;
      const sup = this.world.supportAt(this.pos.x, this.pos.z, this.pos.y);
      if (this.vel.y <= 0 && this.pos.y <= sup + 0.05) {
        // Landung
        const fallH = this.fallStartY - sup;
        this.pos.y = sup;
        this.vel.y = 0;
        this.onGround = true;
        if (this.wasFalling) {
          this.wasFalling = false;
          if (this.world.isInHaystack(this.pos.x, this.pos.z) && fallH > 6) {
            bus.emit('haystack', { x: this.pos.x, z: this.pos.z });
          } else if (fallH > 7) {
            this.hurt(25);
            bus.emit('hardLanding', { fall: fallH });
          }
        }
      }
      if (this.pos.y < -5) this.respawn(); // Sicherheitsnetz (z. B. in den Tigris gefallen)
    }
    // Weltgrenzen (weiche Mauer: Stadt + Gärten + Brücke)
    this.pos.x = Math.max(-108, Math.min(258, this.pos.x));
    this.pos.z = Math.max(-108, Math.min(108, this.pos.z));

    this.mesh.position.copy(this.pos);
    this.mesh.rotation.y = this.yaw;
    this._animate(dt, this.moving ? speed / 5 : 0);
    this._updateBaz(dt);
  }

  _animate(dt, intensity) {
    if (intensity > 0) this.walkPhase += dt * 9 * intensity;
    const s = Math.sin(this.walkPhase);
    const amp = 0.55 * Math.min(1, intensity);
    if (this.climbing) {
      this.legL.rotation.x = 0.9 + Math.sin(this.walkPhase * 0.7) * 0.3;
      this.legR.rotation.x = 0.9 - Math.sin(this.walkPhase * 0.7) * 0.3;
      this.armL.rotation.x = -2.4 + Math.sin(this.walkPhase * 0.7) * 0.3;
      this.armR.rotation.x = -2.4 - Math.sin(this.walkPhase * 0.7) * 0.3;
    } else if (this.attackAnim > 0) {
      const k = this.attackAnim / 0.35;
      this.armR.rotation.x = -1.8 * (1 - k);
      this.armL.rotation.x = s * amp * 0.5;
      this.legL.rotation.x = s * amp;
      this.legR.rotation.x = -s * amp;
    } else {
      this.legL.rotation.x = s * amp;
      this.legR.rotation.x = -s * amp;
      this.armL.rotation.x = -s * amp * 0.8;
      this.armR.rotation.x = s * amp * 0.8;
    }
    // Schleichen: leicht vorgebeugt
    this.mesh.rotation.x = this.sneak ? 0.18 : 0;
  }

  _updateBaz(dt) {
    this.bazAngle += dt * 0.35;
    const r = 9;
    this.baz.position.set(
      this.pos.x + Math.cos(this.bazAngle) * r,
      this.pos.y + 10 + Math.sin(this.bazAngle * 2) * 1.5,
      this.pos.z + Math.sin(this.bazAngle) * r
    );
    this.baz.lookAt(this.pos.x, this.pos.y + 2, this.pos.z);
    const flap = Math.sin(this.state.time * 6) * 0.5;
    this.wingL.rotation.z = 0.25 + flap;
    this.wingR.rotation.z = -0.25 - flap;
  }
}
