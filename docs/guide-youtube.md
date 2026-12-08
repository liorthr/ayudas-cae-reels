# Guide : connecter la chaîne YouTube (Shorts programmés)

YouTube Data API v3 ([videos.insert](https://developers.google.com/youtube/v3/docs/videos/insert)). Durée : 20 à 30 min, gratuit.
**Aucun secret ne se colle dans un chat** : uniquement dans le script de l'étape 3, qui les enregistre directement dans GitHub.

## Ce qu'il faut savoir
- **100 % automatique, comme Facebook** : la vidéo est envoyée **en privé avec une date de publication** (`publishAt`), et YouTube la rend publique pile à 08h30, 14h00 ou 20h30 (Madrid).
- **Langue** : espagnol (`es`). **Voix de synthèse déclarée** (`containsSyntheticMedia`).
- **Titre** = le hook de l'histoire. **Description** = la légende, les sources officielles (« Fuentes: »), les hashtags.
- **Quota** : 3 envois par jour restent dans le quota gratuit par défaut, sans audit.
- Vidéos verticales de moins de 3 min : YouTube les classe en **Shorts**.

## Étape 1 : la chaîne (5 min)
Chaîne : https://www.youtube.com/channel/UC1xb4_SpBPtNpuf9Fy7gmlA

1. Sur https://studio.youtube.com, rubrique **Personnalisation** :
   - **Photo** : `docs/stills/ProfilePic.png` ;
   - **Bannière** : `docs/stills/YoutubeBanner.png` (2560×1440, texte dans la zone sûre) ;
   - **Description** : « Te ayudamos a valorizar el ahorro energético de tus obras con los Certificados de Ahorro Energético (CAE). Estudio gratuito en ayudas-cae.es. No somos un organismo público. » ;
   - **Lien** : https://ayudas-cae.es. Pas de téléphone, pas d'adresse, pas de nom de société.
2. **Vérifie la chaîne par téléphone** : https://www.youtube.com/verify (débloque la programmation sans limite).
3. **Paramètres > Chaîne > Paramètres avancés** : pays **España** ; audience **« Non, elle n'est pas conçue pour les enfants »**.

## Étape 2 : le projet Google Cloud (10 min)
Utilise **le compte Google qui gère la chaîne**.

1. https://console.cloud.google.com > menu des projets en haut > **Nouveau projet** > nom `ayudas-cae-reels` > **Créer**.
2. **API et services > Bibliothèque** > cherche « YouTube Data API v3 » > **Activer**.
3. **API et services > Écran de consentement OAuth** (ou **Google Auth Platform**) > **Commencer** :
   - **Nom de l'application** : `Ayudas CAE Studio` ; **e-mail d'assistance** : le tien ;
   - **Audience** : **Externe** ;
   - **Coordonnées** : ton e-mail > **Créer**.
4. **Audience > Utilisateurs test** : ajoute ton adresse Google.
5. **Passe l'app en production** (indispensable : en mode « Test », l'autorisation expire au bout de 7 jours) :
   **Audience > Publier l'application > Confirmer**. Google dira que l'app n'est pas validée : normal pour un usage personnel, tu verras un avertissement une seule fois.
6. **API et services > Identifiants > Créer des identifiants > ID client OAuth** :
   - **Type d'application** : **Application de bureau** ; **Nom** : `ayudas-cae-reels` ;
   - **Créer**, puis garde l'**ID client** et le **code secret du client** (ne les colle que dans le script).

## Étape 3 : autoriser l'app sur la chaîne (2 min, sur ton ordinateur)
```bash
cd ~/ayudas-cae-reels && git pull && ./scripts/setup/youtube-auth.sh
```
1. Colle l'**ID client**, puis le **code secret** (saisie masquée).
2. Google s'ouvre : choisis le compte, puis la **chaîne Ayudas CAE** si on te le demande. **Coche toutes les cases** (envoi de vidéos, lecture, gestion des commentaires).
3. Si Google affiche « Cette application n'a pas été validée » : **Paramètres avancés** > **Accéder à Ayudas CAE Studio** > **Continuer**.
4. Le navigateur affiche « C'est bon ». Le terminal doit afficher **« Chaîne autorisée : … (UC1xb4_SpBPtNpuf9Fy7gmlA) »**, puis **« OK : secrets YouTube enregistrés »**.
   Si le compte choisi ne donne pas accès à cette chaîne, le script s'arrête **sans rien enregistrer** : relance-le et choisis la bonne chaîne.

Vérification (noms seulement) :
```bash
gh secret list
```
Tu dois voir `YT_CLIENT_ID`, `YT_CLIENT_SECRET`, `YT_REFRESH_TOKEN`.

## Étape 4 : activer YouTube (à l'étape 7, après le test Facebook)
```bash
gh variable set ENABLED_PLATFORMS --body "facebook,youtube"
```
YouTube démarre au **prochain créneau libre** ; les créneaux déjà programmés sur Facebook ne sont pas renvoyés.

## Commentaire avec le lien
Après la sortie de chaque Short, le pipeline ajoute un commentaire de la chaîne avec le lien ayudas-cae.es (texte dans `config/platforms.json`).
YouTube ne rend pas les liens cliquables dans les commentaires des Shorts : le lien reste lisible, et il est aussi dans la description.

## Renouvellement et pannes
- L'autorisation n'expire pas tant que l'app est **en production** et que tu ne la révoques pas.
- Si YouTube refuse l'autorisation, ou si le token ne donne plus accès à la chaîne `UC1xb4_SpBPtNpuf9Fy7gmlA`, le contrôle quotidien ouvre une Issue « Token à renouveler » : relance l'étape 3.
- Désactiver YouTube :
```bash
gh variable set ENABLED_PLATFORMS --body "facebook"
```
