// Aegis and Oath — Worker : site + bot Discord
// Les fichiers du dossier public/ sont servis automatiquement.
// Ce code ne s'exécute que pour les adresses qui ne correspondent à aucun fichier.

const SUPABASE_URL = 'https://rfngifdockexdhjkoees.supabase.co';
const SITE = 'https://aegis-and-oath.pzouania.workers.dev';
const COULEUR_OR = 0xF2D27E;

// Commandes / enregistrées auprès de Discord
const COMMANDES = [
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
      if (nom === 'profil') return json(await commandeProfil(interaction, env));
      if (nom === 'cp') return json(await commandeCp(interaction, env));
      return json(reponse('Commande inconnue.', true));
    } catch (erreur) {
      console.error(erreur);
      return json(reponse('⚠️ Une erreur est survenue. Réessaie dans un instant.', true));
    }
  }

  return new Response('Type non géré', { status: 400 });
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
  if (!r.ok) throw new Error(`Supabase ${r.status} : ${await r.text()}`);
  return r.status === 204 ? null : r.json();
}

// Retrouve un profil (et son personnage) à partir de l'identifiant Discord
async function trouverProfil(env, discordId) {
  const lignes = await supabase(
    env,
    `profiles?discord_id=eq.${encodeURIComponent(discordId)}` +
      '&select=id,pseudo_discord,personnages(pseudo_jeu,arme_1,arme_2,cp,updated_at)'
  );
  const profil = lignes[0];
  if (!profil) return null;
  const p = profil.personnages;
  profil.personnage = Array.isArray(p) ? (p[0] ?? null) : (p ?? null);
  return profil;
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

function idAuteur(interaction) {
  return interaction.member?.user?.id ?? interaction.user?.id;
}

function reponse(texte, privee = false) {
  return { type: 4, data: { content: texte, flags: privee ? 64 : 0 } };
}

function formaterNombre(n) {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

function json(objet) {
  return new Response(JSON.stringify(objet), {
    headers: { 'Content-Type': 'application/json' }
  });
}
