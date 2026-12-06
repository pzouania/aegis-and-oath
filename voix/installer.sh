#!/bin/bash
# Installation du programme vocal sur la machine Oracle (à lancer depuis le dossier voix)
set -e
cd "$(dirname "$0")"

# Petite machine (1 Go) : ajoute 2 Go de mémoire d'échange
if [ "$(free -m | awk '/Mem:/ {print $2}')" -lt 2000 ] && [ ! -f /swapfile ]; then
  echo "➕ Ajout de 2 Go de swap"
  sudo fallocate -l 2G /swapfile && sudo chmod 600 /swapfile
  sudo mkswap /swapfile && sudo swapon /swapfile
  echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab > /dev/null
fi

echo "📦 Installation des dépendances (1 à 3 min)"
npm install --omit=dev

if [ ! -f .env ]; then
  cp env.exemple .env
  chmod 600 .env
  echo "📝 Fichier .env créé : remplis-le avec  nano .env"
fi

# Service adapté à l'utilisateur et au dossier actuels (ubuntu sur Oracle, aegis sur Azure…)
sed -e "s#^User=.*#User=$(whoami)#" -e "s#^WorkingDirectory=.*#WorkingDirectory=$(pwd)#" -e "s#/usr/bin/node#$(command -v node)#" \
  aegis-voix.service | sudo tee /etc/systemd/system/aegis-voix.service > /dev/null
sudo systemctl daemon-reload
sudo systemctl enable aegis-voix > /dev/null
echo "✅ Installé. Étapes suivantes :"
echo "   1) nano .env           (remplir les tokens)"
echo "   2) npm test            (vérifier bots, salons et permissions)"
echo "   3) sudo systemctl restart aegis-voix && journalctl -u aegis-voix -f"
