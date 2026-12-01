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
const rosterVide = document.getElementById('roster-vide');
const rosterContenu = document.getElementById('roster-contenu');
const rosterLignes = document.getElementById('roster-lignes');
const rosterAucun = document.getElementById('roster-aucun');
const filtreRecherche = document.getElementById('filtre-recherche');
const filtreClasse = document.getElementById('filtre-classe');

// Événements
const evenementsSansGuilde = document.getElementById('evenements-sans-guilde');
const zoneCalendrier = document.getElementById('calendrier');
const grilleCalendrier = document.getElementById('calendrier-grille');
const titreMois = document.getElementById('mois-titre');
const titreJour = document.getElementById('jour-titre');
const boutonsMode = document.querySelectorAll('.bascule-bouton');
const listeEvenements = document.getElementById('evenements-liste');
const evenementsVide = document.getElementById('evenements-vide');
const ICONES_CLASSES = { Tank: '🛡️', Heal: '💚', DPS: '⚔️' };
const ICONES_EVENEMENT = { 'Siège': '🏰', 'Guerre de guilde': '🚩', 'Boss': '🐉', 'Donjon': '🗝️', 'Autre': '📌' };
const CODES_ARMES = {
  'Espadon': 'esp', 'Épée et bouclier': 'eb', 'Dagues': 'dag', 'Arbalète': 'arb', 'Arc long': 'arc',
  'Bâton': 'bat', 'Baguette': 'bag', 'Lance': 'lan', 'Orbe': 'orb', 'Gantelet': 'gan'
};
const ACTIONS = [
  { action: 'tank', libelle: '🛡️ Tank', style: 'tank' },
  { action: 'heal', libelle: '💚 Heal', style: 'heal' },
  { action: 'dps', libelle: '⚔️ DPS', style: 'dps' },
  { action: 'retard', libelle: '⏰ Retard', style: 'neutre' },
  { action: 'banc', libelle: '🪑 Bench', style: 'neutre' },
  { action: 'peut_etre', libelle: '❓ Peut-être', style: 'neutre' },
  { action: 'absent', libelle: '❌ Absent', style: 'neutre' }
];

// État de l'onglet Événements
let modeEvenements = 'calendrier';  // 'calendrier' ou 'liste'
let moisAffiche = debutDuMois(new Date());
let jourSelectionne = null;           // 'AAAA-MM-JJ'
let membreDeGuilde = false;

let membresRoster = [];
let tri = { colonne: 'classe', sens: 1 }; // par classe, puis par CP

let utilisateurId = null; // identifiant du compte du site
let profilId = null;      // identifiant du profil (lié à Discord)

remplirArmes();

// ---------- Onglets ----------
const ONGLETS = ['perso', 'evenements', 'roster'];
const boutonsOnglets = [...document.querySelectorAll('[role="tab"]')];

function ouvrirOnglet(nom, focus = false) {
  if (!ONGLETS.includes(nom)) nom = 'perso';
  for (const bouton of boutonsOnglets) {
    const actif = bouton.dataset.onglet === nom;
    bouton.setAttribute('aria-selected', String(actif));
    bouton.tabIndex = actif ? 0 : -1;
    document.getElementById('onglet-' + bouton.dataset.onglet).hidden = !actif;
    if (actif && focus) bouton.focus();
  }
  if (location.hash !== '#' + nom) history.replaceState(null, '', '#' + nom);
}

for (const bouton of boutonsOnglets) {
  bouton.addEventListener('click', () => ouvrirOnglet(bouton.dataset.onglet));
  // Navigation au clavier : flèches gauche / droite
  bouton.addEventListener('keydown', (event) => {
    const i = ONGLETS.indexOf(bouton.dataset.onglet);
    if (event.key === 'ArrowRight') ouvrirOnglet(ONGLETS[(i + 1) % ONGLETS.length], true);
    if (event.key === 'ArrowLeft') ouvrirOnglet(ONGLETS[(i + ONGLETS.length - 1) % ONGLETS.length], true);
  });
}
window.addEventListener('hashchange', () => ouvrirOnglet(location.hash.slice(1)));

// Calendrier / liste des événements
for (const bouton of boutonsMode) {
  bouton.addEventListener('click', () => {
    modeEvenements = bouton.dataset.mode;
    for (const b of boutonsMode) b.setAttribute('aria-pressed', String(b === bouton));
    chargerEvenements();
  });
}
document.getElementById('mois-precedent').addEventListener('click', () => changerMois(-1));
document.getElementById('mois-suivant').addEventListener('click', () => changerMois(1));
document.getElementById('aujourd-hui').addEventListener('click', () => {
  moisAffiche = debutDuMois(new Date());
  jourSelectionne = cleJour(new Date());
  chargerEvenements();
});
ouvrirOnglet(location.hash.slice(1));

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

  if (!data.length) {
    // Pas de guilde : messages d'aide dans les onglets Roster et Événements
    rosterVide.hidden = false;
    rosterContenu.hidden = true;
    membreDeGuilde = false;
    evenementsSansGuilde.hidden = false;
    evenementsVide.hidden = true;
    zoneCalendrier.hidden = true;
    titreJour.hidden = true;
    listeEvenements.replaceChildren();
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
  membreDeGuilde = true;
  await chargerEvenements();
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

// ---------- Événements ----------

const CHAMPS_EVENEMENT =
  'id, type, titre, description, debut, cp_min, limite_tank, limite_heal, limite_dps, ferme, ' +
  'inscriptions(profil_id, statut, role, inscrit_le, profiles(pseudo_discord, personnages(pseudo_jeu, arme_1, arme_2, cp)))';

async function chargerEvenements() {
  if (!membreDeGuilde) return;
  evenementsSansGuilde.hidden = true;

  let requete = supabase.from('evenements').select(CHAMPS_EVENEMENT).eq('annule', false);
  let debutGrille = null;

  if (modeEvenements === 'liste') {
    // Les 10 prochains événements
    requete = requete.gte('debut', new Date(Date.now() - 3 * 3600 * 1000).toISOString()).limit(10);
  } else {
    // Tous les événements des 6 semaines affichées dans le calendrier
    debutGrille = debutDeGrille(moisAffiche);
    const finGrille = new Date(debutGrille);
    finGrille.setDate(finGrille.getDate() + 42);
    requete = requete.gte('debut', debutGrille.toISOString()).lt('debut', finGrille.toISOString());
  }

  const { data, error } = await requete.order('debut', { ascending: true });
  if (error) {
    afficherErreur('Impossible de charger les événements : ' + error.message);
    return;
  }

  if (modeEvenements === 'liste') {
    zoneCalendrier.hidden = true;
    titreJour.hidden = true;
    afficherCartes(data, 'Aucun événement à venir. Les officiers peuvent en créer sur Discord avec /event creer.');
    return;
  }

  // Jour sélectionné par défaut : aujourd'hui s'il a un événement, sinon le prochain jour avec un événement du mois
  const parJour = new Map();
  for (const e of data) {
    const cle = cleJour(new Date(e.debut));
    if (!parJour.has(cle)) parJour.set(cle, []);
    parJour.get(cle).push(e);
  }
  if (!jourSelectionne) {
    const aujourdhui = cleJour(new Date());
    const prochain = [...parJour.keys()].sort().find((cle) => cle >= aujourdhui);
    jourSelectionne = parJour.has(aujourdhui) ? aujourdhui : (prochain ?? aujourdhui);
  }

  dessinerCalendrier(debutGrille, parJour);

  const [a, m, j] = jourSelectionne.split('-').map(Number);
  titreJour.textContent = majuscule(
    new Date(a, m - 1, j).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  );
  titreJour.hidden = false;
  afficherCartes(parJour.get(jourSelectionne) ?? [], 'Aucun événement ce jour-là.');
}

function afficherCartes(evenements, messageVide) {
  evenementsVide.textContent = messageVide;
  evenementsVide.hidden = evenements.length > 0;
  listeEvenements.replaceChildren(...evenements.map(carteEvenement));
}

function dessinerCalendrier(debutGrille, parJour) {
  zoneCalendrier.hidden = false;
  titreMois.textContent = majuscule(moisAffiche.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }));

  const aujourdhui = cleJour(new Date());
  const cases = [];
  for (let n = 0; n < 42; n++) {
    const jour = new Date(debutGrille);
    jour.setDate(jour.getDate() + n);
    const cle = cleJour(jour);
    const evenements = parJour.get(cle) ?? [];

    const bouton = element('button', 'case-jour');
    bouton.type = 'button';
    if (jour.getMonth() !== moisAffiche.getMonth()) bouton.classList.add('hors-mois');
    if (cle === aujourdhui) bouton.classList.add('aujourdhui');
    if (cle < aujourdhui) bouton.classList.add('passe');
    if (evenements.length) bouton.classList.add('avec-evenement');
    bouton.setAttribute('aria-pressed', String(cle === jourSelectionne));
    bouton.setAttribute(
      'aria-label',
      jour.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }) +
        (evenements.length ? `, ${evenements.length} événement${evenements.length > 1 ? 's' : ''}` : '')
    );

    bouton.append(element('span', 'numero-jour', String(jour.getDate())));

    // Sur ordinateur : une pastille par événement (icône + heure) ; sur téléphone : des points
    const pastilles = element('span', 'pastilles');
    for (const e of evenements.slice(0, 3)) {
      const heure = new Date(e.debut).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
      pastilles.append(element('span', 'pastille', `${ICONES_EVENEMENT[e.type] ?? '📌'} ${heure}`));
    }
    if (evenements.length > 3) pastilles.append(element('span', 'pastille', `+${evenements.length - 3}`));
    bouton.append(pastilles);
    if (evenements.length) bouton.append(element('span', 'points', '•'.repeat(Math.min(evenements.length, 3))));

    bouton.addEventListener('click', () => {
      jourSelectionne = cle;
      if (jour.getMonth() !== moisAffiche.getMonth()) moisAffiche = debutDuMois(jour);
      chargerEvenements();
    });
    cases.push(bouton);
  }
  grilleCalendrier.replaceChildren(...cases);
}

function changerMois(decalage) {
  moisAffiche = new Date(moisAffiche.getFullYear(), moisAffiche.getMonth() + decalage, 1);
  jourSelectionne = null; // choisi automatiquement dans le nouveau mois
  chargerEvenements();
}

function debutDuMois(date) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

// Le lundi qui précède (ou égale) le 1er du mois
function debutDeGrille(mois) {
  const debut = new Date(mois);
  const decalage = (debut.getDay() + 6) % 7; // lundi = 0
  debut.setDate(debut.getDate() - decalage);
  debut.setHours(0, 0, 0, 0);
  return debut;
}

function cleJour(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function carteEvenement(e) {
  const carte = element('article', 'evenement');

  // Inscrits, numérotés dans l'ordre d'inscription (absents exclus), comme sur Discord
  const inscrits = (e.inscriptions ?? [])
    .map((i) => {
      const profil = premier(i.profiles);
      const perso = premier(profil?.personnages);
      return {
        profilId: i.profil_id,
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
  let numero = 0;
  for (const i of inscrits) i.numero = i.statut === 'absent' ? null : ++numero;

  const presents = inscrits.filter((i) => i.statut === 'present' || i.statut === 'retard');
  const moi = inscrits.find((i) => i.profilId === profilId);

  // En-tête
  const entete = element('div', 'evenement-entete');
  entete.append(element('h3', 'evenement-titre', `${ICONES_EVENEMENT[e.type] ?? '📌'} ${e.type} — ${e.titre}`));
  const termine = new Date(e.debut).getTime() < Date.now();
  if (termine) entete.append(badge('Terminé', 'badge-membre'));
  else if (e.ferme) entete.append(badge('🔒 Fermé', 'badge-membre'));
  carte.append(entete);

  const debut = new Date(e.debut);
  carte.append(element(
    'p',
    'evenement-date',
    `📅 ${majuscule(debut.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }))} à ` +
      `${debut.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })} · ${compteARebours(debut)}`
  ));
  if (e.cp_min) carte.append(element('p', 'evenement-info', `⚠️ CP minimum conseillé : ${formaterNombre(e.cp_min)}`));
  if (e.description) carte.append(element('p', 'evenement-description', e.description));

  // Composition
  const compo = element('div', 'compo');
  for (const role of ['Tank', 'Heal', 'DPS']) {
    const nombre = presents.filter((i) => i.role === role && i.statut === 'present').length;
    const limite = { Tank: e.limite_tank, Heal: e.limite_heal, DPS: e.limite_dps }[role];
    compo.append(badge(`${ICONES_CLASSES[role]} ${role} ${limite != null ? `${nombre}/${limite}` : nombre}`, 'classe-' + role.toLowerCase()));
  }
  carte.append(compo);

  // Mon inscription
  const textes = {
    present: (r) => `✅ Tu es inscrit en ${ICONES_CLASSES[r] ?? ''} ${r}`,
    retard: (r) => `⏰ Tu viens en retard (${r ?? 'rôle non choisi'})`,
    banc: (r) => `🪑 Tu es sur le bench (${r ?? 'rôle non choisi'})`,
    peut_etre: () => '❓ Tu as répondu peut-être',
    absent: () => '❌ Tu as indiqué être absent'
  };
  carte.append(element(
    'p',
    'mon-statut',
    moi ? textes[moi.statut](moi.role) : termine ? "Tu n'étais pas inscrit." : "Tu n'es pas encore inscrit."
  ));

  // Boutons (re-cliquer sur son choix = se désinscrire)
  const actionActive = moi
    ? (moi.statut === 'present' ? moi.role?.toLowerCase() : moi.statut)
    : null;
  const actions = element('div', 'actions');
  const zoneErreurEvenement = element('p', 'erreur-evenement');
  zoneErreurEvenement.hidden = true;
  for (const a of ACTIONS) {
    const bouton = element('button', `btn-action action-${a.style}`, a.libelle);
    bouton.type = 'button';
    bouton.disabled = e.ferme || termine;
    bouton.setAttribute('aria-pressed', String(a.action === actionActive));
    bouton.addEventListener('click', () => sInscrire(e.id, a.action, actions, zoneErreurEvenement));
    actions.append(bouton);
  }
  carte.append(actions, zoneErreurEvenement);

  // Liste des inscrits
  const details = element('details', 'inscrits');
  details.append(element('summary', '', `Voir les inscrits (${presents.length})`));
  for (const role of ['Tank', 'DPS', 'Heal']) {
    const groupe = presents
      .filter((i) => i.role === role && i.statut === 'present')
      .sort((a, b) => [a.arme1, a.arme2].sort().join().localeCompare([b.arme1, b.arme2].sort().join()) || a.numero - b.numero);
    details.append(groupeInscrits(`${ICONES_CLASSES[role]} ${role} (${groupe.length})`, groupe, e.cp_min));
  }
  for (const [statut, titre] of [['retard', '⏰ Retard'], ['banc', '🪑 Bench'], ['peut_etre', '❓ Peut-être']]) {
    const groupe = inscrits.filter((i) => i.statut === statut);
    if (groupe.length) details.append(groupeInscrits(`${titre} (${groupe.length})`, groupe, e.cp_min));
  }
  const absents = inscrits.filter((i) => i.statut === 'absent');
  if (absents.length) {
    details.append(element('h4', 'groupe-titre', `❌ Absents (${absents.length})`));
    details.append(element('p', 'absents', absents.map((i) => i.nom).join(', ')));
  }
  carte.append(details);

  return carte;
}

function groupeInscrits(titre, groupe, cpMin) {
  const bloc = document.createDocumentFragment();
  bloc.append(element('h4', 'groupe-titre', titre));
  if (!groupe.length) {
    bloc.append(element('p', 'absents', '—'));
    return bloc;
  }
  const liste = element('ul', 'liste-inscrits');
  for (const i of groupe) {
    const li = document.createElement('li');
    const nomIcone = nomCombo(i.arme1, i.arme2);
    if (nomIcone) {
      const img = document.createElement('img');
      img.src = `emojis/${nomIcone}.png`;
      img.alt = `${i.arme1} + ${i.arme2}`;
      img.title = `${i.arme1} + ${i.arme2}`;
      img.width = 28;
      img.height = 28;
      li.append(img);
    }
    li.append(element('span', 'numero', String(i.numero ?? '')));
    li.append(element('strong', '', i.nom));
    if (i.statut !== 'present' && i.role) li.append(element('span', 'role-mini', ICONES_CLASSES[i.role]));
    if (cpMin && i.cp < cpMin) li.append(element('span', '', ' ⚠️'));
    liste.append(li);
  }
  bloc.append(liste);
  return bloc;
}

async function sInscrire(evenementId, action, zoneBoutons, zoneErreurEvenement) {
  for (const b of zoneBoutons.querySelectorAll('button')) b.disabled = true;
  zoneErreurEvenement.hidden = true;

  const { data: { session } } = await supabase.auth.getSession();
  try {
    const r = await fetch('/api/inscription', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token ?? ''}` },
      body: JSON.stringify({ evenement_id: evenementId, action })
    });
    const resultat = await r.json();
    if (!r.ok) throw new Error(resultat.erreur ?? 'Erreur inconnue.');
    await chargerEvenements(); // recharge les cartes (et l'annonce Discord est mise à jour)
  } catch (erreur) {
    zoneErreurEvenement.textContent = erreur.message;
    zoneErreurEvenement.hidden = false;
    for (const b of zoneBoutons.querySelectorAll('button')) b.disabled = false;
  }
}

// Même règle que le bot : Épée et bouclier en premier, puis l'ordre de la liste
function nomCombo(arme1, arme2) {
  const ordre = Object.values(CODES_ARMES);
  let a = CODES_ARMES[arme1];
  let b = CODES_ARMES[arme2];
  if (!a || !b || a === b) return null;
  if (b === 'eb' || (a !== 'eb' && ordre.indexOf(a) > ordre.indexOf(b))) [a, b] = [b, a];
  return `v2_${a}_${b}`;
}

function compteARebours(date) {
  const ecart = date.getTime() - Date.now();
  if (ecart <= 0) return 'en cours';
  const minutes = Math.floor(ecart / 60000);
  const jours = Math.floor(minutes / 1440);
  const heures = Math.floor((minutes % 1440) / 60);
  if (jours > 0) return `dans ${jours} j ${heures} h`;
  if (heures > 0) return `dans ${heures} h ${minutes % 60} min`;
  return `dans ${minutes} min`;
}

function majuscule(texte) {
  return texte.charAt(0).toUpperCase() + texte.slice(1);
}

function element(balise, classeCss, texte) {
  const el = document.createElement(balise);
  if (classeCss) el.className = classeCss;
  if (texte !== undefined) el.textContent = texte;
  return el;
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
