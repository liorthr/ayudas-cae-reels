# ayudas-cae-reels

Reels / Shorts verticaux automatisés pour **ayudas-cae.es** (contenu publié en espagnol d'Espagne).
Style « papier découpé » 2D, rendu Remotion sur GitHub Actions. Architecture : [docs/architecture.md](docs/architecture.md).

> Projet en construction, étape par étape.

## Publication automatique (étape 5)

- `.github/workflows/daily.yml` : 8 passages par jour + 3 passages courts. Chaque passage prépare le prochain créneau libre
  (de +40 min à +36 h) et le **programme** chez Facebook / YouTube à l'heure exacte (heure de Madrid) :
  **08h30 pro · 14h00 particular · 20h30 pro**.
- Chaîne : `pick-next` → commentaire avec le lien sous les vidéos sorties → `validate-stories` → voix (CTA figé vérifié par SHA-256)
  → props → rendu Remotion → contrôle qualité → `publish` (idempotent, jamais de doublon) → historique commité (`content/history.json`).
- Interrupteur général : les passages programmés ne font rien tant que `PUBLISHING_ENABLED` n'est pas `true`
  (`gh variable set PUBLISHING_ENABLED --body true` pour activer, `--body false` pour tout suspendre).
- Plateformes actives : variable `ENABLED_PLATFORMS` (par défaut `facebook`). Ajout de YouTube : `gh variable set ENABLED_PLATFORMS --body "facebook,youtube"`.
- Garde-fous : Issue si token à renouveler, si échec, s'il reste moins de 10 jours d'histoires, si des chiffres volatils ont plus de 90 jours
  (`VOLATILE_MAX_DAYS`), et `watchdog.yml` vérifie après chaque créneau que la vidéo est bien partie.
- Test à blanc : Actions > Reel quotidien > Run workflow (case « Dry run » cochée) : tout sauf la publication, la vidéo est jointe au run.
- Rapport : `node scripts/report.mjs`. Admin Facebook (lister / vérifier / supprimer un Reel programmé) : workflow `admin.yml`.
- Secrets : jamais dans le code ni le chat. Ils sont enregistrés par `scripts/setup/*.sh` (via `gh secret set`), voir `.env.example`.
