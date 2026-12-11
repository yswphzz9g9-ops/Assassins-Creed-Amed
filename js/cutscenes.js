// ============================================================
// Assassin's Creed: Amed — js/cutscenes.js
// Filmische Zwischensequenzen in der 3D-Engine:
// Kamera-Fahrten, deutsche Untertitel, gesprochene Dialoge.
// Alle Cutscenes sind überspringbar.
// Dialogtexte sind eigene, originale Texte (GDD-Szene 9 u. a.).
// ============================================================
import { bus } from './state.js';

// Jede Szene: Liste von Shots.
// pos/look: Kameraposition und Blickziel in Weltkoordinaten.
// dur: Dauer in Sekunden. speaker/text: Untertitel + Stimme.
export const CUTSCENES = {
  intro: {
    title: 'Prolog — Der Sohn der Berge',
    shots: [
      { pos: [0, 60, 120], look: [0, 10, 0], dur: 5, speaker: 'Erzähler', text: 'Diyarbakır, heute. Unter den Hevsel-Gärten liegt eine Kammer, älter als jede Stadt. Abstergo sucht sie. Wir müssen sie zuerst finden.' },
      { pos: [-140, 40, -200], look: [-60, 20, -120], dur: 5, speaker: 'Erzähler', text: 'Genç, Herbst 1514. Die Schlacht bei Tschaldiran ist geschlagen. In den Bergen brennen die Häuser der Fürsten.' },
      { pos: [40, 25, 60], look: [0, 8, 0], dur: 5, speaker: 'Rezan', text: 'Ich kam nach Amed, um zu rächen. Ich blieb, um zu verstehen. Mein Name ist Rezan — Sohn von Genç.' },
      { pos: [100, 30, 60], look: [100, 18, 20], dur: 4, speaker: 'Erzähler', text: 'Die schwarze Stadt wartet. Steig hinauf — und sieh sie dir an, wie ein Adler sie sieht.' },
    ],
  },
  m1: {
    title: 'Mission I — Synchronisation',
    shots: [
      { pos: [30, 4, -30], look: [20, 2, -20], dur: 4, speaker: 'Vartuhi', text: 'Die Klinge ist fertig, Rezan. Armenischer Stahl, geschmiedet unter der Surp Giragos. Sie wird dich nicht im Stich lassen.' },
      { pos: [90, 22, 40], look: [100, 18, 20], dur: 4, speaker: 'Vartuhi', text: 'Steig auf den Keçi Burcu. Von dort siehst du die ganze Stadt — und die Stadt sieht dich.' },
    ],
  },
  m2: {
    title: 'Mission II — Die Federn des Adlers',
    shots: [
      { pos: [0, 12, 40], look: [0, 4, 10], dur: 4, speaker: 'Heso', text: 'Baz hat fünf Federn verloren, wo er geflogen ist. Jede Feder zeigt dir einen Weg, den nur ein Adler kennt.' },
      { pos: [120, 10, 0], look: [142, 2, 0], dur: 4, speaker: 'Heso', text: 'Such auf den Dächern, auf der Mauer, in den Gärten — und auf der Brücke über dem Tigris.' },
    ],
  },
  m3: {
    title: 'Mission III — Die Wachen des Ordens',
    shots: [
      { pos: [-10, 6, -10], look: [0, 2, 10], dur: 4, speaker: 'Selim Bey', text: 'Meine eigenen Männer dienen dem Orden, Rezan. Drei von ihnen patrouillieren den Basar.' },
      { pos: [0, 8, 30], look: [0, 1, 10], dur: 4, speaker: 'Selim Bey', text: 'Mach es leise. Ein Schatten, der schreit, ist kein Schatten mehr.' },
    ],
  },
  m4: {
    title: 'Mission IV — Die Nachtigall auf dem Keçi Burcu',
    shots: [
      { pos: [96, 20, 30], look: [100, 18, 20], dur: 5, speaker: 'Zilan', text: 'Die Nachtigall singt, wo die Ziege über den Gärten wacht. Du bist gekommen, Rezanê min.' },
      { pos: [100, 20, 12], look: [106, 2, 24], dur: 5, speaker: 'Zilan', text: 'Unten liegt der Heuhaufen. Spring — und schrei nicht. Wer fällt und nicht schreit, dem gehört der Himmel.' },
      { pos: [106, 6, 40], look: [106, 1, 24], dur: 4, speaker: 'Rezan', text: 'Für Genç. Für Amed. Für dich, Zilan.' },
    ],
  },
  finale: {
    title: 'Finale — Sûzan Sûzî',
    shots: [
      { pos: [180, 12, -30], look: [207, 4, 0], dur: 5, speaker: 'Erzähler', text: 'Morgengrauen auf der Zehn-Bogen-Brücke. Die Stadt erwacht — sechs Völker, vier Sprachen, ein Morgen.' },
      { pos: [207, 8, 10], look: [212, 1, -20], dur: 5, speaker: 'Heso', text: 'Hört einander, über alle Entfernung hinweg — das ist das Siegel. Das Lied endet nicht. Es wartet nur auf die nächste Stimme.' },
      { pos: [250, 20, 30], look: [300, 40, 0], dur: 5, speaker: 'Erzähler', text: 'Akt I ist abgeschlossen. Aber unter dem Kırklar Dağı schläft die Kammer Edin-Tigris — und Abstergo kommt näher.' },
    ],
  },
};

export class CutscenePlayer {
  constructor(deps) {
    this.state = deps.state;
    this.hud = deps.hud;
    this.audio = deps.audio;
    this.camera = deps.camera;
    this.active = null; // {name, shots, index, t, fromPos, fromLook}
    this.onDone = null;
    this._tmpPos = null;
    this._tmpLook = null;
  }

  play(name, onDone) {
    const def = CUTSCENES[name];
    if (!def) { if (onDone) onDone(); return; }
    this.active = { name, shots: def.shots, index: 0, t: 0, fromPos: null, fromLook: null };
    this.onDone = onDone || null;
    this.state.cutscene = true;
    this.hud.showSkip(true);
    this.hud.setObjective(`🎬 ${def.title}`);
    this._startShot();
  }

  _startShot() {
    const shot = this.active.shots[this.active.index];
    this.active.t = 0;
    this.active.fromPos = this.camera.position.clone();
    this.active.fromLook = this._currentLookTarget();
    this.hud.showSubtitle(shot.speaker, shot.text);
    this.audio.speak(shot.speaker, shot.text);
  }

  _currentLookTarget() {
    // Blickziel aus aktueller Kamera-Ausrichtung schätzen
    const dir = new (this.camera.position.constructor)();
    this.camera.getWorldDirection(dir);
    return this.camera.position.clone().add(dir.multiplyScalar(20));
  }

  skip() {
    if (!this.active) return;
    this._end();
  }

  _end() {
    this.active = null;
    this.state.cutscene = false;
    this.hud.showSubtitle(null, null);
    this.hud.showSkip(false);
    this.audio.stopSpeech();
    const cb = this.onDone;
    this.onDone = null;
    if (cb) cb();
  }

  update(dt) {
    if (!this.active) return;
    const shot = this.active.shots[this.active.index];
    this.active.t += dt;
    const k = Math.min(1, this.active.t / shot.dur);
    // Weiche Kamera-Interpolation (ease in-out)
    const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
    const px = this.active.fromPos.x + (shot.pos[0] - this.active.fromPos.x) * e;
    const py = this.active.fromPos.y + (shot.pos[1] - this.active.fromPos.y) * e;
    const pz = this.active.fromPos.z + (shot.pos[2] - this.active.fromPos.z) * e;
    this.camera.position.set(px, py, pz);
    const lx = this.active.fromLook.x + (shot.look[0] - this.active.fromLook.x) * e;
    const ly = this.active.fromLook.y + (shot.look[1] - this.active.fromLook.y) * e;
    const lz = this.active.fromLook.z + (shot.look[2] - this.active.fromLook.z) * e;
    this.camera.lookAt(lx, ly, lz);
    if (k >= 1) {
      this.active.index++;
      if (this.active.index >= this.active.shots.length) this._end();
      else this._startShot();
    }
  }
}
