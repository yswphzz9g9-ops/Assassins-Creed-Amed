// ============================================================
// Assassin's Creed: Amed — js/world.js
// Die Welt: Diyarbakır (Amed) 1578.
// Basaltmauern (5,5 km), Türme (Ulu Beden, Keçi Burcu),
// Ulu Cami, Hasan Paşa Hanı, Surp Giragos, Meryem Ana,
// Dört Ayaklı Minare, Hevsel-Gärten, On-Gözlü-Brücke,
// Tigris, Kırklar Dağı, Berge von Genç.
// Alle Modelle sind prozedural aus Three.js-Geometrie gebaut.
// ============================================================
import * as THREE from 'three';

function mulberry32(seed) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const MAT = {
  basalt: new THREE.MeshLambertMaterial({ color: 0x232326 }),
  basaltLight: new THREE.MeshLambertMaterial({ color: 0x3a3a40 }),
  stone: new THREE.MeshLambertMaterial({ color: 0x8a7f70 }),
  stoneLight: new THREE.MeshLambertMaterial({ color: 0xb8a888 }),
  sand: new THREE.MeshLambertMaterial({ color: 0x9c8d74 }),
  wood: new THREE.MeshLambertMaterial({ color: 0x6b4a2a }),
  woodDark: new THREE.MeshLambertMaterial({ color: 0x4a3220 }),
  copper: new THREE.MeshLambertMaterial({ color: 0xb87333 }),
  gold: new THREE.MeshLambertMaterial({ color: 0xd4af37, emissive: 0x554400 }),
  roof: new THREE.MeshLambertMaterial({ color: 0x7a4a2e }),
  leaf: new THREE.MeshLambertMaterial({ color: 0x4a7c3a }),
  leafDark: new THREE.MeshLambertMaterial({ color: 0x35682e }),
  water: new THREE.MeshLambertMaterial({ color: 0x2e8b8b, transparent: true, opacity: 0.85 }),
  hay: new THREE.MeshLambertMaterial({ color: 0xd8b25a }),
  white: new THREE.MeshLambertMaterial({ color: 0xe8e0cc }),
  red: new THREE.MeshLambertMaterial({ color: 0x8e2f28 }),
  teal: new THREE.MeshLambertMaterial({ color: 0x2e6b6b }),
  green: new THREE.MeshLambertMaterial({ color: 0x3d6b35 }),
  dome: new THREE.MeshLambertMaterial({ color: 0x4a6b8a }),
  mountain: new THREE.MeshLambertMaterial({ color: 0x4a4a52 }),
  snow: new THREE.MeshLambertMaterial({ color: 0xe8ecf0 }),
  feather: new THREE.MeshLambertMaterial({ color: 0xf5f0e0, emissive: 0x888877 }),
  verse: new THREE.MeshLambertMaterial({ color: 0xe8d9a0, emissive: 0xaa8833 }),
};

export class World {
  constructor(scene) {
    this.scene = scene;
    this.surfaces = []; // {x1,z1,x2,z2,top} — begehbare Flächen
    this.colliders = []; // {x1,z1,x2,z2,y1,y2,climbable}
    this.syncPoints = [];
    this.landmarks = {};
    this.collectibles = { feathers: [], coins: [], verses: [] };
    this.haystack = { x: 112, z: 26, r: 3.4 };
    this.spawnPoint = { x: 20, y: 0, z: -6 };
    this._anim = []; // {mesh, baseY, kind, phase}
    this._trees = [];
    this._clouds = [];
    this._riverStrips = [];
    this._rand = mulberry32(1514);
    this._build();
  }

  // ---------- Helfer ----------
  _box(w, h, d, mat, x, y, z, parent) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    (parent || this.scene).add(m);
    return m;
  }
  _cyl(rt, rb, h, mat, x, y, z, seg) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg || 12), mat);
    m.position.set(x, y, z);
    this.scene.add(m);
    return m;
  }
  _surface(x1, z1, x2, z2, top) {
    this.surfaces.push({ x1, z1, x2, z2, top });
  }
  _collider(x1, z1, x2, z2, y1, y2, climbable) {
    this.colliders.push({ x1, z1, x2, z2, y1, y2, climbable: !!climbable });
  }

  // ---------- Aufbau ----------
  _build() {
    this._ground();
    this._walls();
    this._towers();
    this._stairs();
    this._landmarks();
    this._houses();
    this._market();
    this._gardens();
    this._riverAndBridge();
    this._mountains();
    this._collectibles();
    this._sky();
  }

  _ground() {
    const g = new THREE.Mesh(new THREE.PlaneGeometry(700, 700), MAT.sand);
    g.rotation.x = -Math.PI / 2;
    this.scene.add(g);
    // Steinpflaster der Altstadt (Suriçi)
    const city = new THREE.Mesh(new THREE.PlaneGeometry(204, 204), MAT.stone);
    city.rotation.x = -Math.PI / 2;
    city.position.y = 0.02;
    this.scene.add(city);
    // Hevsel-Gärten: grüne Ebene östlich der Mauer
    const garden = new THREE.Mesh(new THREE.PlaneGeometry(74, 146), MAT.leafDark);
    garden.rotation.x = -Math.PI / 2;
    garden.position.set(142, 0.03, 0);
    this.scene.add(garden);
    // Ostufer des Tigris
    const bank = new THREE.Mesh(new THREE.PlaneGeometry(70, 280), MAT.leaf);
    bank.rotation.x = -Math.PI / 2;
    bank.position.set(275, 0.02, 0);
    this.scene.add(bank);
  }

  _wallSegment(x1, z1, x2, z2) {
    const w = Math.abs(x2 - x1) || 4;
    const d = Math.abs(z2 - z1) || 4;
    const cx = (x1 + x2) / 2;
    const cz = (z1 + z2) / 2;
    this._box(w, 12, d, MAT.basalt, cx, 6, cz);
    // Zinnen (nur Deko)
    const n = Math.floor(Math.max(w, d) / 4);
    for (let i = 0; i < n; i++) {
      const t = -0.5 + (i + 0.5) / n;
      const px = w > d ? cx + t * w : cx + (this._rand() - 0.5) * 2;
      const pz = d > w ? cz + t * d : cz + (this._rand() - 0.5) * 2;
      this._box(1.6, 1.2, 1.6, MAT.basaltLight, px, 12.6, pz);
    }
    this._collider(x1, z1, x2, z2, 0, 12, true);
    this._surface(x1, z1, x2, z2, 12);
  }

  _walls() {
    // Ringmauer, 200 x 200 m, 12 m hoch. Tore an den Seitenmitten (6 m breit).
    // Nord (z = -100)
    this._wallSegment(-102, -102, -6, -98);
    this._wallSegment(6, -102, 102, -98);
    // Süd (z = 100)
    this._wallSegment(-102, 98, -6, 102);
    this._wallSegment(6, 98, 102, 102);
    // West (x = -100)
    this._wallSegment(-102, -98, -98, -6);
    this._wallSegment(-102, 6, -98, 98);
    // Ost (x = 100)
    this._wallSegment(98, -98, 102, -6);
    this._wallSegment(98, 6, 102, 98);
    // Torbögen (Sturz über der Öffnung, 8–12 m)
    const gateLintels = [
      [0, -100], [0, 100], [-100, 0], [100, 0],
    ];
    for (const [gx, gz] of gateLintels) {
      const horizontal = Math.abs(gz) === 100;
      this._box(horizontal ? 14 : 4, 4, horizontal ? 4 : 14, MAT.basaltLight, gx, 10, gz);
    }
    // Torwachen-Häuschen an den Toren (Deko)
    this._box(3, 3, 3, MAT.stoneLight, -8, 1.5, -96);
    this._box(3, 3, 3, MAT.stoneLight, 8, 1.5, 96);
  }

  _tower(x, z, r, h, name) {
    const t = this._cyl(r, r + 0.6, h, MAT.basalt, x, h / 2, z, 14);
    t.castShadow = true;
    const rim = this._cyl(r + 0.5, r + 0.5, 0.8, MAT.basaltLight, x, h + 0.4, z, 14);
    rim.castShadow = true;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      this._box(1.2, 1, 1.2, MAT.basaltLight, x + Math.cos(a) * r, h + 1.2, z + Math.sin(a) * r);
    }
    this._collider(x - r, z - r, x + r, z + r, 0, h, true);
    this._surface(x - r, z - r, x + r, z + r, h);
    this.landmarks[name] = { x, z, top: h };
    return { x, z, top: h };
  }

  _towers() {
    this._tower(-100, -100, 7, 16, 'Ulu Beden');
    this._tower(100, 100, 6, 15, 'Yedi Kardeş');
    this._tower(-100, 100, 6, 15, 'Ben û Sen');
    this._tower(100, -100, 6, 15, 'Evli Beden');
    this._tower(100, 20, 7, 18, 'Keçi Burcu');
    // Kleine Zwischentürme entlang der Mauer
    for (const [x, z] of [[-50, -100], [50, -100], [-50, 100], [50, 100], [-100, -50], [-100, 50], [100, -50], [100, 60]]) {
      this._cyl(3.5, 4, 13, MAT.basalt, x, 6.5, z, 10);
      this._collider(x - 3.5, z - 3.5, x + 3.5, z + 3.5, 0, 13, true);
      this._surface(x - 3.5, z - 3.5, x + 3.5, z + 3.5, 13);
    }
    // Synchronisationspunkte (GDD: Ulu Beden, Keçi Burcu, Dört Ayaklı Minare)
    this.syncPoints = [
      { id: 'keci', name: 'Keçi Burcu', x: 100, z: 20, top: 18 },
      { id: 'ulu', name: 'Ulu Beden', x: -100, z: -100, top: 16 },
      { id: 'minare', name: 'Dört Ayaklı Minare', x: 10, z: 50, top: 8 },
    ];
  }

  _stairs() {
    // Treppen: 8 Stufen à 1,5 m (begehbar, Stufentoleranz 1,6 m im Spieler)
    // Treppe Südtor (innen, z 88 -> 98.8, auf 12 m)
    for (let i = 0; i < 8; i++) {
      const z1 = 88 + i * 1.35, z2 = 88 + (i + 1) * 1.35, top = 1.5 * (i + 1);
      this._box(6, top, 1.35, MAT.stoneLight, 0, top / 2, (z1 + z2) / 2);
      this._surface(-3, z1, 3, z2, top);
    }
    // Treppe zum Keçi Burcu (x 88 -> 98.8, z 28..36 — südlich des Turms)
    for (let i = 0; i < 8; i++) {
      const x1 = 88 + i * 1.35, x2 = 88 + (i + 1) * 1.35, top = 1.5 * (i + 1);
      this._box(1.35, top, 8, MAT.stoneLight, (x1 + x2) / 2, top / 2, 32);
      this._surface(x1, 28, x2, 36, top);
    }
    // Treppe Ulu Beden (x -88 -> -98.8, z -84..-76 — südlich des Turms)
    for (let i = 0; i < 8; i++) {
      const x1 = -88 - i * 1.35, x2 = -88 - (i + 1) * 1.35, top = 1.5 * (i + 1);
      this._box(1.35, top, 8, MAT.stoneLight, (x1 + x2) / 2, top / 2, -80);
      this._surface(x2, -84, x1, -76, top);
    }
  }

  _landmarks() {
    // Ulu Cami (Große Moschee), (-20,-10)
    this._box(16, 8, 12, MAT.stoneLight, -20, 4, -10);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(4, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), MAT.dome);
    dome.position.set(-20, 8, -10);
    this.scene.add(dome);
    this._cyl(0.9, 1.1, 18, MAT.stoneLight, -30, 9, -18, 8);
    const minTop = new THREE.Mesh(new THREE.ConeGeometry(1.4, 3, 8), MAT.dome);
    minTop.position.set(-30, 19.5, -18);
    this.scene.add(minTop);
    this._collider(-28, -16, -12, -4, 0, 8, false);
    this.landmarks['Ulu Cami'] = { x: -20, z: -10 };

    // Hasan Paşa Hanı (Karawanserei), (20,-20): Innenhof mit Arkaden
    // Die Südmauer hat ein 6 m breites Tor (Eingang), damit man hineinkommt.
    const hx = 20, hz = -20;
    this._box(22, 4, 1.5, MAT.stoneLight, hx, 2, hz - 11);
    this._box(8, 4, 1.5, MAT.stoneLight, hx - 7, 2, hz + 11);
    this._box(8, 4, 1.5, MAT.stoneLight, hx + 7, 2, hz + 11);
    this._box(1.5, 4, 22, MAT.stoneLight, hx - 11, 2, hz);
    this._box(1.5, 4, 22, MAT.stoneLight, hx + 11, 2, hz);
    this._collider(hx - 11, hz - 11.8, hx + 11, hz - 9.5, 0, 4, false);
    this._collider(hx - 11, hz + 9.5, hx - 3, hz + 11.8, 0, 4, false);
    this._collider(hx + 3, hz + 9.5, hx + 11, hz + 11.8, 0, 4, false);
    this._collider(hx - 11.8, hz - 11, hx - 9.5, hz + 11, 0, 4, false);
    this._collider(hx + 9.5, hz - 11, hx + 11.8, hz + 11, 0, 4, false);
    // Arkaden-Bögen als Säulen im Hof
    for (let i = -1; i <= 1; i++) {
      this._cyl(0.5, 0.6, 3.4, MAT.stone, hx + i * 7, 1.7, hz - 8, 8);
      this._cyl(0.5, 0.6, 3.4, MAT.stone, hx + i * 7, 1.7, hz + 8, 8);
    }
    this.landmarks['Hasan Paşa Hanı'] = { x: hx, z: hz };

    // Surp Giragos (armenische Kirche), (-40,30)
    this._box(12, 7, 10, MAT.white, -40, 3.5, 30);
    const dome2 = new THREE.Mesh(new THREE.SphereGeometry(3, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), MAT.dome);
    dome2.position.set(-40, 7, 30);
    this.scene.add(dome2);
    this._collider(-46, 25, -34, 35, 0, 7, false);
    this.landmarks['Surp Giragos'] = { x: -40, z: 30 };

    // Meryem Ana (syrische Kirche), (40,40)
    this._box(10, 6, 8, MAT.white, 40, 3, 40);
    const dome3 = new THREE.Mesh(new THREE.SphereGeometry(2.4, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), MAT.dome);
    dome3.position.set(40, 6, 40);
    this.scene.add(dome3);
    this._cyl(1, 1.2, 10, MAT.white, 47, 5, 40, 8);
    this._collider(35, 36, 45, 44, 0, 6, false);
    this.landmarks['Meryem Ana'] = { x: 40, z: 40 };

    // Dört Ayaklı Minare (Vierbeiniges Minarett), (10,50)
    for (const [dx, dz] of [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]]) {
      this._cyl(0.5, 0.6, 8, MAT.stoneLight, 10 + dx, 4, 50 + dz, 8);
    }
    this._box(5, 1, 5, MAT.stoneLight, 10, 8.5, 50);
    this._cyl(0.8, 1, 6, MAT.stoneLight, 10, 12, 50, 8);
    const minCone = new THREE.Mesh(new THREE.ConeGeometry(1.3, 2.5, 8), MAT.dome);
    minCone.position.set(10, 16.2, 50);
    this.scene.add(minCone);
    // Säulen sind kletterbar, Plattform oben begehbar
    this._collider(8, 48, 12, 52, 0, 8, true);
    this._surface(8, 48, 12, 52, 8);
    this.landmarks['Dört Ayaklı Minare'] = { x: 10, z: 50, top: 8 };
  }

  _houses() {
    const rand = this._rand;
    const streets = [-70, -35, 0, 35, 70];
    const onStreet = (v) => streets.some((s) => Math.abs(v - s) < 5.5);
    const nearLandmark = (x, z) => {
      for (const k of Object.keys(this.landmarks)) {
        const L = this.landmarks[k];
        if (Math.abs(x - L.x) < 13 && Math.abs(z - L.z) < 13) return true;
      }
      return false;
    };
    let placed = 0;
    for (let gx = -91; gx <= 91 && placed < 70; gx += 13) {
      for (let gz = -91; gz <= 91 && placed < 70; gz += 13) {
        const x = gx + (rand() - 0.5) * 6;
        const z = gz + (rand() - 0.5) * 6;
        if (onStreet(x) || onStreet(z)) continue;
        if (nearLandmark(x, z)) continue;
        if (Math.abs(x - 20) < 10 && Math.abs(z + 8) < 10) continue; // Spawn
        if (Math.hypot(x, z - 10) < 20) continue; // Marktplatz frei
        const w = 7 + rand() * 4, d = 7 + rand() * 4;
        const low = rand() < 0.35; // Parkour-Dächer, 2,2 m hoch (mit Sprung erreichbar)
        const h = low ? 2.2 : 6 + rand() * 3.5;
        const mat = rand() < 0.6 ? MAT.basaltLight : MAT.stone;
        const house = this._box(w, h, d, mat, x, h / 2, z);
        house.castShadow = true;
        // Dachabschluss
        this._box(w + 0.6, 0.4, d + 0.6, low ? MAT.roof : MAT.copper, x, h + 0.2, z);
        if (low) {
          this._surface(x - w / 2, z - d / 2, x + w / 2, z + d / 2, h + 0.4);
        } else {
          this._collider(x - w / 2, z - d / 2, x + w / 2, z + d / 2, 0, h, false);
        }
        // Fenster als helle Flecken
        if (rand() < 0.7) this._box(0.2, 1, 1.4, MAT.gold, x + w / 2 + 0.05, h * 0.6, z);
        placed++;
      }
    }
  }

  _market() {
    const stallColors = [MAT.red, MAT.teal, MAT.green, MAT.copper, MAT.white, MAT.red];
    const spots = [[-9, 4], [9, 4], [-9, 16], [9, 16], [0, 0], [0, 20]];
    spots.forEach(([x, z], i) => {
      this._box(3, 1, 2, MAT.wood, x, 0.5, z);
      this._box(3.2, 0.15, 2.4, stallColors[i], x, 2.4, z);
      for (const [dx, dz] of [[-1.4, -1], [1.4, -1], [-1.4, 1], [1.4, 1]]) {
        this._cyl(0.07, 0.07, 2.4, MAT.woodDark, x + dx, 1.2, z + dz, 6);
      }
      // Waren: Gewürzsäcke und Kupferwaren
      this._box(0.5, 0.4, 0.5, MAT.copper, x - 0.8, 1.2, z);
      this._box(0.4, 0.5, 0.4, MAT.gold, x + 0.7, 1.25, z);
      this._collider(x - 1.6, z - 1.2, x + 1.6, z + 1.2, 0, 1, false);
    });
    // Brunnen auf dem Marktplatz
    this._cyl(2, 2.3, 1, MAT.stoneLight, 0, 0.5, 10, 12);
    this._cyl(1.7, 1.7, 0.2, MAT.water, 0, 1.05, 10, 12);
    this._collider(-2.3, 7.7, 2.3, 12.3, 0, 1, false);
    this.landmarks['Basar'] = { x: 0, z: 10 };
  }

  _tree(x, z, s) {
    const g = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22 * s, 0.35 * s, 2.6 * s, 7), MAT.woodDark);
    trunk.position.y = 1.3 * s;
    g.add(trunk);
    const f1 = new THREE.Mesh(new THREE.SphereGeometry(1.8 * s, 10, 8), MAT.leaf);
    f1.position.y = 3.4 * s;
    g.add(f1);
    const f2 = new THREE.Mesh(new THREE.SphereGeometry(1.2 * s, 10, 8), MAT.leafDark);
    f2.position.set(0.8 * s, 4.2 * s, 0.4 * s);
    g.add(f2);
    g.position.set(x, 0, z);
    this.scene.add(g);
    this._trees.push({ group: g, phase: this._rand() * Math.PI * 2 });
    return g;
  }

  _gardens() {
    const rand = this._rand;
    // Bewässerungskanäle
    for (const z of [-30, 25]) {
      const canal = new THREE.Mesh(new THREE.PlaneGeometry(66, 1.6), MAT.water);
      canal.rotation.x = -Math.PI / 2;
      canal.position.set(143, 0.06, z);
      this.scene.add(canal);
    }
    // Bäume (Feigen, Maulbeere, Walnuss)
    for (let i = 0; i < 42; i++) {
      const x = 110 + rand() * 64;
      const z = -68 + rand() * 136;
      if (Math.abs(z + 30) < 3 || Math.abs(z - 25) < 3) continue;
      if (Math.hypot(x - 130, z - 20) < 8) continue;
      if (Math.hypot(x - 112, z - 26) < 6) continue;
      this._tree(x, z, 0.8 + rand() * 0.7);
    }
    // Gartenhütten (niedrig, begehbares Dach)
    for (const [x, z] of [[120, -40], [150, 40], [160, -15]]) {
      this._box(5, 2.5, 4, MAT.wood, x, 1.25, z);
      this._surface(x - 2.5, z - 2, x + 2.5, z + 2, 2.5);
    }
    // Pîr Xelîls Hütte (größer, mit Kräutergarten)
    this._box(7, 3, 5, MAT.stoneLight, 130, 1.5, 20);
    this._box(7.6, 0.3, 5.6, MAT.roof, 130, 3.1, 20);
    this._surface(126.5, 17.5, 133.5, 22.5, 3.1);
    for (let i = 0; i < 5; i++) {
      this._box(0.8, 0.5, 0.8, MAT.leaf, 124 + i * 1.4, 0.25, 26);
    }
    this.landmarks['Hevsel-Gärten'] = { x: 142, z: 0 };
    this.landmarks['Pîr Xelîls Hütte'] = { x: 130, z: 20 };
    // Heuhaufen für den Sprung des Glaubens (Keçi Burcu)
    const hay = new THREE.Mesh(new THREE.ConeGeometry(3.2, 2.6, 10), MAT.hay);
    hay.position.set(this.haystack.x, 1.3, this.haystack.z);
    this.scene.add(hay);
    const hay2 = new THREE.Mesh(new THREE.ConeGeometry(2.6, 2.2, 10), MAT.hay);
    hay2.position.set(140, 1.1, -10);
    this.scene.add(hay2);
  }

  _riverAndBridge() {
    // Tigris
    const river = new THREE.Mesh(new THREE.PlaneGeometry(54, 280), MAT.water);
    river.rotation.x = -Math.PI / 2;
    river.position.set(212, 0.25, 0);
    this.scene.add(river);
    // Fließ-Streifen (animiert)
    for (let i = 0; i < 5; i++) {
      const strip = new THREE.Mesh(
        new THREE.PlaneGeometry(40, 0.7),
        new THREE.MeshLambertMaterial({ color: 0xbfe8e8, transparent: true, opacity: 0.5 })
      );
      strip.rotation.x = -Math.PI / 2;
      strip.position.set(212, 0.32, -100 + i * 50);
      this.scene.add(strip);
      this._riverStrips.push(strip);
    }
    // On-Gözlü-Brücke (Zehn-Bogen-Brücke): Deck + Pfeiler + Stufen
    this._box(62, 1, 8, MAT.basalt, 207, 3.5, 0);
    for (let i = 0; i < 6; i++) {
      this._box(2, 3.5, 8, MAT.basaltLight, 182 + i * 10, 1.75, 0);
    }
    // Geländer
    this._box(62, 1, 0.4, MAT.basaltLight, 207, 4.5, -3.8);
    this._box(62, 1, 0.4, MAT.basaltLight, 207, 4.5, 3.8);
    this._surface(176, -4, 238, 4, 4);
    // Stufen West (Stadtseite)
    for (let i = 0; i < 4; i++) {
      const x1 = 168 + i * 2, x2 = 170 + i * 2, top = 1 + i;
      this._box(2, top, 8, MAT.stone, (x1 + x2) / 2, top / 2, 0);
      this._surface(x1, -4, x2, 4, top);
    }
    // Stufen Ost (Kırklar-Seite)
    for (let i = 0; i < 4; i++) {
      const x1 = 238 + i * 2, x2 = 240 + i * 2, top = 3 - i;
      this._box(2, Math.max(top, 0.5), 8, MAT.stone, (x1 + x2) / 2, Math.max(top, 0.5) / 2, 0);
      if (top > 0) this._surface(x1, -4, x2, 4, top);
    }
    this.landmarks['On Gözlü Köprü'] = { x: 207, z: 0 };
    this.landmarks['Tigris'] = { x: 212, z: -60 };
  }

  _mountains() {
    const rand = this._rand;
    // Berge von Genç im Norden
    for (let i = 0; i < 6; i++) {
      const x = -220 + i * 85 + rand() * 30;
      const h = 80 + rand() * 50;
      const m = new THREE.Mesh(new THREE.ConeGeometry(55 + rand() * 25, h, 8), MAT.mountain);
      m.position.set(x, h / 2 - 2, -270);
      this.scene.add(m);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(18, h * 0.28, 8), MAT.snow);
      cap.position.set(x, h - h * 0.14 - 2, -270);
      this.scene.add(cap);
    }
    // Kırklar Dağı (Berg der Vierzig) im Osten, hinter dem Tigris
    const k = new THREE.Mesh(new THREE.ConeGeometry(70, 95, 10), MAT.mountain);
    k.position.set(300, 45, 0);
    this.scene.add(k);
    const kcap = new THREE.Mesh(new THREE.ConeGeometry(22, 26, 10), MAT.snow);
    kcap.position.set(300, 80, 0);
    this.scene.add(kcap);
    this.landmarks['Kırklar Dağı'] = { x: 300, z: 0 };
    // Hügel im Süden
    for (const [x, z] of [[-120, 290], [60, 300], [180, 280]]) {
      const m = new THREE.Mesh(new THREE.ConeGeometry(60, 45, 8), MAT.leafDark);
      m.position.set(x, 20, z);
      this.scene.add(m);
    }
  }

  _sky() {
    // Wolken (treiben langsam)
    for (let i = 0; i < 8; i++) {
      const c = new THREE.Group();
      for (let j = 0; j < 3; j++) {
        const s = new THREE.Mesh(
          new THREE.SphereGeometry(6 + this._rand() * 5, 8, 6),
          new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.75 })
        );
        s.position.set(j * 7 - 7, this._rand() * 2, this._rand() * 4);
        s.scale.y = 0.45;
        c.add(s);
      }
      c.position.set(-200 + this._rand() * 400, 55 + this._rand() * 25, -180 + this._rand() * 320);
      this.scene.add(c);
      this._clouds.push(c);
    }
  }

  _collectibleMesh(kind) {
    const g = new THREE.Group();
    if (kind === 'feather') {
      const f = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.7, 6), MAT.feather);
      f.rotation.z = Math.PI / 3;
      g.add(f);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.04, 6, 16), MAT.gold);
      g.add(ring);
    } else if (kind === 'coin') {
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.08, 14), MAT.gold);
      c.rotation.x = Math.PI / 2;
      g.add(c);
    } else {
      // Strophe: leuchtende Schriftrolle
      const s = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.7, 0.1), MAT.verse);
      g.add(s);
      const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.7, 8), MAT.woodDark);
      roll.position.x = 0.32;
      g.add(roll);
    }
    return g;
  }

  _collectibles() {
    const featherSpots = [
      { x: 13, y: 4.2, z: 30, note: 'Dach über dem Basar' },
      { x: 0, y: 13.4, z: -98, note: 'Wehrgang der Nordmauer' },
      { x: 126, y: 2.4, z: -20, note: 'Feigenbaum in den Hevsel-Gärten' },
      { x: 207, y: 5.2, z: 0, note: 'Mitte der Zehn-Bogen-Brücke' },
      { x: 10, y: 9.4, z: 50, note: 'Plattform des Vierbeinigen Minaretts' },
    ];
    for (const s of featherSpots) {
      const mesh = this._collectibleMesh('feather');
      mesh.position.set(s.x, s.y, s.z);
      this.scene.add(mesh);
      this.collectibles.feathers.push({ mesh, x: s.x, y: s.y, z: s.z, taken: false, baseY: s.y, note: s.note });
    }
    const coinSpots = [
      [6, 1, -6], [-14, 1, 22], [30, 1, 8], [-52, 1, -22], [52, 1, 52],
      [-8, 1, 62], [70, 1, -48], [-70, 1, 48], [0, 13.2, 40], [95, 13.2, -40],
      [118, 1, -35], [150, 1, 10], [168, 1, 45], [190, 5, 0], [225, 5, 0], [245, 1, 12],
    ];
    for (const [x, y, z] of coinSpots) {
      const mesh = this._collectibleMesh('coin');
      mesh.position.set(x, y, z);
      this.scene.add(mesh);
      this.collectibles.coins.push({ mesh, x, y, z, taken: false, baseY: y });
    }
    const verseSpots = [
      { x: 130, y: 1.6, z: 24, text: 'Strophe I — „Wer fällt und nicht schreit, dem gehört der Himmel.“' },
      { x: -40, y: 1.6, z: 24, text: 'Strophe II — „Zehn Bögen trägt der Fluss, zehn Siegel trägt der Berg.“' },
      { x: 20, y: 1.6, z: -14, text: 'Strophe III — „Die Nachtigall singt, wo die Ziege über den Gärten wacht.“' },
      { x: 244, y: 1.6, z: 8, text: 'Strophe IV — „Hört einander, über alle Entfernung hinweg — das ist das Siegel.“' },
    ];
    for (const s of verseSpots) {
      const mesh = this._collectibleMesh('verse');
      mesh.position.set(s.x, s.y, s.z);
      this.scene.add(mesh);
      this.collectibles.verses.push({ mesh, x: s.x, y: s.y, z: s.z, taken: false, baseY: s.y, text: s.text });
    }
  }

  // ---------- Abfragen für Spieler / Gegner ----------
  heightAt(x, z) {
    let top = 0;
    for (const s of this.surfaces) {
      if (x >= s.x1 && x <= s.x2 && z >= s.z1 && z <= s.z2 && s.top > top) top = s.top;
    }
    return top;
  }

  // Höchste begehbare Fläche, die nicht mehr als tol über y liegt.
  supportAt(x, z, y, tol) {
    const t = tol === undefined ? 0.7 : tol;
    let top = 0;
    for (const s of this.surfaces) {
      if (x >= s.x1 && x <= s.x2 && z >= s.z1 && z <= s.z2 && s.top <= y + t && s.top > top) top = s.top;
    }
    return top;
  }

  // Horizontale Kollision (AABB). Gibt den getroffenen Collider zurück oder null.
  collide(pos, r, y, h, ignore) {
    let hit = null;
    for (const c of this.colliders) {
      if (c === ignore) continue;
      if (y >= c.y2 - 0.02 || y + h <= c.y1) continue;
      if (pos.x + r > c.x1 && pos.x - r < c.x2 && pos.z + r > c.z1 && pos.z - r < c.z2) {
        const dxl = pos.x + r - c.x1, dxr = c.x2 - (pos.x - r);
        const dzl = pos.z + r - c.z1, dzr = c.z2 - (pos.z - r);
        const m = Math.min(dxl, dxr, dzl, dzr);
        if (m === dxl) pos.x = c.x1 - r;
        else if (m === dxr) pos.x = c.x2 + r;
        else if (m === dzl) pos.z = c.z1 - r;
        else pos.z = c.z2 + r;
        hit = c;
      }
    }
    return hit;
  }

  // Kletterbarer Collider in Blickrichtung, nah genug?
  findClimbable(x, z, y, yaw) {
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    let best = null, bestD = 2.0;
    for (const c of this.colliders) {
      if (!c.climbable || c.y2 < y + 2) continue;
      const cx = (c.x1 + c.x2) / 2, cz = (c.z1 + c.z2) / 2;
      const dx = cx - x, dz = cz - z;
      const dist = Math.hypot(dx, dz);
      if (dist > 14) continue;
      const dot = (dx * fx + dz * fz) / (dist || 1);
      if (dot < 0.4) continue;
      // Abstand zur Collider-Fläche
      const px = Math.max(c.x1, Math.min(x, c.x2));
      const pz = Math.max(c.z1, Math.min(z, c.z2));
      const d = Math.hypot(x - px, z - pz);
      if (d < bestD) { bestD = d; best = c; }
    }
    return best;
  }

  isInHaystack(x, z) {
    return Math.hypot(x - this.haystack.x, z - this.haystack.z) < this.haystack.r;
  }

  // ---------- Animation der Welt ----------
  update(dt, t) {
    for (const s of this._riverStrips) {
      s.position.z += dt * 3;
      if (s.position.z > 130) s.position.z = -130;
    }
    for (const tree of this._trees) {
      tree.group.rotation.z = Math.sin(t * 0.7 + tree.phase) * 0.02;
    }
    for (const c of this._clouds) {
      c.position.x += dt * 1.2;
      if (c.position.x > 260) c.position.x = -260;
    }
    for (const kind of ['feathers', 'coins', 'verses']) {
      for (const c of this.collectibles[kind]) {
        if (c.taken) continue;
        c.mesh.position.y = c.baseY + Math.sin(t * 2 + c.x) * 0.25;
        c.mesh.rotation.y += dt * 1.5;
      }
    }
  }
}
