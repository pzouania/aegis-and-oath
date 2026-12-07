# Aegis and Oath

![Licence : tous droits réservés](https://img.shields.io/badge/licence-tous%20droits%20r%C3%A9serv%C3%A9s-b8862b)

Le QG de votre guilde sur Throne and Liberty : roster, classes, événements façon Raid-Helper, teamsheets, présences, statistiques et **relais vocal des shotcallers**, sur un site web et un bot Discord.

🌐 **Site** : https://aegis-and-oath.pzouania.workers.dev

---

## Fonctionnalités

### Site web (5 onglets)

| Onglet | Contenu |
|---|---|
| 🛡️ **Personnage** | Pseudo, deux armes, classe (Tank / DPS / Heal, Tank imposé avec *Épée et bouclier*), Combat Power, et graphique **📈 Ma progression** (30 j / 90 j / tout) |
| 📅 **Événements** | Calendrier mensuel ou liste à venir, inscription en un clic (synchronisée avec Discord), inscrits avec icônes de combos, teamsheet publiée. Staff : création d'événements avec choix du salon, éditeur de teamsheet, pointage des présences |
| 🏰 **Roster** | Membres triables par classe, CP, rôle, date ; recherche ; filtre par classe ; compteurs Tanks / Heals / DPS. Staff : colonne présence 30 j |
| 📊 **Stats** | Événements, présences pointées, taux de présence moyen et son évolution, courbe du taux par événement, événements par type, podium des plus assidus. Membres : leur assiduité ; staff : tableau complet |
| ⚙️ **Réglages** | Chef : salon par défaut des événements, salon des teamsheets, rôle Shotcaller, salons vocaux QG / groupes 1 à 8 / Réserve, kit d'invitation des bots |

### Bot Discord

| Commande | Qui | Description |
|---|---|---|
| `/aide [rubrique] [publier]` | Tous (publier : staff) | Fiche des commandes par rubrique avec lien du site ; `publier` la poste dans le salon pour tous |
| `/site` | Tous | Lien du site |
| `/inscription pseudo arme1 arme2 classe cp` | Tous | Crée son personnage |
| `/perso [pseudo] [arme1] [arme2] [classe] [cp]` | Tous | Modifie seulement les champs indiqués |
| `/cp valeur` | Tous | Met à jour son CP |
| `/profil [membre]` | Tous | Fiche du joueur (présence et progression des autres : staff seulement) |
| `/roster [classe]` | Tous | Roster par classe avec icônes de combos |
| `/guilde creer nom` | Admins du serveur | Crée la guilde du serveur |
| `/guilde rejoindre` · `quitter` · `info` | Tous | Rejoindre, quitter, infos et composition |
| `/guilde ajouter` · `exclure membre` | Staff, admins | Gestion des membres |
| `/guilde promouvoir` · `retrograder membre` | Chef, admins | Nommer ou retirer un officier |
| `/guilde bots` | Staff, admins | Kit d'invitation : les 11 bots en un message, serveur présélectionné, ✅/❌ selon leur présence |
| `/guilde config [salon_evenements] [salon_teamsheet] [role_shotcaller] [salon_qg] [salon_reserve] [groupe salon_groupe]` | Chef, admins | Salons et rôle de la guilde |
| `/event creer type titre date heure [description] [cp_min] [tanks] [heals] [dps] [relais_auto]` | Staff, admins | Crée un événement dans le salon |
| `/event liste` | Tous | Prochains événements |
| `/event fermer` · `annuler` · `ajouter` · `retirer` | Staff, admins | Gestion d'un événement |
| `/teamsheet evenement` | Staff, admins | Éditeur interactif de teamsheet (menus, renommage, répartition auto, publication, 🔊 envoi dans les vocaux) |
| `/relais demarrer [evenement]` · `arreter` | Shotcallers, staff | Démarre ou arrête le relais vocal (arrêt auto après 4 h) |
| `/relais statut` | Shotcallers, staff | État du relais, programme vocal en ligne ou non, réglages |
| `/relais deplacer evenement` | Shotcallers, staff | Envoie chaque joueur dans le vocal de son groupe (bench et non placés : Réserve) |
| `/relais auto evenement actif` | Staff, admins | Active ou désactive le relais automatique d'un événement |

### Événements (style Raid-Helper)
- Annonce avec sections **Tank / DPS / Heal**, **⏰ Retard**, **🪑 Bench**, **❓ Peut-être**, **❌ Absents**
- Icône du combo d'armes et numéro d'inscription devant chaque pseudo
- Boutons Tank · Heal · DPS · Retard · Bench · Peut-être · Absent (re-cliquer = se désinscrire)
- Limites par rôle avec passage automatique sur le bench, ⚠️ sous le CP minimum
- **Rappels automatiques** 1 h et 15 min avant (mentions des inscrits)
- **Fermeture automatique** des inscriptions 30 min avant le début
- **Teamsheet** en groupes de 6 maximum, groupes nommés, publication avec mentions par groupe, dans le salon de son choix
- **Présences réelles** pointées après l'événement, bilan publié sur Discord

### Système shotcaller (v2)
- **Relais de la voix** : les membres ayant le rôle **Shotcaller** parlent dans le salon **QG** ; leur voix est rediffusée en direct dans les salons vocaux des **groupes 1 à 8** et de la **Réserve**, où chaque groupe garde sa propre discussion
- **Bots** : *Aegis QG* écoute le QG, 9 *Speakers* (un par salon) rediffusent ; plusieurs shotcallers peuvent parler en même temps (voix mélangées)
- **Démarrage manuel** avec `/relais demarrer` ou **automatique** pour les sièges et guerres de guilde : 15 min avant, arrêt 2 h après le début (case « Relais vocal automatique » par événement)
- **Déplacement des joueurs** dans le vocal de leur groupe d'après la teamsheet (bouton 🔊 dans l'éditeur ou `/relais deplacer`) ; bench et joueurs non placés vont en Réserve
- Délai ajouté par le programme : environ 50 ms (mesuré dans le journal à chaque prise de parole)
- **Multiserveur (v2.5)** : les mêmes 10 bots et le même programme servent plusieurs serveurs Discord en même temps, avec un relais indépendant par guilde (Discord autorise un salon vocal par bot et par serveur)

### Qui voit quoi
- **Simple membre** : de chacun des autres, seulement pseudo, classe, armes et CP ; ses propres présences, progression et assiduité ; la teamsheet une fois publiée
- **Staff (chef + officiers)** : tout, y compris présences et progression de chaque membre, et la teamsheet en préparation
- Ces règles sont appliquées **par la base de données** (RLS et fonctions sécurisées), pas seulement à l'affichage

---

## Stack (100 % gratuite)

- **Site** : HTML, CSS et JavaScript (sans framework), servi par Cloudflare Workers
- **Bot** : le même Worker (interactions HTTP) + Cron Trigger toutes les 5 minutes (rappels, fermetures)
- **Base de données et connexion** : Supabase (PostgreSQL, connexion Discord, RLS)
- **Déploiement** : automatique à chaque commit sur `main` (Cloudflare Workers Builds)
- **Programme vocal** : Node.js 24 (discord.js, @discordjs/voice avec chiffrement DAVE), sur une machine virtuelle Azure for Students (B2ats_v2, Ubuntu 24.04), lancé par systemd
- **Lien site / bot / voix** : la table Supabase `relais` (le Worker écrit l'état voulu, le programme vocal le suit et signale sa présence)

## Structure

```
aegis-and-oath/
├── README.md
├── wrangler.jsonc              Configuration Cloudflare (Worker, fichiers du site, cron)
├── src/
│   └── index.js                Bot Discord, API du site, tâches automatiques, administration
├── public/                     Site web
│   ├── index.html
│   ├── style.css
│   ├── app.js
│   ├── config.js               Adresse et clé publique Supabase
│   ├── logo.png
│   └── emojis/                 45 icônes de combos d'armes (v2_xxx_yyy.png)
├── voix/                       Programme vocal (machine Azure, ignoré par Cloudflare)
│   ├── relais.js               Écoute du QG, mélange, rediffusion, suivi de la table relais
│   ├── package.json
│   ├── env.exemple             Modèle du fichier .env (aucun secret)
│   ├── installer.sh            Installation : swap, dépendances, .env, services systemd
│   ├── aegis-voix.service      Service systemd (démarrage automatique de la machine)
│   ├── maj-auto.sh             Mise à jour automatique depuis GitHub (jamais pendant un relais)
│   ├── aegis-voix-maj.service  Service de mise à jour
│   └── aegis-voix-maj.timer    Lance la mise à jour toutes les 5 minutes
└── supabase/                   Scripts SQL, à exécuter dans l'ordre (une seule fois chacun)
    ├── v0.1-etape1-tables.sql
    ├── v0.3-etape9-guildes.sql
    ├── v0.3-etape12-classes.sql
    ├── v0.4-etape14-evenements.sql
    ├── v0.5-etape16-rappels.sql
    ├── v0.5-etape17-teamsheet.sql
    ├── v0.5-etape17b-noms-groupes.sql
    ├── v0.5-etape18-presences.sql
    ├── v0.5-etape19-salon-teamsheet.sql
    ├── v0.5-etape20-reglages.sql
    ├── v1.0-etape22-historique-cp.sql
    ├── v1.0-etape24-visibilite.sql
    ├── v1.0-etape25-taux-presence.sql
    ├── v2.0-etape26-shotcaller.sql
    └── v2.0-etape30-relais-auto.sql
```

## Configuration

### Secrets Cloudflare (Settings → Variables and secrets, type **Secret**)

| Nom | Contenu |
|---|---|
| `DISCORD_APP_ID` | Application ID du portail Discord |
| `DISCORD_PUBLIC_KEY` | Clé publique du portail Discord |
| `DISCORD_BOT_TOKEN` | Token du bot |
| `SUPABASE_SECRET_KEY` | Clé secrète Supabase (`sb_secret_…`) |
| `ADMIN_KEY` | Mot de passe des routes d'administration (lettres et chiffres) |

⚠️ Ces valeurs ne doivent **jamais** apparaître dans le dépôt. Seule la clé publique Supabase (`sb_publishable_…`) est dans `public/config.js`.

### Portail Discord
- **Interactions Endpoint URL** : `https://aegis-and-oath.pzouania.workers.dev/interactions`
- **OAuth2 → Redirects** : la Callback URL Supabase (`https://…supabase.co/auth/v1/callback`)
- Invitation du bot : scopes `bot` + `applications.commands`, permissions *Voir les salons*, *Envoyer des messages*, *Intégrer des liens*, *Déplacer des membres*

### Supabase
- Connexion Discord activée (Authentication → Sign In / Providers)
- **Site URL** et **Redirect URLs** : `https://aegis-and-oath.pzouania.workers.dev`

### Routes d'administration (à ouvrir dans le navigateur)

| Adresse | Quand |
|---|---|
| `/admin/enregistrer-commandes?cle=ADMIN_KEY` | Après chaque ajout ou modification de commande |
| `/admin/installer-emojis?cle=ADMIN_KEY` | Après un changement d'icônes (recharger jusqu'à « à jour ») |
| `/admin/taches?cle=ADMIN_KEY` | Lancer tout de suite les rappels et fermetures (test) |

### Programme vocal (machine Azure)

**Bots à créer** dans le portail Discord (une application chacun) :

| Bot | Rôle | Permissions d'invitation |
|---|---|---|
| Aegis QG | Écoute le salon QG | `1049600` (Voir les salons, Se connecter) |
| Aegis Speaker 1 à 8, Aegis Speaker Réserve | Rediffusent dans leur salon | `3146752` (Voir les salons, Se connecter, Parler) |

Pour chacun : *Installation* → contexte **Installation sur un serveur**, lien d'installation **Aucun** ; *Bot* → **Public Bot** décoché, aucun intent privilégié. Lien d'invitation :
`https://discord.com/oauth2/authorize?client_id=APP_ID&scope=bot&permissions=PERMISSIONS&integration_type=0`

**Machine** : Azure for Students (sans carte bancaire), B2ats_v2 dans une région autorisée par l'abonnement (ici Denmark East), Ubuntu 24.04, disque SSD Premium 64 Gio, arrêt automatique désactivé.

**Installation** (connexion SSH depuis Cloud Shell) :
```bash
# Node.js 24
curl -fsSL https://deb.nodesource.com/setup_24.x | sudo -E bash -
sudo apt install -y nodejs git build-essential python3
# Programme
git clone https://github.com/pzouania/aegis-and-oath.git ~/aegis-and-oath
cd ~/aegis-and-oath/voix && bash installer.sh
```

**Fichier `.env`** (sur la machine uniquement, jamais sur GitHub) : `SUPABASE_URL`, `SUPABASE_SECRET_KEY` (clé secrète dédiée `voix`), `TOKEN_QG`, `TOKEN_SPEAKER_1` à `8`, `TOKEN_SPEAKER_RESERVE`, et facultativement `DISCORD_SERVEUR_ID` (liste d'ID séparés par des virgules pour limiter les serveurs servis ; vide = tous).

**Ajouter un serveur (v2.5)** : y inviter Aegis and Oath (`/guilde creer`), puis Aegis QG et les 9 Speakers avec `/guilde bots` ou la section 🤖 Bots des Réglages (Application ID dans `BOTS_VOCAUX` de `src/index.js`), régler le rôle Shotcaller et les salons vocaux (site ou `/guilde config`), puis lancer `npm test`. Le programme détecte la nouvelle guilde tout seul en moins de 5 secondes.

| Commande (dans `~/aegis-and-oath/voix`) | Rôle |
|---|---|
| `npm test` | Vérifie les bots, les salons et les permissions, sans démarrer de relais |
| `sudo systemctl restart aegis-voix` | (Re)démarre le programme |
| `journalctl -u aegis-voix -f` | Journal en direct (Ctrl+C pour quitter) |
| `cd ~/aegis-and-oath && git pull && sudo systemctl restart aegis-voix` | Mise à jour manuelle (normalement inutile, voir ci-dessous) |
| `journalctl -u aegis-voix-maj -n 20` | Historique des mises à jour automatiques |

**Mise à jour automatique** : toutes les 5 minutes, `maj-auto.sh` (timer systemd `aegis-voix-maj`) récupère les nouveautés de GitHub. Si `voix/` a changé, il installe les dépendances au besoin et redémarre le programme, **uniquement quand aucun relais n'est en cours**. Les nouvelles guildes sont détectées sans redémarrage. Seul un changement du `.env` demande un `sudo systemctl restart aegis-voix`.

Conseil : régler la **région** de tous les salons vocaux sur *Rotterdam* (Modifier le salon → Remplacement de région) pour limiter le délai.

### Ajouter une arme
1. L'ajouter dans `ARMES` et `CODES_ARMES` dans `public/app.js` **et** `src/index.js`
2. Générer les icônes de ses nouveaux combos dans `public/emojis/`
3. Lancer `/admin/enregistrer-commandes` puis `/admin/installer-emojis`

---

## Feuille de route

- [x] **v0.1** : connexion Discord, page « Mon personnage »
- [x] **v0.2** : bot Discord avec `/profil` et `/cp`
- [x] **v0.3** : guildes, rôles, roster, classes, `/inscription`, `/perso`
- [x] **v0.4** : événements et inscriptions façon Raid-Helper, sur Discord et sur le site, calendrier
- [x] **v0.5** : rappels, fermeture auto, teamsheets (site et Discord), présences, salons configurables, création d'événements sur le site
- [x] **v1.0** : historique du CP, statistiques de présence, visibilité membre / staff
- [x] **v2.0** : système shotcaller : relais vocal QG → groupes et Réserve, déplacement des joueurs selon la teamsheet, démarrage manuel et automatique (sièges, guerres de guilde)
- [x] **v2.5** : relais vocal multiserveur (plusieurs guildes en simultané avec les mêmes bots), `/aide` et `/site`

## Licence

© 2026 Pierre Zouania. **Tous droits réservés.** Ce dépôt est public uniquement pour être consulté (portfolio) : toute copie, réutilisation, modification ou redistribution du code, des images ou de la documentation est interdite sans autorisation écrite. Voir [LICENSE](LICENSE).

---

Projet de fan non officiel, sans lien avec NCSOFT ni Amazon Games.
Les icônes d'armes et les logos des bots sont des créations originales.
