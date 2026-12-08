# Guide : connecter la Page Facebook (publication automatique des Reels)

Graph API v27.0. Meta change souvent ses écrans : si un libellé diffère, prends l'équivalent le plus proche.
Durée : 30 à 45 min. **Aucun secret ne se colle dans un chat** : uniquement dans le script de l'étape 5, qui les enregistre directement dans GitHub.

## 0. À savoir avant de commencer

- **L'app doit passer en mode Live (en ligne).** En mode Développement, les Reels ne seraient visibles que des personnes ayant un rôle sur l'app.
- **Pas d'App Review ni de vérification d'entreprise** : une app de type *Business* a l'accès standard aux permissions, suffisant pour publier sur ta propre Page.
- Limite Meta : 30 Reels par API par 24 h (nous en publions 3).
- Il faut un **compte Facebook personnel administrateur de la Page**, avec la **double authentification** activée (Paramètres > Espace comptes > Mot de passe et sécurité).

## 1. Finaliser la Page

Page : https://www.facebook.com/profile.php?id=61597303861946

1. **Catégorie** : « Servicio de asesoría » / « Consultor » ou « Sitio web ». **Jamais** « Organismo gubernamental » ni « Servicio público ».
2. **Photo de profil** : `docs/stills/ProfilePic.png` (Toño sur disque vert).
3. **Photo de couverture** : `docs/stills/FacebookCover.png` (1640×856).
4. **Biografía / Intro** (en espagnol) :
   « Te ayudamos a valorizar el ahorro energético de tus obras con los Certificados de Ahorro Energético (CAE). Estudio gratuito en ayudas-cae.es. No somos un organismo público. »
5. **Bouton d'action** : « Más información » → https://ayudas-cae.es
6. **Coordonnées** : site web ayudas-cae.es uniquement. **Ni téléphone, ni adresse, ni nom de société.**
7. Aucun logo officiel (escudo, Gobierno de España, MITECO, IDAE, UE) nulle part.

Une Page neuve peut avoir des fonctions limitées quelques jours, et Meta peut demander une vérification d'identité de l'admin : fais-la avant la suite.

## Option rapide (recommandée) : réutiliser l'app « Permizy Reels » existante

Une même app Meta peut publier sur plusieurs Pages : chaque Page a son propre token. L'app est déjà en mode Live avec les bonnes permissions : **saute les sections 2, 3 et 4** et va directement à la section 5, en choisissant l'app `Permizy Reels` dans l'Explorateur.

Points d'attention :
- **Au point 5.4, coche TOUTES les Pages : Permizy, Eco Énergie ET Ayudas CAE** (ou « toutes les Pages actuelles et futures »). Cette fenêtre remplace la liste des Pages autorisées : décocher Permizy ou Eco Énergie couperait l'accès de l'app à ces Pages et casserait leurs publications.
- Vérifie dans **Cas d'usage > Personnaliser** que `pages_manage_engagement` est bien présente (elle sert au commentaire avec le lien).
- Le nom de l'app n'est pas visible du public sur les Reels : seuls les admins de la Page le voient.
- Les tokens restent séparés : Ayudas CAE est enregistré uniquement dans les secrets du repo ayudas-cae-reels, ceux de Permizy ne bougent pas.
- Seule conséquence : si Meta restreint un jour cette app, les 3 Pages sont touchées en même temps. Il suffirait alors de créer une app dédiée (sections 2 à 4).

## 2. Compte développeur Meta

1. Va sur https://developers.facebook.com et clique sur **Commencer** (*Get Started*) avec ton compte Facebook personnel.
2. Valide ton téléphone et ton e-mail si c'est demandé.

## 3. Créer l'app

1. **Mes apps > Créer une app**.
2. Nom : `Ayudas CAE Reels` (ni « Facebook » ni « Meta » dans le nom). E-mail de contact : le tien.
3. **Cas d'usage** : **« Gérer tout sur votre Page »** (*Manage everything on your Page*). Si on demande un type d'app : **Business**.
4. **Portefeuille business** : facultatif, tu peux choisir « Je ne veux pas associer de portefeuille business pour l'instant ».
5. **Cas d'usage > Personnaliser** : vérifie que ces 4 permissions sont ajoutées (accès standard, c'est normal) :
   `pages_show_list`, `pages_read_engagement`, `pages_manage_posts`, `pages_manage_engagement` (cette dernière sert au commentaire avec le lien).

## 4. Paramètres obligatoires, puis passage en Live

**Paramètres de l'app > Général** :

| Champ | Valeur |
|---|---|
| Icône de l'app (1024×1024) | `docs/stills/ProfilePic.png` |
| URL de la politique de confidentialité | `https://ayudas-cae.es/privacidad/` |
| URL des conditions d'utilisation | `https://ayudas-cae.es/aviso-legal/` |
| Suppression des données (URL d'instructions) | `https://ayudas-cae.es/privacidad/` |
| Catégorie | Business et Pages |

Enregistre, puis menu de gauche **Publier** > **passer en mode Live**.

## 5. Obtenir le token et l'enregistrer dans GitHub (sur ton ordinateur)

Prérequis, une seule fois : `gh` (GitHub CLI) connecté, `python3` et `curl`.

1. Ouvre l'**Explorateur de l'API Graph** : https://developers.facebook.com/tools/explorer/
2. En haut à droite : **Application Meta** = `Ayudas CAE Reels`. **Utilisateur ou Page** = **Obtenir un token d'accès utilisateur**.
3. Dans **Permissions**, ajoute : `pages_show_list`, `pages_read_engagement`, `pages_manage_posts`, `pages_manage_engagement`. Clique sur **Generate Access Token**.
4. Dans la fenêtre Facebook : **Choisir les Pages** > coche **uniquement la Page Ayudas CAE**, puis valide.
5. Copie le token affiché (ne le colle nulle part ailleurs que dans le script).
6. Récupère aussi, dans **Paramètres de l'app > Général** : l'**ID de l'app** et la **Clé secrète** (bouton Afficher).
7. Dans ton terminal :

```bash
gh repo clone liorthr/ayudas-cae-reels ~/ayudas-cae-reels -- -b claude/adoring-gates-s7quhj
```
```bash
cd ~/ayudas-cae-reels && ./scripts/setup/meta-page-token.sh
```

Le script demande l'ID de l'app, la clé secrète et le token court (saisies masquées), puis l'identifiant de la Page (Entrée = `1454485187749906`, l'identifiant API de la Page ; celui de l'adresse profile.php est différent).
Il échange le token court contre un **token de Page sans expiration**, l'affiche seulement sous forme de vérification
(`valide = True | expire = jamais | permissions = …`) et l'enregistre avec `gh secret set FB_PAGE_ID` et `gh secret set FB_PAGE_TOKEN`.

Vérification (les valeurs ne sont jamais affichées, seulement les noms) :
```bash
gh secret list
```
Tu dois voir `FB_PAGE_ID` et `FB_PAGE_TOKEN`.

## Blocages possibles

- **« Page … introuvable »** : la Page n'a pas été cochée au point 5.4, ou son identifiant est différent. Le script affiche alors les Pages visibles ; relance-le et indique le bon identifiant (Page > À propos > Transparence de la Page).
- **Permissions absentes dans l'Explorateur** : reviens au point 3.5.
- **Token invalidé plus tard** (changement de mot de passe, admin retiré, sécurité Meta) : le contrôle quotidien ouvre une Issue « Token à renouveler ». Relance simplement les points 5.1 à 5.7.
