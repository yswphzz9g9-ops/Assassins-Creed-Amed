# Assassin's Creed: Amed — Spiel (Web-Version)

Ein spielbares Open-World-Fanprojekt nach dem Game Design Document
(`../assassins-creed-amed-gdd.md`): Diyarbakır (Amed) 1578, Rezan aus
Genç, der Orden der Ältesten und die Tafel der Vielstimmigkeit.

**Wichtig:** Original-Fanprojekt. Keine Ubisoft-Assets, keine
lizenzierte Musik, keine kopierten Modelle/Texte. Alle 3D-Modelle
sind prozedural aus Three.js-Geometrie gebaut, alle Dialoge und
Melodien sind eigene, generierte Werke.

## Starten

Es ist kein Build-Schritt nötig — nur ein Browser und Internet
(Three.js wird per CDN geladen):

**Option A — Datei direkt öffnen:**
`index.html` im Browser öffnen (Doppelklick). Hinweis: Manche
Browser blockieren ES-Module über `file://`. Dann Option B nutzen.

**Option B — lokaler Server (empfohlen):**
```bash
cd amed-game
python3 -m http.server 8000
# dann im Browser: http://localhost:8000
```

**Option C — GitHub Pages:**
Dieses Verzeichnis in ein GitHub-Repository legen und unter
*Settings → Pages* den Branch veröffentlichen. Das Spiel läuft
dann unter `https://<nutzer>.github.io/<repo>/`.

## Steuerung

| Eingabe | Aktion |
|---|---|
| W A S D / Pfeile | Laufen |
| Maus ziehen | Kamera drehen |
| Mausrad | Kamera-Zoom |
| Leertaste | Springen — an kletterbaren Mauern/Türmen: Klettern |
| Shift | Sprinten |
| C | Schleichen (Wachen sehen dich schwerer) |
| F | Versteckte Klinge (Angriff, lautlos von hinten) |
| E | Adlerblick (Wachen rot, Ziele golden) |
| Q | Baz, der Adler, markiert Wachen |
| V | Zuhören — was sagt die Stadt hier? |
| M | Weltkarte (Schnellreise zu synchronisierten Türmen) |
| P / Esc | Pause / Cutscene überspringen |

**Touch (Handy):** Joystick links unten, Buttons rechts
(Springen, Angriff, Adler, Schleichen, Baz, Zuhören, Karte).

## Was spielbar ist

- **Offene Welt:** Die schwarze Stadt Amed mit 5,5-km-Basaltmauer,
  Türmen (Ulu Beden, Keçi Burcu, Yedi Kardeş), Ulu Cami,
  Hasan Paşa Hanı, Surp Giragos, Meryem Ana, Dört Ayaklı Minare,
  Basar, Hevsel-Gärten, On-Gözlü-Brücke über den Tigris und
  Kırklar Dağı am Horizont.
- **Akt I (4 Missionen):** Synchronisation auf dem Keçi Burcu →
  5 Adlerfedern sammeln → 3 Wachen des Ordens ausschalten →
  Sprung des Glaubens in den Heuhaufen. Danach freies Spiel mit
  Rang-Bildschirm.
- **Stealth:** 6 patrouillierende Janitscharen mit Sichtkegeln und
  Alarmstufen (ruhig / misstrauisch / Alarm). Lautlose
  Eliminierungen geben Bonuspunkte.
- **Sammelobjekte:** 5 Adlerfedern, 16 Akçe-Münzen, 4 Strophen
  von Sûzan Sûzî (jede mit eigenem Text).
- **Cutscenes:** Intro, vor jeder Mission und Finale — deutsche
  Untertitel, gesprochene Dialoge (Web Speech API), überspringbar.
- **Weltkarte (M):** Pergament-Karte mit Spielerposition,
  Missionsziel, Wachen, Sammelobjekten, Zoom und Schnellreise.
- **HUD:** Gesundheit, Punkte, Missionsziel, Kompass, Minimap.
- **Tag-Nacht-Zyklus:** Sonne, Dämmerung, Sterne (6 Minuten/Tag).
- **Audio:** Wind, generative Melodie, Glocken, gesprochene
  Dialoge — Stumm-Button oben rechts.

## Projektstruktur

```
amed-game/
├── index.html          Einstieg (Three.js per CDN, Import-Map)
├── css/
│   └── style.css       Basalt-Schwarz + Gold, HUD, Touch-UI
├── js/
│   ├── main.js         Renderer, Kamera, Licht, Tag/Nacht, Schleife
│   ├── state.js        Spielzustand + Event-Bus
│   ├── world.js        Stadt, Mauer, Türme, Gärten, Brücke, Tigris
│   ├── player.js       Rezan: Modell, Animation, Bewegung, Klettern, Baz
│   ├── guards.js       Wachen: Patrouille, Sichtkegel, Alarm, Kampf
│   ├── missions.js     Akt I: 4 Missionen + Sammelobjekte
│   ├── map.js          Aufklappbare Weltkarte + Schnellreise
│   ├── cutscenes.js    Cutscene-Spieler + Dialoge (deutsch)
│   ├── audio.js        WebAudio-Atmosphäre + Sprachausgabe
│   └── hud.js          HUD, Minimap, Kompass, Touch-Steuerung
├── game-readme.md      Diese Datei
└── .gitignore
```

## Bekannte Grenzen / nächste Schritte

- Die Sprachausgabe nutzt die Stimmen des jeweiligen Browsers
  (Web Speech API). Ohne deutsche Stimme fallen die Dialoge auf
  Untertitel zurück.
- Die Welt ist eine stilisierte, begehbare Miniatur-Ameds
  (ca. 260 × 220 m Spielfläche), kein 1:1-Abbild der 5,5-km-Mauer.
- Noch nicht enthalten (Ausblick aus dem GDD): Akte II–V,
  spielbare Zilan-Sequenzen, Gilden-System, Diplomatie-Dialoge,
  Genç als zweite Region, Edin-Tigris-Kammer.
