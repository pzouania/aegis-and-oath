// © 2026 Pierre Zouania. Tous droits réservés : copie, réutilisation et redistribution interdites sans autorisation (voir LICENSE).
// Aegis and Oath — Worker : site + bot Discord
// Les fichiers du dossier public/ sont servis automatiquement.
// Ce code ne s'exécute que pour les adresses qui ne correspondent à aucun fichier.

const SUPABASE_URL = 'https://rfngifdockexdhjkoees.supabase.co';
const SITE = 'https://aegis-and-oath.pzouania.workers.dev';
const COULEUR_OR = 0xF2D27E;

// Liste des armes (la même que dans public/app.js)
const ARMES = [
  'Espadon', 'Épée et bouclier', 'Dagues', 'Arbalète', 'Arc long',
  'Bâton', 'Baguette', 'Lance', 'Orbe', 'Gantelet'
];
const CHOIX_ARMES = ARMES.map((a) => ({ name: a, value: a }));
const EPEE_BOUCLIER = 'Épée et bouclier';

// Classes (Épée et bouclier = Tank obligatoire)
const CLASSES = ['Tank', 'DPS', 'Heal'];
const CHOIX_CLASSES = CLASSES.map((c) => ({ name: c, value: c }));
const ICONES_CLASSES = { Tank: '🛡️', Heal: '💚', DPS: '⚔️' };

// Événements
const FERMETURE_AVANT = 30 * 60000; // les inscriptions ferment 30 min avant le début
const TYPES_EVENEMENT = ['Siège', 'Guerre de guilde', 'Boss', 'Donjon', 'Autre'];
const ICONES_EVENEMENT = { 'Siège': '🏰', 'Guerre de guilde': '🚩', 'Boss': '🐉', 'Donjon': '🗝️', 'Autre': '📌' };
// Relais vocal automatique : types concernés par défaut, démarrage 15 min avant, arrêt 2 h après le début
const TYPES_RELAIS_AUTO = ['Siège', 'Guerre de guilde'];
const RELAIS_AVANT = 15 * 60000;
const RELAIS_DUREE = 2 * 3600000;
const FUSEAU = 'Europe/Paris';

// Permissions Discord qui autorisent à créer la guilde du serveur
const PERM_ADMIN = 0x8n;
const PERM_GERER_SERVEUR = 0x20n;

// Commandes / enregistrées auprès de Discord
const COMMANDES = [
  {
    name: 'inscription',
    description: 'Crée ton personnage Aegis and Oath',
    type: 1,
    contexts: [0],
    options: [
      { type: 3, name: 'pseudo', description: 'Ton pseudo en jeu', required: true, min_length: 2, max_length: 32 },
      { type: 3, name: 'arme1', description: 'Ta première arme', required: true, choices: CHOIX_ARMES },
      { type: 3, name: 'arme2', description: 'Ta deuxième arme', required: true, choices: CHOIX_ARMES },
      { type: 3, name: 'classe', description: 'Ta classe (Tank obligatoire avec Épée et bouclier)', required: true, choices: CHOIX_CLASSES },
      { type: 4, name: 'cp', description: 'Ton Combat Power', required: true, min_value: 0, max_value: 100000 }
    ]
  },
  {
    name: 'perso',
    description: 'Modifie ton personnage (seulement ce que tu indiques)',
    type: 1,
    contexts: [0],
    options: [
      { type: 3, name: 'pseudo', description: 'Nouveau pseudo en jeu', required: false, min_length: 2, max_length: 32 },
      { type: 3, name: 'arme1', description: 'Nouvelle première arme', required: false, choices: CHOIX_ARMES },
      { type: 3, name: 'arme2', description: 'Nouvelle deuxième arme', required: false, choices: CHOIX_ARMES },
      { type: 3, name: 'classe', description: 'Nouvelle classe (Tank obligatoire avec Épée et bouclier)', required: false, choices: CHOIX_CLASSES },
      { type: 4, name: 'cp', description: 'Nouveau CP', required: false, min_value: 0, max_value: 100000 }
    ]
  },
  {
    name: 'profil',
    description: "Affiche ton personnage (ou celui d'un membre)",
    type: 1,
    contexts: [0],
    options: [
      { type: 6, name: 'membre', description: 'Le membre à afficher', required: false }
    ]
  },
  {
    name: 'cp',
    description: 'Met à jour ton Combat Power',
    type: 1,
    contexts: [0],
    options: [
      { type: 4, name: 'valeur', description: 'Ton nouveau CP', required: true, min_value: 0, max_value: 100000 }
    ]
  },
  {
    name: 'roster',
    description: 'Affiche le roster de la guilde par classe',
    type: 1,
    contexts: [0],
    options: [
      { type: 3, name: 'classe', description: 'Afficher une seule classe', required: false, choices: CHOIX_CLASSES }
    ]
  },
  {
    name: 'event',
    description: 'Événements de la guilde (sièges, boss, donjons…)',
    type: 1,
    contexts: [0],
    options: [
      {
        type: 1, name: 'creer', description: 'Crée un événement dans ce salon (chef, officiers)',
        options: [
          { type: 3, name: 'type', description: "Type d'événement", required: true, choices: TYPES_EVENEMENT.map((t) => ({ name: t, value: t })) },
          { type: 3, name: 'titre', description: 'Titre, ex. : Siège de Stonegard', required: true, min_length: 2, max_length: 80 },
          { type: 3, name: 'date', description: 'Date, ex. : 06/12 ou 06/12/2026', required: true, max_length: 10 },
          { type: 3, name: 'heure', description: 'Heure de Paris, ex. : 21:00 ou 21h', required: true, max_length: 5 },
          { type: 3, name: 'description', description: 'Infos supplémentaires', required: false, max_length: 500 },
          { type: 4, name: 'cp_min', description: 'CP minimum conseillé', required: false, min_value: 0, max_value: 100000 },
          { type: 4, name: 'tanks', description: 'Nombre maximum de tanks', required: false, min_value: 0, max_value: 100 },
          { type: 4, name: 'heals', description: 'Nombre maximum de heals', required: false, min_value: 0, max_value: 100 },
          { type: 4, name: 'dps', description: 'Nombre maximum de DPS', required: false, min_value: 0, max_value: 100 },
          { type: 5, name: 'relais_auto', description: 'Relais vocal auto 15 min avant (oui par défaut pour sièges et guerres)', required: false }
        ]
      },
      { type: 1, name: 'liste', description: 'Liste les prochains événements de la guilde' },
      {
        type: 1, name: 'fermer', description: 'Ferme ou rouvre les inscriptions (chef, officiers)',
        options: [{ type: 3, name: 'evenement', description: "L'événement", required: true, autocomplete: true }]
      },
      {
        type: 1, name: 'annuler', description: 'Annule un événement (chef, officiers)',
        options: [{ type: 3, name: 'evenement', description: "L'événement", required: true, autocomplete: true }]
      },
      {
        type: 1, name: 'ajouter', description: 'Inscrit un membre à un événement (chef, officiers)',
        options: [
          { type: 3, name: 'evenement', description: "L'événement", required: true, autocomplete: true },
          { type: 6, name: 'membre', description: 'Le membre à inscrire', required: true },
          { type: 3, name: 'role', description: 'Son rôle (par défaut : sa classe)', required: false, choices: CHOIX_CLASSES }
        ]
      },
      {
        type: 1, name: 'retirer', description: "Retire un membre d'un événement (chef, officiers)",
        options: [
          { type: 3, name: 'evenement', description: "L'événement", required: true, autocomplete: true },
          { type: 6, name: 'membre', description: 'Le membre à retirer', required: true }
        ]
      }
    ]
  },
  {
    name: 'relais',
    description: 'Relais vocal des shotcallers (shotcallers, staff)',
    type: 1,
    contexts: [0],
    options: [
      {
        type: 1, name: 'demarrer', description: 'Démarre le relais de la voix du QG vers les salons de groupe',
        options: [{ type: 3, name: 'evenement', description: "L'événement (facultatif)", required: false, autocomplete: true }]
      },
      { type: 1, name: 'arreter', description: 'Arrête le relais' },
      { type: 1, name: 'statut', description: 'État du relais et réglages vocaux' },
      {
        type: 1, name: 'auto', description: 'Active ou désactive le relais automatique d\'un événement',
        options: [
          { type: 3, name: 'evenement', description: "L'événement", required: true, autocomplete: true },
          { type: 5, name: 'actif', description: 'Oui : relais 15 min avant, arrêt 2 h après le début', required: true }
        ]
      },
      {
        type: 1, name: 'deplacer', description: 'Envoie chaque joueur dans le vocal de son groupe (Réserve pour les autres)',
        options: [{ type: 3, name: 'evenement', description: "L'événement", required: true, autocomplete: true }]
      }
    ]
  },
  {
    name: 'teamsheet',
    description: "Construire la teamsheet d'un événement (chef, officiers)",
    type: 1,
    contexts: [0],
    options: [
      { type: 3, name: 'evenement', description: "L'événement", required: true, autocomplete: true }
    ]
  },
  {
    name: 'guilde',
    description: 'Gérer la guilde du serveur',
    type: 1,
    contexts: [0],
    options: [
      {
        type: 1, name: 'creer', description: 'Crée la guilde de ce serveur (administrateurs)',
        options: [
          { type: 3, name: 'nom', description: 'Le nom de la guilde', required: true, min_length: 2, max_length: 40 }
        ]
      },
      { type: 1, name: 'rejoindre', description: 'Rejoins la guilde de ce serveur' },
      {
        type: 1, name: 'ajouter', description: 'Ajoute un joueur à la guilde (chef, officiers, admins)',
        options: [{ type: 6, name: 'membre', description: 'Le joueur à ajouter', required: true }]
      },
      {
        type: 1, name: 'exclure', description: 'Exclut un membre de la guilde (chef, officiers, admins)',
        options: [{ type: 6, name: 'membre', description: 'Le membre à exclure', required: true }]
      },
      {
        type: 1, name: 'promouvoir', description: 'Nomme un membre officier (chef)',
        options: [{ type: 6, name: 'membre', description: 'Le membre à promouvoir', required: true }]
      },
      {
        type: 1, name: 'retrograder', description: 'Repasse un officier simple membre (chef)',
        options: [{ type: 6, name: 'membre', description: "L'officier à rétrograder", required: true }]
      },
      {
        type: 1, name: 'config', description: 'Réglages de la guilde (chef, admins)',
        options: [
          { type: 7, name: 'salon_teamsheet', description: 'Salon où publier les teamsheets', required: false, channel_types: [0, 5] },
          { type: 7, name: 'salon_evenements', description: 'Salon proposé par défaut pour les événements créés sur le site', required: false, channel_types: [0, 5] },
          { type: 5, name: 'retirer_salon_teamsheet', description: "Publier à nouveau les teamsheets sous l'annonce", required: false },
          { type: 8, name: 'role_shotcaller', description: 'Rôle Discord des shotcallers', required: false },
          { type: 7, name: 'salon_qg', description: 'Salon vocal QG des shotcallers', required: false, channel_types: [2, 13] },
          { type: 7, name: 'salon_reserve', description: 'Salon vocal Réserve (bench, non assignés)', required: false, channel_types: [2, 13] },
          { type: 4, name: 'groupe', description: 'Numéro du groupe (1 à 8) à relier au salon_groupe', required: false, min_value: 1, max_value: 8 },
          { type: 7, name: 'salon_groupe', description: 'Salon vocal du groupe choisi', required: false, channel_types: [2, 13] }
        ]
      },
      { type: 1, name: 'quitter', description: 'Quitte ta guilde' },
      { type: 1, name: 'info', description: 'Affiche les infos de la guilde du serveur' },
      { type: 1, name: 'bots', description: 'Kit d\'invitation : tous les bots Aegis and Oath en un message (chef, officiers, admins)' }
    ]
  },
  {
    name: 'site',
    description: 'Lien du site Aegis and Oath',
    type: 1,
    contexts: [0]
  },
  {
    name: 'aide',
    description: 'Fiche explicative des commandes et lien du site',
    type: 1,
    contexts: [0],
    options: [
      { type: 3, name: 'rubrique', description: 'Rubrique à afficher', required: false, choices: [
        { name: '🚀 Premiers pas', value: 'demarrer' }, { name: '🛡️ Personnage', value: 'perso' }, { name: '🏰 Guilde', value: 'guilde' },
        { name: '📅 Événements', value: 'events' }, { name: '📋 Teamsheet', value: 'teamsheet' }, { name: '🎙️ Shotcall', value: 'shotcall' }
      ] },
      { type: 5, name: 'publier', description: 'Poster la fiche dans ce salon, visible par tous (chef, officiers)', required: false }
    ]
  }
];

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    if (url.pathname === '/interactions' && request.method === 'POST') {
      return gererInteraction(request, env, ctx);
    }
    if (url.pathname === '/admin/enregistrer-commandes') {
      return enregistrerCommandes(url, env);
    }
    if (url.pathname === '/api/inscription' && request.method === 'POST') {
      try {
        return await apiInscription(request, env);
      } catch (erreur) {
        console.error(erreur);
        return json({ erreur: `Erreur du serveur : ${erreur.message}`.slice(0, 500) }, 500);
      }
    }
    if (url.pathname === '/api/teamsheet' && request.method === 'POST') {
      try {
        return await apiTeamsheet(request, env);
      } catch (erreur) {
        console.error(erreur);
        return json({ erreur: `Erreur du serveur : ${erreur.message}`.slice(0, 500) }, 500);
      }
    }
    if (url.pathname === '/api/salons' || url.pathname === '/api/reglages' || url.pathname === '/api/evenements' || url.pathname === '/api/deplacer' || url.pathname === '/api/bots') {
      try {
        if (url.pathname === '/api/bots' && request.method === 'GET') return await apiBots(request, env);
        if (url.pathname === '/api/deplacer' && request.method === 'POST') return await apiDeplacer(request, env);
        if (url.pathname === '/api/salons' && request.method === 'GET') return await apiSalons(request, env);
        if (url.pathname === '/api/reglages' && request.method === 'POST') return await apiReglages(request, env);
        if (url.pathname === '/api/evenements' && request.method === 'POST') return await apiCreerEvenement(request, env);
        return json({ erreur: 'Méthode non autorisée.' }, 405);
      } catch (erreur) {
        console.error(erreur);
        return json({ erreur: `Erreur du serveur : ${erreur.message}`.slice(0, 500) }, 500);
      }
    }
    if (url.pathname === '/api/presences' && request.method === 'POST') {
      try {
        return await apiPresences(request, env);
      } catch (erreur) {
        console.error(erreur);
        return json({ erreur: `Erreur du serveur : ${erreur.message}`.slice(0, 500) }, 500);
      }
    }
    if (url.pathname === '/admin/installer-emojis') {
      return installerEmojis(request, url, env);
    }
    if (url.pathname === '/admin/taches') {
      // Lance les tâches automatiques tout de suite (pour tester)
      if (!env.ADMIN_KEY || url.searchParams.get('cle') !== env.ADMIN_KEY) {
        return new Response('Accès refusé', { status: 403 });
      }
      const rapport = await tachesAutomatiques(env);
      return new Response(rapport.join('\n') || 'Rien à faire pour le moment.', {
        headers: { 'Content-Type': 'text/plain; charset=utf-8' }
      });
    }
    return env.ASSETS.fetch(request);
  },

  // Toutes les 5 minutes (voir "triggers" dans wrangler.jsonc)
  async scheduled(evenementCron, env, ctx) {
    ctx.waitUntil(tachesAutomatiques(env).then((rapport) => rapport.forEach((ligne) => console.log(ligne))));
  }
};

// ---------- Interactions Discord ----------

async function gererInteraction(request, env, ctx) {
  const corps = await request.text();

  // Discord signe chaque requête : on refuse tout ce qui ne vient pas de lui
  if (!(await signatureValide(request, corps, env))) {
    return new Response('Signature invalide', { status: 401 });
  }

  const interaction = JSON.parse(corps);

  // PING : test envoyé par Discord pour vérifier l'adresse
  if (interaction.type === 1) return json({ type: 1 });

  // Commande /
  if (interaction.type === 2) {
    try {
      const nom = interaction.data.name;
      if (nom === 'inscription') return json(await commandeInscription(interaction, env));
      if (nom === 'profil') return json(await commandeProfil(interaction, env));
      if (nom === 'perso') return json(await commandePerso(interaction, env));
      if (nom === 'cp') return json(await commandeCp(interaction, env));
      if (nom === 'guilde') return json(await commandeGuilde(interaction, env, ctx));
      if (nom === 'roster') return json(await commandeRoster(interaction, env));
      if (nom === 'event') return json(await commandeEvent(interaction, env));
      if (nom === 'teamsheet') return json(await commandeTeamsheet(interaction, env));
      if (nom === 'relais') return json(await commandeRelais(interaction, env, ctx));
      if (nom === 'site') return json(commandeSite());
      if (nom === 'aide') return json(await commandeAide(interaction, env));
      return json(reponse('Commande inconnue.', true));
    } catch (erreur) {
      console.error(erreur);
      return json(reponse('⚠️ Une erreur est survenue. Réessaie dans un instant.', true));
    }
  }

  // Clic sur un bouton (inscription à un événement)
  if (interaction.type === 3) {
    try {
      if ((interaction.data.custom_id ?? '').startsWith('ts:')) return json(await composantTeamsheet(interaction, env, ctx));
      if ((interaction.data.custom_id ?? '').startsWith('vc:')) return json(await composantDeplacement(interaction, env, ctx));
      if ((interaction.data.custom_id ?? '').startsWith('aide:')) return json(await composantAide(interaction, env));
      if (interaction.data.custom_id === 'bots:maj') {
        ctx.waitUntil(completerKitBots(interaction, env));
        return json({ type: 6 });
      }
      return json(await clicBouton(interaction, env));
    } catch (erreur) {
      console.error(erreur);
      return json(reponse('⚠️ Une erreur est survenue. Réessaie dans un instant.', true));
    }
  }

  // Formulaire (renommage d'un groupe de la teamsheet)
  if (interaction.type === 5) {
    try {
      return json(await formulaireTeamsheet(interaction, env));
    } catch (erreur) {
      console.error(erreur);
      return json(reponse('⚠️ Une erreur est survenue. Réessaie dans un instant.', true));
    }
  }

  // Autocomplétion (choix de l'événement)
  if (interaction.type === 4) {
    try {
      return json(await autocompletion(interaction, env));
    } catch (erreur) {
      console.error(erreur);
      return json({ type: 8, data: { choices: [] } });
    }
  }

  return new Response('Type non géré', { status: 400 });
}

// /perso [pseudo] [arme1] [arme2] [classe] [cp] : ne change que ce qui est indiqué
async function commandePerso(interaction, env) {
  const options = interaction.data.options ?? [];
  if (!options.length) {
    return reponse('Indique au moins une chose à modifier : `pseudo`, `arme1`, `arme2`, `classe` ou `cp`.', true);
  }

  const profil = await trouverProfil(env, idAuteur(interaction));
  if (!profil?.personnage) {
    return reponse("Tu n'as pas encore de personnage : utilise d'abord `/inscription`.", true);
  }

  const actuel = profil.personnage;
  const pseudo = (option(interaction, 'pseudo') ?? actuel.pseudo_jeu).trim();
  const arme1 = option(interaction, 'arme1') ?? actuel.arme_1;
  const arme2 = option(interaction, 'arme2') ?? actuel.arme_2;
  const cp = option(interaction, 'cp') ?? actuel.cp;
  const classeDemandee = option(interaction, 'classe') ?? actuel.classe;
  const forcee = arme1 === EPEE_BOUCLIER || arme2 === EPEE_BOUCLIER;
  const classe = forcee ? 'Tank' : classeDemandee;

  if (pseudo.length < 2 || pseudo.length > 32) {
    return reponse('Le pseudo doit faire entre 2 et 32 caractères.', true);
  }
  if (!ARMES.includes(arme1) || !ARMES.includes(arme2)) {
    return reponse('Choisis tes armes dans la liste proposée.', true);
  }
  if (arme1 === arme2) {
    return reponse(`Tes deux armes doivent être différentes (tu as déjà ${arme1}).`, true);
  }
  if (!CLASSES.includes(classe)) {
    return reponse('Choisis ta classe : Tank, DPS ou Heal.', true);
  }
  if (!Number.isInteger(cp) || cp < 0 || cp > 100000) {
    return reponse('Le CP doit être un nombre entier entre 0 et 100 000.', true);
  }

  await supabase(env, `personnages?user_id=eq.${profil.id}`, {
    method: 'PATCH',
    headers: { Prefer: 'return=minimal' },
    body: JSON.stringify({ pseudo_jeu: pseudo, arme_1: arme1, arme_2: arme2, classe, cp })
  });

  // Résumé de ce qui a changé
  const changements = [];
  if (pseudo !== actuel.pseudo_jeu) changements.push(`Pseudo : ${actuel.pseudo_jeu} → **${pseudo}**`);
  if (arme1 !== actuel.arme_1 || arme2 !== actuel.arme_2) changements.push(`Armes : **${arme1} + ${arme2}**`);
  if (classe !== actuel.classe) changements.push(`Classe : ${ICONES_CLASSES[classe]} **${classe}**`);
  if (cp !== actuel.cp) changements.push(`CP : ${formaterNombre(actuel.cp)} → **${formaterNombre(cp)}**`);

  let texte = changements.length
    ? `✏️ Personnage mis à jour :\n• ${changements.join('\n• ')}`
    : "Rien n'a changé : ces valeurs étaient déjà les tiennes.";
  if (forcee && option(interaction, 'classe') && option(interaction, 'classe') !== 'Tank') {
    texte += '\n_Avec Épée et bouclier, ta classe reste Tank._';
  }
  return reponse(texte, true);
}

// /profil [membre]
async function commandeProfil(interaction, env) {
  const auteurId = idAuteur(interaction);
  const option = interaction.data.options?.find((o) => o.name === 'membre');
  const cibleId = option?.value ?? auteurId;
  const soiMeme = cibleId === auteurId;

  const profil = await trouverProfil(env, cibleId);
  if (!profil) {
    return reponse(
      soiMeme
        ? `Tu n'as pas encore de compte. Connecte-toi d'abord avec Discord sur ${SITE}`
        : "Ce membre ne s'est pas encore inscrit sur Aegis and Oath.",
      true
    );
  }

  const perso = profil.personnage;
  if (!perso) {
    return reponse(
      soiMeme
        ? `Tu n'as pas encore créé ton personnage. Fais-le sur ${SITE}`
        : "Ce membre n'a pas encore créé son personnage.",
      true
    );
  }

  const maj = Math.floor(new Date(perso.updated_at).getTime() / 1000);
  const armes = [perso.arme_1, perso.arme_2].filter(Boolean).join(' + ') || 'Non renseignées';
  // Présence et progression d'un autre membre : réservées au staff (chef, officiers, admins du serveur)
  let voirTout = soiMeme;
  if (!soiMeme) {
    const guilde = await trouverGuildeServeur(env, interaction.guild_id);
    const auteur = await trouverProfil(env, auteurId);
    voirTout = Boolean(guilde) && estOrganisateur(interaction, auteur, guilde);
  }
  const progression = voirTout ? await progressionCp(env, profil.id, perso.cp, 30) : null;
  const presence = voirTout ? await tauxPresenceBot(env, profil, 30) : null;

  return {
    type: 4,
    data: {
      embeds: [{
        title: `🛡️ ${perso.pseudo_jeu}`,
        color: COULEUR_OR,
        fields: [
          { name: 'Classe', value: perso.classe ? `${ICONES_CLASSES[perso.classe]} ${perso.classe}` : 'À définir', inline: true },
          { name: 'Armes', value: armes, inline: true },
          { name: 'Combat Power', value: `**${formaterNombre(perso.cp)}**`, inline: true },
          { name: 'Mis à jour', value: `<t:${maj}:R>`, inline: true },
          ...(voirTout
            ? [
                { name: 'Progression (30 jours)', value: progression, inline: true },
                { name: 'Présence (30 jours)', value: presence, inline: true }
              ]
            : [])
        ],
        footer: { text: `Discord : ${profil.pseudo_discord ?? 'inconnu'} · Aegis and Oath` }
      }],
      allowed_mentions: { parse: [] }
    }
  };
}

// Taux de présence sur les N derniers jours : événements pointés (depuis l'arrivée dans la guilde) où le joueur est venu
async function tauxPresenceBot(env, profil, jours) {
  if (!profil.membre) return '—';
  try {
    const debut = Math.max(Date.now() - jours * 86400000, new Date(profil.membre.joined_at ?? 0).getTime());
    const evenements = await supabase(
      env,
      `evenements?guilde_id=eq.${profil.membre.guilde_id}&annule=is.false&presences_pointees=is.true` +
        `&debut=gte.${new Date(debut).toISOString()}&debut=lte.${new Date().toISOString()}&select=id`
    );
    if (!evenements.length) return 'Aucun événement pointé';
    const venus = await supabase(
      env,
      `presences?profil_id=eq.${profil.id}&venu=is.true&evenement_id=in.(${evenements.map((e) => e.id).join(',')})&select=evenement_id`
    );
    const taux = Math.round((venus.length / evenements.length) * 100);
    const pastille = taux >= 75 ? '🟢' : taux >= 40 ? '🟠' : '🔴';
    return `${pastille} ${taux} % (${venus.length}/${evenements.length})`;
  } catch {
    return '—'; // présences pas encore installées
  }
}

// Écart de CP sur les N derniers jours, à partir de l'historique
async function progressionCp(env, profilId, cpActuel, jours) {
  try {
    const limite = new Date(Date.now() - jours * 86400000).toISOString();
    // Dernière valeur connue avant la période, sinon la première de la période
    const avant = await supabase(env, `historique_cp?profil_id=eq.${profilId}&enregistre_le=lte.${limite}&select=cp&order=enregistre_le.desc&limit=1`);
    const depuis = avant[0] ?? (await supabase(env, `historique_cp?profil_id=eq.${profilId}&select=cp&order=enregistre_le.asc&limit=1`))[0];
    if (!depuis) return '—';
    const ecart = cpActuel - depuis.cp;
    return ecart > 0 ? `📈 +${formaterNombre(ecart)}` : ecart < 0 ? `📉 -${formaterNombre(-ecart)}` : '➖ stable';
  } catch {
    return '—'; // historique pas encore installé
  }
}

// /cp valeur
async function commandeCp(interaction, env) {
  const valeur = interaction.data.options?.find((o) => o.name === 'valeur')?.value;
  if (!Number.isInteger(valeur) || valeur < 0 || valeur > 100000) {
    return reponse('Le CP doit être un nombre entier entre 0 et 100 000.', true);
  }

  const profil = await trouverProfil(env, idAuteur(interaction));
  if (!profil) {
    return reponse(`Tu n'as pas encore de compte. Connecte-toi d'abord avec Discord sur ${SITE}`, true);
  }
  if (!profil.personnage) {
    return reponse(`Crée d'abord ton personnage sur ${SITE}, puis utilise /cp.`, true);
  }

  const ancien = profil.personnage.cp;
  await supabase(env, `personnages?user_id=eq.${profil.id}`, {
    method: 'PATCH',
    headers: { Prefer: 'return=minimal' },
    body: JSON.stringify({ cp: valeur })
  });

  const ecart = valeur - ancien;
  const evolution =
    ecart > 0 ? `📈 +${formaterNombre(ecart)}`
    : ecart < 0 ? `📉 -${formaterNombre(-ecart)}`
    : 'aucun changement';

  return {
    type: 4,
    data: {
      content: `⚔️ **${profil.personnage.pseudo_jeu}** passe à **${formaterNombre(valeur)} CP** (${evolution})`,
      allowed_mentions: { parse: [] }
    }
  };
}

// /inscription pseudo arme1 arme2 cp
async function commandeInscription(interaction, env) {
  const utilisateur = interaction.member?.user ?? interaction.user;
  const pseudo = option(interaction, 'pseudo')?.trim() ?? '';
  const arme1 = option(interaction, 'arme1');
  const arme2 = option(interaction, 'arme2');
  const cp = option(interaction, 'cp');
  const classeChoisie = option(interaction, 'classe');
  const forcee = arme1 === EPEE_BOUCLIER || arme2 === EPEE_BOUCLIER;
  const classe = forcee ? 'Tank' : classeChoisie;

  if (pseudo.length < 2 || pseudo.length > 32) {
    return reponse('Le pseudo doit faire entre 2 et 32 caractères.', true);
  }
  if (!ARMES.includes(arme1) || !ARMES.includes(arme2)) {
    return reponse('Choisis tes armes dans la liste proposée.', true);
  }
  if (arme1 === arme2) {
    return reponse('Tes deux armes doivent être différentes.', true);
  }
  if (!CLASSES.includes(classe)) {
    return reponse('Choisis ta classe : Tank, DPS ou Heal.', true);
  }
  if (!Number.isInteger(cp) || cp < 0 || cp > 100000) {
    return reponse('Le CP doit être un nombre entier entre 0 et 100 000.', true);
  }

  let profil = await trouverProfil(env, utilisateur.id);
  if (profil?.personnage) {
    return reponse('Tu es déjà inscrit ! Utilise `/cp` pour ton CP, ou le site pour modifier ton personnage.', true);
  }

  // Crée le profil s'il n'existe pas encore (joueur jamais connecté au site)
  if (!profil) {
    const avatar = utilisateur.avatar
      ? `https://cdn.discordapp.com/avatars/${utilisateur.id}/${utilisateur.avatar}.png`
      : null;
    const lignes = await supabase(env, 'profiles?on_conflict=discord_id', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
      body: JSON.stringify({
        discord_id: utilisateur.id,
        pseudo_discord: utilisateur.global_name ?? utilisateur.username,
        avatar_url: avatar
      })
    });
    profil = lignes[0];
  }

  await supabase(env, 'personnages', {
    method: 'POST',
    headers: { Prefer: 'return=minimal' },
    body: JSON.stringify({ user_id: profil.id, pseudo_jeu: pseudo, arme_1: arme1, arme_2: arme2, classe, cp })
  });

  const guilde = await trouverGuildeServeur(env, interaction.guild_id);
  const suite = guilde
    ? `Tape \`/guilde rejoindre\` pour rejoindre **${guilde.nom}**.`
    : "Ce serveur n'a pas encore de guilde : un administrateur peut la créer avec `/guilde creer`.";

  return {
    type: 4,
    data: {
      content:
        `🛡️ Bienvenue **${pseudo}** ! Personnage créé : ${ICONES_CLASSES[classe]} **${classe}**, ${arme1} + ${arme2}, **${formaterNombre(cp)} CP**.\n` +
        (forcee && classeChoisie !== 'Tank' ? '_Avec Épée et bouclier, ta classe a été mise sur Tank._\n' : '') +
        suite,
      allowed_mentions: { parse: [] }
    }
  };
}

// /guilde creer | rejoindre | quitter | info
async function commandeGuilde(interaction, env, ctx) {
  const sous = interaction.data.options?.[0];
  const serveurId = interaction.guild_id;
  const guilde = await trouverGuildeServeur(env, serveurId);

  if (sous?.name === 'info') {
    if (!guilde) return reponse("Ce serveur n'a pas encore de guilde. Un administrateur peut la créer avec `/guilde creer`.", true);
    return { type: 4, data: { embeds: [await embedGuilde(env, guilde)], allowed_mentions: { parse: [] } } };
  }

  const profil = await trouverProfil(env, idAuteur(interaction));

  if (sous?.name === 'ajouter' || sous?.name === 'exclure') {
    return gererMembre(interaction, env, sous, guilde, profil);
  }
  if (sous?.name === 'promouvoir' || sous?.name === 'retrograder') {
    return changerRole(interaction, env, sous, guilde, profil);
  }
  if (sous?.name === 'config') {
    return configGuilde(interaction, env, sous, guilde, profil);
  }
  if (sous?.name === 'bots') {
    if (guilde ? !estOrganisateur(interaction, profil, guilde) : !estAdminServeur(interaction)) {
      return reponse('Réservé au chef, aux officiers et aux administrateurs du serveur.', true);
    }
    // vérification de 11 bots : réponse différée, puis le message est complété
    ctx.waitUntil(completerKitBots(interaction, env));
    return { type: 5, data: { flags: 64 } };
  }

  if (!profil?.personnage) {
    return reponse("Inscris-toi d'abord avec `/inscription`.", true);
  }

  if (sous?.name === 'creer') {
    const permissions = BigInt(interaction.member?.permissions ?? '0');
    if ((permissions & (PERM_ADMIN | PERM_GERER_SERVEUR)) === 0n) {
      return reponse('Seuls les administrateurs du serveur peuvent créer la guilde.', true);
    }
    if (guilde) return reponse(`Ce serveur a déjà une guilde : **${guilde.nom}**.`, true);
    if (profil.membre) return reponse(`Tu fais déjà partie de **${profil.membre.nom}**. Quitte-la d'abord avec \`/guilde quitter\`.`, true);

    const nom = sous.options?.find((o) => o.name === 'nom')?.value?.trim() ?? '';
    if (nom.length < 2 || nom.length > 40) return reponse('Le nom doit faire entre 2 et 40 caractères.', true);

    const lignes = await supabase(env, 'guildes', {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify({ nom, discord_guild_id: serveurId })
    });
    await ajouterMembre(env, profil.id, lignes[0].id, 'chef');

    return {
      type: 4,
      data: {
        content: `🏰 La guilde **${nom}** est créée ! Tu en es le chef.\nLes membres peuvent la rejoindre avec \`/guilde rejoindre\`.`,
        allowed_mentions: { parse: [] }
      }
    };
  }

  if (sous?.name === 'rejoindre') {
    if (!guilde) return reponse("Ce serveur n'a pas encore de guilde. Un administrateur peut la créer avec `/guilde creer`.", true);
    if (profil.membre?.guilde_id === guilde.id) return reponse(`Tu fais déjà partie de **${guilde.nom}**.`, true);
    if (profil.membre) return reponse(`Tu fais déjà partie de **${profil.membre.nom}**. Quitte-la d'abord avec \`/guilde quitter\`.`, true);

    await ajouterMembre(env, profil.id, guilde.id, 'membre');
    return {
      type: 4,
      data: {
        content: `⚔️ **${profil.personnage.pseudo_jeu}** rejoint **${guilde.nom}** ! (${formaterNombre(profil.personnage.cp)} CP)`,
        allowed_mentions: { parse: [] }
      }
    };
  }

  if (sous?.name === 'quitter') {
    if (!profil.membre) return reponse("Tu ne fais partie d'aucune guilde.", true);
    if (profil.membre.role === 'chef') {
      return reponse("Le chef ne peut pas quitter sa guilde pour l'instant (la passation de chef arrivera bientôt).", true);
    }
    await supabase(env, `membres?profil_id=eq.${profil.id}`, {
      method: 'DELETE',
      headers: { Prefer: 'return=minimal' }
    });
    return reponse(`Tu as quitté **${profil.membre.nom}**.`, true);
  }

  return reponse('Sous-commande inconnue.', true);
}

// /guilde ajouter membre | /guilde exclure membre
async function gererMembre(interaction, env, sous, guilde, profil) {
  if (!guilde) return reponse("Ce serveur n'a pas encore de guilde. Un administrateur peut la créer avec `/guilde creer`.", true);

  // Qui a le droit : chef ou officier de cette guilde, ou administrateur du serveur Discord
  const rang = profil?.membre?.guilde_id === guilde.id ? profil.membre.role : null;
  const permissions = BigInt(interaction.member?.permissions ?? '0');
  const adminServeur = (permissions & (PERM_ADMIN | PERM_GERER_SERVEUR)) !== 0n;
  if (rang !== 'chef' && rang !== 'officier' && !adminServeur) {
    return reponse('Seuls le chef, les officiers et les administrateurs du serveur peuvent faire ça.', true);
  }

  const cibleId = sous.options?.find((o) => o.name === 'membre')?.value;
  if (cibleId === idAuteur(interaction)) {
    return reponse(
      sous.name === 'ajouter' ? 'Pour toi-même, utilise `/guilde rejoindre`.' : 'Pour toi-même, utilise `/guilde quitter`.',
      true
    );
  }

  const cible = await trouverProfil(env, cibleId);
  const auteur = profil?.personnage?.pseudo_jeu ?? 'un administrateur';

  if (sous.name === 'ajouter') {
    if (!cible?.personnage) {
      return reponse(`<@${cibleId}> n'est pas encore inscrit : il doit d'abord utiliser \`/inscription\`.`, true);
    }
    if (cible.membre?.guilde_id === guilde.id) {
      return reponse(`**${cible.personnage.pseudo_jeu}** fait déjà partie de **${guilde.nom}**.`, true);
    }
    if (cible.membre) {
      return reponse(`**${cible.personnage.pseudo_jeu}** fait déjà partie de **${cible.membre.nom}**.`, true);
    }

    await ajouterMembre(env, cible.id, guilde.id, 'membre');
    return {
      type: 4,
      data: {
        content: `🛡️ **${cible.personnage.pseudo_jeu}** a été ajouté à **${guilde.nom}** par ${auteur}. (${formaterNombre(cible.personnage.cp)} CP)`,
        allowed_mentions: { parse: [] }
      }
    };
  }

  // Exclusion
  if (!cible || cible.membre?.guilde_id !== guilde.id) {
    return reponse(`<@${cibleId}> ne fait pas partie de **${guilde.nom}**.`, true);
  }
  if (cible.membre.role === 'chef') {
    return reponse('Le chef ne peut pas être exclu.', true);
  }
  if (cible.membre.role === 'officier' && rang !== 'chef' && !adminServeur) {
    return reponse('Seul le chef peut exclure un officier.', true);
  }

  await supabase(env, `membres?profil_id=eq.${cible.id}`, {
    method: 'DELETE',
    headers: { Prefer: 'return=minimal' }
  });
  const nomCible = cible.personnage?.pseudo_jeu ?? cible.pseudo_discord ?? 'Ce membre';
  return {
    type: 4,
    data: {
      content: `🚪 **${nomCible}** a été exclu de **${guilde.nom}** par ${auteur}.`,
      allowed_mentions: { parse: [] }
    }
  };
}

// /guilde config [salon_teamsheet] [retirer_salon_teamsheet]
async function configGuilde(interaction, env, sous, guilde, profil) {
  if (!guilde) return reponse("Ce serveur n'a pas encore de guilde.", true);
  const estChef = profil?.membre?.guilde_id === guilde.id && profil.membre.role === 'chef';
  const permissions = BigInt(interaction.member?.permissions ?? '0');
  if (!estChef && (permissions & (PERM_ADMIN | PERM_GERER_SERVEUR)) === 0n) {
    return reponse('Seuls le chef et les administrateurs du serveur peuvent modifier les réglages.', true);
  }

  const opt = (nom) => sous.options?.find((o) => o.name === nom)?.value;
  const champs = {};
  const faits = [];
  if (opt('salon_evenements')) { champs.salon_evenements_id = opt('salon_evenements'); faits.push(`📅 Événements (site) : <#${champs.salon_evenements_id}>`); }
  if (opt('salon_teamsheet')) { champs.salon_teamsheet_id = opt('salon_teamsheet'); faits.push(`🧩 Teamsheets : <#${champs.salon_teamsheet_id}>`); }
  if (opt('retirer_salon_teamsheet') === true) { champs.salon_teamsheet_id = null; faits.push("🧩 Teamsheets : sous l'annonce"); }
  if (opt('role_shotcaller')) { champs.role_shotcaller_id = opt('role_shotcaller'); faits.push(`🎙️ Rôle shotcaller : <@&${champs.role_shotcaller_id}>`); }
  if (opt('salon_qg')) { champs.salon_qg_id = opt('salon_qg'); faits.push(`🎧 QG : <#${champs.salon_qg_id}>`); }
  if (opt('salon_reserve')) { champs.salon_reserve_id = opt('salon_reserve'); faits.push(`🪑 Réserve : <#${champs.salon_reserve_id}>`); }
  if (opt('groupe') || opt('salon_groupe')) {
    if (!opt('groupe') || !opt('salon_groupe')) return reponse('Indique à la fois `groupe` (1 à 8) et `salon_groupe`.', true);
    const salons = [...(guilde.salons_groupes ?? [])];
    while (salons.length < 8) salons.push('');
    salons[opt('groupe') - 1] = opt('salon_groupe');
    champs.salons_groupes = salons;
    faits.push(`🔊 Groupe ${opt('groupe')} : <#${opt('salon_groupe')}>`);
  }

  if (faits.length) {
    await supabase(env, `guildes?id=eq.${guilde.id}`, {
      method: 'PATCH',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify(champs)
    });
    return reponse(`✅ Réglages enregistrés :\n${faits.join('\n')}`, true);
  }

  return reponse(resumeReglages(guilde) +
    '\n\nPour changer : `/guilde config` avec les options voulues, ou sur le site (onglet Réglages).', true);
}

function resumeReglages(guilde) {
  const salon = (id) => (id ? `<#${id}>` : '—');
  const groupes = (guilde.salons_groupes ?? []).map((id, k) => (id ? `G${k + 1} ${salon(id)}` : null)).filter(Boolean);
  return [
    `⚙️ **Réglages de ${guilde.nom}**`,
    `📅 Salon par défaut des événements (site) : ${salon(guilde.salon_evenements_id)}`,
    `🧩 Salon des teamsheets : ${guilde.salon_teamsheet_id ? salon(guilde.salon_teamsheet_id) : "sous l'annonce de chaque événement"}`,
    `🎙️ Rôle shotcaller : ${guilde.role_shotcaller_id ? `<@&${guilde.role_shotcaller_id}>` : '—'}`,
    `🎧 QG : ${salon(guilde.salon_qg_id)} · 🪑 Réserve : ${salon(guilde.salon_reserve_id)}`,
    `🔊 Groupes : ${groupes.length ? groupes.join(' · ') : '—'}`
  ].join('\n');
}

// /guilde promouvoir membre | /guilde retrograder membre
async function changerRole(interaction, env, sous, guilde, profil) {
  if (!guilde) return reponse("Ce serveur n'a pas encore de guilde.", true);

  // Seuls le chef et les administrateurs du serveur peuvent nommer des officiers
  const estChef = profil?.membre?.guilde_id === guilde.id && profil.membre.role === 'chef';
  const permissions = BigInt(interaction.member?.permissions ?? '0');
  const adminServeur = (permissions & (PERM_ADMIN | PERM_GERER_SERVEUR)) !== 0n;
  if (!estChef && !adminServeur) {
    return reponse('Seuls le chef et les administrateurs du serveur peuvent nommer ou retirer des officiers.', true);
  }

  const cibleId = sous.options?.find((o) => o.name === 'membre')?.value;
  const cible = await trouverProfil(env, cibleId);
  if (!cible || cible.membre?.guilde_id !== guilde.id) {
    return reponse(`<@${cibleId}> ne fait pas partie de **${guilde.nom}**.`, true);
  }
  const nomCible = cible.personnage?.pseudo_jeu ?? cible.pseudo_discord ?? 'Ce membre';

  if (cible.membre.role === 'chef') {
    return reponse('Le rôle du chef ne peut pas être modifié.', true);
  }

  const promotion = sous.name === 'promouvoir';
  const nouveauRole = promotion ? 'officier' : 'membre';
  if (cible.membre.role === nouveauRole) {
    return reponse(`**${nomCible}** est déjà ${promotion ? 'officier' : 'simple membre'}.`, true);
  }

  await supabase(env, `membres?profil_id=eq.${cible.id}`, {
    method: 'PATCH',
    headers: { Prefer: 'return=minimal' },
    body: JSON.stringify({ role: nouveauRole })
  });

  return {
    type: 4,
    data: {
      content: promotion
        ? `🎖️ **${nomCible}** est maintenant **officier** de **${guilde.nom}** !`
        : `**${nomCible}** redevient membre de **${guilde.nom}**.`,
      allowed_mentions: { parse: [] }
    }
  };
}

// /roster [classe] : membres de la guilde du serveur, regroupés par classe et triés par CP
async function commandeRoster(interaction, env) {
  const guilde = await trouverGuildeServeur(env, interaction.guild_id);
  if (!guilde) return reponse("Ce serveur n'a pas encore de guilde. Un administrateur peut la créer avec `/guilde creer`.", true);

  const filtre = option(interaction, 'classe');
  const membres = await supabase(
    env,
    `membres?guilde_id=eq.${guilde.id}&select=role,profiles(pseudo_discord,personnages(pseudo_jeu,arme_1,arme_2,classe,cp))`
  );

  const liste = membres
    .map((m) => ({ role: m.role, perso: premier(premier(m.profiles)?.personnages) }))
    .filter((m) => m.perso)
    .sort((a, b) => b.perso.cp - a.perso.cp);

  if (!liste.length) return reponse(`**${guilde.nom}** n'a encore aucun membre.`, true);

  const ICONES_ROLES = { chef: ' 👑', officier: ' 🎖️', membre: '' };
  const emojis = await emojisArmes(env);
  const ligne = (m) => {
    const icones = iconeCombo(emojis, m.perso.arme_1, m.perso.arme_2);
    const armes = icones || [m.perso.arme_1, m.perso.arme_2].filter(Boolean).join(' + ');
    return `${armes} **${m.perso.pseudo_jeu}**${ICONES_ROLES[m.role] ?? ''} — ${formaterNombre(m.perso.cp)} CP`;
  };

  const classesAffichees = filtre ? [filtre] : ['Tank', 'Heal', 'DPS'];
  const fields = classesAffichees.map((classe) => {
    const groupe = liste.filter((m) => m.perso.classe === classe);
    const lignes = groupe.slice(0, 12).map(ligne);
    if (groupe.length > 12) lignes.push(`… et ${groupe.length - 12} autres`);
    return {
      name: `${ICONES_CLASSES[classe]} ${classe} — ${groupe.length}`,
      value: couper(lignes, 1024) || '_Personne_'
    };
  });

  const sansClasse = liste.filter((m) => !CLASSES.includes(m.perso.classe));
  if (!filtre && sansClasse.length) {
    fields.push({ name: `❔ Classe à définir — ${sansClasse.length}`, value: sansClasse.slice(0, 12).map(ligne).join('\n') });
  }

  const moyenne = Math.round(liste.reduce((t, m) => t + m.perso.cp, 0) / liste.length);

  return {
    type: 4,
    data: {
      embeds: [{
        title: `🏰 ${guilde.nom} — Roster${filtre ? ` (${filtre})` : ''}`,
        color: COULEUR_OR,
        fields,
        footer: { text: `${liste.length} membre(s) · CP moyen ${formaterNombre(moyenne)} · Roster complet sur le site` }
      }],
      allowed_mentions: { parse: [] }
    }
  };
}

async function embedGuilde(env, guilde) {
  const membres = await supabase(
    env,
    `membres?guilde_id=eq.${guilde.id}&select=role,profiles(pseudo_discord,personnages(pseudo_jeu,classe,cp))`
  );
  const persos = membres.map((m) => {
    const p = m.profiles?.personnages;
    return { role: m.role, perso: Array.isArray(p) ? p[0] : p };
  });
  const chef = persos.find((m) => m.role === 'chef')?.perso?.pseudo_jeu ?? 'inconnu';
  const cps = persos.map((m) => m.perso?.cp).filter((cp) => Number.isInteger(cp));
  const moyenne = cps.length ? Math.round(cps.reduce((a, b) => a + b, 0) / cps.length) : 0;

  return {
    title: `🏰 ${guilde.nom}`,
    color: COULEUR_OR,
    fields: [
      { name: 'Chef', value: chef, inline: true },
      { name: 'Membres', value: String(membres.length), inline: true },
      { name: 'CP moyen', value: formaterNombre(moyenne), inline: true },
      {
        name: 'Composition',
        value: ['Tank', 'Heal', 'DPS']
          .map((c) => `${ICONES_CLASSES[c]} ${persos.filter((m) => m.perso?.classe === c).length} ${c}`)
          .join(' · ')
      }
    ],
    footer: { text: 'Aegis and Oath' }
  };
}

// =========================================================
// ÉVÉNEMENTS (inspiré de Raid-Helper)
// =========================================================

const STATUTS = {
  present: 'Présent',
  retard: 'En retard',
  peut_etre: 'Peut-être',
  banc: 'Banc',
  absent: 'Absent'
};

// /event creer | liste | fermer | annuler | ajouter | retirer
async function commandeEvent(interaction, env) {
  const sous = interaction.data.options?.[0];
  const opt = (nom) => sous.options?.find((o) => o.name === nom)?.value;

  const guilde = await trouverGuildeServeur(env, interaction.guild_id);
  if (!guilde) return reponse("Ce serveur n'a pas encore de guilde. Un administrateur peut la créer avec `/guilde creer`.", true);
  const profil = await trouverProfil(env, idAuteur(interaction));

  if (sous.name === 'liste') return listeEvenements(env, guilde);

  // Toutes les autres sous-commandes : chef, officiers ou admins du serveur
  if (!estOrganisateur(interaction, profil, guilde)) {
    return reponse('Seuls le chef, les officiers et les administrateurs du serveur peuvent gérer les événements.', true);
  }

  if (sous.name === 'creer') return creerEvenement(interaction, env, guilde, profil, opt);

  // Les sous-commandes suivantes visent un événement existant
  const evenement = await trouverEvenement(env, opt('evenement'), guilde.id);
  if (!evenement) return reponse('Événement introuvable. Choisis-le dans la liste proposée.', true);

  if (sous.name === 'fermer') {
    if (evenement.annule) return reponse('Cet événement est annulé.', true);
    await modifierEvenement(env, evenement.id, { ferme: !evenement.ferme });
    await rafraichirMessage(env, evenement.id);
    return reponse(evenement.ferme ? `🔓 Inscriptions rouvertes pour **${evenement.titre}**.` : `🔒 Inscriptions fermées pour **${evenement.titre}**.`, true);
  }

  if (sous.name === 'annuler') {
    if (evenement.annule) return reponse('Cet événement est déjà annulé.', true);
    await modifierEvenement(env, evenement.id, { annule: true, ferme: true });
    await rafraichirMessage(env, evenement.id);
    return reponse(`❌ **${evenement.titre}** est annulé.`, true);
  }

  if (sous.name === 'ajouter' || sous.name === 'retirer') {
    const cibleId = opt('membre');
    const cible = await trouverProfil(env, cibleId);
    if (!cible || cible.membre?.guilde_id !== guilde.id) {
      return reponse(`<@${cibleId}> ne fait pas partie de **${guilde.nom}**.`, true);
    }
    const nomCible = cible.personnage?.pseudo_jeu ?? cible.pseudo_discord ?? 'Ce membre';

    if (sous.name === 'retirer') {
      await supabase(env, `inscriptions?evenement_id=eq.${evenement.id}&profil_id=eq.${cible.id}`, {
        method: 'DELETE',
        headers: { Prefer: 'return=minimal' }
      });
      await rafraichirMessage(env, evenement.id);
      return reponse(`**${nomCible}** a été retiré de **${evenement.titre}**.`, true);
    }

    const role = opt('role') ?? cible.personnage?.classe;
    if (!CLASSES.includes(role)) return reponse(`Indique le rôle de **${nomCible}** (Tank, Heal ou DPS).`, true);
    const statut = await placer(env, evenement, cible.id, role);
    await rafraichirMessage(env, evenement.id);
    return reponse(
      statut === 'banc'
        ? `**${nomCible}** est ajouté sur le **bench** (les ${role} sont complets).`
        : `**${nomCible}** est inscrit en **${role}** à **${evenement.titre}**.`,
      true
    );
  }

  return reponse('Sous-commande inconnue.', true);
}

async function creerEvenement(interaction, env, guilde, profil, opt) {
  const debut = lireDateHeure(opt('date'), opt('heure'));
  if (!debut) {
    return reponse('Date ou heure invalide. Exemples : date `06/12` ou `06/12/2026`, heure `21:00` ou `21h`.', true);
  }
  const resultat = await creerEtAnnoncer(env, guilde, profil, {
    type: opt('type'),
    titre: opt('titre'),
    description: opt('description'),
    debut,
    cp_min: opt('cp_min'),
    tanks: opt('tanks'),
    heals: opt('heals'),
    dps: opt('dps'),
    relais_auto: opt('relais_auto')
  }, interaction.channel_id);
  if (resultat.erreur) return reponse(resultat.erreur, true);
  return reponse(`✅ Événement **${resultat.evenement.titre}** créé ! Les membres peuvent s'inscrire avec les boutons.`, true);
}

// Crée l'événement et poste son annonce dans le salon choisi (commun à Discord et au site)
async function creerEtAnnoncer(env, guilde, profil, d, salonId) {
  const entier = (v, max) => (v === null || v === undefined || v === '' ? null : Number(v));
  const champs = {
    cp_min: entier(d.cp_min),
    limite_tank: entier(d.tanks),
    limite_heal: entier(d.heals),
    limite_dps: entier(d.dps)
  };
  for (const [nom, v] of Object.entries(champs)) {
    const max = nom === 'cp_min' ? 100000 : 100;
    if (v !== null && (!Number.isInteger(v) || v < 0 || v > max)) return { erreur: `Valeur invalide pour ${nom.replace('limite_', '')}.` };
  }
  const titre = String(d.titre ?? '').trim();
  const description = String(d.description ?? '').trim();
  if (!TYPES_EVENEMENT.includes(d.type)) return { erreur: "Type d'événement invalide." };
  if (titre.length < 2 || titre.length > 80) return { erreur: 'Le titre doit faire entre 2 et 80 caractères.' };
  if (description.length > 500) return { erreur: 'La description fait 500 caractères maximum.' };
  if (!(d.debut instanceof Date) || Number.isNaN(d.debut.getTime())) return { erreur: 'Date ou heure invalide.' };
  if (d.debut.getTime() < Date.now()) return { erreur: 'Cette date est déjà passée.' };
  if (!salonId) return { erreur: 'Choisis un salon pour l\'annonce.' };

  const lignes = await supabase(env, 'evenements', {
    method: 'POST',
    headers: { Prefer: 'return=representation' },
    body: JSON.stringify({
      guilde_id: guilde.id,
      type: d.type,
      titre,
      description: description || null,
      debut: d.debut.toISOString(),
      ...champs,
      relais_auto: d.relais_auto === undefined || d.relais_auto === null || d.relais_auto === ''
        ? TYPES_RELAIS_AUTO.includes(d.type)
        : d.relais_auto === true || d.relais_auto === 'true',
      createur_id: profil?.id ?? null,
      discord_channel_id: salonId
    })
  });
  const evenement = lignes[0];

  // Le bot poste l'annonce dans le salon (il pourra la modifier à chaque inscription)
  const contenu = await contenuMessage(env, evenement.id);
  const r = await discord(env, `/channels/${salonId}/messages`, 'POST', contenu);
  if (!r.ok) {
    await supabase(env, `evenements?id=eq.${evenement.id}`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } });
    return { erreur: "Le bot n'a pas pu poster l'annonce dans ce salon. Vérifie qu'il a les droits Voir le salon, Envoyer des messages et Intégrer des liens." };
  }
  const message = await r.json();
  await modifierEvenement(env, evenement.id, { discord_message_id: message.id });
  return { evenement };
}

// ---------- API du site : salons, réglages, création d'événements ----------

// Salons texte du serveur Discord de la guilde, triés comme dans Discord
async function salonsDuServeur(env, discordGuildId) {
  const r = await discord(env, `/guilds/${discordGuildId}/channels`, 'GET');
  if (!r.ok) throw new Error(`Discord ${r.status} : liste des salons impossible`);
  const tous = await r.json();
  const categories = new Map(tous.filter((c) => c.type === 4).map((c) => [c.id, c]));
  return tous
    .filter((c) => [0, 5, 2, 13].includes(c.type))
    .map((c) => ({
      id: c.id,
      nom: c.name,
      type: c.type === 2 || c.type === 13 ? 'vocal' : 'texte',
      categorie: categories.get(c.parent_id)?.name ?? '',
      pos: [categories.get(c.parent_id)?.position ?? -1, c.position]
    }))
    .sort((a, b) => a.pos[0] - b.pos[0] || a.pos[1] - b.pos[1])
    .map(({ id, nom, type, categorie }) => ({ id, nom, type, categorie }));
}

// Rôles du serveur (sans @everyone ni les rôles gérés par des bots)
async function rolesDuServeur(env, discordGuildId) {
  const r = await discord(env, `/guilds/${discordGuildId}/roles`, 'GET');
  if (!r.ok) throw new Error(`Discord ${r.status} : liste des rôles impossible`);
  return (await r.json())
    .filter((role) => role.id !== discordGuildId && !role.managed)
    .sort((a, b) => b.position - a.position)
    .map((role) => ({ id: role.id, nom: role.name }));
}

// Vérifie que l'utilisateur du site est chef (ou officier si autorisé) et renvoie sa guilde
async function guildeDuResponsable(request, env, officiersAutorises) {
  const { profil, erreur } = await profilDepuisJeton(request, env);
  if (erreur) return { erreur };
  const rang = profil?.membre?.role;
  if (rang !== 'chef' && !(officiersAutorises && rang === 'officier')) {
    return { erreur: json({ erreur: officiersAutorises ? 'Réservé au chef et aux officiers.' : 'Réservé au chef de guilde.' }, 403) };
  }
  const guilde = (await supabase(
    env,
    `guildes?id=eq.${profil.membre.guilde_id}` +
      '&select=id,nom,discord_guild_id,salon_evenements_id,salon_teamsheet_id,role_shotcaller_id,salon_qg_id,salon_reserve_id,salons_groupes'
  ))[0];
  return { profil, guilde };
}

// GET /api/salons
async function apiSalons(request, env) {
  const { guilde, erreur } = await guildeDuResponsable(request, env, true);
  if (erreur) return erreur;
  return json({
    salons: await salonsDuServeur(env, guilde.discord_guild_id),
    roles: await rolesDuServeur(env, guilde.discord_guild_id),
    salon_evenements_id: guilde.salon_evenements_id,
    salon_teamsheet_id: guilde.salon_teamsheet_id,
    role_shotcaller_id: guilde.role_shotcaller_id,
    salon_qg_id: guilde.salon_qg_id,
    salon_reserve_id: guilde.salon_reserve_id,
    salons_groupes: guilde.salons_groupes ?? []
  });
}

// POST /api/reglages : { salon_evenements_id, salon_teamsheet_id } (vide = aucun)
async function apiReglages(request, env) {
  const { guilde, erreur } = await guildeDuResponsable(request, env, false);
  if (erreur) return erreur;
  let corps;
  try {
    corps = await request.json();
  } catch {
    return json({ erreur: 'Requête invalide.' }, 400);
  }
  const liste = await salonsDuServeur(env, guilde.discord_guild_id);
  const textes = new Set(liste.filter((c) => c.type === 'texte').map((c) => c.id));
  const vocaux = new Set(liste.filter((c) => c.type === 'vocal').map((c) => c.id));
  const roles = new Set((await rolesDuServeur(env, guilde.discord_guild_id)).map((r) => r.id));
  const valeur = (v) => (v ? String(v) : null);
  const groupes = Array.from({ length: 8 }, (_, k) => valeur(corps.salons_groupes?.[k]) ?? '');
  const reglages = {
    salon_evenements_id: valeur(corps.salon_evenements_id),
    salon_teamsheet_id: valeur(corps.salon_teamsheet_id),
    role_shotcaller_id: valeur(corps.role_shotcaller_id),
    salon_qg_id: valeur(corps.salon_qg_id),
    salon_reserve_id: valeur(corps.salon_reserve_id),
    salons_groupes: groupes
  };
  for (const v of [reglages.salon_evenements_id, reglages.salon_teamsheet_id]) {
    if (v && !textes.has(v)) return json({ erreur: "Un des salons texte choisis n'existe pas sur le serveur." }, 400);
  }
  for (const v of [reglages.salon_qg_id, reglages.salon_reserve_id, ...groupes]) {
    if (v && !vocaux.has(v)) return json({ erreur: "Un des salons vocaux choisis n'existe pas sur le serveur." }, 400);
  }
  if (reglages.role_shotcaller_id && !roles.has(reglages.role_shotcaller_id)) {
    return json({ erreur: "Le rôle choisi n'existe pas sur le serveur." }, 400);
  }
  await supabase(env, `guildes?id=eq.${guilde.id}`, {
    method: 'PATCH',
    headers: { Prefer: 'return=minimal' },
    body: JSON.stringify(reglages)
  });
  return json({ ok: true });
}

// POST /api/evenements : { type, titre, date: "AAAA-MM-JJ", heure: "HH:MM", description, cp_min, tanks, heals, dps, salon_id }
async function apiCreerEvenement(request, env) {
  const { profil, guilde, erreur } = await guildeDuResponsable(request, env, true);
  if (erreur) return erreur;
  let corps;
  try {
    corps = await request.json();
  } catch {
    return json({ erreur: 'Requête invalide.' }, 400);
  }

  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(corps.date ?? '');
  const h = /^(\d{2}):(\d{2})$/.exec(corps.heure ?? '');
  if (!d || !h) return json({ erreur: 'Date ou heure invalide.' }, 400);
  const debut = heureParisVersDate(Number(d[1]), Number(d[2]), Number(d[3]), Number(h[1]), Number(h[2]));

  const salons = new Set((await salonsDuServeur(env, guilde.discord_guild_id)).filter((c) => c.type === 'texte').map((c) => c.id));
  if (!salons.has(String(corps.salon_id ?? ''))) return json({ erreur: "Ce salon n'existe pas sur le serveur." }, 400);

  const resultat = await creerEtAnnoncer(env, guilde, profil, { ...corps, debut }, String(corps.salon_id));
  if (resultat.erreur) return json({ erreur: resultat.erreur }, 400);
  return json({ ok: true, id: resultat.evenement.id, debut: resultat.evenement.debut });
}

async function listeEvenements(env, guilde) {
  const evenements = await supabase(
    env,
    `evenements?guilde_id=eq.${guilde.id}&annule=is.false&debut=gte.${new Date().toISOString()}` +
      '&select=id,type,titre,debut,ferme,discord_channel_id,discord_message_id,inscriptions(statut)&order=debut.asc&limit=10'
  );
  if (!evenements.length) return reponse('Aucun événement à venir. Crée-en un avec `/event creer`.', true);

  const lignes = evenements.map((e) => {
    const t = Math.floor(new Date(e.debut).getTime() / 1000);
    const presents = (e.inscriptions ?? []).filter((i) => i.statut === 'present' || i.statut === 'retard').length;
    const lien = e.discord_message_id
      ? ` · [voir](https://discord.com/channels/${guilde.discord_guild_id}/${e.discord_channel_id}/${e.discord_message_id})`
      : '';
    return `${ICONES_EVENEMENT[e.type] ?? '📌'} **${e.titre}** — <t:${t}:F> (<t:${t}:R>) · ${presents} inscrit(s)${e.ferme ? ' · 🔒' : ''}${lien}`;
  });

  return {
    type: 4,
    data: {
      embeds: [{ title: `📅 Prochains événements — ${guilde.nom}`, description: lignes.join('\n'), color: COULEUR_OR }],
      flags: 64,
      allowed_mentions: { parse: [] }
    }
  };
}

// Clic sur un bouton d'inscription : custom_id = "ev:<id>:<action>"
async function clicBouton(interaction, env) {
  const [prefixe, evenementId, action] = (interaction.data.custom_id ?? '').split(':');
  if (prefixe !== 'ev') return reponse('Bouton inconnu.', true);

  const profil = await trouverProfil(env, idAuteur(interaction));
  const resultat = await traiterInscription(env, evenementId, profil, action, {
    pasInscrit: "Inscris-toi d'abord avec `/inscription`.",
    pasMembre: 'Tu ne fais pas partie de cette guilde. Rejoins-la avec `/guilde rejoindre`.'
  });
  if (resultat.erreur) return reponse(resultat.erreur, true);

  // Type 7 : met à jour le message de l'annonce
  return { type: 7, data: await contenuMessage(env, evenementId) };
}

// Logique commune aux boutons Discord et au site : renvoie { erreur } ou { ok: true }
async function traiterInscription(env, evenementId, profil, action, messages) {
  const evenement = await trouverEvenement(env, evenementId);
  if (!evenement) return { erreur: "Cet événement n'existe plus." };
  if (evenement.annule) return { erreur: 'Cet événement est annulé.' };
  if (evenement.ferme) return { erreur: '🔒 Les inscriptions sont fermées.' };
  if (new Date(evenement.debut).getTime() - FERMETURE_AVANT <= Date.now()) {
    return { erreur: '🔒 Les inscriptions sont closes (30 min avant le début).' };
  }

  if (!profil?.personnage) return { erreur: messages.pasInscrit };
  if (profil.membre?.guilde_id !== evenement.guilde_id) return { erreur: messages.pasMembre };

  const actuelle = (await supabase(
    env,
    `inscriptions?evenement_id=eq.${evenement.id}&profil_id=eq.${profil.id}&select=statut,role`
  ))[0];

  const roleBouton = { tank: 'Tank', heal: 'Heal', dps: 'DPS' }[action];
  if (roleBouton) {
    // Re-cliquer sur le même rôle = se désinscrire
    if (actuelle?.statut === 'present' && actuelle.role === roleBouton) {
      await supprimerInscription(env, evenement.id, profil.id);
    } else {
      await placer(env, evenement, profil.id, roleBouton);
    }
  } else if (['retard', 'banc', 'peut_etre', 'absent'].includes(action)) {
    if (actuelle?.statut === action) {
      await supprimerInscription(env, evenement.id, profil.id);
    } else {
      // En retard / bench / peut-être : on garde le rôle choisi, sinon la classe du joueur
      const role = action === 'absent' ? null : (actuelle?.role ?? profil.personnage.classe ?? null);
      await enregistrerInscription(env, evenement.id, profil.id, action, role);
    }
  } else {
    return { erreur: 'Action inconnue.' };
  }
  return { ok: true };
}

// POST /api/inscription depuis le site : { evenement_id, action }
// Le joueur est identifié par son jeton de connexion Supabase.
// Identifie le joueur du site grâce à son jeton de connexion Supabase
async function profilDepuisJeton(request, env) {
  const jeton = (request.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!jeton) return { erreur: json({ erreur: 'Non connecté.' }, 401) };

  const r = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
    headers: { apikey: env.SUPABASE_SECRET_KEY, Authorization: `Bearer ${jeton}` }
  });
  if (!r.ok) return { erreur: json({ erreur: 'Session expirée, reconnecte-toi.' }, 401) };
  const utilisateur = await r.json();

  const lignes = await supabase(env, `profiles?auth_id=eq.${utilisateur.id}&select=discord_id`);
  return { profil: lignes[0] ? await trouverProfil(env, lignes[0].discord_id) : null };
}

async function apiInscription(request, env) {
  const { profil, erreur } = await profilDepuisJeton(request, env);
  if (erreur) return erreur;

  let corps;
  try {
    corps = await request.json();
  } catch {
    return json({ erreur: 'Requête invalide.' }, 400);
  }

  const resultat = await traiterInscription(env, corps.evenement_id, profil, corps.action, {
    pasInscrit: "Crée d'abord ton personnage.",
    pasMembre: 'Tu ne fais pas partie de cette guilde.'
  });
  if (resultat.erreur) return json({ erreur: resultat.erreur }, 400);

  await rafraichirMessage(env, corps.evenement_id); // met à jour l'annonce Discord
  return json({ ok: true });
}

// POST /api/teamsheet depuis le site (chef et officiers) :
// { evenement_id, nb_groupes, noms_groupes, placements: [{ profil_id, groupe, place }], publier, mentionner }
async function apiTeamsheet(request, env) {
  const { profil, erreur } = await profilDepuisJeton(request, env);
  if (erreur) return erreur;

  let corps;
  try {
    corps = await request.json();
  } catch {
    return json({ erreur: 'Requête invalide.' }, 400);
  }

  const evenement = await trouverEvenement(env, corps.evenement_id);
  if (!evenement) return json({ erreur: 'Événement introuvable.' }, 404);
  const rang = profil?.membre?.guilde_id === evenement.guilde_id ? profil.membre.role : null;
  if (rang !== 'chef' && rang !== 'officier') {
    return json({ erreur: 'Seuls le chef et les officiers peuvent modifier la teamsheet.' }, 403);
  }

  // Vérifications : groupes, emplacements, joueurs inscrits, pas de doublon
  const nbGroupes = Number(corps.nb_groupes);
  if (!Number.isInteger(nbGroupes) || nbGroupes < 1 || nbGroupes > 20) {
    return json({ erreur: 'Le nombre de groupes doit être entre 1 et 20.' }, 400);
  }
  const placements = Array.isArray(corps.placements) ? corps.placements : [];
  const inscrits = await supabase(env, `inscriptions?evenement_id=eq.${evenement.id}&select=profil_id,statut`);
  const eligibles = new Set(inscrits.filter((i) => ['present', 'retard', 'banc'].includes(i.statut)).map((i) => i.profil_id));
  const joueursVus = new Set();
  const emplacementsVus = new Set();
  for (const p of placements) {
    const groupe = Number(p.groupe);
    const place = Number(p.place);
    if (!eligibles.has(p.profil_id)) return json({ erreur: "Un joueur placé n'est plus inscrit. Recharge la page." }, 400);
    if (!Number.isInteger(groupe) || groupe < 1 || groupe > nbGroupes) return json({ erreur: 'Groupe invalide.' }, 400);
    if (!Number.isInteger(place) || place < 1 || place > 6) return json({ erreur: 'Un groupe contient 6 joueurs maximum.' }, 400);
    if (joueursVus.has(p.profil_id)) return json({ erreur: 'Un joueur est placé deux fois.' }, 400);
    if (emplacementsVus.has(`${groupe}-${place}`)) return json({ erreur: 'Deux joueurs sur le même emplacement.' }, 400);
    joueursVus.add(p.profil_id);
    emplacementsVus.add(`${groupe}-${place}`);
  }

  // Noms des groupes : 30 caractères maximum, vide = "Groupe N"
  const noms = Array.from({ length: nbGroupes }, (_, k) =>
    String((Array.isArray(corps.noms_groupes) ? corps.noms_groupes[k] : '') ?? '').trim().slice(0, 30)
  );

  await supabase(env, 'rpc/enregistrer_teamsheet', {
    method: 'POST',
    body: JSON.stringify({
      p_evenement: evenement.id,
      p_nb_groupes: nbGroupes,
      p_noms: noms,
      p_placements: placements.map((p) => ({ profil_id: p.profil_id, groupe: Number(p.groupe), place: Number(p.place) }))
    })
  });

  if (corps.publier) {
    const publie = await publierTeamsheet(env, evenement.id, corps.mentionner === true);
    if (!publie.ok) {
      return json({ ok: true, avertissement: `⚠️ Teamsheet enregistrée, mais pas publiée sur Discord : ${publie.raison}.` });
    }
  }
  return json({ ok: true });
}

// POST /api/presences depuis le site (chef et officiers) :
// { evenement_id, presences: [{ profil_id, venu }], publier }
async function apiPresences(request, env) {
  const { profil, erreur } = await profilDepuisJeton(request, env);
  if (erreur) return erreur;

  let corps;
  try {
    corps = await request.json();
  } catch {
    return json({ erreur: 'Requête invalide.' }, 400);
  }

  const evenement = await trouverEvenement(env, corps.evenement_id);
  if (!evenement) return json({ erreur: 'Événement introuvable.' }, 404);
  const rang = profil?.membre?.guilde_id === evenement.guilde_id ? profil.membre.role : null;
  if (rang !== 'chef' && rang !== 'officier') {
    return json({ erreur: 'Seuls le chef et les officiers peuvent pointer les présences.' }, 403);
  }
  if (new Date(evenement.debut).getTime() > Date.now()) {
    return json({ erreur: "Les présences se pointent une fois l'événement commencé." }, 400);
  }

  // Chaque joueur pointé doit être membre de la guilde (ou inscrit à l'événement)
  const presences = Array.isArray(corps.presences) ? corps.presences : [];
  const membres = await supabase(env, `membres?guilde_id=eq.${evenement.guilde_id}&select=profil_id`);
  const inscrits = await supabase(env, `inscriptions?evenement_id=eq.${evenement.id}&select=profil_id`);
  const autorises = new Set([...membres, ...inscrits].map((m) => m.profil_id));
  const vus = new Set();
  for (const p of presences) {
    if (!autorises.has(p.profil_id)) return json({ erreur: "Un joueur pointé ne fait pas partie de la guilde." }, 400);
    if (vus.has(p.profil_id)) return json({ erreur: 'Un joueur est pointé deux fois.' }, 400);
    if (typeof p.venu !== 'boolean') return json({ erreur: 'Pointage invalide.' }, 400);
    vus.add(p.profil_id);
  }

  await supabase(env, 'rpc/enregistrer_presences', {
    method: 'POST',
    body: JSON.stringify({
      p_evenement: evenement.id,
      p_pointeur: profil.id,
      p_presences: presences.map((p) => ({ profil_id: p.profil_id, venu: p.venu }))
    })
  });

  if (corps.publier && evenement.discord_channel_id) {
    const inscritsActifs = (await supabase(
      env,
      `inscriptions?evenement_id=eq.${evenement.id}&statut=in.(present,retard)&select=profil_id`
    )).map((i) => i.profil_id);
    const venus = new Set(presences.filter((p) => p.venu).map((p) => p.profil_id));
    const inscritsVenus = inscritsActifs.filter((id) => venus.has(id)).length;
    const sansInscription = [...venus].filter((id) => !inscritsActifs.includes(id)).length;
    const absents = inscritsActifs.length - inscritsVenus;
    const taux = inscritsActifs.length ? Math.round((inscritsVenus / inscritsActifs.length) * 100) : 0;

    const lignes = [
      `📋 **Présences — ${evenement.titre}** : **${venus.size}** joueur${venus.size > 1 ? 's' : ''} présent${venus.size > 1 ? 's' : ''}`,
      `✅ Inscrits venus : ${inscritsVenus}/${inscritsActifs.length} (${taux} %)`,
      `➕ Venus sans inscription : ${sansInscription}`,
      `❌ Inscrits absents : ${absents}`
    ];
    const r = await discord(env, `/channels/${evenement.discord_channel_id}/messages`, 'POST', {
      content: lignes.join('\n'),
      message_reference: evenement.discord_message_id ? { message_id: evenement.discord_message_id, fail_if_not_exists: false } : undefined,
      allowed_mentions: { parse: [] }
    });
    if (!r.ok) return json({ ok: true, avertissement: 'Présences enregistrées, mais le bilan Discord a échoué.' });
  }

  return json({ ok: true });
}

// Poste (ou met à jour) la teamsheet sur Discord, en réponse à l'annonce de l'événement.
// Avec mentionner = true, les joueurs sont mentionnés par groupe (et reçoivent une notification).
async function publierTeamsheet(env, evenementId, mentionner = false) {
  const e = (await supabase(
    env,
    `evenements?id=eq.${evenementId}&select=id,type,titre,debut,nb_groupes,noms_groupes,discord_channel_id,discord_message_id,` +
      'teamsheet_message_id,teamsheet_channel_id,guildes(discord_guild_id,salon_teamsheet_id),' +
      'inscriptions(statut,role,groupe,place,profiles(discord_id,personnages(pseudo_jeu,arme_1,arme_2,cp)))'
  ))[0];
  if (!e?.discord_channel_id) return { ok: false, raison: "l'événement n'a pas de salon Discord" };

  // Salon de publication : celui réglé avec /guilde config, sinon celui de l'annonce
  const guilde = premier(e.guildes);
  const salon = guilde?.salon_teamsheet_id || e.discord_channel_id;
  const memeSalon = salon === e.discord_channel_id;
  const lienAnnonce = e.discord_message_id && guilde?.discord_guild_id
    ? `https://discord.com/channels/${guilde.discord_guild_id}/${e.discord_channel_id}/${e.discord_message_id}`
    : null;

  const emojis = await emojisArmes(env);
  const joueurs = (e.inscriptions ?? []).map((i) => {
    const profil = premier(i.profiles);
    const perso = premier(profil?.personnages);
    return { ...i, discordId: profil?.discord_id, nom: perso?.pseudo_jeu ?? '?', arme1: perso?.arme_1, arme2: perso?.arme_2, cp: perso?.cp ?? 0 };
  });
  const nomGroupe = (g) => (e.noms_groupes?.[g - 1] ?? '').trim() || `Groupe ${g}`;
  const ligne = (j) => `${ICONES_CLASSES[j.role] ?? '❔'} ${iconeCombo(emojis, j.arme1, j.arme2)} **${j.nom}**`.replace(/\s+/g, ' ');

  const fields = [];
  for (let g = 1; g <= e.nb_groupes; g++) {
    const groupe = joueurs.filter((j) => j.groupe === g).sort((a, b) => a.place - b.place);
    const compo = ['Tank', 'Heal', 'DPS'].map((r) => `${ICONES_CLASSES[r]}${groupe.filter((j) => j.role === r).length}`).join(' ');
    fields.push({
      name: `${nomGroupe(g)} (${groupe.length}/6) · ${compo}`,
      value: couper(groupe.map(ligne), 1024) || '—',
      inline: true
    });
  }
  const restants = joueurs.filter((j) => !j.groupe && ['present', 'retard', 'banc'].includes(j.statut));
  if (restants.length) {
    fields.push({ name: `Non assignés (${restants.length})`, value: couper(restants.map(ligne), 1024), inline: false });
  }

  // Mentions par groupe (dans le texte du message : les mentions dans un embed ne notifient pas)
  const destinataires = [];
  let texte = '';
  if (mentionner) {
    const lignes = ['📣 **Teamsheet publiée !** Retrouvez votre groupe :'];
    for (let g = 1; g <= e.nb_groupes; g++) {
      const ids = joueurs.filter((j) => j.groupe === g && j.discordId).sort((a, b) => a.place - b.place).map((j) => j.discordId);
      if (!ids.length) continue;
      destinataires.push(...ids);
      lignes.push(`**${nomGroupe(g)}** : ${ids.map((id) => `<@${id}>`).join(' ')}`);
    }
    texte = lignes.join('\n');
    if (texte.length > 1990) texte = texte.slice(0, 1985) + '…';
  }

  const t = Math.floor(new Date(e.debut).getTime() / 1000);
  const contenu = {
    content: texte,
    embeds: [{
      title: `🧩 Teamsheet — ${e.titre}`,
      description: `${ICONES_EVENEMENT[e.type] ?? '📌'} ${e.type} · <t:${t}:F>` +
        (!memeSalon && lienAnnonce ? `\n🔗 [Voir l'annonce et les inscriptions](${lienAnnonce})` : ''),
      color: COULEUR_OR,
      fields: fields.slice(0, 25),
      footer: { text: 'Aegis and Oath · Teamsheet modifiable sur le site' }
    }],
    allowed_mentions: { users: destinataires.slice(0, 100) }
  };

  if (e.teamsheet_message_id) {
    const ancienSalon = e.teamsheet_channel_id || e.discord_channel_id;
    if (!mentionner && ancienSalon === salon) {
      const maj = await discord(env, `/channels/${salon}/messages/${e.teamsheet_message_id}`, 'PATCH', contenu);
      if (maj.ok) return { ok: true };
    } else {
      // Mentions (Discord ne notifie pas une modification) ou changement de salon :
      // on supprime l'ancienne teamsheet et on en poste une nouvelle
      await discord(env, `/channels/${ancienSalon}/messages/${e.teamsheet_message_id}`, 'DELETE');
    }
  }

  const r = await discord(env, `/channels/${salon}/messages`, 'POST', {
    ...contenu,
    // Réponse à l'annonce uniquement si on publie dans le même salon
    message_reference: memeSalon && e.discord_message_id ? { message_id: e.discord_message_id, fail_if_not_exists: false } : undefined
  });
  if (!r.ok) {
    console.error('Publication teamsheet impossible', r.status, await r.text());
    return {
      ok: false,
      raison: r.status === 403 || r.status === 404
        ? "le bot n'a pas accès au salon des teamsheets (droits Voir le salon, Envoyer des messages, Intégrer des liens)"
        : `erreur Discord ${r.status}`
    };
  }
  await modifierEvenement(env, e.id, { teamsheet_message_id: (await r.json()).id, teamsheet_channel_id: salon });
  return { ok: true };
}

// Place un joueur en "present" pour un rôle, ou sur le banc si le rôle est complet
async function placer(env, evenement, profilId, role) {
  const limite = { Tank: evenement.limite_tank, Heal: evenement.limite_heal, DPS: evenement.limite_dps }[role];
  let statut = 'present';
  if (limite !== null && limite !== undefined) {
    const occupes = await supabase(
      env,
      `inscriptions?evenement_id=eq.${evenement.id}&statut=eq.present&role=eq.${role}&profil_id=neq.${profilId}&select=profil_id`
    );
    if (occupes.length >= limite) statut = 'banc';
  }
  await enregistrerInscription(env, evenement.id, profilId, statut, role);
  return statut;
}

async function enregistrerInscription(env, evenementId, profilId, statut, role) {
  const ligne = { evenement_id: evenementId, profil_id: profilId, statut, role };
  // Absent ou peut-être : le joueur sort de la teamsheet
  if (statut === 'absent' || statut === 'peut_etre') Object.assign(ligne, { groupe: null, place: null });
  await supabase(env, 'inscriptions?on_conflict=evenement_id,profil_id', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify(ligne)
  });
}

async function supprimerInscription(env, evenementId, profilId) {
  await supabase(env, `inscriptions?evenement_id=eq.${evenementId}&profil_id=eq.${profilId}`, {
    method: 'DELETE',
    headers: { Prefer: 'return=minimal' }
  });
}

// Construit l'annonce : embed façon Raid-Helper + boutons
async function contenuMessage(env, evenementId) {
  const e = (await supabase(
    env,
    `evenements?id=eq.${evenementId}&select=*,createur:profiles!evenements_createur_id_fkey(personnages(pseudo_jeu)),` +
      'inscriptions(statut,role,inscrit_le,profiles(pseudo_discord,personnages(pseudo_jeu,classe,cp,arme_1,arme_2)))'
  ))[0];

  const t = Math.floor(new Date(e.debut).getTime() / 1000);
  const organisateur = premier(premier(e.createur)?.personnages)?.pseudo_jeu ?? 'un officier';

  const inscrits = (e.inscriptions ?? [])
    .map((i) => {
      const profil = premier(i.profiles);
      const perso = premier(profil?.personnages);
      return {
        statut: i.statut,
        role: i.role,
        date: new Date(i.inscrit_le).getTime(),
        nom: perso?.pseudo_jeu ?? profil?.pseudo_discord ?? '?',
        cp: perso?.cp ?? 0,
        arme1: perso?.arme_1 ?? '',
        arme2: perso?.arme_2 ?? ''
      };
    })
    .sort((a, b) => a.date - b.date);

  // Numéro d'inscription global (comme Raid-Helper), absents exclus
  let numero = 0;
  for (const i of inscrits) i.numero = i.statut === 'absent' ? null : ++numero;

  const presents = inscrits.filter((i) => i.statut === 'present' || i.statut === 'retard');
  const moyenne = presents.length ? Math.round(presents.reduce((s, i) => s + i.cp, 0) / presents.length) : 0;

  const lignesDescription = [
    `📅 <t:${t}:F> · <t:${t}:R>`,
    `👑 Organisé par **${organisateur}**`
  ];
  if (e.cp_min) lignesDescription.push(`⚠️ CP minimum conseillé : **${formaterNombre(e.cp_min)}**`);
  if (e.relais_auto && !e.annule) lignesDescription.push(`🎙️ Relais vocal des shotcallers à <t:${t - RELAIS_AVANT / 1000}:t>`);
  if (e.description) lignesDescription.push('', e.description);
  const debutMs = new Date(e.debut).getTime();
  const commence = debutMs - FERMETURE_AVANT <= Date.now(); // inscriptions closes 30 min avant
  if (e.annule) lignesDescription.unshift('## ❌ ÉVÉNEMENT ANNULÉ');
  else if (debutMs <= Date.now()) lignesDescription.unshift('⚔️ **L\'événement a commencé**');
  else if (commence) lignesDescription.unshift('🔒 **Inscriptions closes** (30 min avant le début)');
  else if (e.ferme) lignesDescription.unshift('🔒 **Inscriptions fermées**');

  const emojis = await emojisArmes(env);

  // Construit l'embed ; si c'est trop long pour Discord (6 000 caractères), on retire les icônes
  const construire = (avecIcones) => {
    const combo = (i) => (avecIcones ? iconeCombo(emojis, i.arme1, i.arme2) : '');
    const cleCombo = (i) => [i.arme1, i.arme2].sort().join('+');
    const sousSeuil = (i) => (e.cp_min && i.cp < e.cp_min ? ' ⚠️' : '');
    const ligne = (i, gras = true) =>
      `${combo(i)} \`${i.numero}\` ${gras ? `**${i.nom}**` : i.nom}${sousSeuil(i)}`.trim();

    const sections = [];

    // Une section par rôle, membres regroupés par combo d'armes puis par numéro
    for (const role of ['Tank', 'DPS', 'Heal']) {
      const groupe = presents
        .filter((i) => i.role === role && i.statut === 'present')
        .sort((a, b) => cleCombo(a).localeCompare(cleCombo(b)) || a.numero - b.numero);
      const limite = { Tank: e.limite_tank, Heal: e.limite_heal, DPS: e.limite_dps }[role];
      const compteur = limite !== null && limite !== undefined ? `${groupe.length}/${limite}` : `${groupe.length}`;
      sections.push([`${ICONES_CLASSES[role]} **__${role}__** (${compteur})`, ...(groupe.length ? groupe.map((i) => ligne(i)) : ['—'])]);
    }

    const parStatut = (statut) => inscrits.filter((i) => i.statut === statut);
    const retard = parStatut('retard');
    const banc = parStatut('banc');
    const peutEtre = parStatut('peut_etre');
    const absents = parStatut('absent');
    if (retard.length) {
      sections.push([`⏰ **__Retard__** (${retard.length})`, ...retard.map((i) => `${ICONES_CLASSES[i.role] ?? ''} ${ligne(i)}`)]);
    }
    if (banc.length) {
      sections.push([`🪑 **__Bench__** (${banc.length})`, ...banc.map((i) => `${ICONES_CLASSES[i.role] ?? ''} ${ligne(i, false)}`)]);
    }
    if (peutEtre.length) {
      sections.push([`❓ **__Peut-être__** (${peutEtre.length})`, ...peutEtre.map((i) => ligne(i, false))]);
    }
    if (absents.length) {
      sections.push([`❌ **__Absents__** (${absents.length})`, absents.map((i) => i.nom).join(', ')]);
    }

    // Découpe chaque section en blocs de 1 024 caractères maximum (limite d'un champ Discord)
    const fields = [];
    for (const lignes of sections) {
      let bloc = '';
      for (const l of lignes) {
        const morceau = l.slice(0, 1000);
        if (bloc.length + morceau.length + 1 > 1024) {
          fields.push({ name: '​', value: bloc });
          bloc = '';
        }
        bloc += (bloc ? '\n' : '') + morceau;
      }
      if (bloc) fields.push({ name: '​', value: bloc });
    }

    return {
      title: `${ICONES_EVENEMENT[e.type] ?? '📌'} ${e.type} — ${e.titre}`,
      description: lignesDescription.join('\n'),
      color: e.annule ? 0x8a8a8a : COULEUR_OR,
      fields: fields.slice(0, 25),
      footer: {
        text: `${presents.length} inscrit(s) · CP moyen ${formaterNombre(moyenne)} · Re-clique sur ton choix pour te désinscrire`
      },
      timestamp: e.debut
    };
  };

  const tailleEmbed = (embed) =>
    embed.title.length + embed.description.length + embed.footer.text.length +
    embed.fields.reduce((n, f) => n + f.name.length + f.value.length, 0);

  let embed = construire(true);
  if (tailleEmbed(embed) > 5900 || embed.fields.length > 25) embed = construire(false);

  const bouton = (action, label, emoji, style = 2) => ({
    type: 2,
    style,
    label,
    emoji: { name: emoji },
    custom_id: `ev:${e.id}:${action}`,
    disabled: e.ferme || e.annule || commence
  });

  return {
    embeds: [embed],
    components: e.annule
      ? []
      : [
          { type: 1, components: [bouton('tank', 'Tank', '🛡️', 1), bouton('heal', 'Heal', '💚', 3), bouton('dps', 'DPS', '⚔️', 4)] },
          {
            type: 1,
            components: [
              bouton('retard', 'Retard', '⏰'),
              bouton('banc', 'Bench', '🪑'),
              bouton('peut_etre', 'Peut-être', '❓'),
              bouton('absent', 'Absent', '❌')
            ]
          }
        ],
    allowed_mentions: { parse: [] }
  };
}

// Icônes d'armes : emojis de l'application Discord, installés via /admin/installer-emojis
const CODES_ARMES = {
  'Espadon': 'esp',
  'Épée et bouclier': 'eb',
  'Dagues': 'dag',
  'Arbalète': 'arb',
  'Arc long': 'arc',
  'Bâton': 'bat',
  'Baguette': 'bag',
  'Lance': 'lan',
  'Orbe': 'orb',
  'Gantelet': 'gan'
};
let cacheEmojis = null; // gardé 10 minutes pour éviter d'appeler Discord à chaque clic

async function emojisArmes(env) {
  if (cacheEmojis && Date.now() - cacheEmojis.date < 10 * 60 * 1000) return cacheEmojis.liste;
  const liste = {};
  try {
    const r = await discord(env, `/applications/${env.DISCORD_APP_ID}/emojis`, 'GET');
    if (r.ok) {
      const { items } = await r.json();
      for (const emoji of items ?? []) liste[emoji.name] = `<:${emoji.name}:${emoji.id}>`;
    }
  } catch (erreur) {
    console.error('Emojis indisponibles', erreur);
  }
  cacheEmojis = { date: Date.now(), liste };
  return liste;
}

// Une icône par combo d'armes (45 combinaisons), nommée par exemple "v2_eb_esp".
// Épée et bouclier est toujours affiché en premier. Change VERSION_ICONES si tu redessines les icônes.
const VERSION_ICONES = 'v2';

function nomCombo(arme1, arme2) {
  const ordre = Object.values(CODES_ARMES);
  let a = CODES_ARMES[arme1];
  let b = CODES_ARMES[arme2];
  if (!a || !b || a === b) return null;
  if (b === 'eb' || (a !== 'eb' && ordre.indexOf(a) > ordre.indexOf(b))) [a, b] = [b, a];
  return `${VERSION_ICONES}_${a}_${b}`;
}

function iconeCombo(emojis, arme1, arme2) {
  const nom = nomCombo(arme1, arme2);
  return (nom && emojis[nom]) || '';
}

// /admin/installer-emojis?cle=... : envoie les icônes de public/emojis/ à Discord
// et supprime les anciennes versions. 20 opérations par appel (limites de Cloudflare) :
// recharge la page jusqu'à ce que tout soit terminé.
async function installerEmojis(request, url, env) {
  if (!env.ADMIN_KEY || url.searchParams.get('cle') !== env.ADMIN_KEY) {
    return new Response('Accès refusé', { status: 403 });
  }

  const r = await discord(env, `/applications/${env.DISCORD_APP_ID}/emojis`, 'GET');
  if (!r.ok) return new Response(`❌ Erreur Discord ${r.status} : ${await r.text()}`, { status: 500 });
  const existants = (await r.json()).items ?? [];
  const nomsExistants = new Set(existants.map((emoji) => emoji.name));

  // Les 45 icônes attendues
  const armes = Object.keys(CODES_ARMES);
  const attendues = new Map();
  for (let i = 0; i < armes.length; i++) {
    for (let j = i + 1; j < armes.length; j++) {
      attendues.set(nomCombo(armes[i], armes[j]), `${armes[i]} + ${armes[j]}`);
    }
  }

  // Anciennes icônes d'armes (versions précédentes) à supprimer
  const obsoletes = existants.filter(
    (emoji) => /^(v\d+_)?[a-z]{2,3}(_[a-z]{2,3})?$/.test(emoji.name) && !attendues.has(emoji.name)
  );
  const aInstaller = [...attendues].filter(([nom]) => !nomsExistants.has(nom));

  const rapport = [];
  let operations = 0;

  for (const emoji of obsoletes) {
    if (operations >= 20) break;
    const suppression = await discord(env, `/applications/${env.DISCORD_APP_ID}/emojis/${emoji.id}`, 'DELETE');
    rapport.push(`• ancienne icône ${emoji.name} : ${suppression.ok ? '🗑️ supprimée' : `❌ erreur ${suppression.status}`}`);
    operations++;
  }

  let installees = 0;
  for (const [nom, libelle] of aInstaller) {
    if (operations >= 20) break;
    operations++;
    const image = await env.ASSETS.fetch(new URL(`/emojis/${nom}.png`, url.origin));
    if (!image.ok) {
      rapport.push(`• ${libelle} : ❌ image /emojis/${nom}.png introuvable`);
      continue;
    }
    const base64 = enBase64(new Uint8Array(await image.arrayBuffer()));
    const envoi = await discord(env, `/applications/${env.DISCORD_APP_ID}/emojis`, 'POST', {
      name: nom,
      image: `data:image/png;base64,${base64}`
    });
    if (envoi.ok) installees++;
    rapport.push(`• ${libelle} : ${envoi.ok ? '✅ installé' : `❌ erreur ${envoi.status} ${await envoi.text()}`}`);
  }

  cacheEmojis = null;
  const restant = obsoletes.length + aInstaller.length - operations;
  const entete = obsoletes.length + aInstaller.length === 0
    ? '✅ Les 45 icônes de combos sont à jour.'
    : restant > 0
      ? `⏳ ${operations} opérations faites. Il en reste ${restant} : recharge cette page pour continuer.`
      : '✅ Toutes les icônes de combos sont à jour !';

  return new Response(`${entete}\n\n${rapport.join('\n')}`, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' }
  });
}

// Assemble des lignes sans dépasser la limite de caractères d'un champ Discord
function couper(lignes, max) {
  let texte = '';
  for (const l of lignes) {
    if (texte.length + l.length + 1 > max - 10) return texte + '\n…';
    texte += (texte ? '\n' : '') + l;
  }
  return texte;
}

function enBase64(octets) {
  let binaire = '';
  for (let i = 0; i < octets.length; i += 0x8000) {
    binaire += String.fromCharCode(...octets.subarray(i, i + 0x8000));
  }
  return btoa(binaire);
}

// =========================================================
// ÉDITEUR DE TEAMSHEET DANS DISCORD (/teamsheet)
// custom_id des composants : "ts:<evenement>:<action>[:<groupe>]"
// =========================================================

async function commandeTeamsheet(interaction, env) {
  const id = interaction.data.options?.find((o) => o.name === 'evenement')?.value;
  const controle = await controleTeamsheet(interaction, env, id);
  if (controle.erreur) return reponse(controle.erreur, true);
  return { type: 4, data: await vueEditeurTeamsheet(env, id) };
}

// Vérifie l'événement et les droits (chef, officiers, admins du serveur)
async function controleTeamsheet(interaction, env, evenementId) {
  const guilde = await trouverGuildeServeur(env, interaction.guild_id);
  if (!guilde) return { erreur: "Ce serveur n'a pas encore de guilde." };
  const evenement = await trouverEvenement(env, evenementId, guilde.id);
  if (!evenement) return { erreur: 'Événement introuvable. Choisis-le dans la liste proposée.' };
  const profil = await trouverProfil(env, idAuteur(interaction));
  if (!estOrganisateur(interaction, profil, guilde)) {
    return { erreur: 'Seuls le chef, les officiers et les administrateurs du serveur peuvent modifier la teamsheet.' };
  }
  return { guilde, evenement, profil };
}

// Données de la teamsheet : joueurs éligibles (présents, retards, bench) et placements
async function etatTeamsheet(env, evenementId) {
  const e = (await supabase(
    env,
    `evenements?id=eq.${evenementId}&select=id,titre,type,debut,nb_groupes,noms_groupes,` +
      'inscriptions(profil_id,statut,role,groupe,place,profiles(personnages(pseudo_jeu,arme_1,arme_2,cp)))'
  ))[0];
  const joueurs = (e.inscriptions ?? [])
    .filter((i) => ['present', 'retard', 'banc'].includes(i.statut))
    .map((i) => {
      const perso = premier(premier(i.profiles)?.personnages);
      return {
        profilId: i.profil_id, statut: i.statut, role: i.role, groupe: i.groupe, place: i.place,
        nom: perso?.pseudo_jeu ?? '?', arme1: perso?.arme_1, arme2: perso?.arme_2, cp: perso?.cp ?? 0
      };
    });
  const placements = new Map(joueurs.filter((j) => j.groupe).map((j) => [j.profilId, { groupe: j.groupe, place: j.place }]));
  return { e, joueurs, placements, nb: e.nb_groupes ?? 4, noms: [...(e.noms_groupes ?? [])] };
}

async function sauverEtat(env, etat) {
  await supabase(env, 'rpc/enregistrer_teamsheet', {
    method: 'POST',
    body: JSON.stringify({
      p_evenement: etat.e.id,
      p_nb_groupes: etat.nb,
      p_noms: Array.from({ length: etat.nb }, (_, k) => (etat.noms[k] ?? '').trim().slice(0, 30)),
      p_placements: [...etat.placements].map(([profil_id, p]) => ({ profil_id, groupe: p.groupe, place: p.place }))
    })
  });
}

const nomDuGroupe = (noms, g) => (noms[g - 1] ?? '').trim() || `Groupe ${g}`;

// Message d'édition (visible seulement par l'officier) : aperçu + menus + boutons
async function vueEditeurTeamsheet(env, evenementId, groupe = null, note = '') {
  const etat = await etatTeamsheet(env, evenementId);
  const { e, joueurs, placements, nb, noms } = etat;
  const emojis = await emojisArmes(env);
  const ICONES_STATUT = { retard: ' ⏰', banc: ' 🪑', present: '' };

  const fields = [];
  for (let g = 1; g <= nb; g++) {
    const membres = joueurs.filter((j) => placements.get(j.profilId)?.groupe === g)
      .sort((a, b) => placements.get(a.profilId).place - placements.get(b.profilId).place);
    fields.push({
      name: `${g === groupe ? '✏️ ' : ''}${nomDuGroupe(noms, g)} (${membres.length}/6)`,
      value: couper(membres.map((j) => `${ICONES_CLASSES[j.role] ?? '❔'} ${j.nom}${ICONES_STATUT[j.statut]}`), 1024) || '—',
      inline: true
    });
  }
  const libres = joueurs.filter((j) => !placements.has(j.profilId));
  fields.push({
    name: `Non assignés (${libres.length})`,
    value: (() => {
      const texte = libres.map((j) => `${ICONES_CLASSES[j.role] ?? '❔'} ${j.nom}`).join(', ');
      return texte.length > 1000 ? texte.slice(0, 1000) + '…' : texte || '—';
    })(),
    inline: false
  });

  const embed = {
    title: `🧩 Teamsheet — ${e.titre}`,
    description: groupe
      ? `Modification de **${nomDuGroupe(noms, groupe)}** : coche ses joueurs dans le menu (6 maximum).`
      : 'Choisis un groupe à modifier, ou utilise les boutons. Les changements sont enregistrés tout de suite.',
    color: COULEUR_OR,
    fields: fields.slice(0, 25),
    footer: { text: note || 'Visible seulement par toi · Aussi modifiable sur le site' }
  };

  const id = e.id;
  const btn = (action, label, emoji, style = 2, disabled = false) =>
    ({ type: 2, style, label, emoji: { name: emoji }, custom_id: `ts:${id}:${action}`, disabled });

  let components;
  if (groupe) {
    // Menu de sélection des joueurs du groupe : ses membres actuels + les joueurs libres (25 maximum)
    const membres = joueurs.filter((j) => placements.get(j.profilId)?.groupe === groupe);
    const ordre = { Tank: 0, Heal: 1, DPS: 2 };
    const candidats = [
      ...membres,
      ...libres.sort((a, b) => (ordre[a.role] ?? 9) - (ordre[b.role] ?? 9) || b.cp - a.cp)
    ].slice(0, 25);
    const options = candidats.map((j) => {
      const option = {
        label: `${j.nom} — ${j.role ?? '?'} · ${formaterNombre(j.cp)} CP`.slice(0, 100),
        value: j.profilId,
        description: j.statut === 'retard' ? 'En retard' : j.statut === 'banc' ? 'Bench' : undefined,
        default: membres.includes(j)
      };
      const tag = iconeCombo(emojis, j.arme1, j.arme2);
      const m = /^<:(\w+):(\d+)>$/.exec(tag);
      option.emoji = m ? { name: m[1], id: m[2] } : { name: ICONES_CLASSES[j.role] ?? '❔' };
      return option;
    });

    components = [];
    if (options.length) {
      components.push({
        type: 1,
        components: [{
          type: 3,
          custom_id: `ts:${id}:membres:${groupe}`,
          placeholder: libres.length + membres.length > 25 ? 'Joueurs du groupe (25 premiers disponibles)' : 'Joueurs du groupe',
          min_values: 0,
          max_values: Math.min(6, options.length),
          options
        }]
      });
    }
    components.push({
      type: 1,
      components: [
        { ...btn(`renommer:${groupe}`, 'Renommer', '✏️') },
        { ...btn(`vider:${groupe}`, 'Vider ce groupe', '🧹') },
        { ...btn('retour', 'Retour', '⬅️') }
      ]
    });
  } else {
    components = [
      {
        type: 1,
        components: [{
          type: 3,
          custom_id: `ts:${id}:groupe`,
          placeholder: 'Choisir un groupe à modifier',
          options: Array.from({ length: nb }, (_, k) => {
            const n = joueurs.filter((j) => placements.get(j.profilId)?.groupe === k + 1).length;
            return { label: `${nomDuGroupe(noms, k + 1)} (${n}/6)`.slice(0, 100), value: String(k + 1) };
          })
        }]
      },
      {
        type: 1,
        components: [
          btn('auto', 'Répartition auto', '⚡'),
          btn('plus', 'Groupe', '➕', 2, nb >= 20),
          btn('moins', 'Groupe', '➖', 2, nb <= 1),
          btn('toutvider', 'Tout vider', '🧹')
        ]
      },
      {
        type: 1,
        components: [
          btn('vocaux', 'Vocaux', '🔊'),
          btn('publier', 'Publier', '📣', 1),
          btn('publiermention', 'Publier + mentions', '🔔', 3),
          btn('retour', 'Actualiser', '🔄')
        ]
      }
    ];
  }

  return { embeds: [embed], components, flags: 64, allowed_mentions: { parse: [] } };
}

// Clic sur un menu ou un bouton de l'éditeur
async function composantTeamsheet(interaction, env, ctx) {
  const [, evenementId, action, param] = interaction.data.custom_id.split(':');
  const controle = await controleTeamsheet(interaction, env, evenementId);
  if (controle.erreur) return reponse(controle.erreur, true);

  // Déplacement des joueurs dans leur vocal : réponse différée (peut prendre quelques secondes)
  if (action === 'vocaux') {
    ctx.waitUntil(deplacerEtRepondre(interaction, env, evenementId, 0, true));
    return { type: 5, data: { flags: 64 } };
  }

  const maj = async (groupe = null, note = '') => ({ type: 7, data: await vueEditeurTeamsheet(env, evenementId, groupe, note) });

  if (action === 'retour') return maj();
  if (action === 'groupe') return maj(Number(interaction.data.values?.[0]));

  // Renommer : ouvre un petit formulaire Discord
  if (action === 'renommer') {
    const etat = await etatTeamsheet(env, evenementId);
    const g = Number(param);
    return {
      type: 9,
      data: {
        custom_id: `tsm:${evenementId}:${g}`,
        title: `Nom du groupe ${g}`.slice(0, 45),
        components: [{
          type: 1,
          components: [{
            type: 4, custom_id: 'nom', label: 'Nom du groupe', style: 1,
            min_length: 0, max_length: 30, required: false,
            value: (etat.noms[g - 1] ?? '').slice(0, 30) || undefined,
            placeholder: `Groupe ${g}`
          }]
        }]
      }
    };
  }

  if (action === 'publier' || action === 'publiermention') {
    const resultat = await publierTeamsheet(env, evenementId, action === 'publiermention');
    return maj(null, resultat.ok
      ? (action === 'publiermention' ? '✅ Publiée avec les mentions des joueurs.' : '✅ Teamsheet publiée.')
      : `⚠️ Publication impossible : ${resultat.raison}.`);
  }

  // Les actions suivantes modifient la teamsheet
  const etat = await etatTeamsheet(env, evenementId);
  let groupeAffiche = null;
  let note = '';

  if (action === 'membres') {
    const g = Number(param);
    const choisis = (interaction.data.values ?? []).slice(0, 6);
    const eligibles = new Set(etat.joueurs.map((j) => j.profilId));
    for (const [pid, p] of etat.placements) if (p.groupe === g) etat.placements.delete(pid);
    let place = 1;
    for (const pid of choisis) {
      if (!eligibles.has(pid)) continue;
      etat.placements.set(pid, { groupe: g, place: place++ });
    }
    groupeAffiche = g;
    note = `✅ ${nomDuGroupe(etat.noms, g)} mis à jour.`;
  } else if (action === 'vider') {
    const g = Number(param);
    for (const [pid, p] of etat.placements) if (p.groupe === g) etat.placements.delete(pid);
    groupeAffiche = g;
  } else if (action === 'toutvider') {
    etat.placements.clear();
    note = '🧹 Teamsheet vidée.';
  } else if (action === 'plus') {
    etat.nb = Math.min(20, etat.nb + 1);
  } else if (action === 'moins') {
    etat.nb = Math.max(1, etat.nb - 1);
    for (const [pid, p] of etat.placements) if (p.groupe > etat.nb) etat.placements.delete(pid);
  } else if (action === 'auto') {
    repartitionAutoServeur(etat);
    note = '⚡ Répartition proposée. Ajuste les groupes si besoin.';
  } else {
    return reponse('Action inconnue.', true);
  }

  await sauverEtat(env, etat);
  return maj(groupeAffiche, note);
}

// Formulaire de renommage envoyé
async function formulaireTeamsheet(interaction, env) {
  const [prefixe, evenementId, g] = (interaction.data.custom_id ?? '').split(':');
  if (prefixe !== 'tsm') return reponse('Formulaire inconnu.', true);
  const controle = await controleTeamsheet(interaction, env, evenementId);
  if (controle.erreur) return reponse(controle.erreur, true);

  const nom = interaction.data.components?.[0]?.components?.[0]?.value ?? '';
  const etat = await etatTeamsheet(env, evenementId);
  const numero = Number(g);
  while (etat.noms.length < etat.nb) etat.noms.push('');
  etat.noms[numero - 1] = nom.trim().slice(0, 30);
  await sauverEtat(env, etat);
  return { type: 7, data: await vueEditeurTeamsheet(env, evenementId, numero, `✏️ Groupe renommé en « ${nomDuGroupe(etat.noms, numero)} ».`) };
}

// Même règle que le site : 1 tank et 1 heal par groupe en priorité, puis les DPS ; le bench reste libre
function repartitionAutoServeur(etat) {
  const aPlacer = etat.joueurs.filter((j) => j.statut !== 'banc');
  etat.nb = Math.min(20, Math.max(etat.nb, Math.ceil(aPlacer.length / 6)));
  etat.placements.clear();
  const tailles = Array(etat.nb).fill(0);
  const ajouter = (j, g) => { tailles[g]++; etat.placements.set(j.profilId, { groupe: g + 1, place: tailles[g] }); };
  const parCp = (role) => aPlacer.filter((j) => j.role === role).sort((a, b) => b.cp - a.cp);

  for (const role of ['Tank', 'Heal']) {
    let tour = 0;
    for (const j of parCp(role)) {
      for (let essai = 0; essai < etat.nb; essai++) {
        const g = (tour + essai) % etat.nb;
        if (tailles[g] < 6) { ajouter(j, g); tour = g + 1; break; }
      }
    }
  }
  const autres = aPlacer.filter((j) => j.role !== 'Tank' && j.role !== 'Heal').sort((a, b) => b.cp - a.cp);
  for (const j of autres) {
    let meilleur = -1;
    for (let g = 0; g < etat.nb; g++) if (tailles[g] < 6 && (meilleur < 0 || tailles[g] < tailles[meilleur])) meilleur = g;
    if (meilleur >= 0) ajouter(j, meilleur);
  }
}

// =========================================================
// KIT DES BOTS : un message (ou une section du site) pour inviter tous les bots d'un coup
// =========================================================

// Application ID des bots vocaux (publics, ce ne sont pas des secrets).
// La variable Cloudflare BOTS_VOCAUX (10 ID séparés par des virgules, même ordre) les remplace si elle existe.
const BOTS_VOCAUX = [
  '1578907745007042684', // Aegis QG
  '1578898260603445281', '1578898328043651105', '1578898408415035402', '1578898721066852422', // Speakers 1 à 4
  '1578898937321095240', '1578899191957033195', '1578899642525945998', '1578899774818623690', // Speakers 5 à 8
  '1578899921145168074'  // Speaker Réserve
];
// Voir les salons, Envoyer des messages, Intégrer des liens, Déplacer des membres
const PERMS_BOT_PRINCIPAL = '16796672';

function estAdminServeur(interaction) {
  return (BigInt(interaction.member?.permissions ?? '0') & (PERM_ADMIN | PERM_GERER_SERVEUR)) !== 0n;
}

function kitBots(env) {
  const ids = env.BOTS_VOCAUX ? String(env.BOTS_VOCAUX).split(',').map((x) => x.trim()) : BOTS_VOCAUX;
  const noms = ['Aegis QG', ...Array.from({ length: 8 }, (_, i) => `Speaker ${i + 1}`), 'Speaker Réserve'];
  return [
    { nom: 'Aegis and Oath', role: 'bot principal', emoji: '🛡️', id: env.DISCORD_APP_ID, perms: PERMS_BOT_PRINCIPAL, scope: 'bot applications.commands' },
    ...noms.map((nom, i) => ({
      nom,
      role: i === 0 ? 'écoute le QG' : 'rediffuse la voix',
      emoji: i === 0 ? '🎙️' : '📢',
      id: /^\d{17,20}$/.test(ids[i] ?? '') ? ids[i] : null,
      perms: i === 0 ? '1049600' : '3146752',
      scope: 'bot'
    }))
  ];
}

// Lien d'invitation avec le serveur présélectionné et verrouillé : il ne reste qu'à cliquer sur « Autoriser »
function lienInvitation(bot, serveurId) {
  return `https://discord.com/oauth2/authorize?client_id=${bot.id}&scope=${encodeURIComponent(bot.scope)}` +
    `&permissions=${bot.perms}&integration_type=0&guild_id=${serveurId}&disable_guild_select=true`;
}

// Chaque bot est-il déjà sur le serveur ? (l'ID du compte bot = l'ID de son application)
async function etatKitBots(env, serveurId) {
  const kit = kitBots(env);
  // Une requête à la fois : Discord limite le nombre de vérifications rapprochées (erreur 429)
  for (const b of kit) {
    if (!b.id) { b.present = null; continue; }
    for (let essai = 0; essai < 3; essai++) {
      const r = await discord(env, `/guilds/${serveurId}/members/${b.id}`, 'GET');
      if (r.status === 429) {
        const attente = Number((await r.json().catch(() => ({}))).retry_after ?? 1);
        await new Promise((ok) => setTimeout(ok, Math.min(3, attente) * 1000 + 50));
        continue;
      }
      b.present = r.ok ? true : r.status === 404 ? false : null;
      b.inconnu = !r.ok && r.status !== 404;
      break;
    }
    if (b.present === undefined) { b.present = null; b.inconnu = true; }
  }
  return kit.map((b) => ({ ...b, url: b.id ? lienInvitation(b, serveurId) : null }));
}

async function vueKitBots(env, serveurId) {
  const kit = await etatKitBots(env, serveurId);
  const presents = kit.filter((b) => b.present).length;
  const lignes = kit.map((b) => `${b.emoji} **${b.nom}** (${b.role}) : ` +
    (b.present ? '✅ sur le serveur' : b.inconnu ? '⚠️ vérification impossible, réessaie avec 🔄' : b.id ? '❌ à inviter' : '⚪ ID non configuré'));
  const boutons = kit.filter((b) => b.id).map((b) => ({
    type: 2, style: 5, label: b.present ? `✅ ${b.nom}` : b.nom, emoji: { name: b.emoji }, url: b.url, disabled: !!b.present
  }));
  boutons.push({ type: 2, style: 2, label: 'Actualiser', emoji: { name: '🔄' }, custom_id: 'bots:maj' });
  const rangees = [];
  for (let i = 0; i < boutons.length; i += 5) rangees.push({ type: 1, components: boutons.slice(i, i + 5) });
  return {
    embeds: [{
      title: `🤖 Kit des bots Aegis and Oath · ${presents}/${kit.length}`,
      description: [
        presents === kit.length ? '🎉 **Tous les bots sont sur le serveur.**' : 'Clique sur chaque bouton : le serveur est déjà choisi, il ne reste qu\'à cliquer sur **Autoriser**. Puis 🔄 **Actualiser**.',
        '',
        ...lignes,
        '',
        'Ensuite : rôle Shotcaller et salons vocaux dans `/guilde config` ou l\'onglet ⚙️ Réglages du site.'
      ].join('\n'),
      color: COULEUR_OR
    }],
    components: rangees,
    allowed_mentions: { parse: [] }
  };
}

async function completerKitBots(interaction, env) {
  let contenu;
  try {
    contenu = await vueKitBots(env, interaction.guild_id);
  } catch (e) {
    contenu = { content: `⚠️ Vérification impossible : ${e.message}`, embeds: [], components: [] };
  }
  await fetch(`https://discord.com/api/v10/webhooks/${env.DISCORD_APP_ID}/${interaction.token}/messages/@original`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(contenu)
  });
}

// GET /api/bots : état du kit pour la section Réglages du site
async function apiBots(request, env) {
  const { guilde, erreur } = await guildeDuResponsable(request, env, true);
  if (erreur) return erreur;
  const kit = await etatKitBots(env, guilde.discord_guild_id);
  return json({ bots: kit.map(({ nom, role, emoji, present, inconnu, url }) => ({ nom, role, emoji, present, inconnu: !!inconnu, url })) });
}

// =========================================================
// AIDE : /site et /aide (fiche des commandes par rubrique)
// =========================================================

// 🔒 chef et officiers · 👑 chef · 🎙️ shotcallers et staff · 🛠️ administrateurs du serveur
const RUBRIQUES_AIDE = [
  {
    id: 'demarrer', emoji: '🚀', nom: 'Premiers pas',
    lignes: [
      `**1.** Crée ton personnage : \`/inscription pseudo arme1 arme2 classe cp\``,
      '**2.** Rejoins la guilde : `/guilde rejoindre`',
      '**3.** Inscris-toi aux événements avec les boutons sous chaque annonce (Tank, Heal, DPS, Retard, Bench…)',
      '**4.** Mets ton CP à jour après chaque progression : `/cp valeur`',
      '',
      `🌐 Sur le **site**, connecte-toi avec Discord pour gérer ton personnage, voir le calendrier, le roster et tes statistiques.`,
      '',
      'Choisis une rubrique dans le menu pour le détail des commandes.'
    ]
  },
  {
    id: 'perso', emoji: '🛡️', nom: 'Personnage',
    lignes: [
      '`/inscription pseudo arme1 arme2 classe cp` : crée ton personnage (Épée et bouclier = Tank obligatoirement)',
      '`/perso [pseudo] [arme1] [arme2] [classe] [cp]` : modifie seulement les champs indiqués',
      '`/cp valeur` : met à jour ton Combat Power (enregistré dans ta courbe de progression)',
      '`/profil [membre]` : ta fiche ou celle d\'un membre',
      '`/roster [classe]` : le roster de la guilde par classe'
    ]
  },
  {
    id: 'guilde', emoji: '🏰', nom: 'Guilde',
    lignes: [
      '`/guilde rejoindre` · `/guilde quitter` · `/guilde info`',
      '🔒 `/guilde ajouter membre` · `/guilde exclure membre`',
      '👑 `/guilde promouvoir membre` · `/guilde retrograder membre` : nommer ou retirer un officier',
      '👑 `/guilde config` : salons des événements et des teamsheets, rôle Shotcaller, vocaux QG, groupes et Réserve',
      '🔒 `/guilde bots` : kit d\'invitation de tous les bots (bot principal, Aegis QG, Speakers)',
      '🛠️ `/guilde creer nom` : crée la guilde du serveur',
      '',
      'Les réglages existent aussi sur le site, onglet **⚙️ Réglages**.'
    ]
  },
  {
    id: 'events', emoji: '📅', nom: 'Événements',
    lignes: [
      '`/event liste` : prochains événements',
      'Boutons sous l\'annonce : **Tank · Heal · DPS · Retard · Bench · Peut-être · Absent** (re-clique pour te désinscrire)',
      'Rappels automatiques 1 h et 15 min avant, inscriptions closes 30 min avant',
      '',
      '🔒 `/event creer type titre date heure` : options `description`, `cp_min`, `tanks`, `heals`, `dps`, `relais_auto`',
      '🔒 `/event fermer` · `/event annuler` · `/event ajouter membre` · `/event retirer membre`',
      '',
      'Sur le site : calendrier, inscription en un clic, création d\'événements (staff) et pointage des présences.'
    ]
  },
  {
    id: 'teamsheet', emoji: '📋', nom: 'Teamsheet',
    lignes: [
      '🔒 `/teamsheet evenement` : éditeur des groupes de 6 (menus, renommage, répartition automatique)',
      '🔒 Publication de la teamsheet avec mention de chaque groupe, dans le salon des teamsheets',
      '🔒 Bouton **🔊 Envoyer chacun dans son vocal** : déplace les joueurs dans le salon de leur groupe',
      '',
      'Les membres voient la teamsheet une fois publiée, sur Discord et sur le site.'
    ]
  },
  {
    id: 'shotcall', emoji: '🎙️', nom: 'Shotcall',
    lignes: [
      'Les **shotcallers** parlent dans le vocal **QG** : leur voix est relayée dans les vocaux des groupes et de la Réserve, où chaque groupe garde sa discussion.',
      '',
      '🎙️ `/relais demarrer [evenement]` · `/relais arreter` : lance ou arrête le relais (arrêt auto après 4 h)',
      '🎙️ `/relais statut` : état du relais et du programme vocal',
      '🎙️ `/relais deplacer evenement` : chacun dans le vocal de son groupe, bench et non placés en Réserve',
      '🔒 `/relais auto evenement actif` : relais automatique d\'un événement',
      '',
      'Sièges et guerres de guilde : relais **automatique 15 min avant**, arrêt 2 h après le début.'
    ]
  }
];

function commandeSite() {
  return {
    type: 4,
    data: {
      flags: 64,
      content: `🌐 **Aegis and Oath** : ${SITE}\nConnecte-toi avec Discord pour gérer ton personnage, le calendrier, le roster et les statistiques.`,
      components: [{ type: 1, components: [{ type: 2, style: 5, label: 'Ouvrir le site', emoji: { name: '🌐' }, url: SITE }] }]
    }
  };
}

// publique : message posté dans le salon (le menu répond alors en privé à chacun)
function vueAide(id, publique, statut) {
  const r = RUBRIQUES_AIDE.find((x) => x.id === id) ?? RUBRIQUES_AIDE[0];
  const description = [...(statut ? [statut, ''] : []), ...r.lignes].join('\n');
  return {
    embeds: [{
      title: `${r.emoji} Aide Aegis and Oath · ${r.nom}`,
      description,
      color: COULEUR_OR,
      footer: { text: '🔒 chef et officiers · 👑 chef · 🎙️ shotcallers et staff · 🛠️ admins du serveur' }
    }],
    components: [
      {
        type: 1,
        components: [{
          type: 3,
          custom_id: publique ? 'aide:p' : 'aide:m',
          placeholder: 'Choisir une rubrique',
          options: RUBRIQUES_AIDE.map((x) => ({ label: x.nom, value: x.id, emoji: { name: x.emoji }, default: !publique && x.id === r.id }))
        }]
      },
      { type: 1, components: [{ type: 2, style: 5, label: 'Ouvrir le site', emoji: { name: '🌐' }, url: SITE }] }
    ],
    allowed_mentions: { parse: [] }
  };
}

// Rôle de la personne dans la guilde, affiché en tête de sa fiche privée
async function statutAide(interaction, env) {
  const guilde = await trouverGuildeServeur(env, interaction.guild_id);
  if (!guilde) return 'ℹ️ Ce serveur n\'a pas encore de guilde : un administrateur peut la créer avec `/guilde creer`.';
  const profil = await trouverProfil(env, idAuteur(interaction));
  if (!profil?.personnage) return `ℹ️ Tu n'as pas encore de personnage : commence par \`/inscription\`.`;
  const rang = profil.membre?.guilde_id === guilde.id ? profil.membre.role : null;
  if (!rang) return `ℹ️ Tu n'es pas encore dans **${guilde.nom}** : tape \`/guilde rejoindre\`.`;
  const titres = { chef: '👑 Chef', officier: '🔒 Officier', membre: 'Membre' };
  const shotcaller = guilde.role_shotcaller_id && (interaction.member?.roles ?? []).includes(guilde.role_shotcaller_id);
  return `Ton rôle dans **${guilde.nom}** : ${titres[rang] ?? 'Membre'}${shotcaller ? ' · 🎙️ Shotcaller' : ''}`;
}

async function commandeAide(interaction, env) {
  const opt = (nom) => interaction.data.options?.find((o) => o.name === nom)?.value;
  const rubrique = opt('rubrique') ?? 'demarrer';
  if (opt('publier')) {
    const guilde = await trouverGuildeServeur(env, interaction.guild_id);
    const profil = await trouverProfil(env, idAuteur(interaction));
    if (!guilde || !estOrganisateur(interaction, profil, guilde)) return reponse('Seuls le chef et les officiers peuvent publier la fiche dans le salon.', true);
    return { type: 4, data: vueAide(rubrique, true, null) };
  }
  return { type: 4, data: { ...vueAide(rubrique, false, await statutAide(interaction, env)), flags: 64 } };
}

async function composantAide(interaction, env) {
  const id = interaction.data.values?.[0];
  // Fiche privée : on la met à jour ; fiche publique : réponse privée pour ne pas changer le message de tous
  if (interaction.data.custom_id === 'aide:m') {
    return { type: 7, data: vueAide(id, false, await statutAide(interaction, env)) };
  }
  return { type: 4, data: { ...vueAide(id, false, await statutAide(interaction, env)), flags: 64 } };
}

// =========================================================
// SHOTCALLER : relais vocal et déplacement dans les vocaux de groupe
// =========================================================

const MAX_DEPLACEMENTS = 30; // par appel (limite de requêtes d'un Worker gratuit)

// Shotcaller (rôle Discord) ou staff (chef, officiers, admins du serveur)
function estShotcallerOuStaff(interaction, profil, guilde) {
  const roles = interaction.member?.roles ?? [];
  return (guilde.role_shotcaller_id && roles.includes(guilde.role_shotcaller_id)) || estOrganisateur(interaction, profil, guilde);
}

// /relais demarrer | arreter | statut | deplacer
async function commandeRelais(interaction, env, ctx) {
  const sous = interaction.data.options?.[0];
  const opt = (nom) => sous.options?.find((o) => o.name === nom)?.value;
  const guilde = await trouverGuildeServeur(env, interaction.guild_id);
  if (!guilde) return reponse("Ce serveur n'a pas encore de guilde.", true);
  const profil = await trouverProfil(env, idAuteur(interaction));
  if (!estShotcallerOuStaff(interaction, profil, guilde)) {
    return reponse('Réservé aux shotcallers et au staff.', true);
  }

  if (sous.name === 'statut') return reponse(await statutRelais(env, guilde), true);

  if (sous.name === 'auto') {
    if (!estOrganisateur(interaction, profil, guilde)) return reponse('Réservé au chef et aux officiers.', true);
    const evenement = await trouverEvenement(env, opt('evenement'), guilde.id);
    if (!evenement) return reponse('Événement introuvable. Choisis-le dans la liste proposée.', true);
    const actif = !!opt('actif');
    await modifierEvenement(env, evenement.id, actif ? { relais_auto: true, relais_lance: false } : { relais_auto: false });
    ctx.waitUntil(rafraichirMessage(env, evenement.id).catch(() => {}));
    const t = Math.floor((new Date(evenement.debut).getTime() - RELAIS_AVANT) / 1000);
    return reponse(actif
      ? `🎙️ Relais automatique **activé** pour **${evenement.titre}** : démarrage <t:${t}:f>, arrêt 2 h après le début.`
      : `⏹️ Relais automatique **désactivé** pour **${evenement.titre}**.`, true);
  }

  if (sous.name === 'deplacer') {
    const evenement = await trouverEvenement(env, opt('evenement'), guilde.id);
    if (!evenement) return reponse('Événement introuvable. Choisis-le dans la liste proposée.', true);
    ctx.waitUntil(deplacerEtRepondre(interaction, env, evenement.id, 0, false));
    return { type: 5, data: { flags: 64 } };
  }

  if (sous.name === 'demarrer') {
    const groupes = (guilde.salons_groupes ?? []).filter(Boolean);
    if (!guilde.salon_qg_id || (!groupes.length && !guilde.salon_reserve_id)) {
      return reponse('Règle d\'abord le salon **QG** et au moins un salon de groupe (`/guilde config` ou onglet Réglages du site).', true);
    }
    let evenementId = null;
    if (opt('evenement')) {
      const evenement = await trouverEvenement(env, opt('evenement'), guilde.id);
      if (!evenement) return reponse('Événement introuvable.', true);
      evenementId = evenement.id;
    }
    await ecrireRelais(env, guilde.id, {
      actif: true,
      etat: 'demande',
      demarre_par: idAuteur(interaction),
      evenement_id: evenementId,
      demarre_le: new Date().toISOString(),
      arret_prevu: new Date(Date.now() + 4 * 3600000).toISOString(),
      message: null
    });
    return reponse(`🎙️ **Relais demandé.** La voix des shotcallers dans <#${guilde.salon_qg_id}> sera diffusée dans ${groupes.length} salon(s) de groupe${guilde.salon_reserve_id ? ' et la Réserve' : ''}.\nArrêt automatique dans 4 h, ou avec \`/relais arreter\`.\n\n${await ligneProgramme(env, guilde.id)}`, true);
  }

  if (sous.name === 'arreter') {
    await ecrireRelais(env, guilde.id, { actif: false, etat: 'arrete', arret_prevu: null });
    return reponse('⏹️ Relais arrêté.', true);
  }

  return reponse('Sous-commande inconnue.', true);
}

async function ecrireRelais(env, guildeId, champs) {
  await supabase(env, 'relais?on_conflict=guilde_id', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify({ guilde_id: guildeId, ...champs, maj_le: new Date().toISOString() })
  });
}

// Le programme vocal (Oracle Cloud) signale sa présence toutes les 30 secondes
async function ligneProgramme(env, guildeId) {
  const r = (await supabase(env, `relais?guilde_id=eq.${guildeId}&select=programme_vu_le,etat,message`))[0];
  const vu = r?.programme_vu_le ? new Date(r.programme_vu_le).getTime() : 0;
  if (Date.now() - vu < 90000) return `🟢 Programme vocal en ligne${r.message ? ` · ${r.message}` : ''}`;
  return '🔴 Programme vocal hors ligne : la voix ne sera pas relayée tant qu\'il n\'est pas installé et lancé (étapes 27 à 29).';
}

async function statutRelais(env, guilde) {
  const r = (await supabase(env, `relais?guilde_id=eq.${guilde.id}&select=*`))[0];
  const etat = !r?.actif
    ? '⏹️ Relais arrêté'
    : `🎙️ Relais ${r.etat === 'en_cours' ? 'en cours' : 'demandé'}${r.demarre_par === 'auto' ? ' (automatique)' : ''} depuis <t:${Math.floor(new Date(r.demarre_le).getTime() / 1000)}:R>` +
      (r.arret_prevu ? ` · arrêt prévu <t:${Math.floor(new Date(r.arret_prevu).getTime() / 1000)}:R>` : '');
  return `${etat}\n${await ligneProgramme(env, guilde.id)}\n\n${resumeReglages(guilde)}`;
}

// Envoie chaque joueur de l'événement dans le vocal de son groupe (Réserve pour les autres)
async function deplacerJoueurs(env, evenementId, depart = 0) {
  const e = (await supabase(
    env,
    `evenements?id=eq.${evenementId}&select=id,titre,guildes(discord_guild_id,salons_groupes,salon_reserve_id),` +
      'inscriptions(statut,groupe,place,profiles(discord_id,personnages(pseudo_jeu)))'
  ))[0];
  if (!e) return { erreur: 'Événement introuvable.' };
  const g = premier(e.guildes);
  const salonsGroupes = g?.salons_groupes ?? [];
  if (!salonsGroupes.some(Boolean) && !g?.salon_reserve_id) {
    return { erreur: 'Aucun salon vocal de groupe ni de Réserve réglé (/guilde config ou onglet Réglages).' };
  }

  // Liste ordonnée : groupes dans l'ordre, puis les non placés vers la Réserve
  const cibles = (e.inscriptions ?? [])
    .filter((i) => ['present', 'retard', 'banc'].includes(i.statut) && premier(i.profiles)?.discord_id)
    .map((i) => {
      const profil = premier(i.profiles);
      const salon = i.groupe ? salonsGroupes[i.groupe - 1] || g.salon_reserve_id : g.salon_reserve_id;
      return { discordId: profil.discord_id, nom: premier(profil.personnages)?.pseudo_jeu ?? '?', groupe: i.groupe, place: i.place ?? 0, salon };
    })
    .filter((c) => c.salon)
    .sort((a, b) => (a.groupe ?? 99) - (b.groupe ?? 99) || a.place - b.place);

  const lot = cibles.slice(depart, depart + MAX_DEPLACEMENTS);
  const resultat = { titre: e.titre, deplaces: 0, pasEnVocal: [], erreurs: 0, total: cibles.length, suivant: depart + lot.length };

  for (const c of lot) {
    let r = await discord(env, `/guilds/${g.discord_guild_id}/members/${c.discordId}`, 'PATCH', { channel_id: c.salon });
    if (r.status === 429) {
      // Limite de Discord : on attend le délai demandé puis on réessaie une fois
      const attente = Number((await r.json().catch(() => ({}))).retry_after ?? 1);
      await new Promise((ok) => setTimeout(ok, Math.min(5, attente) * 1000));
      r = await discord(env, `/guilds/${g.discord_guild_id}/members/${c.discordId}`, 'PATCH', { channel_id: c.salon });
    }
    if (r.ok) {
      resultat.deplaces++;
    } else {
      const detail = await r.json().catch(() => ({}));
      if (detail.code === 40032) resultat.pasEnVocal.push(c.nom); // pas connecté à un vocal
      else resultat.erreurs++;
    }
  }
  return resultat;
}

function texteDeplacement(r) {
  if (r.erreur) return `⚠️ ${r.erreur}`;
  const lignes = [`🔊 **${r.titre}** : ${r.deplaces} joueur${r.deplaces > 1 ? 's' : ''} déplacé${r.deplaces > 1 ? 's' : ''}.`];
  if (r.pasEnVocal.length) lignes.push(`🔇 Pas connectés à un vocal (${r.pasEnVocal.length}) : ${r.pasEnVocal.join(', ').slice(0, 900)}`);
  if (r.erreurs) lignes.push(`⚠️ ${r.erreurs} échec(s) : vérifie que le bot a la permission **Déplacer des membres** et accès aux salons.`);
  if (r.suivant < r.total) lignes.push(`➡️ Il reste ${r.total - r.suivant} joueur(s) : clique sur **Continuer**.`);
  return lignes.join('\n');
}

// Traitement en arrière-plan, puis modification de la réponse différée
async function deplacerEtRepondre(interaction, env, evenementId, depart) {
  let contenu;
  try {
    const r = await deplacerJoueurs(env, evenementId, depart);
    contenu = {
      content: texteDeplacement(r),
      components: !r.erreur && r.suivant < r.total
        ? [{ type: 1, components: [{ type: 2, style: 1, label: 'Continuer', emoji: { name: '➡️' }, custom_id: `vc:${evenementId}:${r.suivant}` }] }]
        : [],
      allowed_mentions: { parse: [] }
    };
  } catch (erreur) {
    console.error(erreur);
    contenu = { content: `⚠️ Erreur : ${erreur.message}`.slice(0, 1900), components: [] };
  }
  await fetch(`https://discord.com/api/v10/webhooks/${env.DISCORD_APP_ID}/${interaction.token}/messages/@original`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(contenu)
  });
}

// Bouton « Continuer » du déplacement
async function composantDeplacement(interaction, env, ctx) {
  const [, evenementId, depart] = interaction.data.custom_id.split(':');
  const guilde = await trouverGuildeServeur(env, interaction.guild_id);
  const profil = await trouverProfil(env, idAuteur(interaction));
  if (!guilde || !estShotcallerOuStaff(interaction, profil, guilde)) return reponse('Réservé aux shotcallers et au staff.', true);
  ctx.waitUntil(deplacerEtRepondre(interaction, env, evenementId, Number(depart) || 0));
  return { type: 6 }; // mise à jour différée du message
}

// POST /api/deplacer depuis le site (staff) : { evenement_id, depart }
async function apiDeplacer(request, env) {
  const { guilde, erreur } = await guildeDuResponsable(request, env, true);
  if (erreur) return erreur;
  let corps;
  try {
    corps = await request.json();
  } catch {
    return json({ erreur: 'Requête invalide.' }, 400);
  }
  const evenement = await trouverEvenement(env, corps.evenement_id, guilde.id);
  if (!evenement) return json({ erreur: 'Événement introuvable.' }, 404);
  const r = await deplacerJoueurs(env, evenement.id, Number(corps.depart) || 0);
  if (r.erreur) return json({ erreur: r.erreur }, 400);
  return json({ ...r, texte: texteDeplacement(r).replace(/\*\*/g, '') });
}

// =========================================================
// TÂCHES AUTOMATIQUES : rappels 1 h et 15 min avant, fermeture 30 min avant
// =========================================================

async function tachesAutomatiques(env) {
  const rapport = [];
  const maintenant = Date.now();
  const iso = (ms) => new Date(ms).toISOString();
  const champs = 'id,type,titre,debut,discord_channel_id,discord_message_id,inscriptions(statut,profiles(discord_id))';

  // 1. Rappel 1 h avant
  const dans1h = await supabase(
    env,
    `evenements?annule=is.false&rappel_60_envoye=is.false&debut=gt.${iso(maintenant)}&debut=lte.${iso(maintenant + 60 * 60000)}&select=${champs}`
  );
  for (const e of dans1h) {
    // Événement créé moins de 15 min avant : un seul rappel
    const moinsDe15 = new Date(e.debut).getTime() - maintenant <= 15 * 60000;
    await envoyerRappel(env, e, moinsDe15 ? 15 : 60);
    await modifierEvenement(env, e.id, moinsDe15 ? { rappel_60_envoye: true, rappel_15_envoye: true } : { rappel_60_envoye: true });
    rapport.push(`Rappel 1 h : ${e.titre}`);
  }

  // 2. Rappel 15 min avant
  const dans15 = await supabase(
    env,
    `evenements?annule=is.false&rappel_15_envoye=is.false&debut=gt.${iso(maintenant)}&debut=lte.${iso(maintenant + 15 * 60000)}&select=${champs}`
  );
  for (const e of dans15) {
    await envoyerRappel(env, e, 15);
    await modifierEvenement(env, e.id, { rappel_60_envoye: true, rappel_15_envoye: true });
    rapport.push(`Rappel 15 min : ${e.titre}`);
  }

  // Relais vocal : arrêt automatique à l'heure prévue
  try {
    const aArreter = await supabase(env, `relais?actif=is.true&arret_prevu=lte.${iso(maintenant)}&select=guilde_id`);
    for (const r of aArreter) {
      await ecrireRelais(env, r.guilde_id, { actif: false, etat: 'arrete', arret_prevu: null });
      rapport.push(`Relais arrêté automatiquement (guilde ${r.guilde_id})`);
    }
  } catch {
    // table relais pas encore installée
  }

  // Relais vocal : démarrage automatique 15 min avant les événements cochés « relais auto »
  try {
    const aLancer = await supabase(
      env,
      `evenements?annule=is.false&relais_auto=is.true&relais_lance=is.false&debut=lte.${iso(maintenant + RELAIS_AVANT)}` +
        `&debut=gte.${iso(maintenant - RELAIS_DUREE)}&select=id,titre,debut,guilde_id,guildes(salon_qg_id,salons_groupes,salon_reserve_id)`
    );
    for (const e of aLancer) {
      await modifierEvenement(env, e.id, { relais_lance: true });
      const g = premier(e.guildes);
      if (!g?.salon_qg_id || !((g.salons_groupes ?? []).some(Boolean) || g.salon_reserve_id)) {
        rapport.push(`Relais auto ignoré (salons non réglés) : ${e.titre}`);
        continue;
      }
      const fin = new Date(e.debut).getTime() + RELAIS_DUREE;
      const actuel = (await supabase(env, `relais?guilde_id=eq.${e.guilde_id}&select=actif,arret_prevu`))[0];
      if (actuel?.actif) {
        // relais déjà lancé à la main : on le prolonge au besoin jusqu'à la fin prévue
        if (actuel.arret_prevu && new Date(actuel.arret_prevu).getTime() < fin) await ecrireRelais(env, e.guilde_id, { arret_prevu: iso(fin) });
        rapport.push(`Relais déjà actif, prolongé : ${e.titre}`);
        continue;
      }
      await ecrireRelais(env, e.guilde_id, {
        actif: true,
        etat: 'demande',
        demarre_par: 'auto',
        evenement_id: e.id,
        demarre_le: iso(maintenant),
        arret_prevu: iso(fin),
        message: null
      });
      rapport.push(`Relais démarré automatiquement : ${e.titre}`);
    }
  } catch {
    // colonnes relais_auto pas encore installées (étape 30)
  }

  // 3. 30 min avant le début : on ferme les inscriptions et on met à jour l'annonce
  const commences = await supabase(
    env,
    `evenements?annule=is.false&ferme=is.false&debut=lte.${iso(maintenant + FERMETURE_AVANT)}&debut=gte.${iso(maintenant - 24 * 3600000)}&select=id,titre`
  );
  for (const e of commences) {
    await modifierEvenement(env, e.id, { ferme: true });
    await rafraichirMessage(env, e.id);
    rapport.push(`Inscriptions fermées : ${e.titre}`);
  }

  return rapport;
}

// Poste un rappel en réponse à l'annonce, en mentionnant les inscrits
async function envoyerRappel(env, e, minutes) {
  if (!e.discord_channel_id) return;

  const t = Math.floor(new Date(e.debut).getTime() / 1000);
  const ids = (statuts) =>
    (e.inscriptions ?? [])
      .filter((i) => statuts.includes(i.statut))
      .map((i) => premier(i.profiles)?.discord_id)
      .filter(Boolean);
  const mentions = (liste) => liste.map((id) => `<@${id}>`).join(' ');

  const inscrits = ids(['present', 'retard']);
  const bench = ids(['banc']);
  const indecis = minutes === 60 ? ids(['peut_etre']) : [];

  const lignes = [
    `${minutes === 15 ? '🔔' : '⏰'} ${ICONES_EVENEMENT[e.type] ?? '📌'} **${e.titre}** commence <t:${t}:R> (à <t:${t}:t>) !`
  ];
  if (inscrits.length) lignes.push(`⚔️ Inscrits : ${mentions(inscrits)}`);
  if (bench.length) lignes.push(`🪑 Bench : ${mentions(bench)}`);
  if (indecis.length) lignes.push(`❓ Toujours indécis : ${mentions(indecis)} — confirmez avec les boutons !`);
  if (!inscrits.length && !bench.length) lignes.push('_Personne n\'est encore inscrit._');

  let contenu = lignes.join('\n');
  if (contenu.length > 1990) contenu = contenu.slice(0, 1985) + '…';

  const destinataires = [...inscrits, ...bench, ...indecis].slice(0, 100);
  const r = await discord(env, `/channels/${e.discord_channel_id}/messages`, 'POST', {
    content: contenu,
    message_reference: e.discord_message_id ? { message_id: e.discord_message_id, fail_if_not_exists: false } : undefined,
    allowed_mentions: { users: destinataires }
  });
  if (!r.ok) console.error('Rappel impossible', e.titre, r.status, await r.text());
}

// Met à jour l'annonce Discord d'un événement (après une action d'un officier)
async function rafraichirMessage(env, evenementId) {
  const e = (await supabase(env, `evenements?id=eq.${evenementId}&select=discord_channel_id,discord_message_id`))[0];
  if (!e?.discord_channel_id || !e?.discord_message_id) return;
  const contenu = await contenuMessage(env, evenementId);
  const r = await discord(env, `/channels/${e.discord_channel_id}/messages/${e.discord_message_id}`, 'PATCH', contenu);
  if (!r.ok) console.error('Mise à jour du message impossible', r.status, await r.text());
}

// Propose les événements à venir pendant la saisie (champ "evenement")
async function autocompletion(interaction, env) {
  const guilde = await trouverGuildeServeur(env, interaction.guild_id);
  if (!guilde) return { type: 8, data: { choices: [] } };

  // Champ en cours de saisie : dans une sous-commande (/event …) ou directement (/teamsheet)
  const options = interaction.data.options ?? [];
  const champ = options.find((o) => o.focused) ?? options[0]?.options?.find((o) => o.focused);
  const saisie = (champ?.value ?? '').toLowerCase();

  const evenements = await supabase(
    env,
    `evenements?guilde_id=eq.${guilde.id}&annule=is.false&debut=gte.${new Date(Date.now() - 6 * 3600 * 1000).toISOString()}` +
      '&select=id,titre,debut&order=debut.asc&limit=25'
  );

  const choices = evenements
    .filter((e) => e.titre.toLowerCase().includes(saisie))
    .map((e) => ({ name: `${formaterDateParis(e.debut)} — ${e.titre}`.slice(0, 100), value: e.id }));

  return { type: 8, data: { choices } };
}

async function trouverEvenement(env, id, guildeId) {
  if (!/^[0-9a-f-]{36}$/i.test(id ?? '')) return null;
  const filtreGuilde = guildeId ? `&guilde_id=eq.${guildeId}` : '';
  return (await supabase(env, `evenements?id=eq.${id}${filtreGuilde}&select=*`))[0] ?? null;
}

async function modifierEvenement(env, id, champs) {
  await supabase(env, `evenements?id=eq.${id}`, {
    method: 'PATCH',
    headers: { Prefer: 'return=minimal' },
    body: JSON.stringify(champs)
  });
}

function estOrganisateur(interaction, profil, guilde) {
  const rang = profil?.membre?.guilde_id === guilde.id ? profil.membre.role : null;
  const permissions = BigInt(interaction.member?.permissions ?? '0');
  return rang === 'chef' || rang === 'officier' || (permissions & (PERM_ADMIN | PERM_GERER_SERVEUR)) !== 0n;
}

// "06/12" ou "06/12/2026" + "21:00" ou "21h" (heure de Paris) -> Date
function lireDateHeure(texteDate, texteHeure) {
  const d = /^(\d{1,2})[\/.-](\d{1,2})(?:[\/.-](\d{2}|\d{4}))?$/.exec((texteDate ?? '').trim());
  const h = /^(\d{1,2})\s*[h:]\s*(\d{2})?$/i.exec((texteHeure ?? '').trim());
  if (!d || !h) return null;

  const jour = Number(d[1]);
  const mois = Number(d[2]);
  const heures = Number(h[1]);
  const minutes = Number(h[2] ?? 0);
  if (mois < 1 || mois > 12 || jour < 1 || jour > 31 || heures > 23 || minutes > 59) return null;

  let annee;
  if (d[3]) {
    annee = d[3].length === 2 ? 2000 + Number(d[3]) : Number(d[3]);
  } else {
    // Sans année : cette année, ou l'an prochain si la date est déjà passée
    annee = Number(new Intl.DateTimeFormat('en', { timeZone: FUSEAU, year: 'numeric' }).format(new Date()));
    if (heureParisVersDate(annee, mois, jour, heures, minutes).getTime() < Date.now() - 24 * 3600 * 1000) annee += 1;
  }

  const date = heureParisVersDate(annee, mois, jour, heures, minutes);
  // Refuse les dates impossibles (ex. : 31/02)
  const verif = partiesParis(date.getTime());
  if (verif.day !== jour || verif.month !== mois) return null;
  return date;
}

// Convertit une heure de Paris en date UTC (gère l'heure d'été / d'hiver)
function heureParisVersDate(annee, mois, jour, heures, minutes) {
  const estimation = Date.UTC(annee, mois - 1, jour, heures, minutes);
  let t = estimation - decalageParis(estimation);
  const corrige = estimation - decalageParis(t);
  if (corrige !== t) t = corrige;
  return new Date(t);
}

function decalageParis(t) {
  const p = partiesParis(t);
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - Math.floor(t / 60000) * 60000;
}

function partiesParis(t) {
  const parties = new Intl.DateTimeFormat('en-US', {
    timeZone: FUSEAU, hourCycle: 'h23',
    year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric'
  }).formatToParts(new Date(t));
  const p = Object.fromEntries(parties.map((x) => [x.type, Number(x.value)]));
  return { year: p.year, month: p.month, day: p.day, hour: p.hour, minute: p.minute };
}

function formaterDateParis(iso) {
  return new Intl.DateTimeFormat('fr-FR', {
    timeZone: FUSEAU, weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit'
  }).format(new Date(iso));
}

// Appel à l'API Discord avec le token du bot
function discord(env, chemin, methode, corps) {
  return fetch(`https://discord.com/api/v10${chemin}`, {
    method: methode,
    headers: { Authorization: `Bot ${env.DISCORD_BOT_TOKEN}`, 'Content-Type': 'application/json' },
    body: corps ? JSON.stringify(corps) : undefined
  });
}

// ---------- Supabase ----------

async function supabase(env, chemin, options = {}) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/${chemin}`, {
    ...options,
    headers: {
      apikey: env.SUPABASE_SECRET_KEY,
      'Content-Type': 'application/json',
      ...(options.headers || {})
    }
  });
  const texte = await r.text();
  if (!r.ok) throw new Error(`Supabase ${r.status} : ${texte}`);
  return texte ? JSON.parse(texte) : null; // vide avec Prefer: return=minimal
}

// Retrouve un profil (et son personnage) à partir de l'identifiant Discord
async function trouverProfil(env, discordId) {
  const lignes = await supabase(
    env,
    `profiles?discord_id=eq.${encodeURIComponent(discordId)}` +
      '&select=id,pseudo_discord,personnages(pseudo_jeu,arme_1,arme_2,classe,cp,updated_at),' +
      'membres(guilde_id,role,joined_at,guildes(nom))'
  );
  const profil = lignes[0];
  if (!profil) return null;
  profil.personnage = premier(profil.personnages);
  const m = premier(profil.membres);
  profil.membre = m ? { guilde_id: m.guilde_id, role: m.role, joined_at: m.joined_at, nom: m.guildes?.nom ?? 'ta guilde' } : null;
  return profil;
}

// La guilde liée à un serveur Discord (ou null)
async function trouverGuildeServeur(env, serveurId) {
  if (!serveurId) return null;
  const lignes = await supabase(
    env,
    `guildes?discord_guild_id=eq.${encodeURIComponent(serveurId)}` +
      '&select=id,nom,discord_guild_id,salon_teamsheet_id,salon_evenements_id,role_shotcaller_id,salon_qg_id,salon_reserve_id,salons_groupes'
  );
  return lignes[0] ?? null;
}

async function ajouterMembre(env, profilId, guildeId, role) {
  await supabase(env, 'membres', {
    method: 'POST',
    headers: { Prefer: 'return=minimal' },
    body: JSON.stringify({ profil_id: profilId, guilde_id: guildeId, role })
  });
}

// PostgREST renvoie un objet ou un tableau selon la relation : on garde le premier élément
function premier(valeur) {
  return Array.isArray(valeur) ? (valeur[0] ?? null) : (valeur ?? null);
}

// ---------- Enregistrement des commandes (à ouvrir une fois dans le navigateur) ----------

async function enregistrerCommandes(url, env) {
  if (!env.ADMIN_KEY || url.searchParams.get('cle') !== env.ADMIN_KEY) {
    return new Response('Accès refusé', { status: 403 });
  }

  const r = await fetch(`https://discord.com/api/v10/applications/${env.DISCORD_APP_ID}/commands`, {
    method: 'PUT',
    headers: {
      Authorization: `Bot ${env.DISCORD_BOT_TOKEN}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(COMMANDES)
  });

  const texte = await r.text();
  return new Response(
    r.ok ? `✅ Commandes enregistrées.\n\n${texte}` : `❌ Erreur Discord ${r.status} :\n\n${texte}`,
    { status: r.ok ? 200 : 500, headers: { 'Content-Type': 'text/plain; charset=utf-8' } }
  );
}

// ---------- Outils ----------

async function signatureValide(request, corps, env) {
  const signature = request.headers.get('X-Signature-Ed25519');
  const horodatage = request.headers.get('X-Signature-Timestamp');
  if (!signature || !horodatage || !env.DISCORD_PUBLIC_KEY) return false;

  try {
    const cle = await crypto.subtle.importKey(
      'raw',
      hexVersOctets(env.DISCORD_PUBLIC_KEY),
      { name: 'Ed25519' },
      false,
      ['verify']
    );
    return await crypto.subtle.verify(
      { name: 'Ed25519' },
      cle,
      hexVersOctets(signature),
      new TextEncoder().encode(horodatage + corps)
    );
  } catch {
    return false;
  }
}

function hexVersOctets(hex) {
  const octets = new Uint8Array(hex.length / 2);
  for (let i = 0; i < octets.length; i++) {
    octets[i] = parseInt(hex.substr(i * 2, 2), 16);
  }
  return octets;
}

function option(interaction, nom) {
  return interaction.data.options?.find((o) => o.name === nom)?.value;
}

function idAuteur(interaction) {
  return interaction.member?.user?.id ?? interaction.user?.id;
}

function reponse(texte, privee = false) {
  return { type: 4, data: { content: texte, flags: privee ? 64 : 0, allowed_mentions: { parse: [] } } };
}

function formaterNombre(n) {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

function json(objet, statut = 200) {
  return new Response(JSON.stringify(objet), {
    status: statut,
    headers: { 'Content-Type': 'application/json' }
  });
}
