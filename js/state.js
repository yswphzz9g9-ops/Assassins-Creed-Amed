// ============================================================
// Assassin's Creed: Amed — js/state.js
// Zentraler Spielzustand + einfacher Event-Bus.
// Original-Code, keine Ubisoft-Assets.
// ============================================================

export const S = {
  started: false,      // Spiel nach Menü gestartet
  paused: false,
  cutscene: false,     // Cutscene läuft -> Eingaben gesperrt
  mapOpen: false,
  eagleVision: false,
  muted: false,
  finished: false,     // Akt I abgeschlossen (Freies Spiel)
  time: 0,             // Spielzeit in Sekunden
  timeOfDay: 0.32,     // 0..1 (0 = Mitternacht, 0.5 = Mittag)
  health: 100,
  maxHealth: 100,
  score: 0,
  akce: 0,             // Münzen
  feathers: 0,         // Adlerfedern (0..5)
  verses: 0,           // Strophen von Sûzan Sûzî (0..4)
  guardsKilled: 0,
  guardsKilledStealth: 0,
  synced: new Set(),   // IDs synchronisierter Türme
  alertLevel: 0,       // 0..100 (höchster Wachen-Alarm)
  missionIndex: -1,
  deaths: 0,
  playSeconds: 0,
};

// Minimaler Event-Bus, damit Module lose gekoppelt bleiben.
export const bus = {
  _listeners: {},
  on(ev, fn) {
    (this._listeners[ev] = this._listeners[ev] || []).push(fn);
  },
  emit(ev, data) {
    const list = this._listeners[ev];
    if (list) for (const fn of list) fn(data);
  },
};
