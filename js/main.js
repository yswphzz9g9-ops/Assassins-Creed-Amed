// ============================================================
// Assassin's Creed: Amed — js/main.js
// Einstieg: Renderer, Kamera, Licht, Tag-Nacht-Zyklus,
// Eingaben (Tastatur/Maus/Touch), Spiel-Schleife.
// Start: Menü -> Intro-Cutscene -> Akt I -> freies Spiel.
// ============================================================
import * as THREE from 'three';
import { S, bus } from './state.js';
import { World } from './world.js';
import { Player } from './player.js';
import { GuardManager } from './guards.js';
import { MissionManager } from './missions.js';
import { WorldMap } from './map.js';
import { CutscenePlayer } from './cutscenes.js';
import { AudioEngine } from './audio.js';
import { HUD } from './hud.js';

// ---------- Renderer / Szene ----------
const container = document.getElementById('game-container');
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
container.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87b5d6);
scene.fog = new THREE.Fog(0x87b5d6, 120, 420);

const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 900);
camera.position.set(20, 8, 10);

// ---------- Licht ----------
const sun = new THREE.DirectionalLight(0xfff2d8, 1.2);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -130;
sun.shadow.camera.right = 130;
sun.shadow.camera.top = 130;
sun.shadow.camera.bottom = -130;
sun.shadow.camera.far = 500;
scene.add(sun);
scene.add(sun.target);
const hemi = new THREE.HemisphereLight(0xbfd9ff, 0x4a3a28, 0.7);
scene.add(hemi);

// ---------- Sterne (nachts sichtbar) ----------
const starGeo = new THREE.BufferGeometry();
{
  const pts = [];
  for (let i = 0; i < 500; i++) {
    const a = Math.random() * Math.PI * 2;
    const e = Math.random() * Math.PI * 0.45 + 0.08;
    const r = 420;
    pts.push(Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r, Math.sin(a) * Math.cos(e) * r);
  }
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
}
const starMat = new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, transparent: true, opacity: 0 });
const stars = new THREE.Points(starGeo, starMat);
scene.add(stars);

// ---------- Spiel-Objekte ----------
const world = new World(scene);
const player = new Player(scene, world, S);
const guards = new GuardManager(scene, player, S);
const hud = new HUD(S);
const audio = new AudioEngine(S);
const cutscenes = new CutscenePlayer({ state: S, hud, audio, camera });
const missions = new MissionManager({ world, player, guards, hud, cutscenes, audio, state: S });
const worldMap = new WorldMap({ world, player, guards, missions, hud, state: S });

// ---------- Eingaben ----------
const input = hud.input;
let camDist = 7.5;

const keys = {};
window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  keys[e.code] = true;
  if (e.code === 'Space') { input.jumpPressed = true; e.preventDefault(); }
  if (e.code === 'KeyF') player.attack();
  if (e.code === 'KeyE') toggleEagle();
  if (e.code === 'KeyC') toggleSneak();
  if (e.code === 'KeyV') doInteract();
  if (e.code === 'KeyM') worldMap.toggle();
  if (e.code === 'KeyQ') bus.emit('bazMark');
  if (e.code === 'KeyP' || e.code === 'Escape') {
    if (S.cutscene) cutscenes.skip();
    else if (S.mapOpen) worldMap.close();
    else togglePause();
  }
  syncKeys();
});
window.addEventListener('keyup', (e) => {
  keys[e.code] = false;
  syncKeys();
});
function syncKeys() {
  input.forward = !!(keys['KeyW'] || keys['ArrowUp']);
  input.back = !!(keys['KeyS'] || keys['ArrowDown']);
  input.left = !!(keys['KeyA'] || keys['ArrowLeft']);
  input.right = !!(keys['KeyD'] || keys['ArrowRight']);
  input.sprint = !!(keys['ShiftLeft'] || keys['ShiftRight']);
}

// Maus: Kamera drehen (Ziehen), Zoom per Rad
let dragging = false, lastX = 0, lastY = 0;
renderer.domElement.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'touch') return; // Touch läuft über HUD-Buttons
  dragging = true; lastX = e.clientX; lastY = e.clientY;
});
window.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  const dx = e.clientX - lastX, dy = e.clientY - lastY;
  lastX = e.clientX; lastY = e.clientY;
  player.camYaw -= dx * 0.005;
  player.camPitch = Math.max(-0.1, Math.min(1.1, player.camPitch + dy * 0.004));
});
window.addEventListener('pointerup', () => { dragging = false; });
renderer.domElement.addEventListener('wheel', (e) => {
  camDist = Math.max(5, Math.min(12, camDist + e.deltaY * 0.01));
}, { passive: true });

// Touch-Aktionen aus dem HUD
window.addEventListener('game-attack', () => player.attack());
window.addEventListener('game-eagle', () => toggleEagle());
window.addEventListener('game-interact', () => doInteract());
window.addEventListener('game-map', () => worldMap.toggle());
window.addEventListener('game-sneak', () => toggleSneak());
window.addEventListener('game-baz', () => { bus.emit('bazMark'); hud.toast('Baz kreist über dir und markiert die Wachen.'); });

// ---------- Aktionen ----------
function toggleEagle() {
  S.eagleVision = !S.eagleVision;
  document.getElementById('eagle-overlay').classList.toggle('on', S.eagleVision);
  renderer.domElement.style.filter = S.eagleVision ? 'grayscale(0.55) contrast(1.15) brightness(0.95)' : '';
  hud.toast(S.eagleVision ? 'Adlerblick: Wachen leuchten rot, Ziele golden.' : 'Adlerblick aus.');
}

function toggleSneak() {
  player.sneak = !player.sneak;
  hud.toast(player.sneak ? 'Du schleichst — Wachen sehen dich schwerer.' : 'Du läufst wieder normal.');
}

function doInteract() {
  // „Zuhören"-Mechanik (GDD): Was sagt die Stadt hier?
  const p = player.pos;
  let best = null, bestD = 30;
  for (const name of Object.keys(world.landmarks)) {
    const L = world.landmarks[name];
    const d = Math.hypot(p.x - L.x, p.z - L.z);
    if (d < bestD) { bestD = d; best = name; }
  }
  const lines = {
    'Basar': '„Kupfer aus Erzincan! Safran, so rot wie die Sonne über dem Tigris!“',
    'Ulu Cami': 'Stille. Nur das Rascheln von Gebetsteppichen und ferner Gesang.',
    'Hasan Paşa Hanı': '„Ein Karawanenführer erzählt: In Bitlis verhandeln die Fürsten wieder.“',
    'Surp Giragos': 'Hammerschläge aus Vartuhis Schmiede. Irgendwo singt jemand auf Armenisch.',
    'Meryem Ana': 'Glocken. Ein alter Mann betet auf Aramäisch — der ältesten Sprache der Stadt.',
    'Hevsel-Gärten': 'Feigen, Maulbeeren, das Plätschern der Kanäle. Pîr Xelîl summt ein altes Lied.',
    'On Gözlü Köprü': 'Der Tigris rauscht unter zehn Bögen. Man sagt, hier singt nachts Sûzan Sûzî.',
    'Keçi Burcu': 'Wind über den Gärten. Von hier sieht man die ganze schwarze Stadt.',
    'Ulu Beden': 'Der größte Turm der Mauer. Unter dir: 5,5 Kilometer Basalt.',
  };
  if (best) hud.toast(`${best}: ${lines[best] || 'Die Stadt atmet. Irgendwo lacht jemand.'}`);
  else hud.toast('Du hörst zu. Die Stadt flüstert — aber hier ist es still.');
}

function togglePause() {
  if (!S.started || S.cutscene) return;
  S.paused = !S.paused;
  hud.showPause(S.paused);
}

// ---------- Events ----------
bus.on('playerHurt', (d) => {
  hud.setHealth(d.hp, S.maxHealth);
  hud.flashDamage();
  audio.playEffect('hurt');
});
bus.on('respawn', () => {
  hud.setHealth(S.health, S.maxHealth);
  hud.toast('Du erwachst am Hasan Paşa Hanı — die Bruderschaft hat dich gefunden.');
});
bus.on('fastTravel', (d) => {
  if (!d || !S.synced.has(d.syncId)) return;
  player.pos.set(d.x, 0, d.z + 4);
  player.vel.set(0, 0, 0);
  hud.toast('Schnellreise abgeschlossen.');
});

// ---------- Menü-Buttons ----------
document.getElementById('start-btn').addEventListener('click', () => {
  document.getElementById('menu').classList.add('hidden');
  document.getElementById('hud').classList.remove('hidden');
  document.getElementById('touch-controls').classList.add('visible');
  S.started = true;
  audio.init();
  hud.setHealth(S.health, S.maxHealth);
  hud.setScore(0);
  hud.setCounts(0, 0);
  hud.setObjective('Die Animus-Synchronisation beginnt …');
  cutscenes.play('intro', () => missions.start());
});
document.getElementById('skip-btn').addEventListener('click', () => cutscenes.skip());
document.getElementById('pause-resume').addEventListener('click', () => togglePause());
document.getElementById('pause-restart').addEventListener('click', () => {
  location.reload();
});
document.getElementById('rank-close').addEventListener('click', () => hud.hideRank());
document.getElementById('mute-btn').addEventListener('click', (e) => {
  audio.setMuted(!S.muted);
  e.currentTarget.textContent = S.muted ? '🔇 Ton aus' : '🔊 Ton an';
});
document.getElementById('eagle-btn').addEventListener('click', () => toggleEagle());
document.getElementById('map-btn').addEventListener('click', () => worldMap.toggle());

// Touch-Erkennung: Joystick/Buttons nur auf Touch-Geräten prominent
if ('ontouchstart' in window) document.body.classList.add('touch');

// ---------- Tag-Nacht-Zyklus ----------
const SKY = {
  night: new THREE.Color(0x0a0e1a),
  dawn: new THREE.Color(0x4a3a4a),
  day: new THREE.Color(0x87b5d6),
  dusk: new THREE.Color(0x8a5a3a),
};
function updateDayNight(dt) {
  S.timeOfDay = (S.timeOfDay + dt / 360) % 1; // 6 Minuten = ein Tag
  const ang = S.timeOfDay * Math.PI * 2;
  const elev = Math.sin(ang); // -1..1
  const dayF = THREE.MathUtils.clamp(elev * 1.6 + 0.25, 0, 1);
  const duskF = Math.max(0, 1 - Math.abs(elev) * 3);
  sun.position.set(Math.cos(ang) * 180, Math.max(20, elev * 220), Math.sin(ang) * 120);
  sun.intensity = 0.15 + dayF * 1.15;
  sun.color.setHex(duskF > 0.4 ? 0xffb36b : 0xfff2d8);
  hemi.intensity = 0.25 + dayF * 0.55;
  const sky = new THREE.Color().copy(SKY.night).lerp(SKY.day, dayF);
  if (duskF > 0) sky.lerp(elev > 0 ? SKY.dusk : SKY.dawn, duskF * 0.6);
  scene.background.copy(sky);
  scene.fog.color.copy(sky);
  starMat.opacity = Math.max(0, 0.9 - dayF * 1.4);
}

// ---------- Kamera (Third-Person) ----------
function updateCamera() {
  if (S.cutscene) return; // Cutscene steuert die Kamera selbst
  const target = new THREE.Vector3(player.pos.x, player.pos.y + 2.0, player.pos.z);
  const cp = player.camPitch, cy = player.camYaw;
  const cx = target.x - Math.sin(cy) * Math.cos(cp) * camDist;
  const cy2 = target.y + Math.sin(cp) * camDist;
  const cz = target.z - Math.cos(cy) * Math.cos(cp) * camDist;
  camera.position.set(cx, Math.max(cy2, 0.6), cz);
  camera.lookAt(target);
}

// ---------- Haupt-Schleife ----------
const clock = new THREE.Clock();
let minimapTimer = 0;

function loop() {
  requestAnimationFrame(loop);
  const dt = Math.min(clock.getDelta(), 0.05);
  if (S.started) S.time += dt;

  if (S.started && !S.paused) {
    updateDayNight(dt);
    player.update(dt, input);
    guards.update(dt);
    missions.update(dt);
    world.update(dt, S.time);
    cutscenes.update(dt);
    updateCamera();
    // HUD (Minimap throtteln)
    minimapTimer += dt;
    if (minimapTimer > 0.15) {
      minimapTimer = 0;
      hud.setCounts(S.akce, S.feathers);
      hud.updateCompass(player.camYaw);
      hud.drawMinimap(world, player, guards, missions);
      if (S.mapOpen) worldMap.render();
    }
    // Adlerblick: Sammelobjekte pulsieren
    if (S.eagleVision) {
      for (const kind of ['feathers', 'coins', 'verses']) {
        for (const c of world.collectibles[kind]) {
          if (!c.taken) c.mesh.scale.setScalar(1 + Math.sin(S.time * 5) * 0.2);
        }
      }
    }
  }
  renderer.render(scene, camera);
  // Jump-Flag nach dem Frame zurücksetzen (Einmal-Taste)
  input.jumpPressed = false;
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// Startbild: Kamera über der Stadt, bis das Menü startet
camera.position.set(60, 45, 110);
camera.lookAt(0, 8, 0);
loop();
