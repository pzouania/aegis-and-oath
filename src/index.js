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
      { type: 1, name: 'quitter', description: 'Quitte ta guilde' },
      { type: 1, name: 'info', description: 'Affiche les infos de la guilde du serveur' }
    ]
  }
];

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === '/interactions' && request.method === 'POST') {
      return gererInteraction(request, env);
    }
    if (url.pathname === '/admin/enregistrer-commandes') {
      return enregistrerCommandes(url, env);
    }
    return env.ASSETS.fetch(request);
  }
};

// ---------- Interactions Discord ----------

async function gererInteraction(request, env) {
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
      if (nom === 'guilde') return json(await commandeGuilde(interaction, env));
      if (nom === 'roster') return json(await commandeRoster(interaction, env));
      return json(reponse('Commande inconnue.', true));
    } catch (erreur) {
      console.error(erreur);
      return json(reponse('⚠️ Une erreur est survenue. Réessaie dans un instant.', true));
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
          { name: 'Mis à jour', value: `<t:${maj}:R>`, inline: true }
        ],
        footer: { text: `Discord : ${profil.pseudo_discord ?? 'inconnu'} · Aegis and Oath` }
      }],
      allowed_mentions: { parse: [] }
    }
  };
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
async function commandeGuilde(interaction, env) {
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
  const ligne = (m) => {
    const armes = [m.perso.arme_1, m.perso.arme_2].filter(Boolean).join(' + ');
    return `**${m.perso.pseudo_jeu}**${ICONES_ROLES[m.role] ?? ''} — ${formaterNombre(m.perso.cp)} CP · ${armes}`;
  };

  const classesAffichees = filtre ? [filtre] : ['Tank', 'Heal', 'DPS'];
  const fields = classesAffichees.map((classe) => {
    const groupe = liste.filter((m) => m.perso.classe === classe);
    const lignes = groupe.slice(0, 12).map(ligne);
    if (groupe.length > 12) lignes.push(`… et ${groupe.length - 12} autres`);
    return {
      name: `${ICONES_CLASSES[classe]} ${classe} — ${groupe.length}`,
      value: lignes.join('\n') || '_Personne_'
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
      'membres(guilde_id,role,guildes(nom))'
  );
  const profil = lignes[0];
  if (!profil) return null;
  profil.personnage = premier(profil.personnages);
  const m = premier(profil.membres);
  profil.membre = m ? { guilde_id: m.guilde_id, role: m.role, nom: m.guildes?.nom ?? 'ta guilde' } : null;
  return profil;
}

// La guilde liée à un serveur Discord (ou null)
async function trouverGuildeServeur(env, serveurId) {
  if (!serveurId) return null;
  const lignes = await supabase(env, `guildes?discord_guild_id=eq.${encodeURIComponent(serveurId)}&select=id,nom`);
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

function json(objet) {
  return new Response(JSON.stringify(objet), {
    headers: { 'Content-Type': 'application/json' }
  });
}
