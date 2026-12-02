# Aegis and Oath

Le QG de votre guilde sur Throne and Liberty : roster, classes, événements façon Raid-Helper, teamsheets, présences et statistiques, sur un site web et un bot Discord.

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
| ⚙️ **Réglages** | Chef : salon par défaut des événements, salon des teamsheets |

### Bot Discord

| Commande | Qui | Description |
|---|---|---|
| `/inscription pseudo arme1 arme2 classe cp` | Tous | Crée son personnage |
| `/perso [pseudo] [arme1] [arme2] [classe] [cp]` | Tous | Modifie seulement les champs indiqués |
| `/cp valeur` | Tous | Met à jour son CP |
| `/profil [membre]` | Tous | Fiche du joueur (présence et progression des autres : staff seulement) |
| `/roster [classe]` | Tous | Roster par classe avec icônes de combos |
| `/guilde creer nom` | Admins du serveur | Crée la guilde du serveur |
| `/guilde rejoindre` · `quitter` · `info` | Tous | Rejoindre, quitter, infos et composition |
| `/guilde ajouter` · `exclure membre` | Staff, admins | Gestion des membres |
| `/guilde promouvoir` · `retrograder membre` | Chef, admins | Nommer ou retirer un officier |
| `/guilde config [salon_teamsheet] [salon_evenements]` | Chef, admins | Salons de la guilde |
| `/event creer type titre date heure [description] [cp_min] [tanks] [heals] [dps]` | Staff, admins | Crée un événement dans le salon |
| `/event liste` | Tous | Prochains événements |
| `/event fermer` · `annuler` · `ajouter` · `retirer` | Staff, admins | Gestion d'un événement |
| `/teamsheet evenement` | Staff, admins | Éditeur interactif de teamsheet (menus, renommage, répartition auto, publication) |

### Événements (style Raid-Helper)
- Annonce avec sections **Tank / DPS / Heal**, **⏰ Retard**, **🪑 Bench**, **❓ Peut-être**, **❌ Absents**
- Icône du combo d'armes et numéro d'inscription devant chaque pseudo
- Boutons Tank · Heal · DPS · Retard · Bench · Peut-être · Absent (re-cliquer = se désinscrire)
- Limites par rôle avec passage automatique sur le bench, ⚠️ sous le CP minimum
- **Rappels automatiques** 1 h et 15 min avant (mentions des inscrits)
- **Fermeture automatique** des inscriptions 30 min avant le début
- **Teamsheet** en groupes de 6 maximum, groupes nommés, publication avec mentions par groupe, dans le salon de son choix
- **Présences réelles** pointées après l'événement, bilan publié sur Discord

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
    └── v1.0-etape25-taux-presence.sql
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
- Invitation du bot : scopes `bot` + `applications.commands`, permissions *Voir les salons*, *Envoyer des messages*, *Intégrer des liens*

### Supabase
- Connexion Discord activée (Authentication → Sign In / Providers)
- **Site URL** et **Redirect URLs** : `https://aegis-and-oath.pzouania.workers.dev`

### Routes d'administration (à ouvrir dans le navigateur)

| Adresse | Quand |
|---|---|
| `/admin/enregistrer-commandes?cle=ADMIN_KEY` | Après chaque ajout ou modification de commande |
| `/admin/installer-emojis?cle=ADMIN_KEY` | Après un changement d'icônes (recharger jusqu'à « à jour ») |
| `/admin/taches?cle=ADMIN_KEY` | Lancer tout de suite les rappels et fermetures (test) |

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

---

Projet de fan non officiel, sans lien avec NCSOFT ni Amazon Games.
Les icônes d'armes sont des créations originales.
