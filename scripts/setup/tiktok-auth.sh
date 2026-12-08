#!/usr/bin/env bash
# Autorise l'app TikTok sur le compte votre compte TikTok Ayudas CAE et enregistre DIRECTEMENT dans GitHub Secrets :
# TIKTOK_CLIENT_KEY, TIKTOK_CLIENT_SECRET, TIKTOK_REFRESH_TOKEN. Rien n'est affiché ni écrit sur le disque.
# À lancer sur votre ordinateur, depuis la racine du repo. Prérequis : gh (connecté), python3, curl.
set -euo pipefail
command -v gh >/dev/null && gh auth status >/dev/null 2>&1 || { echo "Lancez d'abord : gh auth login"; exit 1; }

read -r  -p "Client key TikTok : " CK
read -rs -p "Client secret TikTok (masqué) : " CS; echo
CK=$(printf '%s' "$CK" | tr -d '[:space:]'); CS=$(printf '%s' "$CS" | tr -d '[:space:]')
echo "Clé secrète reçue : ${#CS} caractères (vérifiez qu'elle vient du même environnement que la client key : Sandbox ou Production)."
read -r  -p "Redirect URI enregistrée dans l'app [https://ayudas-cae.es/] : " RU; RU=${RU:-https://ayudas-cae.es/}
read -r  -p "Mode : inbox (brouillons, recommandé) ou direct [inbox] : " MODE; MODE=${MODE:-inbox}
SCOPES="user.info.basic,video.upload"; [ "$MODE" = "direct" ] && SCOPES="user.info.basic,video.upload,video.publish"
STATE=$(python3 -c "import secrets; print(secrets.token_urlsafe(16))")
URL=$(CK="$CK" RU="$RU" SCOPES="$SCOPES" STATE="$STATE" python3 -c "import os,urllib.parse as u; print('https://www.tiktok.com/v2/auth/authorize/?'+u.urlencode({'client_key':os.environ['CK'],'scope':os.environ['SCOPES'],'response_type':'code','redirect_uri':os.environ['RU'],'state':os.environ['STATE']}))")

echo
echo "1) Une page TikTok va s'ouvrir : connectez-vous avec votre compte TikTok Ayudas CAE et cliquez sur « Autoriser »."
echo "2) Vous serez renvoyé sur ayudas-cae.es. Copiez l'adresse COMPLÈTE de la barre du navigateur (elle contient ?code=...)."
open "$URL" 2>/dev/null || xdg-open "$URL" 2>/dev/null || echo "Ouvrez ce lien : $URL"
read -rs -p "Collez l'adresse complète de retour (masquée) : " BACK; echo

CODE=$(BACK="$BACK" STATE="$STATE" python3 -c "
import os,sys,urllib.parse as u
q=u.parse_qs(u.urlparse(os.environ['BACK']).query)
if q.get('state',[''])[0]!=os.environ['STATE']: sys.exit('state différent : recommencez')
if 'error' in q: sys.exit('TikTok a refusé : '+q.get('error_description',q['error'])[0])
print(q['code'][0])")

RESP=$(curl -fsS -X POST "https://open.tiktokapis.com/v2/oauth/token/" -H "Content-Type: application/x-www-form-urlencoded" \
  --data-urlencode "client_key=$CK" --data-urlencode "client_secret=$CS" --data-urlencode "code=$CODE" \
  --data-urlencode "grant_type=authorization_code" --data-urlencode "redirect_uri=$RU")
REFRESH=$(echo "$RESP" | python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('refresh_token',''))")
[ -n "$REFRESH" ] || { echo "Échec de l'échange : $(echo "$RESP" | python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('error'), d.get('error_description'))")"; exit 1; }
echo "$RESP" | python3 -c "import sys,json; d=json.load(sys.stdin); print('Autorisé : scopes =', d.get('scope'), '| refresh token valable', d.get('refresh_expires_in',0)//86400, 'jours')"

printf '%s' "$CK"      | gh secret set TIKTOK_CLIENT_KEY
printf '%s' "$CS"      | gh secret set TIKTOK_CLIENT_SECRET
printf '%s' "$REFRESH" | gh secret set TIKTOK_REFRESH_TOKEN
gh variable set TIKTOK_MODE --body "$MODE"
unset CS CODE RESP REFRESH BACK
echo "OK : secrets TikTok enregistrés (mode $MODE)."
