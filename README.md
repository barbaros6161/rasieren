# rasieren

Ein privates Casino mit Spielgeld für Handy und PC. 17 Spiele und 3 Slots, alles auf Deutsch, komplett offline.

**Es geht nie um echtes Geld.** Die Coins heißen Klingen (KLG), lassen sich in der Wallet beliebig aufladen und haben keinen Wert. Es gibt keine Anmeldung, keinen Server und keine Datensammlung. Spielstände liegen nur auf deinem Gerät.

## Auf dem iPhone installieren

1. Öffne die Adresse der App in Safari.
2. Tippe auf „Teilen“ und dann „Zu Home-Bildschirm hinzufügen“. Ab iOS 26 steckt „Teilen“ hinter „•••“ unten rechts, und es muss „Als Web-App öffnen“ eingeschaltet bleiben.
3. Starte die App einmal mit Internet vom Home-Bildschirm und warte auf „Offline bereit“. Danach läuft sie auch im Flugmodus.

Spiel nur in der installierten App: Safari und die App speichern getrennt. Wenn du die App löschst, sind die Spielstände weg. Sichere sie vorher unter Einstellungen → „Spielstand sichern“.

Am PC geht es in Chrome und Edge über das Installationssymbol in der Adressleiste, oder einfach im Browser.

## Was drin ist

- **Originals:** Dice, Limbo, Mines, Plinko, Keno, Glücksrad, Münzwurf, Turm, Crash, Schere-Stein-Papier, Elfmeter, Überlauf, Parcours, Höher oder Tiefer, Blackjack, Roulette, Baccarat
- **Slots:** Nachtgarten (ruhig), Tiefsee (mittel), Vulkanschmiede (extrem)
- Mehrere Profile, Wallet, Verlauf, Statistik, Auto-Bet, Turbo, eigene Klänge, Tastenkürzel
- Die Auszahlungsquote (RTP) steht in jedem Spiel, die vollständigen Tabellen im Info-Fenster
- Jede Runde lässt sich aus Server-Seed, Client-Seed und Zähler nachrechnen

## Entwicklung

Node 26 oder neuer.

```bash
npm ci
npm run dev        # Entwicklungsserver
npm test           # Rechen-, Speicher- und Regeltests
npm run lint
npm run build      # fertige App in dist/
npm run test:e2e   # Browsertests gegen dist/ (vorher: npx playwright install webkit chromium)
npm run sim        # Vulkanschmiede: 200 Millionen Drehungen
npm run sim:blackjack   # Blackjack: 20 Millionen Hände mit Basisstrategie
```

Jeder Push auf `main` wird geprüft und nur bei grünen Tests veröffentlicht. Auf Abruf installiert `gh workflow run iphone.yml` die App in einem iPhone-Simulator, startet sie ohne Netz und spielt alle Spiele durch.

| Ordner | Inhalt |
| --- | --- |
| `src/core` | Zufall, Beträge, Rundenablauf, Auto-Bet, Speicher, Ton |
| `src/games` | je Spiel ein Ordner: `engine.ts` (reine Regeln), `View.tsx`, `about.tsx` |
| `src/features` | Lobby, Wallet, Profile, Verlauf, Fairness, Einstellungen |
| `e2e` | Browsertests |

Schriften: Inter und Barlow Condensed, beide unter der SIL Open Font License (siehe `public/licenses`).

Die Lizenztexte der verwendeten Bibliotheken sammelt der Build in `dist/licenses/bibliotheken.txt`. In der App stehen alle Lizenzen unter Einstellungen → Über → „Lizenzen anzeigen“.
