#!/usr/bin/env bash
# Obtient un token de Page Facebook longue durée et l'enregistre DIRECTEMENT dans les secrets GitHub
# (FB_PAGE_ID, FB_PAGE_TOKEN). Aucun secret n'est affiché ni écrit sur le disque.
# Prérequis : gh (connecté), python3, curl. À lancer depuis la racine du repo, sur votre ordinateur.
set -euo pipefail
V="v27.0"
command -v gh >/dev/null || { echo "gh manquant (brew install gh)"; exit 1; }
gh auth status >/dev/null 2>&1 || { echo "Lancez d'abord : gh auth login"; exit 1; }

read -r  -p "App ID Meta (Paramètres > Général) : " APP_ID
read -rs -p "Clé secrète de l'app (masquée) : " APP_SECRET; echo
read -rs -p "Token utilisateur COURT copié depuis l'Explorateur de l'API Graph (masqué) : " SHORT; echo
read -r  -p "Identifiant de la Page [1454485187749906] : " WANT; WANT=${WANT:-1454485187749906}

json() { python3 -c "import sys,json; d=json.load(sys.stdin); print($1)"; }

# 1. Token utilisateur longue durée (~60 jours)
LONG=$(curl -fsS -G "https://graph.facebook.com/$V/oauth/access_token" \
  --data-urlencode "grant_type=fb_exchange_token" --data-urlencode "client_id=$APP_ID" \
  --data-urlencode "client_secret=$APP_SECRET" --data-urlencode "fb_exchange_token=$SHORT" | json 'd["access_token"]')

# 2. Token de Page (sans date d'expiration lorsqu'il vient d'un token utilisateur longue durée)
ACCOUNTS=$(curl -fsS -G "https://graph.facebook.com/$V/me/accounts" --data-urlencode "access_token=$LONG")
PAGE_ID=$(echo "$ACCOUNTS" | WANT="$WANT" python3 -c "import sys,json,os; d=json.load(sys.stdin)['data']; p=[x for x in d if x['id']==os.environ['WANT']]; print(p[0]['id'] if p else '')")
[ -n "$PAGE_ID" ] || { echo "Page $WANT introuvable parmi les Pages de ce compte. Pages visibles : $(echo "$ACCOUNTS" | python3 -c "import sys,json; print(', '.join(x['name']+' ('+x['id']+')' for x in json.load(sys.stdin)['data']) or 'aucune (cochez la Page dans la fenêtre Facebook)')")"; exit 1; }
PAGE_TOKEN=$(echo "$ACCOUNTS" | PAGE_ID="$PAGE_ID" python3 -c "import sys,json,os; print([x for x in json.load(sys.stdin)['data'] if x['id']==os.environ['PAGE_ID']][0]['access_token'])")

# 3. Vérification (sans afficher le token)
curl -fsS -G "https://graph.facebook.com/$V/debug_token" --data-urlencode "input_token=$PAGE_TOKEN" --data-urlencode "access_token=$PAGE_TOKEN" \
  | python3 -c "import sys,json; d=json.load(sys.stdin)['data']; print('Token de Page : valide =',d.get('is_valid'),'| expire =', d.get('expires_at') or 'jamais','| permissions =', ','.join(d.get('scopes',[]))); m=[x for x in ['pages_show_list','pages_read_engagement','pages_manage_posts','pages_manage_engagement'] if x not in d.get('scopes',[])]; sys.exit('ERREUR : permission(s) manquante(s) : '+', '.join(m)+'. Regenerez le token dans l Explorateur en les cochant, puis relancez.' if m or not d.get('is_valid') else 0)"

# 4. Enregistrement dans GitHub Secrets
printf '%s' "$PAGE_ID"    | gh secret set FB_PAGE_ID
printf '%s' "$PAGE_TOKEN" | gh secret set FB_PAGE_TOKEN
unset APP_SECRET SHORT LONG PAGE_TOKEN
echo "OK : FB_PAGE_ID et FB_PAGE_TOKEN enregistrés dans les secrets du repo."
