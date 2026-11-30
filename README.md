# Aegis and Oath

Le QG de votre guilde sur Throne and Liberty : roster, sièges, présences et bot Discord.

## Stack

- **Site** : HTML, CSS et JavaScript, hébergé sur Cloudflare Workers
- **Base de données et connexion** : Supabase (connexion avec Discord)
- **Bot Discord** : Cloudflare Worker (slash commands), à venir en v0.2

## Structure

```
aegis-and-oath/
├── README.md
├── wrangler.jsonc      Configuration Cloudflare Workers
└── public/             Fichiers du site
    ├── index.html
    ├── style.css
    ├── app.js
    └── logo.png
```

## Feuille de route

- [V] v0.1 : connexion Discord, page « Mon personnage »
- [ ] v0.2 : bot Discord avec /profil et /cp
- [ ] v0.3 : roster de la guilde
- [ ] v0.4 : événements et inscriptions
- [ ] v0.5 : rappels automatiques et présences
- [ ] v1.0 : statistiques

---

Projet de fan non officiel, sans lien avec NCSOFT ni Amazon Games.
