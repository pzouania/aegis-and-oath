#!/bin/bash
# Mise à jour automatique du programme vocal depuis GitHub (lancée toutes les 5 min par aegis-voix-maj.timer)
# - ne fait rien si GitHub n'a pas de nouvelle version
# - attend la fin des relais en cours avant de redémarrer (jamais de coupure en plein siège)
cd "$(dirname "$0")/.." || exit 1
git fetch -q origin main || { echo "GitHub injoignable, nouvel essai plus tard"; exit 0; }
[ "$(git rev-parse HEAD)" = "$(git rev-parse origin/main)" ] && exit 0

# rien à redémarrer si seuls le site ou le bot (Cloudflare) ont changé
if [ -z "$(git diff --name-only HEAD origin/main -- voix/)" ]; then
  git merge -q --ff-only origin/main && echo "Dépôt mis à jour (rien de changé dans voix/)"
  exit 0
fi

ETAT=/tmp/aegis-voix-etat.json
if [ -f "$ETAT" ] && grep -q '"actifs":[1-9]' "$ETAT"; then
  echo "Nouvelle version disponible, mais un relais est en cours : mise à jour reportée"
  exit 0
fi

PAQUETS=$(git diff --name-only HEAD origin/main -- voix/package.json)
git merge -q --ff-only origin/main || { echo "Fusion impossible (fichiers modifiés sur la machine ?)"; exit 1; }
cd voix || exit 1
if [ -n "$PAQUETS" ]; then echo "package.json modifié : installation des dépendances"; npm install --omit=dev; fi
SERVICE_CHANGE=$(git diff --name-only HEAD@{1} HEAD -- aegis-voix.service 2>/dev/null)
[ -n "$SERVICE_CHANGE" ] && echo "⚠️ aegis-voix.service a changé : relance bash installer.sh pour l'appliquer"
sudo systemctl restart aegis-voix
echo "✅ Programme vocal mis à jour : $(git log -1 --format='%h %s')"
