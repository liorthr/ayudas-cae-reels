#!/usr/bin/env bash
# Autorise l'app Google sur la chaîne YouTube Ayudas CAE et enregistre DIRECTEMENT dans GitHub Secrets :
# YT_CLIENT_ID, YT_CLIENT_SECRET, YT_REFRESH_TOKEN. Rien n'est affiché ni écrit sur le disque.
# À lancer sur votre ordinateur, depuis la racine du repo. Prérequis : gh (connecté), python3, curl.
set -euo pipefail
command -v gh >/dev/null && gh auth status >/dev/null 2>&1 || { echo "Lancez d'abord : gh auth login"; exit 1; }
read -r  -p "ID client OAuth (se termine par .apps.googleusercontent.com) : " CID
read -rs -p "Code secret du client (masqué) : " CSEC; echo
CID=$(printf '%s' "$CID" | tr -d '[:space:]'); CSEC=$(printf '%s' "$CSEC" | tr -d '[:space:]')
PORT=8765; RU="http://127.0.0.1:$PORT"
SCOPES="https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.readonly https://www.googleapis.com/auth/youtube.force-ssl"
STATE=$(python3 -c "import secrets; print(secrets.token_urlsafe(16))")
URL=$(CID="$CID" RU="$RU" SC="$SCOPES" ST="$STATE" python3 -c "import os,urllib.parse as u; print('https://accounts.google.com/o/oauth2/v2/auth?'+u.urlencode({'client_id':os.environ['CID'],'redirect_uri':os.environ['RU'],'response_type':'code','scope':os.environ['SC'],'access_type':'offline','prompt':'consent','state':os.environ['ST']}))")
echo
echo "Une page Google va s'ouvrir : choisissez le compte qui gère la chaîne YouTube Ayudas CAE (et la chaîne Ayudas CAE si on vous le demande), puis autorisez."
echo "Si Google affiche « Cette application n'a pas été validée » : Paramètres avancés > Accéder à <nom de votre app> (c'est votre propre app)."
open "$URL" 2>/dev/null || xdg-open "$URL" 2>/dev/null || echo "Ouvrez ce lien : $URL"
# Petit serveur local qui récupère le code de retour (une seule requête), sans rien afficher
CODE=$(ST="$STATE" PORT="$PORT" python3 - <<'PY'
import os, sys, http.server, urllib.parse as u
res = {}
class H(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        q = u.parse_qs(u.urlparse(self.path).query)
        res.update({k: v[0] for k, v in q.items()})
        self.send_response(200); self.send_header("Content-Type", "text/html; charset=utf-8"); self.end_headers()
        self.wfile.write("<h2>C'est bon, vous pouvez fermer cet onglet et revenir au Terminal.</h2>".encode())
    def log_message(self, *a): pass
srv = http.server.HTTPServer(("127.0.0.1", int(os.environ["PORT"])), H)
while "code" not in res and "error" not in res: srv.handle_request()
if res.get("state") != os.environ["ST"]: sys.exit("state différent : recommencez")
if "error" in res: sys.exit("Google a refusé : " + res["error"])
print(res["code"])
PY
)
echo "Code reçu de Google, échange contre l'autorisation…"
RESP=$(curl -sS -X POST https://oauth2.googleapis.com/token \
  --data-urlencode "code=$CODE" --data-urlencode "client_id=$CID" --data-urlencode "client_secret=$CSEC" \
  --data-urlencode "redirect_uri=$RU" --data-urlencode "grant_type=authorization_code")
REFRESH=$(echo "$RESP" | python3 -c "import sys,json; print(json.load(sys.stdin).get('refresh_token',''))")
ACCESS=$(echo "$RESP" | python3 -c "import sys,json; print(json.load(sys.stdin).get('access_token',''))")
GRANTED=$(echo "$RESP" | python3 -c "import sys,json; print(json.load(sys.stdin).get('scope',''))")
if [ -z "$REFRESH" ]; then
  echo "ERREUR : Google n'a pas renvoyé d'autorisation : $(echo "$RESP" | python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('error','?'), '-', d.get('error_description',''))")"
  echo "Vérifiez l'ID client et le code secret, ou révoquez l'accès sur https://myaccount.google.com/permissions puis relancez."; exit 1
fi
echo "Droits accordés : $(echo "$GRANTED" | sed 's#https://www.googleapis.com/auth/##g')"
case "$GRANTED" in *youtube.force-ssl*) ;; *) echo "ATTENTION : le droit « Gérer vos vidéos et commentaires » n'a pas été coché : le commentaire avec le lien ne pourra pas être posté. Relancez et cochez toutes les cases.";; esac
curl -fsS -H "Authorization: Bearer $ACCESS" "https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true" \
  | python3 -c "import sys,json; d=json.load(sys.stdin).get('items',[]); print('Chaîne autorisée :', ', '.join(c['snippet']['title']+' ('+c['id']+')' for c in d) or 'AUCUNE'); sys.exit(0 if any(c['id']=='UC1xb4_SpBPtNpuf9Fy7gmlA' for c in d) else 'ERREUR : ce compte ne donne pas accès à la chaîne UC1xb4_SpBPtNpuf9Fy7gmlA. Relancez et choisissez la chaîne Ayudas CAE.')"
printf '%s' "$CID"     | gh secret set YT_CLIENT_ID
printf '%s' "$CSEC"    | gh secret set YT_CLIENT_SECRET
printf '%s' "$REFRESH" | gh secret set YT_REFRESH_TOKEN
unset CSEC CODE RESP REFRESH ACCESS
echo "OK : secrets YouTube enregistrés."
