# Aegis and Oath

Le QG de votre guilde sur Throne and Liberty : roster, classes, événements et bot Discord.

🌐 **Site** : https://aegis-and-oath.pzouania.workers.dev

---

## Fonctionnalités

### Site web
- Connexion avec Discord
- Fiche **Mon personnage** : pseudo en jeu, deux armes, classe (Tank / DPS / Heal) et Combat Power
  - Avec *Épée et bouclier*, la classe Tank est obligatoire
- **Prochains événements** : composition, inscription en un clic (synchronisée avec l'annonce Discord), liste des inscrits avec icônes de combos d'armes
- **Roster** de la guilde : tri par classe, CP, rôle ou date, recherche, filtre par classe, compteurs Tanks / Heals / DPS et CP moyen
- Chaque membre ne voit que sa propre guilde

### Bot Discord

| Commande | Qui | Description |
|---|---|---|
| `/inscription pseudo arme1 arme2 classe cp` | Tous | Crée son personnage depuis Discord |
| `/perso [pseudo] [arme1] [arme2] [classe] [cp]` | Tous | Modifie son personnage (seulement les champs indiqués) |
| `/cp valeur` | Tous | Met à jour son Combat Power |
| `/profil [membre]` | Tous | Affiche sa fiche ou celle d'un membre |
| `/roster [classe]` | Tous | Roster de la guilde par classe, trié par CP |
| `/guilde creer nom` | Admins du serveur | Crée la guilde du serveur (le créateur devient chef) |
| `/guilde rejoindre` | Tous | Rejoint la guilde du serveur |
| `/guilde quitter` | Membres | Quitte sa guilde (sauf le chef) |
| `/guilde info` | Tous | Chef, membres, CP moyen et composition |
| `/guilde ajouter membre` | Chef, officiers, admins | Ajoute un joueur inscrit à la guilde |
| `/guilde exclure membre` | Chef, officiers, admins | Exclut un membre (seul le chef peut exclure un officier) |
| `/guilde promouvoir membre` | Chef, admins | Nomme un officier |
| `/guilde retrograder membre` | Chef, admins | Repasse un officier en membre |
| `/event creer type titre date heure [description] [cp_min] [tanks] [heals] [dps]` | Chef, officiers, admins | Crée un événement dans le salon |
| `/event liste` | Tous | Prochains événements avec liens vers les annonces |
| `/event fermer evenement` | Chef, officiers, admins | Ferme ou rouvre les inscriptions |
| `/event annuler evenement` | Chef, officiers, admins | Annule un événement |
| `/event ajouter evenement membre [role]` | Chef, officiers, admins | Inscrit un membre |
| `/event retirer evenement membre` | Chef, officiers, admins | Désinscrit un membre |

### Annonces d'événements (style Raid-Helper)
- Types : 🏰 Siège · 🚩 Guerre de guilde · 🐉 Boss · 🗝️ Donjon · 📌 Autre
- Date et compte à rebours à l'heure de chaque joueur (saisie en heure de Paris : `06/12` + `21:00`)
- Sections **Tank / DPS / Heal**, puis **⏰ Retard**, **🪑 Bench**, **❓ Peut-être**, **❌ Absents**
- Icône du combo d'armes + numéro d'inscription devant chaque pseudo
- Boutons : Tank · Heal · DPS · Retard · Bench · Peut-être · Absent (re-cliquer = se désinscrire)
- Limites par rôle avec passage automatique sur le bench, ⚠️ si CP sous le minimum conseillé
- Mise à jour en direct, que l'inscription vienne de Discord ou du site

---

## Stack (100 % gratuite)

- **Site** : HTML, CSS et JavaScript, servi par Cloudflare Workers
- **Bot** : le même Cloudflare Worker (interactions HTTP, sans serveur allumé en permanence)
- **Base de données et connexion** : Supabase (PostgreSQL + connexion Discord + règles de sécurité RLS)
- **Déploiement** : automatique à chaque commit sur `main` (Cloudflare Workers Builds)

## Structure

```
aegis-and-oath/
├── README.md
├── wrangler.jsonc              Configuration Cloudflare (Worker + fichiers du site)
├── src/
│   └── index.js                Bot Discord, API d'inscription et routes d'administration
├── public/                     Site web
│   ├── index.html
│   ├── style.css
│   ├── app.js                  Connexion, personnage, événements, roster
│   ├── config.js               Adresse et clé publique Supabase
│   ├── logo.png
│   └── emojis/                 45 icônes de combos d'armes (v2_xxx_yyy.png)
└── supabase/                   Scripts SQL, à exécuter dans l'ordre
    ├── v0.3-etape9-guildes.sql
    ├── v0.3-etape12-classes.sql
    └── v0.4-etape14-evenements.sql
```

*(Le script initial des tables `profiles` et `personnages`, étape 1, a été exécuté directement dans Supabase.)*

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

### Ajouter une arme
1. L'ajouter dans `ARMES` (et `CODES_ARMES`) dans `public/app.js` **et** `src/index.js`
2. Générer les icônes de ses nouveaux combos dans `public/emojis/`
3. Lancer `/admin/enregistrer-commandes` puis `/admin/installer-emojis`

---

## Feuille de route

- [x] **v0.1** : connexion Discord, page « Mon personnage »
- [x] **v0.2** : bot Discord avec `/profil` et `/cp`
- [x] **v0.3** : guildes, rôles (chef / officier / membre), roster, classes, `/inscription`, `/perso`
- [x] **v0.4** : événements et inscriptions façon Raid-Helper, sur Discord et sur le site
- [ ] **v0.5** : rappels automatiques avant les événements, suivi des présences réelles
- [ ] **v1.0** : statistiques (taux de présence, progression du CP par membre et pour la guilde)

---

Projet de fan non officiel, sans lien avec NCSOFT ni Amazon Games.
Les icônes d'armes sont des créations originales.
