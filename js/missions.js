// ============================================================
// Assassin's Creed: Amed — js/missions.js
// Akt I (nach GDD): Synchronisation, Adlerfedern,
// Wachen des Ordens, Sprung des Glaubens — danach freies Spiel
// mit Sammelobjekten (Akçe, Strophen von Sûzan Sûzî).
// ============================================================
import { bus, S } from './state.js';

export const MISSIONS = [
  {
    id: 'sync',
    title: 'Synchronisation',
    objective: 'Erklimme den Keçi Burcu und synchronisiere dich (bleib oben stehen).',
    cutscene: 'm1',
    briefing: 'Vartuhi: „Die Klinge ist bereit. Steig auf den Keçi Burcu — von dort sieht man die ganze Stadt. Und die Stadt sieht dich.“',
  },
  {
    id: 'feathers',
    title: 'Die Federn des Adlers',
    objective: 'Sammle 5 Adlerfedern in der Stadt, den Gärten und auf der Brücke.',
    cutscene: 'm2',
    briefing: 'Heso: „Baz hat Federn verloren, wo er geflogen ist. Fünf Stück. Jede zeigt dir einen Weg, den nur ein Adler kennt.“',
  },
  {
    id: 'guards',
    title: 'Die Wachen des Ordens',
    objective: 'Schalte 3 Wachen des Ordens aus — lautlos ist besser (Taste F / Angriff-Button).',
    cutscene: 'm3',
    briefing: 'Selim Bey: „Meine eigenen Männer dienen dem Orden. Drei von ihnen patrouillieren den Basar. Mach es leise, Rezan.“',
  },
  {
    id: 'leap',
    title: 'Sprung des Glaubens',
    objective: 'Springe vom Keçi Burcu in den Heuhaufen darunter.',
    cutscene: 'm4',
    briefing: 'Zilan: „Die Nachtigall singt, wo die Ziege über den Gärten wacht. Komm zum Turm — und spring. Ich glaube an dich.“',
  },
];

export class MissionManager {
  constructor(deps) {
    this.world = deps.world;
    this.player = deps.player;
    this.guards = deps.guards;
    this.hud = deps.hud;
    this.cutscenes = deps.cutscenes;
    this.audio = deps.audio;
    this.state = deps.state;
    this.index = -1;
    this.syncTimer = 0;
    this._syncAnnounced = false;
    bus.on('guardKilled', (d) => this._onGuardKilled(d));
    bus.on('haystack', () => this._onHaystack());
    bus.on('fastTravel', (d) => this._onFastTravel(d));
  }

  start() {
    this._nextMission();
  }

  get current() {
    return MISSIONS[this.index] || null;
  }

  _nextMission() {
    this.index++;
    if (this.index >= MISSIONS.length) {
      this._finishAct();
      return;
    }
    const m = MISSIONS[this.index];
    this.state.missionIndex = this.index;
    this.hud.setObjective(`${m.title}: ${m.objective}`);
    this.hud.toast(`Neue Mission: ${m.title}`);
    this.audio.speak('Erzähler', m.briefing);
    if (m.cutscene) this.cutscenes.play(m.cutscene);
  }

  _completeMission() {
    const m = MISSIONS[this.index];
    this.state.score += 100;
    this.hud.setScore(this.state.score);
    this.hud.toast(`Mission abgeschlossen: ${m.title}  (+100 Punkte)`);
    this.audio.playEffect('success');
    this._nextMission();
  }

  _finishAct() {
    this.state.finished = true;
    this.state.missionIndex = 99;
    this.hud.setObjective('Freies Spiel: Sammle Akçe und die Strophen von Sûzan Sûzî. Die Stadt gehört dir.');
    this.cutscenes.play('finale', () => {
      const rank = this._rank();
      this.hud.showRank(this.state.score, rank, {
        feathers: this.state.feathers,
        akce: this.state.akce,
        verses: this.state.verses,
        stealth: this.state.guardsKilledStealth,
        deaths: this.state.deaths,
      });
    });
  }

  _rank() {
    const s = this.state.score;
    if (s >= 900) return 'S — Legende von Amed';
    if (s >= 650) return 'A — Meister der Verborgenen';
    if (s >= 450) return 'B — Sohn der Berge';
    return 'C — Der Weg beginnt';
  }

  _onGuardKilled(d) {
    this.state.guardsKilled++;
    if (d.stealth) {
      this.state.guardsKilledStealth++;
      this.state.score += 50;
      this.hud.toast('Lautlose Eliminierung! +50 Punkte');
    } else {
      this.state.score += 20;
      this.hud.toast('Wache ausgeschaltet. +20 Punkte');
    }
    this.hud.setScore(this.state.score);
    if (this.current && this.current.id === 'guards' && this.state.guardsKilled >= 3) {
      this._completeMission();
    }
  }

  _onHaystack() {
    if (this.current && this.current.id === 'leap') {
      this._completeMission();
    } else {
      this.hud.toast('Sprung des Glaubens! Die Heu federt deinen Fall.');
      this.state.score += 25;
      this.hud.setScore(this.state.score);
    }
  }

  _onFastTravel(d) {
    // Schnellreise nur zu synchronisierten Türmen (GDD: Synchronisation)
    if (d && d.syncId && !this.state.synced.has(d.syncId)) {
      this.hud.toast('Dieser Turm ist noch nicht synchronisiert.');
      return;
    }
  }

  _checkSync(dt) {
    const p = this.player.pos;
    for (const sp of this.world.syncPoints) {
      const d = Math.hypot(p.x - sp.x, p.z - sp.z);
      const onTop = p.y >= sp.top - 1.2;
      if (d < 6 && onTop) {
        if (!this.state.synced.has(sp.id)) {
          this.syncTimer += dt;
          this.hud.setObjective(`Synchronisiere ${sp.name} … ${Math.ceil(2 - this.syncTimer)}`);
          if (this.syncTimer >= 2) {
            this.state.synced.add(sp.id);
            this.state.score += 50;
            this.hud.setScore(this.state.score);
            this.hud.toast(`${sp.name} synchronisiert! Schnellreise freigeschaltet. +50 Punkte`);
            this.audio.playEffect('sync');
            if (this.current && this.current.id === 'sync' && sp.id === 'keci') {
              this._completeMission();
              return;
            }
            this.hud.setObjective(this.current ? `${this.current.title}: ${this.current.objective}` : '');
          }
          return;
        }
      }
    }
    this.syncTimer = 0;
  }

  _checkPickups() {
    const p = this.player.pos;
    const c = this.world.collectibles;
    for (const f of c.feathers) {
      if (!f.taken && Math.hypot(p.x - f.x, p.z - f.z) < 1.8 && Math.abs(p.y - f.y) < 2.5) {
        f.taken = true;
        f.mesh.visible = false;
        this.state.feathers++;
        this.state.score += 25;
        this.hud.setScore(this.state.score);
        this.hud.toast(`Adlerfeder gefunden (${this.state.feathers}/5) — ${f.note}. +25 Punkte`);
        this.audio.playEffect('pickup');
        if (this.current && this.current.id === 'feathers' && this.state.feathers >= 5) this._completeMission();
      }
    }
    for (const coin of c.coins) {
      if (!coin.taken && Math.hypot(p.x - coin.x, p.z - coin.z) < 1.6 && Math.abs(p.y - coin.y) < 2.5) {
        coin.taken = true;
        coin.mesh.visible = false;
        this.state.akce++;
        this.state.score += 10;
        this.hud.setScore(this.state.score);
        this.hud.toast(`Akçe gefunden (${this.state.akce}/16). +10 Punkte`);
        this.audio.playEffect('coin');
      }
    }
    for (const v of c.verses) {
      if (!v.taken && Math.hypot(p.x - v.x, p.z - v.z) < 2 && Math.abs(p.y - v.y) < 2.5) {
        v.taken = true;
        v.mesh.visible = false;
        this.state.verses++;
        this.state.score += 100;
        this.hud.setScore(this.state.score);
        this.hud.toast(`${v.text}  (+100 Punkte)`);
        this.audio.speak('Heso', v.text);
      }
    }
  }

  update(dt) {
    if (!this.state.started || this.state.cutscene) return;
    this._checkSync(dt); // Synchronisation jederzeit möglich
    this._checkPickups();
  }
}
