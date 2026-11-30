import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

// Liste des armes : ajoute ici les nouvelles armes quand le jeu en sort
// (et dans src/index.js pour le bot).
const ARMES = [
  'Espadon',
  'Épée et bouclier',
  'Dagues',
  'Arbalète',
  'Arc long',
  'Bâton',
  'Baguette',
  'Lance',
  'Orbe',
  'Gantelet'
];
const EPEE_BOUCLIER = 'Épée et bouclier';
const CLASSES = ['Tank', 'DPS', 'Heal'];
const ORDRE_CLASSES = { Tank: 0, Heal: 1, DPS: 2 };
const ORDRE_ROLES = { chef: 0, officier: 1, membre: 2 };
const NOMS_ROLES = { chef: 'Chef', officier: 'Officier', membre: 'Membre' };

// Connexion et fiche personnage
const vueConnexion = document.getElementById('vue-connexion');
const vueAccueil = document.getElementById('vue-accueil');
const zoneErreur = document.getElementById('erreur');
const formulaire = document.getElementById('form-perso');
const champPseudo = document.getElementById('pseudo-jeu');
const champArme1 = document.getElementById('arme-1');
const champArme2 = document.getElementById('arme-2');
const champsClasse = document.querySelectorAll('input[name="classe"]');
const aideClasse = document.getElementById('classe-forcee');
const champCp = document.getElementById('cp');
const btnEnregistrer = document.getElementById('btn-enregistrer');
const zoneSucces = document.getElementById('succes');
const zoneMaj = document.getElementById('maj');

// Roster
const vueRoster = document.getElementById('vue-roster');
const rosterVide = document.getElementById('roster-vide');
const rosterContenu = document.getElementById('roster-contenu');
const rosterLignes = document.getElementById('roster-lignes');
const rosterAucun = document.getElementById('roster-aucun');
const filtreRecherche = document.getElementById('filtre-recherche');
const filtreClasse = document.getElementById('filtre-classe');

let membresRoster = [];
let tri = { colonne: 'classe', sens: 1 }; // par classe, puis par CP

let utilisateurId = null; // identifiant du compte du site
let profilId = null;      // identifiant du profil (lié à Discord)

remplirArmes();

champArme1.addEventListener('change', appliquerClasseForcee);
champArme2.addEventListener('change', appliquerClasseForcee);

filtreRecherche.addEventListener('input', afficherRoster);
filtreClasse.addEventListener('change', afficherRoster);
for (const bouton of document.querySelectorAll('[data-tri]')) {
  bouton.addEventListener('click', () => {
    const colonne = bouton.dataset.tri;
    if (tri.colonne === colonne) {
      tri.sens = -tri.sens;
    } else {
      tri = { colonne, sens: ['pseudo', 'role', 'classe'].includes(colonne) ? 1 : -1 };
    }
    afficherRoster();
  });
}

// Connexion avec Discord
document.getElementById('btn-discord').addEventListener('click', async () => {
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'discord',
    options: { redirectTo: window.location.origin }
  });
  if (error) afficherErreur(error.message);
});

// Déconnexion
document.getElementById('btn-deconnexion').addEventListener('click', async () => {
  await supabase.auth.signOut();
});

// Réagit à chaque changement (chargement, connexion, déconnexion)
supabase.auth.onAuthStateChange((_event, session) => {
  setTimeout(() => afficher(session), 0);
});

async function afficher(session) {
  if (!session) {
    utilisateurId = null;
    profilId = null;
    formulaire.reset();
    appliquerClasseForcee();
    zoneMaj.hidden = true;
    zoneSucces.hidden = true;
    zoneErreur.hidden = true;
    vueConnexion.hidden = false;
    vueAccueil.hidden = true;
    vueRoster.hidden = true;
    membresRoster = [];
    return;
  }

  // Déjà affiché pour ce compte (ex. : simple rafraîchissement de session) : on ne touche à rien
  if (session.user.id === utilisateurId) return;
  utilisateurId = session.user.id;
  zoneErreur.hidden = true;

  const { data: profil, error } = await supabase
    .from('profiles')
    .select('id, pseudo_discord, avatar_url')
    .eq('auth_id', utilisateurId)
    .single();

  if (error) {
    afficherErreur('Impossible de charger ton profil : ' + error.message);
    return;
  }

  profilId = profil.id;
  document.getElementById('pseudo').textContent = profil.pseudo_discord ?? 'Aventurier';
  const avatar = document.getElementById('avatar');
  if (profil.avatar_url) {
    avatar.src = profil.avatar_url;
    avatar.hidden = false;
  }

  vueConnexion.hidden = true;
  vueAccueil.hidden = false;

  await chargerPersonnage();
  await chargerRoster();
}

// ---------- Mon personnage ----------

async function chargerPersonnage() {
  const { data, error } = await supabase
    .from('personnages')
    .select('pseudo_jeu, arme_1, arme_2, classe, cp, updated_at')
    .eq('user_id', profilId)
    .maybeSingle();

  if (error) {
    afficherErreur('Impossible de charger ton personnage : ' + error.message);
    return;
  }
  if (!data) return; // pas encore de personnage : formulaire vide

  champPseudo.value = data.pseudo_jeu;
  champArme1.value = data.arme_1 ?? '';
  champArme2.value = data.arme_2 ?? '';
  definirClasse(data.classe);
  champCp.value = data.cp;
  appliquerClasseForcee();
  afficherMaj(data.updated_at);
}

formulaire.addEventListener('submit', async (event) => {
  event.preventDefault();
  zoneErreur.hidden = true;
  zoneSucces.hidden = true;

  const pseudoJeu = champPseudo.value.trim();
  const arme1 = champArme1.value;
  const arme2 = champArme2.value;
  const classe = estEpeeBouclier(arme1, arme2) ? 'Tank' : classeChoisie();
  const cp = Number(champCp.value);

  if (pseudoJeu.length < 2 || pseudoJeu.length > 32) {
    return afficherErreur('Le pseudo en jeu doit faire entre 2 et 32 caractères.');
  }
  if (!arme1 || !arme2) {
    return afficherErreur('Choisis tes deux armes.');
  }
  if (arme1 === arme2) {
    return afficherErreur('Tes deux armes doivent être différentes.');
  }
  if (!CLASSES.includes(classe)) {
    return afficherErreur('Choisis ta classe : Tank, DPS ou Heal.');
  }
  if (champCp.value === '' || !Number.isInteger(cp) || cp < 0 || cp > 100000) {
    return afficherErreur('Le CP doit être un nombre entier entre 0 et 100 000.');
  }

  btnEnregistrer.disabled = true;
  btnEnregistrer.textContent = 'Enregistrement…';

  const { data, error } = await supabase
    .from('personnages')
    .upsert(
      { user_id: profilId, pseudo_jeu: pseudoJeu, arme_1: arme1, arme_2: arme2, classe, cp },
      { onConflict: 'user_id' }
    )
    .select('updated_at')
    .single();

  btnEnregistrer.disabled = false;
  btnEnregistrer.textContent = 'Enregistrer';

  if (error) {
    afficherErreur("Impossible d'enregistrer : " + error.message);
    return;
  }

  zoneSucces.hidden = false;
  afficherMaj(data.updated_at);
  await chargerRoster(); // met à jour ta ligne dans le roster
});

// Épée et bouclier : la classe est forcée sur Tank et les autres choix sont bloqués
function appliquerClasseForcee() {
  const force = estEpeeBouclier(champArme1.value, champArme2.value);
  if (force) definirClasse('Tank');
  for (const radio of champsClasse) {
    radio.disabled = force && radio.value !== 'Tank';
  }
  aideClasse.hidden = !force;
}

function estEpeeBouclier(arme1, arme2) {
  return arme1 === EPEE_BOUCLIER || arme2 === EPEE_BOUCLIER;
}

function classeChoisie() {
  return document.querySelector('input[name="classe"]:checked')?.value ?? '';
}

function definirClasse(valeur) {
  for (const radio of champsClasse) {
    radio.checked = radio.value === valeur;
  }
}

// ---------- Roster ----------

// Les règles de sécurité ne renvoient que les membres de TA guilde
async function chargerRoster() {
  const { data, error } = await supabase
    .from('membres')
    .select('role, guildes(nom), profiles(pseudo_discord, personnages(pseudo_jeu, arme_1, arme_2, classe, cp, updated_at))');

  if (error) {
    afficherErreur('Impossible de charger le roster : ' + error.message);
    return;
  }

  vueRoster.hidden = false;
  if (!data.length) {
    rosterVide.hidden = false;
    rosterContenu.hidden = true;
    return;
  }

  rosterVide.hidden = true;
  rosterContenu.hidden = false;
  document.getElementById('nom-guilde').textContent = premier(data[0].guildes)?.nom ?? 'Ma guilde';

  membresRoster = data.map((m) => {
    const profil = premier(m.profiles);
    const perso = premier(profil?.personnages);
    return {
      role: m.role,
      pseudo: perso?.pseudo_jeu ?? profil?.pseudo_discord ?? '?',
      discord: profil?.pseudo_discord ?? '',
      arme1: perso?.arme_1 ?? '',
      arme2: perso?.arme_2 ?? '',
      classe: perso?.classe ?? '',
      cp: perso?.cp ?? 0,
      maj: perso?.updated_at ?? null
    };
  });

  // Statistiques sur toute la guilde
  const cps = membresRoster.map((m) => m.cp);
  document.getElementById('stat-membres').textContent = membresRoster.length;
  document.getElementById('stat-moyenne').textContent =
    formaterNombre(Math.round(cps.reduce((a, b) => a + b, 0) / cps.length));
  for (const classe of CLASSES) {
    document.getElementById('stat-' + classe.toLowerCase()).textContent =
      membresRoster.filter((m) => m.classe === classe).length;
  }

  afficherRoster();
}

function afficherRoster() {
  const recherche = filtreRecherche.value.trim().toLowerCase();
  const classe = filtreClasse.value;

  const lignes = membresRoster
    .filter((m) => !recherche || m.pseudo.toLowerCase().includes(recherche) || m.discord.toLowerCase().includes(recherche))
    .filter((m) => !classe || m.classe === classe)
    .sort(comparer);

  rosterLignes.replaceChildren();
  for (const m of lignes) {
    const tr = document.createElement('tr');

    const tdPseudo = document.createElement('td');
    const nom = document.createElement('strong');
    nom.textContent = m.pseudo;
    tdPseudo.append(nom);
    if (m.discord && m.discord !== m.pseudo) {
      const discord = document.createElement('span');
      discord.className = 'discord';
      discord.textContent = m.discord;
      tdPseudo.append(discord);
    }

    const tdClasse = document.createElement('td');
    tdClasse.append(badge(m.classe || 'À définir', 'classe-' + (m.classe ? m.classe.toLowerCase() : 'aucune')));

    const tdArmes = cellule([m.arme1, m.arme2].filter(Boolean).join(' + ') || '—');
    const tdCp = cellule(formaterNombre(m.cp));
    tdCp.className = 'cp';

    const tdRole = document.createElement('td');
    tdRole.append(badge(NOMS_ROLES[m.role] ?? m.role, 'badge-' + m.role));

    const tdMaj = cellule(
      m.maj ? new Date(m.maj).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) : '—'
    );

    tr.append(tdPseudo, tdClasse, tdArmes, tdCp, tdRole, tdMaj);
    rosterLignes.append(tr);
  }
  rosterAucun.hidden = lignes.length > 0;

  // Indique la colonne triée (accessibilité + flèche)
  for (const bouton of document.querySelectorAll('[data-tri]')) {
    const th = bouton.closest('th');
    th.setAttribute(
      'aria-sort',
      bouton.dataset.tri === tri.colonne ? (tri.sens === 1 ? 'ascending' : 'descending') : 'none'
    );
  }
}

function comparer(a, b) {
  let resultat;
  switch (tri.colonne) {
    case 'pseudo': resultat = a.pseudo.localeCompare(b.pseudo, 'fr'); break;
    case 'classe': resultat = (ORDRE_CLASSES[a.classe] ?? 9) - (ORDRE_CLASSES[b.classe] ?? 9); break;
    case 'role': resultat = ORDRE_ROLES[a.role] - ORDRE_ROLES[b.role]; break;
    case 'maj': resultat = new Date(a.maj ?? 0) - new Date(b.maj ?? 0); break;
    default: resultat = a.cp - b.cp;
  }
  return resultat * tri.sens || b.cp - a.cp; // à égalité : CP décroissant
}

// ---------- Outils ----------

function badge(texte, classeCss) {
  const span = document.createElement('span');
  span.className = 'badge ' + classeCss;
  span.textContent = texte;
  return span;
}

function cellule(texte) {
  const td = document.createElement('td');
  td.textContent = texte;
  return td;
}

function remplirArmes() {
  for (const select of [champArme1, champArme2]) {
    const vide = document.createElement('option');
    vide.value = '';
    vide.textContent = 'Choisir…';
    select.append(vide);
    for (const arme of ARMES) {
      const option = document.createElement('option');
      option.value = arme;
      option.textContent = arme;
      select.append(option);
    }
  }
}

function premier(valeur) {
  return Array.isArray(valeur) ? (valeur[0] ?? null) : (valeur ?? null);
}

function formaterNombre(n) {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

function afficherMaj(date) {
  const texte = new Date(date).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' });
  zoneMaj.textContent = 'Dernière mise à jour : ' + texte;
  zoneMaj.hidden = false;
}

function afficherErreur(message) {
  zoneErreur.textContent = message;
  zoneErreur.hidden = false;
}
