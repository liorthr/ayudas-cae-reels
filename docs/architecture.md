# Architecture : ayudas-cae-reels

Pipeline de Reels / Shorts verticaux pour **ayudas-cae.es**, repris de `liorthr/permizy-reels`
(mêmes scripts, mêmes garde-fous), avec un nouveau style **papier découpé 2D** à la place de la 3D.
Tout le contenu publié est en **espagnol d'Espagne (tutoiement)** ; le code et la doc restent en français.

## 1. Ce qui est repris tel quel de permizy-reels (adapté à l'espagnol et à Madrid)

| Brique | Fichier(s) | Adaptation |
|---|---|---|
| Voix Edge TTS + WordBoundary, loudnorm -16 LUFS, cache, 3 essais sans repli | `scripts/voice_common.py`, `scripts/tts.py` | voix `es-ES-AlvaroNeural` (à valider à l'étape 2), patch SSL proxy conservé |
| CTA figé (mp3 + SHA-256, jamais régénéré) | `scripts/make_cta.py`, `config/cta.json`, `assets/audio/cta.*` | plus d'épellation lettre à lettre : « Entra en ayudas guion cae punto es » ; l'écran affiche `ayudas-cae.es` morceau par morceau sur les mots `ayudas` / `guion` / `cae` / `punto es` |
| File d'histoires + validateur | `content/stories.json`, `scripts/validate-stories.ts`, `scripts/measure_queue.py` | sources autorisées : boe.es, miteco.gob.es, idae.es, ayudas-cae.es ; liste de formulations interdites en espagnol ; « No somos un organismo público » obligatoire dans les légendes |
| Choix du créneau, programmation à l'avance (+40 min à +36 h) | `scripts/pick-next.ts`, `scripts/lib/history.ts` | fuseau `Europe/Madrid`, créneaux 08h30 / 20h30 |
| Contrôle qualité avant publication | `scripts/qc.ts` | bornes 45-65 s, 1080×1920, h264 30 i/s, AAC 48 kHz stéréo, image clé ≤ 5 s, hash du CTA, son présent pendant le CTA |
| Publishers idempotents (reprise sans doublon) | `publishers/*.ts` | Facebook Reels programmé, YouTube privé + publishAt + containsSyntheticMedia + langue `es`, TikTok brouillon (inbox, Sandbox), Instagram = stub |
| Commentaire avec le lien après la sortie | `scripts/comment-links.ts`, `config/platforms.json` | message en espagnol |
| Rotation du refresh token TikTok → secret GitHub (PAT fin `GH_SECRETS_PAT`) | `scripts/refresh-tokens.ts`, `scripts/lib/github-secrets.ts` | identique |
| Vérification des tokens, Issues automatiques | `scripts/check-tokens.ts`, workflows | identique |
| Historique fusionné (jamais de rebase) | `scripts/merge-history.mjs`, étape « Enregistrer l'historique » | identique, checkout `ref: main` |
| Rapport lisible, garde-fou créneau manqué | `scripts/report.mjs`, `scripts/watchdog.mjs` | heure de Madrid |
| Scripts de connexion qui écrivent directement dans les secrets | `scripts/setup/*.sh` | jamais de secret dans le chat ni sur le disque |
| Journaux expurgés | `publishers/http.ts` (`redact`) | identique |

## 2. Ce qui change : le rendu « papier découpé » 2D

- **Plus de three.js / GL logiciel** : tout est SVG + HTML dans Remotion. Rendu d'une image fixe : < 1 s en local ;
  objectif sur GitHub Actions : **< 8 min par vidéo** (contre 15-25 min en 3D sur permizy). Mesuré à l'étape 3.
- **Textures précalculées** (`scripts/make_textures.py` → `public/textures/*.png`) : grain, fibres kraft, carton ondulé,
  posées en `multiply`. Aucun filtre de bruit calculé à chaque image (c'est ce qui coûte cher en SVG).
- **Ombres portées douces** : 3 niveaux (`sh1` posé, `sh2` surélevé, `sh3` pop-up).
- **Parallaxe** : chaque décor = 4 calques (ciel 0,15 · collines 0,35 · bâtiment 0,7 · premier plan 1) qui glissent à des vitesses différentes.
- **Pop-up** : le bâtiment se déplie depuis le sol au début ; les cartes se déplient (pli central) sur leur mot déclencheur.
- **Mascotte « Toño »** : marionnette à attaches parisiennes (rivets visibles aux épaules et coudes). Animée par pose,
  ouverture de bouche synchronisée sur la voix, clignement, ampoule qui s'allume sur les mots clés.
- **Police locale** : Baloo 2 (OFL) dans `public/fonts/`, sous-ensemble latin : á é í ó ú ü ñ ¿ ¡ € vérifiés à l'écran.

### Décors prévus (un par sujet, jamais deux fois de suite)

| Décor | Animation déclenchée par la voix | Thèmes typiques |
|---|---|---|
| `nave` (atelier / usine) | les LED s'allument une à une | TER030/IND050 LED, IND240 variateurs |
| `invernadero` (serre agricole) | ventilation / chauffage qui s'active | exploitations agricoles |
| `hotel` | fenêtres qui s'éclairent étage par étage | TER100 PAC, TER060 fenêtres |
| `oficina` (bureau) | écran GTB, thermostats | TER050 GTB |
| `comercio` (commerce) | vitrine + éclairage | LED, enveloppe |
| `camion` (transport) | camion qui traverse en parallaxe | transport |
| `salud` (centre de santé) | croix verte, chaufferie | PAC, enveloppe |
| `tejado` (toit + pompe à chaleur) | ventilateur de la PAC qui tourne | TER100, aérothermie |
| `obra` (chantier) | isolation qui se pose couche par couche, fenêtres qui changent | TER010 enveloppe, TER060, « ne signe pas avant l'étude » |

### Structure d'une histoire (45-65 s)

`hook` (≤ 18 mots, 2 premières secondes) → `problema` → `regla` → `ejemplo` → `conclusion` → CTA figé.
Cartes : `regla`, `checklist`, `cifra` (une `cifra` affiche toujours sa source, et « indicativo » si `volatile`).

## 3. Ce qui n'est PAS utilisé

- Aucune mention de la société éditrice du site, aucun téléphone, aucun logo officiel (escudo, Gobierno de España, MITECO, IDAE, ENAC, UE).
- Pas d'automatisation de navigateur ni de scraping ; uniquement les API officielles.
- Pas de format « short » 20-25 s de permizy : un seul format (histoire 45-65 s), le pipeline est plus simple.

## 4. Sécurité

- `.env` ignoré par git, `.env.example` sans valeurs, secrets uniquement dans GitHub Secrets via `gh secret set` ou les scripts `scripts/setup/*.sh`.
- Repo **public** : rien de sensible n'est commité (l'historique ne contient que des identifiants publics de vidéos).
