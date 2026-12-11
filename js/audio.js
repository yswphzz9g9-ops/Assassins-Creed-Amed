// ============================================================
// Assassin's Creed: Amed — js/audio.js
// Sound-Atmosphäre: prozedurale WebAudio-Klänge
// (Wind, generative Duduk-ähnliche Melodie, Glocken)
// + gesprochene Dialoge per Web Speech API (deutsch,
// unterschiedliche Stimmlagen pro Figur). Keine lizenzierte
// Musik, keine kopierten Aufnahmen — alles generiert.
// ============================================================

const VOICE_PITCH = {
  'Rezan': 0.9, 'Zilan': 1.2, 'Heso': 0.6, 'Pîr Xelîl': 0.55,
  'Vartuhi': 1.05, 'Selim Bey': 0.85, 'Erzähler': 1.0,
};

export class AudioEngine {
  constructor(state) {
    this.state = state;
    this.ctx = null;
    this.master = null;
    this._windGain = null;
    this._melodyTimer = null;
    this._started = false;
  }

  init() {
    if (this._started) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.state.muted ? 0 : 0.5;
      this.master.connect(this.ctx.destination);
      this._startWind();
      this._scheduleMelody();
      this._started = true;
    } catch (e) {
      console.warn('Audio nicht verfügbar:', e);
    }
  }

  setMuted(muted) {
    this.state.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : 0.5;
    if (muted) this.stopSpeech();
  }

  _startWind() {
    // Rauschender Wind: gefiltertes weißes Rauschen, langsam atmend
    const len = this.ctx.sampleRate * 2;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320;
    const gain = this.ctx.createGain();
    gain.gain.value = 0.05;
    const lfo = this.ctx.createOscillator();
    lfo.frequency.value = 0.08;
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.value = 0.025;
    lfo.connect(lfoGain);
    lfoGain.connect(gain.gain);
    src.connect(filter); filter.connect(gain); gain.connect(this.master);
    src.start(); lfo.start();
    this._windGain = gain;
  }

  _note(freq, start, dur, vol) {
    // Duduk-ähnlicher Ton: Sinus + leichter Vibrato + Obertöne
    const o = this.ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = freq;
    const o2 = this.ctx.createOscillator();
    o2.type = 'triangle';
    o2.frequency.value = freq * 2;
    const vib = this.ctx.createOscillator();
    vib.frequency.value = 5.5;
    const vibGain = this.ctx.createGain();
    vibGain.gain.value = 4;
    vib.connect(vibGain);
    vibGain.connect(o.frequency);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, start);
    g.gain.linearRampToValueAtTime(vol, start + 0.25);
    g.gain.linearRampToValueAtTime(0.0001, start + dur);
    const g2 = this.ctx.createGain();
    g2.gain.value = 0.25;
    o.connect(g); o2.connect(g2); g2.connect(g);
    g.connect(this.master);
    o.start(start); o2.start(start); vib.start(start);
    o.stop(start + dur + 0.1); o2.stop(start + dur + 0.1); vib.stop(start + dur + 0.1);
  }

  _scheduleMelody() {
    // Generative Melodie in d-Moll-Pentatonik (eigene Komposition)
    const scale = [293.66, 349.23, 392.0, 440.0, 523.25, 587.33, 698.46];
    const playPhrase = () => {
      if (!this.ctx || this.state.muted) return;
      const now = this.ctx.currentTime + 0.1;
      let t = now;
      const notes = 4 + Math.floor(Math.random() * 4);
      let idx = 2 + Math.floor(Math.random() * 3);
      for (let i = 0; i < notes; i++) {
        idx += Math.floor(Math.random() * 3) - 1;
        idx = Math.max(0, Math.min(scale.length - 1, idx));
        const dur = 0.9 + Math.random() * 1.4;
        this._note(scale[idx], t, dur, 0.10);
        t += dur * 0.75;
      }
      // Tiefe Glocke ab und zu (Muezzin-/Kirchen-Ferne)
      if (Math.random() < 0.3) {
        this._note(110, now + 1, 4, 0.06);
        this._note(164.8, now + 1.2, 4, 0.04);
      }
    };
    const loop = () => {
      playPhrase();
      this._melodyTimer = setTimeout(loop, 9000 + Math.random() * 9000);
    };
    loop();
  }

  playEffect(name) {
    if (!this.ctx || this.state.muted) return;
    const now = this.ctx.currentTime;
    if (name === 'pickup' || name === 'coin') {
      this._note(name === 'coin' ? 1046.5 : 880, now, 0.4, 0.12);
      this._note(1318.5, now + 0.08, 0.5, 0.10);
    } else if (name === 'success') {
      [523.25, 659.25, 783.99].forEach((f, i) => this._note(f, now + i * 0.15, 0.8, 0.12));
    } else if (name === 'sync') {
      this._note(392, now, 1.6, 0.10);
      this._note(587.33, now + 0.1, 1.6, 0.08);
    } else if (name === 'hurt') {
      this._note(110, now, 0.4, 0.14);
    }
  }

  speak(speaker, text) {
    if (this.state.muted || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'de-DE';
      u.pitch = VOICE_PITCH[speaker] || 1.0;
      u.rate = 0.95;
      const voices = window.speechSynthesis.getVoices();
      const de = voices.find((v) => v.lang && v.lang.toLowerCase().startsWith('de'));
      if (de) u.voice = de;
      window.speechSynthesis.speak(u);
    } catch (e) {
      console.warn('Sprachausgabe fehlgeschlagen:', e);
    }
  }

  stopSpeech() {
    if ('speechSynthesis' in window) {
      try { window.speechSynthesis.cancel(); } catch (e) { /* ignore */ }
    }
  }
}
