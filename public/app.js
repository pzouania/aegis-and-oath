// © 2026 Pierre Zouania. Tous droits réservés : copie, réutilisation et redistribution interdites sans autorisation (voir LICENSE).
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
const editeurTeamsheet = document.getElementById('editeur-teamsheet');
const FERMETURE_AVANT = 30 * 60000; // inscriptions closes 30 min avant le début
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
let monRole = null;                   // 'chef', 'officier' ou 'membre'

let membresRoster = [];
let nomGuilde = '';
let tri = { colonne: 'classe', sens: 1 }; // par classe, puis par CP

let utilisateurId = null; // identifiant du compte du site
let profilId = null;      // identifiant du profil (lié à Discord)

remplirArmes();

// ---------- Onglets ----------
const ONGLETS = ['perso', 'evenements', 'roster', 'stats', 'reglages'];
const boutonsOnglets = [...document.querySelectorAll('[role="tab"]')];
const ongletsVisibles = () => ONGLETS.filter((n) => !document.getElementById('tab-' + n).hidden);

function ouvrirOnglet(nom, focus = false) {
  // Onglet pas (encore) disponible, ex. Réglages avant de connaître le rôle : on affiche Personnage
  // sans effacer l'adresse, pour l'ouvrir dès que le rôle est chargé
  const demande = nom;
  if (!ongletsVisibles().includes(nom)) nom = 'perso';
  if (nom === 'reglages') chargerReglages();
  if (nom === 'stats') afficherStatistiques();
  for (const bouton of boutonsOnglets) {
    const actif = bouton.dataset.onglet === nom;
    bouton.setAttribute('aria-selected', String(actif));
    bouton.tabIndex = actif ? 0 : -1;
    document.getElementById('onglet-' + bouton.dataset.onglet).hidden = !actif;
    if (actif && focus) bouton.focus();
    // Sur téléphone, la barre d'onglets défile : on garde l'onglet actif visible
    if (actif) bouton.parentElement.scrollLeft = Math.max(0, bouton.offsetLeft - 12);
  }
  if (nom === demande && location.hash !== '#' + nom) history.replaceState(null, '', '#' + nom);
}

for (const bouton of boutonsOnglets) {
  bouton.addEventListener('click', () => ouvrirOnglet(bouton.dataset.onglet));
  // Navigation au clavier : flèches gauche / droite
  bouton.addEventListener('keydown', (event) => {
    const visibles = ongletsVisibles();
    const i = visibles.indexOf(bouton.dataset.onglet);
    if (event.key === 'ArrowRight') ouvrirOnglet(visibles[(i + 1) % visibles.length], true);
    if (event.key === 'ArrowLeft') ouvrirOnglet(visibles[(i + visibles.length - 1) % visibles.length], true);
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
      tri = { colonne, sens: ['pseudo', 'role', 'classe'].includes(colonne) ? 1 : -1 }; // CP, présence, date : du plus grand au plus petit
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
  await chargerProgression();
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
  await chargerProgression();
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

// ---------- Progression du CP ----------

let historiqueCp = [];
let periodeProgression = 30;

for (const bouton of document.querySelectorAll('[data-periode]')) {
  bouton.addEventListener('click', () => {
    periodeProgression = Number(bouton.dataset.periode);
    for (const b of document.querySelectorAll('[data-periode]')) b.setAttribute('aria-pressed', String(b === bouton));
    dessinerProgression();
  });
}

async function chargerProgression() {
  const { data, error } = await supabase
    .from('historique_cp')
    .select('cp, enregistre_le')
    .eq('profil_id', profilId)
    .order('enregistre_le', { ascending: true });
  // Historique pas encore installé ou vide : on n'affiche rien
  if (error || !data.length) {
    document.getElementById('progression').hidden = true;
    return;
  }
  historiqueCp = data.map((h) => ({ cp: h.cp, date: new Date(h.enregistre_le).getTime() }));
  document.getElementById('progression').hidden = false;
  dessinerProgression();
}

function dessinerProgression() {
  const maintenant = Date.now();
  const debut = periodeProgression ? maintenant - periodeProgression * 86400000 : historiqueCp[0].date;

  // Valeur au début de la période = dernière valeur connue avant, puis les changements de la période
  const avant = historiqueCp.filter((h) => h.date <= debut).at(-1);
  const points = [
    ...(avant ? [{ cp: avant.cp, date: debut }] : []),
    ...historiqueCp.filter((h) => h.date > debut)
  ];
  if (!points.length) points.push({ cp: historiqueCp.at(-1).cp, date: debut });
  points.push({ cp: points.at(-1).cp, date: maintenant }); // prolonge jusqu'à aujourd'hui

  const cpDepart = points[0].cp;
  const cpActuel = points.at(-1).cp;
  const ecart = cpActuel - cpDepart;
  const meilleur = Math.max(...points.map((p) => p.cp));

  const stats = document.getElementById('progression-stats');
  stats.replaceChildren();
  for (const [valeur, libelle] of [
    [formaterNombre(cpActuel), 'CP actuel'],
    [(ecart > 0 ? '+' : ecart < 0 ? '−' : '') + formaterNombre(Math.abs(ecart)), periodeProgression ? `Sur ${periodeProgression} jours` : 'Depuis le début'],
    [cpDepart ? `${ecart >= 0 ? '+' : '−'}${String(Math.abs(Math.round((ecart / cpDepart) * 1000) / 10)).replace('.', ',')} %` : '—', 'Évolution'],
    [formaterNombre(meilleur), 'Meilleur CP']
  ]) {
    const stat = element('div', 'stat');
    stat.append(element('span', 'stat-valeur', valeur), element('span', 'stat-label', libelle));
    stats.append(stat);
  }

  document.getElementById('progression-graphique').replaceChildren(graphiqueEscalier(points, 'Combat Power'));
}

// Graphique SVG : en escalier (le CP reste constant entre deux changements) ou en ligne (options.ligne).
// options.pourcent : axe de 0 à 100 %, valeurs affichées en %.
function graphiqueEscalier(points, libelle, options = {}) {
  const unite = options.pourcent ? ' %' : '';
  const L = 640, H = 240, mg = { haut: 16, droite: 16, bas: 32, gauche: 56 };
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', `0 0 ${L} ${H}`);
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', `${libelle} : de ${formaterNombre(points[0].cp)}${unite} à ${formaterNombre(points.at(-1).cp)}${unite}`);

  const x0 = points[0].date, x1 = Math.max(points.at(-1).date, x0 + 1);
  // Axe vertical arrondi à des valeurs « rondes » (50, 100, 250, 500…)
  const bas = Math.min(...points.map((p) => p.cp)), haut = Math.max(...points.map((p) => p.cp));
  const brut = Math.max(options.pourcent ? 25 : 50, (haut - bas) / 4);
  const puissance = 10 ** Math.floor(Math.log10(brut));
  const pas = options.pourcent ? 25 : [1, 2, 2.5, 5, 10].map((f) => f * puissance).find((v) => v >= brut);
  const yMin = options.pourcent ? 0 : Math.max(0, Math.floor(bas / pas) * pas - (bas % pas === 0 ? pas : 0));
  const yMax = options.pourcent ? 100 : Math.ceil(haut / pas) * pas + (haut % pas === 0 ? pas : 0);
  const X = (t) => mg.gauche + ((t - x0) / (x1 - x0)) * (L - mg.gauche - mg.droite);
  const Y = (v) => H - mg.bas - ((v - yMin) / (yMax - yMin)) * (H - mg.haut - mg.bas);

  const ajouter = (balise, attributs, texte) => {
    const el = document.createElementNS(ns, balise);
    for (const [k, v] of Object.entries(attributs)) el.setAttribute(k, v);
    if (texte !== undefined) el.textContent = texte;
    svg.append(el);
    return el;
  };

  // Lignes de repère et valeurs
  for (let v = yMin; v <= yMax; v += pas) {
    ajouter('line', { x1: mg.gauche, x2: L - mg.droite, y1: Y(v), y2: Y(v), class: 'g-grille' });
    ajouter('text', { x: mg.gauche - 8, y: Y(v) + 4, 'text-anchor': 'end', class: 'g-texte' }, formaterNombre(Math.round(v)) + unite);
  }
  // Dates de début et de fin
  const date = (t) => new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
  ajouter('text', { x: mg.gauche, y: H - 10, class: 'g-texte' }, date(x0));
  ajouter('text', { x: L - mg.droite, y: H - 10, 'text-anchor': 'end', class: 'g-texte' }, date(x1));

  // Escalier
  let d = `M ${X(points[0].date)} ${Y(points[0].cp)}`;
  for (let i = 1; i < points.length; i++) {
    d += options.ligne ? ` L ${X(points[i].date)} ${Y(points[i].cp)}` : ` H ${X(points[i].date)} V ${Y(points[i].cp)}`;
  }
  ajouter('path', { d: `${d} V ${H - mg.bas} H ${X(points[0].date)} Z`, class: 'g-aire' });
  ajouter('path', { d, class: 'g-ligne' });

  // Points (sauf le prolongement jusqu'à aujourd'hui), avec infobulle
  (options.ligne ? points : points.slice(0, -1)).forEach((p, i) => {
    if (!options.ligne && i > 0 && p.cp === points[i - 1].cp) return; // un point seulement quand la valeur change
    const c = ajouter('circle', { cx: X(p.date), cy: Y(p.cp), r: 4, class: 'g-point' });
    const titre = document.createElementNS(ns, 'title');
    titre.textContent = `${date(p.date)} : ${formaterNombre(p.cp)}${options.pourcent ? ' %' : ' CP'}`;
    c.append(titre);
  });
  return svg;
}

// ---------- Roster ----------

// Les règles de sécurité ne renvoient que les membres de TA guilde
async function chargerRoster() {
  const { data, error } = await supabase
    .from('membres')
    .select('role, profil_id, joined_at, guildes(nom), profiles(pseudo_discord, personnages(pseudo_jeu, arme_1, arme_2, classe, cp, updated_at))');

  if (error) {
    afficherErreur('Impossible de charger le roster : ' + error.message);
    return;
  }

  if (!data.length) {
    // Pas de guilde : messages d'aide dans les onglets Roster et Événements
    rosterVide.hidden = false;
    rosterContenu.hidden = true;
    document.getElementById('stats-vide').hidden = false;
    document.getElementById('stats-contenu').hidden = true;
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
      profilId: m.profil_id,
      arrivee: m.joined_at ? new Date(m.joined_at).getTime() : 0,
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

  nomGuilde = premier(data[0].guildes)?.nom ?? 'Ma guilde';
  monRole = data.find((m) => m.profil_id === profilId)?.role ?? null;
  await chargerDonneesStats();
  // Colonne Présence : réservée au staff
  document.querySelector('[data-tri="presence"]').closest('th').hidden = !estStaff();
  for (const m of membresRoster) m.presence = estStaff() ? tauxPresence(m, 30).taux : null;
  afficherRoster();
  membreDeGuilde = true;
  document.getElementById('stats-vide').hidden = true;
  if (!document.getElementById('onglet-stats').hidden) afficherStatistiques();
  monRole = data.find((m) => m.profil_id === profilId)?.role ?? null;
  // Boutons réservés : création d'événements (chef, officiers) et réglages (chef)
  document.getElementById('btn-creer-evenement').hidden = !(monRole === 'chef' || monRole === 'officier');
  document.getElementById('tab-reglages').hidden = monRole !== 'chef';
  ouvrirOnglet(location.hash.slice(1));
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

    const tdPresence = cellule(m.presence === null || m.presence === undefined ? '—' : `${m.presence} %`);
    tdPresence.className = 'presence ' + classePresence(m.presence);

    const tdRole = document.createElement('td');
    tdRole.append(badge(NOMS_ROLES[m.role] ?? m.role, 'badge-' + m.role));

    const tdMaj = cellule(
      m.maj ? new Date(m.maj).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) : '—'
    );

    tdPresence.hidden = !estStaff();
    tr.append(tdPseudo, tdClasse, tdArmes, tdCp, tdPresence, tdRole, tdMaj);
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
    case 'presence': resultat = (a.presence ?? -1) - (b.presence ?? -1); break;
    case 'maj': resultat = new Date(a.maj ?? 0) - new Date(b.maj ?? 0); break;
    default: resultat = a.cp - b.cp;
  }
  return resultat * tri.sens || b.cp - a.cp; // à égalité : CP décroissant
}

// ---------- Statistiques ----------

let donneesStats = { evenements: [], historique: [] };
let periodeStats = 30;

for (const bouton of document.querySelectorAll('[data-periode-stats]')) {
  bouton.addEventListener('click', () => {
    periodeStats = Number(bouton.dataset.periodeStats);
    for (const b of document.querySelectorAll('[data-periode-stats]')) b.setAttribute('aria-pressed', String(b === bouton));
    afficherStatistiques();
  });
}

// Événements passés de l'année (avec présences et inscriptions) et historique CP de la guilde
async function chargerDonneesStats() {
  const maintenant = new Date();
  const [ev, hist] = await Promise.all([
    supabase
      .from('evenements')
      .select('id, type, debut, presences_pointees, presences(profil_id, venu), inscriptions(profil_id, statut)')
      .eq('annule', false)
      .lte('debut', maintenant.toISOString())
      .gte('debut', new Date(maintenant.getTime() - 365 * 86400000).toISOString())
      .order('debut', { ascending: true }),
    supabase.from('historique_cp').select('profil_id, cp, enregistre_le').order('enregistre_le', { ascending: true })
  ]);
  // Tables pas encore installées : statistiques vides plutôt qu'une erreur
  donneesStats = {
    evenements: ev.error ? [] : ev.data,
    historique: hist.error ? [] : hist.data.map((h) => ({ profilId: h.profil_id, cp: h.cp, date: new Date(h.enregistre_le).getTime() }))
  };
}

// Présence d'un membre sur N jours : événements pointés depuis son arrivée dans la guilde
function tauxPresence(membre, jours) {
  const debut = Math.max(Date.now() - jours * 86400000, membre.arrivee ?? 0);
  const pointes = donneesStats.evenements.filter((e) => e.presences_pointees && new Date(e.debut).getTime() >= debut);
  let venus = 0;
  let absentsInscrits = 0;
  for (const e of pointes) {
    const venu = (e.presences ?? []).some((p) => p.profil_id === membre.profilId && p.venu);
    if (venu) venus++;
    const inscrit = (e.inscriptions ?? []).find((i) => i.profil_id === membre.profilId);
    if (!venu && inscrit && ['present', 'retard'].includes(inscrit.statut)) absentsInscrits++;
  }
  return { venus, total: pointes.length, absentsInscrits, taux: pointes.length ? Math.round((venus / pointes.length) * 100) : null };
}

function classePresence(taux) {
  if (taux === null || taux === undefined) return '';
  return taux >= 75 ? 'presence-haute' : taux >= 40 ? 'presence-moyenne' : 'presence-basse';
}

let statsGuilde = null; // résultat de la fonction statistiques_guilde (chiffres globaux, courbe, podium)

async function afficherStatistiques() {
  if (!membreDeGuilde) return;
  document.getElementById('stats-contenu').hidden = false;
  document.getElementById('stats-guilde').textContent = nomGuilde;

  const { data, error } = await supabase.rpc('statistiques_guilde', { p_jours: periodeStats });
  statsGuilde = error ? null : data;
  const g = statsGuilde ?? { evenements: 0, pointes: 0, presents_moyens: null, par_type: {}, podium: [], courbe_presence: [] };

  // Taux de présence de chaque événement pointé (calculé par la base, sans exposer les présences de chacun)
  const points = (g.courbe_presence ?? []).map((p) => ({ cp: Number(p.taux), date: new Date(p.date).getTime() }));
  const tauxMoyen = g.taux_moyen ?? null;
  const evolution = tauxMoyen !== null && g.taux_moyen_precedent !== null && g.taux_moyen_precedent !== undefined
    ? tauxMoyen - g.taux_moyen_precedent
    : null;

  // Chiffres clés
  const chiffres = document.getElementById('stats-chiffres');
  chiffres.replaceChildren();
  for (const [valeur, libelle] of [
    [String(g.evenements), 'Événements'],
    [String(g.pointes), 'Présences pointées'],
    [g.presents_moyens === null ? '—' : String(g.presents_moyens), 'Présents en moyenne'],
    [tauxMoyen === null ? '—' : `${tauxMoyen} %`, 'Taux de présence moyen'],
    [evolution === null ? '—' : `${evolution > 0 ? '+' : evolution < 0 ? '−' : ''}${Math.abs(evolution)} pts`, 'Vs période précédente']
  ]) {
    const stat = element('div', 'stat');
    stat.append(element('span', 'stat-valeur', valeur), element('span', 'stat-label', libelle));
    chiffres.append(stat);
  }
  // Couleur du taux moyen (vert / orange / rouge) et de l'évolution
  chiffres.children[3]?.querySelector('.stat-valeur').classList.add(classePresence(tauxMoyen));
  if (evolution) chiffres.children[4]?.querySelector('.stat-valeur').classList.add(evolution > 0 ? 'presence-haute' : 'presence-basse');

  const zoneGraphique = document.getElementById('stats-graphique');
  if (points.length >= 2) {
    zoneGraphique.replaceChildren(graphiqueEscalier(points, 'Taux de présence par événement', { ligne: true, pourcent: true }));
  } else if (points.length === 1) {
    zoneGraphique.replaceChildren(element('p', 'absents', `Un seul événement pointé sur la période : ${points[0].cp} % de présence.`));
  } else {
    zoneGraphique.replaceChildren(element('p', 'absents', 'Aucune présence pointée sur la période.'));
  }

  // Événements par type
  const types = document.getElementById('stats-types');
  types.replaceChildren();
  const parType = Object.keys(ICONES_EVENEMENT).map((t) => [t, g.par_type?.[t] ?? 0]).filter(([, n]) => n);
  const maxType = Math.max(1, ...parType.map(([, n]) => n));
  for (const [type, n] of parType) {
    const ligne = element('div', 'barre-ligne');
    ligne.append(element('span', 'barre-libelle', `${ICONES_EVENEMENT[type]} ${type}`));
    const piste = element('span', 'barre-piste');
    const barre = element('span', 'barre-remplie');
    barre.style.width = `${(n / maxType) * 100}%`;
    piste.append(barre);
    ligne.append(piste, element('span', 'barre-valeur', String(n)));
    types.append(ligne);
  }
  if (!parType.length) types.append(element('p', 'absents', 'Aucun événement sur la période.'));

  // Podium (visible par tous)
  const podium = document.getElementById('stats-podium');
  podium.replaceChildren();
  const medailles = ['🥇', '🥈', '🥉', '4.', '5.'];
  (g.podium ?? []).forEach((l, i) => {
    const li = element('li');
    li.append(element('span', 'podium-rang', medailles[i]), element('strong', '', l.pseudo),
      element('span', 'podium-taux ' + classePresence(l.taux), `${l.taux} % (${l.venus}/${l.total})`));
    podium.append(li);
  });
  if (!podium.children.length) podium.append(element('li', 'absents', 'Aucune présence pointée sur la période.'));

  // Assiduité : tableau complet pour le staff, seulement la sienne pour un membre
  const titreAssiduite = document.getElementById('stats-titre-assiduite');
  const lignes = (estStaff() ? membresRoster : membresRoster.filter((m) => m.profilId === profilId))
    .map((m) => ({ m, ...tauxPresence(m, periodeStats) }))
    .sort((a, b) => (b.taux ?? -1) - (a.taux ?? -1) || b.venus - a.venus || a.m.pseudo.localeCompare(b.m.pseudo, 'fr'));
  titreAssiduite.textContent = estStaff() ? 'Assiduité des membres' : 'Mon assiduité';

  const corps = document.getElementById('stats-assiduite');
  corps.replaceChildren();
  for (const l of lignes) {
    const tr = document.createElement('tr');
    const tdNom = cellule(l.m.pseudo);
    const tdClasse = document.createElement('td');
    tdClasse.append(badge(l.m.classe || 'À définir', 'classe-' + (l.m.classe ? l.m.classe.toLowerCase() : 'aucune')));
    const tdVenu = cellule(l.total ? `${l.venus}/${l.total}` : '—');
    const tdTaux = document.createElement('td');
    if (l.taux === null) {
      tdTaux.textContent = '—';
    } else {
      const jauge = element('span', 'jauge');
      const rempli = element('span', 'jauge-rempli ' + classePresence(l.taux));
      rempli.style.width = `${l.taux}%`;
      jauge.append(rempli);
      tdTaux.append(jauge, element('span', 'jauge-texte ' + classePresence(l.taux), `${l.taux} %`));
    }
    const tdAbsent = cellule(l.total ? String(l.absentsInscrits) : '—');
    if (l.absentsInscrits > 0) tdAbsent.className = 'presence-basse';
    tr.append(tdNom, tdClasse, tdVenu, tdTaux, tdAbsent);
    corps.append(tr);
  }
}

// ---------- Événements ----------

const CHAMPS_EVENEMENT =
  'id, type, titre, description, debut, cp_min, limite_tank, limite_heal, limite_dps, ferme, nb_groupes, noms_groupes, presences_pointees, presences(profil_id, venu), ' +
  'inscriptions(profil_id, statut, role, inscrit_le, profiles(pseudo_discord, personnages(pseudo_jeu, arme_1, arme_2, cp)))';

const estStaff = () => monRole === 'chef' || monRole === 'officier';

// Ajoute les places de la teamsheet (visibles par le staff, et par tous une fois publiée)
async function ajouterTeamsheets(evenements) {
  if (!evenements.length) return;
  const { data, error } = await supabase.rpc('teamsheets', { p_evenements: evenements.map((e) => e.id) });
  if (error) return;
  const places = new Map(data.map((t) => [`${t.evenement_id}:${t.profil_id}`, t]));
  for (const e of evenements) {
    for (const i of e.inscriptions ?? []) {
      const t = places.get(`${e.id}:${i.profil_id}`);
      i.groupe = t?.groupe ?? null;
      i.place = t?.place ?? null;
    }
  }
}

async function chargerEvenements() {
  if (!membreDeGuilde) return;
  evenementsSansGuilde.hidden = true;
  fermerTeamsheet(false);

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
  await ajouterTeamsheets(data);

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
        groupe: i.groupe,
        place: i.place,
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
  const debutMs = new Date(e.debut).getTime();
  const termine = debutMs - FERMETURE_AVANT <= Date.now(); // inscriptions closes 30 min avant
  if (debutMs <= Date.now()) entete.append(badge('Terminé', 'badge-membre'));
  else if (termine) entete.append(badge('🔒 Inscriptions closes', 'badge-membre'));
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
    moi ? textes[moi.statut](moi.role) : termine ? "Tu n'es pas inscrit." : "Tu n'es pas encore inscrit."
  ));
  if (!termine) {
    const fermeture = new Date(debutMs - FERMETURE_AVANT);
    carte.append(element('p', 'evenement-info-discret',
      `Inscriptions ouvertes jusqu'à ${fermeture.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })} (30 min avant).`));
  }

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

  // Teamsheet : visible par tous si elle existe, modifiable par le chef et les officiers
  const places = inscrits.filter((i) => i.groupe);
  if (places.length) {
    const blocTs = element('details', 'inscrits');
    blocTs.append(element('summary', '', `🧩 Voir la teamsheet (${places.length} joueurs placés)`));
    blocTs.append(vueTeamsheet(places, e.nb_groupes ?? 4, e.noms_groupes ?? []));
    carte.append(blocTs);
  }
  // Présences (une fois l'événement commencé)
  const commence = debutMs <= Date.now();
  if (commence && e.presences_pointees) {
    // Les membres ne reçoivent que leur propre présence ; le staff reçoit toute la guilde
    const presences = e.presences ?? [];
    const venus = presences.filter((p) => p.venu).length;
    const ma = presences.find((p) => p.profil_id === profilId);
    const monStatut = ma ? (ma.venu ? '✅ tu étais présent' : '❌ tu étais absent') : 'tu n\'étais pas pointé';
    carte.append(element('p', 'evenement-presences', estStaff()
      ? `📋 Présences pointées : ${venus} joueur${venus > 1 ? 's' : ''} présent${venus > 1 ? 's' : ''} · ${monStatut}`
      : `📋 Présences pointées · ${monStatut}`));
  }

  if (monRole === 'chef' || monRole === 'officier') {
    const actionsOfficier = element('div', 'actions-officier');
    const boutonTs = element('button', 'btn-petit', '🧩 Préparer la teamsheet');
    boutonTs.type = 'button';
    boutonTs.addEventListener('click', () => ouvrirTeamsheet(e, inscrits));
    actionsOfficier.append(boutonTs);
    if (commence) {
      const boutonPresences = element('button', 'btn-petit', e.presences_pointees ? '📋 Modifier les présences' : '📋 Pointer les présences');
      boutonPresences.type = 'button';
      boutonPresences.addEventListener('click', () => ouvrirPresences(e, inscrits));
      actionsOfficier.append(boutonPresences);
    }
    carte.append(actionsOfficier);
  }

  return carte;
}

// Affichage en lecture seule des groupes
function vueTeamsheet(places, nbGroupes, noms) {
  const grille = element('div', 'ts-grille ts-lecture');
  for (let g = 1; g <= nbGroupes; g++) {
    const membres = places.filter((i) => i.groupe === g).sort((a, b) => a.place - b.place);
    if (!membres.length) continue;
    const bloc = element('div', 'ts-groupe');
    bloc.append(element('h4', 'ts-groupe-titre', `${nomDeGroupe(noms, g)} (${membres.length}/6)`));
    for (const j of membres) bloc.append(puceJoueur(j));
    grille.append(bloc);
  }
  return grille;
}

// Contenu visuel d'un joueur : icône du rôle, combo d'armes, pseudo, CP
function puceJoueur(j) {
  const puce = element('span', `ts-puce role-${(j.role ?? 'aucun').toLowerCase()}`);
  puce.append(element('span', 'ts-role', ICONES_CLASSES[j.role] ?? '❔'));
  const nomIcone = nomCombo(j.arme1, j.arme2);
  if (nomIcone) {
    const img = document.createElement('img');
    img.src = `emojis/${nomIcone}.png`;
    img.alt = `${j.arme1} + ${j.arme2}`;
    img.width = 24;
    img.height = 24;
    puce.append(img);
  }
  puce.append(element('span', 'ts-nom', j.nom));
  if (j.statut === 'retard') puce.append(element('span', '', '⏰'));
  if (j.statut === 'banc') puce.append(element('span', '', '🪑'));
  puce.append(element('span', 'ts-cp', formaterNombre(j.cp)));
  return puce;
}

// ---------- Éditeur de teamsheet ----------

let ts = null; // { evenement, joueurs, nbGroupes, noms, mentionner, placements: Map(profilId -> {groupe, place}), selection }

function nomDeGroupe(noms, g) {
  return (noms?.[g - 1] ?? '').trim() || `Groupe ${g}`;
}

function ouvrirTeamsheet(e, inscrits) {
  const joueurs = inscrits.filter((i) => ['present', 'retard', 'banc'].includes(i.statut));
  ts = {
    evenement: e,
    joueurs,
    nbGroupes: e.nb_groupes ?? 4,
    noms: [...(e.noms_groupes ?? [])],
    mentionner: true,
    placements: new Map(),
    selection: null
  };
  for (const j of joueurs) if (j.groupe) ts.placements.set(j.profilId, { groupe: j.groupe, place: j.place });

  zoneCalendrier.hidden = true;
  titreJour.hidden = true;
  evenementsVide.hidden = true;
  listeEvenements.hidden = true;
  document.querySelector('.evenements-entete').hidden = true;
  editeurTeamsheet.hidden = false;
  dessinerTeamsheet();
  editeurTeamsheet.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function fermerTeamsheet(recharger = true) {
  if (editeurTeamsheet.hidden) return;
  ts = null;
  pr = null;
  editeurTeamsheet.hidden = true;
  editeurTeamsheet.replaceChildren();
  listeEvenements.hidden = false;
  document.querySelector('.evenements-entete').hidden = false;
  if (recharger) chargerEvenements();
}

// ---------- Appels au Worker (avec le jeton de connexion) ----------

async function appelApi(chemin, methode = 'GET', corps) {
  const { data: { session } } = await supabase.auth.getSession();
  const r = await fetch(chemin, {
    method: methode,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token ?? ''}` },
    body: corps ? JSON.stringify(corps) : undefined
  });
  const resultat = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(resultat.erreur ?? 'Erreur inconnue.');
  return resultat;
}

// Remplit une liste déroulante avec les salons, regroupés par catégorie
function remplirSalons(select, salons, valeur, optionVide, type = 'texte') {
  salons = salons.filter((c) => (c.type ?? 'texte') === type);
  select.replaceChildren();
  if (optionVide) select.append(new Option(optionVide, ''));
  const parCategorie = new Map();
  for (const c of salons) {
    if (!parCategorie.has(c.categorie)) parCategorie.set(c.categorie, []);
    parCategorie.get(c.categorie).push(c);
  }
  for (const [categorie, liste] of parCategorie) {
    const groupe = document.createElement('optgroup');
    groupe.label = categorie || 'Sans catégorie';
    for (const c of liste) groupe.append(new Option(`${type === 'vocal' ? '🔊' : '#'} ${c.nom}`, c.id));
    select.append(groupe);
  }
  select.value = valeur ?? '';
}

// ---------- Réglages (chef) ----------

const formReglages = document.getElementById('form-reglages');
const messageReglages = document.getElementById('reglages-message');

async function chargerReglages() {
  if (monRole !== 'chef') return;
  messageReglages.hidden = true;
  try {
    const r = await appelApi('/api/salons');
    remplirSalons(document.getElementById('reglage-salon-evenements'), r.salons, r.salon_evenements_id, 'Aucun (à choisir à chaque fois)');
    remplirSalons(document.getElementById('reglage-salon-teamsheet'), r.salons, r.salon_teamsheet_id, "Sous l'annonce de l'événement");

    const selRole = document.getElementById('reglage-role-shotcaller');
    selRole.replaceChildren(new Option('Aucun', ''));
    for (const role of r.roles ?? []) selRole.append(new Option(`@${role.nom}`, role.id));
    selRole.value = r.role_shotcaller_id ?? '';
    remplirSalons(document.getElementById('reglage-salon-qg'), r.salons, r.salon_qg_id, 'Aucun', 'vocal');
    remplirSalons(document.getElementById('reglage-salon-reserve'), r.salons, r.salon_reserve_id, 'Aucun', 'vocal');

    const zoneGroupes = document.getElementById('reglage-salons-groupes');
    zoneGroupes.replaceChildren();
    for (let g = 1; g <= 8; g++) {
      const bloc = element('div');
      const label = element('label', '', `Groupe ${g}`);
      label.htmlFor = `reglage-groupe-${g}`;
      const select = document.createElement('select');
      select.id = `reglage-groupe-${g}`;
      remplirSalons(select, r.salons, r.salons_groupes?.[g - 1] ?? '', 'Aucun', 'vocal');
      bloc.append(label, select);
      zoneGroupes.append(bloc);
    }
  } catch (erreur) {
    afficherErreur('Impossible de charger les salons : ' + erreur.message);
  }
  chargerBots();
}

// Kit des bots : présence de chaque bot sur le serveur et lien d'invitation
async function chargerBots() {
  const liste = document.getElementById('liste-bots');
  liste.replaceChildren(element('li', 'aide', 'Vérification des bots…'));
  try {
    const { bots } = await appelApi('/api/bots');
    const presents = bots.filter((b) => b.present).length;
    document.getElementById('titre-bots').textContent = `🤖 Bots · ${presents}/${bots.length}`;
    liste.replaceChildren(...bots.map((b) => {
      const li = element('li', 'bot-ligne' + (b.present ? ' present' : ''));
      const texte = element('span', 'bot-nom');
      texte.append(`${b.emoji} `, element('strong', '', b.nom), element('span', 'bot-role', ` · ${b.role}`));
      li.append(texte);
      if (b.present) li.append(element('span', 'bot-etat', '✅ Sur le serveur'));
      else if (b.inconnu) li.append(element('span', 'bot-etat', '⚠️ Vérification impossible'));
      else if (b.url) {
        const lien = element('a', 'btn-petit btn-inviter', 'Inviter');
        lien.href = b.url;
        lien.target = '_blank';
        lien.rel = 'noopener';
        li.append(lien);
      } else li.append(element('span', 'bot-etat', '⚪ ID non configuré'));
      return li;
    }));
  } catch (erreur) {
    liste.replaceChildren(element('li', 'erreur-evenement', 'Impossible de vérifier les bots : ' + erreur.message));
  }
}
document.getElementById('btn-bots').addEventListener('click', chargerBots);

formReglages.addEventListener('submit', async (event) => {
  event.preventDefault();
  const bouton = document.getElementById('btn-reglages');
  bouton.disabled = true;
  try {
    await appelApi('/api/reglages', 'POST', {
      salon_evenements_id: document.getElementById('reglage-salon-evenements').value,
      salon_teamsheet_id: document.getElementById('reglage-salon-teamsheet').value,
      role_shotcaller_id: document.getElementById('reglage-role-shotcaller').value,
      salon_qg_id: document.getElementById('reglage-salon-qg').value,
      salon_reserve_id: document.getElementById('reglage-salon-reserve').value,
      salons_groupes: Array.from({ length: 8 }, (_, k) => document.getElementById(`reglage-groupe-${k + 1}`)?.value ?? '')
    });
    messageReglages.textContent = '✅ Réglages enregistrés.';
    messageReglages.className = 'succes';
  } catch (erreur) {
    messageReglages.textContent = '❌ ' + erreur.message;
    messageReglages.className = 'erreur-evenement';
  }
  messageReglages.hidden = false;
  bouton.disabled = false;
});

// ---------- Création d'un événement (chef, officiers) ----------

document.getElementById('btn-creer-evenement').addEventListener('click', ouvrirCreation);

async function ouvrirCreation() {
  zoneCalendrier.hidden = true;
  titreJour.hidden = true;
  evenementsVide.hidden = true;
  listeEvenements.hidden = true;
  document.querySelector('.evenements-entete').hidden = true;
  editeurTeamsheet.hidden = false;

  const form = element('form', 'formulaire creation');
  form.noValidate = true;
  const entete = element('div', 'ts-entete');
  const retour = element('button', 'btn-petit', '← Retour');
  retour.type = 'button';
  retour.addEventListener('click', () => fermerTeamsheet());
  entete.append(retour, element('h3', 'evenement-titre', '➕ Nouvel événement'));
  form.append(entete);

  const champ = (libelle, id, type = 'text', attributs = {}) => {
    const label = element('label', '', libelle);
    label.htmlFor = id;
    const input = document.createElement(type === 'textarea' ? 'textarea' : type === 'select' ? 'select' : 'input');
    if (type !== 'textarea' && type !== 'select') input.type = type;
    input.id = id;
    Object.assign(input, attributs);
    return [label, input];
  };

  const [lType, selType] = champ('Type', 'ev-type', 'select');
  for (const t of ['Siège', 'Guerre de guilde', 'Boss', 'Donjon', 'Autre']) selType.append(new Option(`${ICONES_EVENEMENT[t]} ${t}`, t));
  const [lTitre, inTitre] = champ('Titre', 'ev-titre', 'text', { maxLength: 80, placeholder: 'Siège de Stonegard', required: true });

  const ligneDate = element('div', 'ligne');
  const jour = jourSelectionne && jourSelectionne >= cleJour(new Date()) ? jourSelectionne : cleJour(new Date());
  const [lDate, inDate] = champ('Date', 'ev-date', 'date', { value: jour, min: cleJour(new Date()), required: true });
  const [lHeure, inHeure] = champ('Heure (heure de Paris)', 'ev-heure', 'time', { value: '21:00', required: true });
  const blocDate = element('div'); blocDate.append(lDate, inDate);
  const blocHeure = element('div'); blocHeure.append(lHeure, inHeure);
  ligneDate.append(blocDate, blocHeure);

  const [lSalon, selSalon] = champ('Salon Discord de l\'annonce', 'ev-salon', 'select');
  selSalon.append(new Option('Chargement des salons…', ''));
  const [lDesc, inDesc] = champ('Description (facultatif)', 'ev-description', 'textarea', { maxLength: 500, rows: 3, placeholder: 'Rendez-vous en vocal à 20h45' });
  const [lCp, inCp] = champ('CP minimum conseillé (facultatif)', 'ev-cp', 'number', { min: 0, max: 100000, step: 1, inputMode: 'numeric' });

  const ligneLimites = element('div', 'ligne-3');
  const limites = {};
  for (const [cle, libelle] of [['tanks', '🛡️ Tanks max'], ['heals', '💚 Heals max'], ['dps', '⚔️ DPS max']]) {
    const [l, input] = champ(libelle, 'ev-' + cle, 'number', { min: 0, max: 100, step: 1, inputMode: 'numeric', placeholder: 'Illimité' });
    limites[cle] = input;
    const bloc = element('div'); bloc.append(l, input);
    ligneLimites.append(bloc);
  }

  // Relais vocal automatique : coché par défaut pour les sièges et guerres de guilde
  const ligneRelais = element('label', 'ligne-coche');
  const cocheRelais = document.createElement('input');
  cocheRelais.type = 'checkbox';
  cocheRelais.id = 'ev-relais';
  ligneRelais.append(cocheRelais, element('span', '', '🎙️ Relais vocal automatique (15 min avant, arrêt 2 h après le début)'));
  let relaisTouche = false;
  const relaisParDefaut = () => { if (!relaisTouche) cocheRelais.checked = ['Siège', 'Guerre de guilde'].includes(selType.value); };
  relaisParDefaut();
  selType.addEventListener('change', relaisParDefaut);
  cocheRelais.addEventListener('change', () => { relaisTouche = true; });

  const bouton = element('button', 'btn btn-or', '📣 Créer et annoncer sur Discord');
  bouton.type = 'submit';
  const message = element('p', 'erreur-evenement');
  message.hidden = true;
  message.setAttribute('role', 'alert');

  form.append(lType, selType, lTitre, inTitre, ligneDate, lSalon, selSalon, lDesc, inDesc, lCp, inCp,
    element('p', 'aide', 'Limites par rôle (facultatif) : au-delà, les joueurs passent sur le bench.'), ligneLimites, ligneRelais, bouton, message);
  editeurTeamsheet.replaceChildren(form);
  inTitre.focus();

  try {
    const { salons, salon_evenements_id } = await appelApi('/api/salons');
    remplirSalons(selSalon, salons, salon_evenements_id, 'Choisir un salon…');
  } catch (erreur) {
    message.textContent = 'Impossible de charger les salons : ' + erreur.message;
    message.hidden = false;
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    message.hidden = true;
    if (inTitre.value.trim().length < 2) { message.textContent = 'Indique un titre (2 caractères minimum).'; message.hidden = false; return; }
    if (!selSalon.value) { message.textContent = "Choisis le salon Discord de l'annonce."; message.hidden = false; return; }
    if (!inDate.value || !inHeure.value) { message.textContent = 'Indique la date et l\'heure.'; message.hidden = false; return; }

    bouton.disabled = true;
    bouton.textContent = 'Création…';
    try {
      const resultat = await appelApi('/api/evenements', 'POST', {
        type: selType.value,
        titre: inTitre.value,
        date: inDate.value,
        heure: inHeure.value,
        description: inDesc.value,
        cp_min: inCp.value,
        tanks: limites.tanks.value,
        heals: limites.heals.value,
        dps: limites.dps.value,
        relais_auto: cocheRelais.checked,
        salon_id: selSalon.value
      });
      // Affiche le jour de l'événement créé dans le calendrier
      const debut = new Date(resultat.debut);
      modeEvenements = 'calendrier';
      for (const b of boutonsMode) b.setAttribute('aria-pressed', String(b.dataset.mode === 'calendrier'));
      moisAffiche = debutDuMois(debut);
      jourSelectionne = cleJour(debut);
      fermerTeamsheet();
    } catch (erreur) {
      message.textContent = erreur.message;
      message.hidden = false;
      bouton.disabled = false;
      bouton.textContent = '📣 Créer et annoncer sur Discord';
    }
  });
}

// ---------- Pointage des présences ----------

let pr = null; // { evenement, lignes: [{ joueur, venu, origine }], publier }

function ouvrirPresences(e, inscrits) {
  const dejaPointe = new Map((e.presences ?? []).map((p) => [p.profil_id, p.venu]));
  const lignes = inscrits.map((j) => ({
    joueur: j,
    // Par défaut : présents et retards cochés ; sinon le pointage déjà enregistré
    venu: dejaPointe.has(j.profilId) ? dejaPointe.get(j.profilId) : ['present', 'retard'].includes(j.statut),
    origine: 'inscrit'
  }));
  // Joueurs pointés lors d'un précédent pointage sans être inscrits
  for (const [id, venu] of dejaPointe) {
    if (lignes.some((l) => l.joueur.profilId === id)) continue;
    const m = membresRoster.find((x) => x.profilId === id);
    if (m) lignes.push({ joueur: joueurDepuisRoster(m), venu, origine: 'ajoute' });
  }
  pr = { evenement: e, lignes, publier: true };

  zoneCalendrier.hidden = true;
  titreJour.hidden = true;
  evenementsVide.hidden = true;
  listeEvenements.hidden = true;
  document.querySelector('.evenements-entete').hidden = true;
  editeurTeamsheet.hidden = false;
  dessinerPresences();
  editeurTeamsheet.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function joueurDepuisRoster(m) {
  return { profilId: m.profilId, nom: m.pseudo, role: m.classe, arme1: m.arme1, arme2: m.arme2, cp: m.cp, statut: null };
}

function dessinerPresences(message) {
  const e = pr.evenement;
  const racine = document.createDocumentFragment();

  const entete = element('div', 'ts-entete');
  const retour = element('button', 'btn-petit', '← Retour');
  retour.type = 'button';
  retour.addEventListener('click', () => fermerTeamsheet());
  entete.append(retour, element('h3', 'evenement-titre', `📋 Présences — ${e.titre}`));
  racine.append(entete);

  // Bilan en direct
  const venus = pr.lignes.filter((l) => l.venu).length;
  const inscritsActifs = pr.lignes.filter((l) => ['present', 'retard'].includes(l.joueur.statut));
  const inscritsVenus = inscritsActifs.filter((l) => l.venu).length;
  const bilan = element('div', 'stats');
  for (const [valeur, libelle] of [
    [venus, 'Présents'],
    [`${inscritsVenus}/${inscritsActifs.length}`, 'Inscrits venus'],
    [pr.lignes.filter((l) => l.venu && !['present', 'retard'].includes(l.joueur.statut)).length, 'Sans inscription'],
    [inscritsActifs.length - inscritsVenus, 'Inscrits absents']
  ]) {
    const stat = element('div', 'stat');
    stat.append(element('span', 'stat-valeur', String(valeur)), element('span', 'stat-label', libelle));
    bilan.append(stat);
  }
  racine.append(bilan);

  const zoneMessage = element('p', 'ts-message', message ?? '');
  zoneMessage.setAttribute('role', 'status');
  zoneMessage.hidden = !message;
  racine.append(zoneMessage);

  // Listes à cocher
  const sections = [
    ['⚔️ Inscrits (présents et retards)', (l) => ['present', 'retard'].includes(l.joueur.statut)],
    ['🪑 Bench', (l) => l.joueur.statut === 'banc'],
    ['❓ Peut-être et absents', (l) => ['peut_etre', 'absent'].includes(l.joueur.statut)],
    ['➕ Ajoutés (non inscrits)', (l) => l.origine === 'ajoute']
  ];
  for (const [titre, filtre] of sections) {
    const lignes = pr.lignes.filter(filtre);
    if (!lignes.length) continue;
    const bloc = element('div', 'pointage');
    bloc.append(element('h4', 'groupe-titre', `${titre} (${lignes.filter((l) => l.venu).length}/${lignes.length})`));
    for (const l of lignes) {
      const label = element('label', 'pointage-ligne' + (l.venu ? ' venu' : ''));
      const coche = document.createElement('input');
      coche.type = 'checkbox';
      coche.checked = l.venu;
      coche.addEventListener('change', () => { l.venu = coche.checked; dessinerPresences(); });
      label.append(coche, puceJoueur(l.joueur));
      bloc.append(label);
    }
    racine.append(bloc);
  }

  // Ajouter un membre venu sans s'être inscrit
  const dejaListes = new Set(pr.lignes.map((l) => l.joueur.profilId));
  const autres = membresRoster.filter((m) => m.profilId && !dejaListes.has(m.profilId)).sort((a, b) => a.pseudo.localeCompare(b.pseudo, 'fr'));
  if (autres.length) {
    const ajout = element('div', 'pointage-ajout');
    const libelle = element('label', '', 'Ajouter un membre venu sans s\'inscrire');
    libelle.htmlFor = 'pointage-membre';
    const select = document.createElement('select');
    select.id = 'pointage-membre';
    select.append(new Option('Choisir un membre…', ''));
    for (const m of autres) select.append(new Option(`${m.pseudo} (${m.classe || '?'} · ${formaterNombre(m.cp)} CP)`, m.profilId));
    const bouton = boutonOutil('➕ Ajouter', () => {
      const m = membresRoster.find((x) => x.profilId === select.value);
      if (!m) return;
      pr.lignes.push({ joueur: joueurDepuisRoster(m), venu: true, origine: 'ajoute' });
      dessinerPresences();
    });
    ajout.append(libelle, select, bouton);
    racine.append(ajout);
  }

  // Actions
  const outils = element('div', 'ts-outils');
  outils.append(
    boutonOutil('Tout cocher', () => { pr.lignes.forEach((l) => { l.venu = true; }); dessinerPresences(); }),
    boutonOutil('Tout décocher', () => { pr.lignes.forEach((l) => { l.venu = false; }); dessinerPresences(); })
  );
  const enregistrer = boutonOutil('💾 Enregistrer les présences', sauverPresences);
  enregistrer.classList.add('ts-principal');
  const caseBilan = element('label', 'ts-mention');
  const coche = document.createElement('input');
  coche.type = 'checkbox';
  coche.checked = pr.publier;
  coche.addEventListener('change', () => { pr.publier = coche.checked; });
  caseBilan.append(coche, document.createTextNode(' Publier le bilan sur Discord'));
  outils.append(enregistrer, caseBilan);
  racine.append(outils);

  editeurTeamsheet.replaceChildren(racine);
}

async function sauverPresences() {
  for (const b of editeurTeamsheet.querySelectorAll('.ts-outils button')) b.disabled = true;
  const { data: { session } } = await supabase.auth.getSession();
  let message;
  try {
    const r = await fetch('/api/presences', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token ?? ''}` },
      body: JSON.stringify({
        evenement_id: pr.evenement.id,
        presences: pr.lignes.map((l) => ({ profil_id: l.joueur.profilId, venu: l.venu })),
        publier: pr.publier
      })
    });
    const resultat = await r.json();
    if (!r.ok) throw new Error(resultat.erreur ?? 'Erreur inconnue.');
    pr.evenement.presences_pointees = true;
    pr.evenement.presences = pr.lignes.map((l) => ({ profil_id: l.joueur.profilId, venu: l.venu }));
    message = resultat.avertissement ?? (pr.publier ? '✅ Présences enregistrées et bilan publié sur Discord.' : '✅ Présences enregistrées.');
  } catch (erreur) {
    message = '❌ ' + erreur.message;
  }
  dessinerPresences(message);
}

function dessinerTeamsheet(message) {
  const e = ts.evenement;
  const racine = document.createDocumentFragment();

  // En-tête
  const entete = element('div', 'ts-entete');
  const retour = element('button', 'btn-petit', '← Retour');
  retour.type = 'button';
  retour.addEventListener('click', () => fermerTeamsheet());
  entete.append(retour, element('h3', 'evenement-titre', `🧩 Teamsheet — ${e.titre}`));
  racine.append(entete);

  // Barre d'outils
  const outils = element('div', 'ts-outils');
  const nb = element('div', 'ts-nb');
  const moins = element('button', 'btn-petit', '−');
  moins.type = 'button';
  moins.setAttribute('aria-label', 'Retirer un groupe');
  moins.disabled = ts.nbGroupes <= 1;
  moins.addEventListener('click', () => changerNbGroupes(-1));
  const plus = element('button', 'btn-petit', '+');
  plus.type = 'button';
  plus.setAttribute('aria-label', 'Ajouter un groupe');
  plus.disabled = ts.nbGroupes >= 20;
  plus.addEventListener('click', () => changerNbGroupes(1));
  nb.append(moins, element('span', 'ts-nb-texte', `${ts.nbGroupes} groupe${ts.nbGroupes > 1 ? 's' : ''}`), plus);

  const auto = boutonOutil('⚡ Répartition auto', repartitionAuto);
  const vider = boutonOutil('🧹 Vider', () => { ts.placements.clear(); ts.selection = null; dessinerTeamsheet(); });
  const enregistrer = boutonOutil('💾 Enregistrer', () => sauverTeamsheet(false));
  const publier = boutonOutil('📣 Enregistrer et publier sur Discord', () => sauverTeamsheet(true));
  publier.classList.add('ts-principal');
  const vocaux = boutonOutil('🔊 Envoyer chacun dans son vocal', () => deplacerDansVocaux(0));

  const caseMention = element('label', 'ts-mention');
  const coche = document.createElement('input');
  coche.type = 'checkbox';
  coche.checked = ts.mentionner;
  coche.addEventListener('change', () => { ts.mentionner = coche.checked; });
  caseMention.append(coche, document.createTextNode(' Mentionner les joueurs sur Discord'));

  outils.append(nb, auto, vider, enregistrer, publier, caseMention, vocaux);
  racine.append(outils);

  const zoneMessage = element('p', 'ts-message', message ?? '');
  zoneMessage.setAttribute('role', 'status');
  zoneMessage.hidden = !message;
  racine.append(zoneMessage);

  racine.append(element('p', 'aide',
    'Glisse un joueur dans un emplacement, ou clique sur un joueur puis sur un emplacement. 6 joueurs maximum par groupe.'));

  // Joueurs disponibles
  const disponibles = ts.joueurs.filter((j) => !ts.placements.has(j.profilId));
  const reserve = element('div', 'ts-reserve');
  reserve.append(element('h4', 'groupe-titre', `Joueurs disponibles (${disponibles.length})`));
  activerDepot(reserve, () => {
    if (ts.selection) { ts.placements.delete(ts.selection); ts.selection = null; dessinerTeamsheet(); }
  });
  for (const role of ['Tank', 'Heal', 'DPS']) {
    const groupe = disponibles.filter((j) => j.role === role).sort((a, b) => b.cp - a.cp);
    if (!groupe.length) continue;
    const ligne = element('div', 'ts-ligne-reserve');
    ligne.append(element('span', 'ts-ligne-titre', `${ICONES_CLASSES[role]} ${role} (${groupe.length})`));
    for (const j of groupe) ligne.append(boutonJoueur(j));
    reserve.append(ligne);
  }
  const sansRole = disponibles.filter((j) => !['Tank', 'Heal', 'DPS'].includes(j.role));
  if (sansRole.length) {
    const ligne = element('div', 'ts-ligne-reserve');
    ligne.append(element('span', 'ts-ligne-titre', `❔ Sans rôle (${sansRole.length})`));
    for (const j of sansRole) ligne.append(boutonJoueur(j));
    reserve.append(ligne);
  }
  if (!disponibles.length) reserve.append(element('p', 'absents', 'Tous les joueurs sont placés.'));
  racine.append(reserve);

  // Groupes
  const grille = element('div', 'ts-grille');
  for (let g = 1; g <= ts.nbGroupes; g++) {
    const membres = ts.joueurs.filter((j) => ts.placements.get(j.profilId)?.groupe === g);
    const bloc = element('div', 'ts-groupe');
    const compo = ['Tank', 'Heal', 'DPS'].map((r) => `${ICONES_CLASSES[r]} ${membres.filter((j) => j.role === r).length}`).join('  ');
    // Nom du groupe, modifiable
    const titre = element('div', 'ts-groupe-entete');
    const champNom = document.createElement('input');
    champNom.type = 'text';
    champNom.className = 'ts-nom-groupe';
    champNom.maxLength = 30;
    champNom.placeholder = `Groupe ${g}`;
    champNom.value = ts.noms[g - 1] ?? '';
    champNom.setAttribute('aria-label', `Nom du groupe ${g}`);
    champNom.addEventListener('input', () => { ts.noms[g - 1] = champNom.value; });
    titre.append(champNom, element('span', 'ts-compte', `${membres.length}/6`));
    bloc.append(titre);
    bloc.append(element('p', 'ts-compo', compo));

    for (let place = 1; place <= 6; place++) {
      const occupant = ts.joueurs.find((j) => {
        const p = ts.placements.get(j.profilId);
        return p?.groupe === g && p?.place === place;
      });
      const rangee = element('div', 'ts-rangee');
      const emplacement = element('button', 'ts-emplacement');
      emplacement.type = 'button';
      if (occupant) {
        emplacement.append(puceJoueur(occupant));
        emplacement.setAttribute('aria-label', `Groupe ${g}, place ${place} : ${occupant.nom}`);
        emplacement.draggable = true;
        emplacement.addEventListener('dragstart', (ev) => ev.dataTransfer.setData('text/plain', occupant.profilId));
        if (ts.selection === occupant.profilId) emplacement.classList.add('selectionne');
      } else {
        emplacement.append(element('span', 'ts-vide', `Place ${place}`));
        emplacement.setAttribute('aria-label', `Groupe ${g}, place ${place} : vide`);
      }
      emplacement.addEventListener('click', () => {
        if (ts.selection && ts.selection !== occupant?.profilId) {
          placerJoueur(ts.selection, g, place);
        } else if (occupant) {
          ts.selection = ts.selection === occupant.profilId ? null : occupant.profilId;
          dessinerTeamsheet();
        }
      });
      activerDepot(emplacement, (profilId) => placerJoueur(profilId, g, place));
      rangee.append(emplacement);

      if (occupant) {
        const retirer = element('button', 'ts-retirer', '✕');
        retirer.type = 'button';
        retirer.setAttribute('aria-label', `Retirer ${occupant.nom} du groupe ${g}`);
        retirer.addEventListener('click', () => { ts.placements.delete(occupant.profilId); dessinerTeamsheet(); });
        rangee.append(retirer);
      }
      bloc.append(rangee);
    }
    grille.append(bloc);
  }
  racine.append(grille);

  editeurTeamsheet.replaceChildren(racine);
}

function boutonJoueur(j) {
  const bouton = element('button', 'ts-joueur');
  bouton.type = 'button';
  bouton.draggable = true;
  bouton.append(puceJoueur(j));
  bouton.setAttribute('aria-pressed', String(ts.selection === j.profilId));
  bouton.addEventListener('click', () => {
    ts.selection = ts.selection === j.profilId ? null : j.profilId;
    dessinerTeamsheet();
  });
  bouton.addEventListener('dragstart', (ev) => ev.dataTransfer.setData('text/plain', j.profilId));
  return bouton;
}

function boutonOutil(texte, action) {
  const bouton = element('button', 'btn-petit', texte);
  bouton.type = 'button';
  bouton.addEventListener('click', action);
  return bouton;
}

// Zone qui accepte un joueur glissé
function activerDepot(zone, surDepot) {
  zone.addEventListener('dragover', (ev) => { ev.preventDefault(); zone.classList.add('survol'); });
  zone.addEventListener('dragleave', () => zone.classList.remove('survol'));
  zone.addEventListener('drop', (ev) => {
    ev.preventDefault();
    ev.stopPropagation();
    zone.classList.remove('survol');
    const profilId = ev.dataTransfer.getData('text/plain');
    if (!profilId) return;
    if (zone.classList.contains('ts-reserve')) {
      ts.placements.delete(profilId);
      ts.selection = null;
      dessinerTeamsheet();
    } else {
      surDepot(profilId);
    }
  });
}

// Place un joueur ; si l'emplacement est pris, les deux joueurs échangent leur place
function placerJoueur(profilId, groupe, place) {
  const origine = ts.placements.get(profilId);
  const occupant = [...ts.placements].find(([, p]) => p.groupe === groupe && p.place === place)?.[0];
  if (occupant && occupant !== profilId) {
    if (origine) ts.placements.set(occupant, origine);
    else ts.placements.delete(occupant);
  }
  ts.placements.set(profilId, { groupe, place });
  ts.selection = null;
  dessinerTeamsheet();
}

function changerNbGroupes(delta) {
  ts.nbGroupes = Math.min(20, Math.max(1, ts.nbGroupes + delta));
  for (const [id, p] of ts.placements) if (p.groupe > ts.nbGroupes) ts.placements.delete(id);
  dessinerTeamsheet();
}

// Répartition auto : 1 tank et 1 heal par groupe en priorité, puis les DPS ; le bench reste en réserve
function repartitionAuto() {
  const aPlacer = ts.joueurs.filter((j) => j.statut !== 'banc');
  ts.nbGroupes = Math.min(20, Math.max(ts.nbGroupes, Math.ceil(aPlacer.length / 6)));
  ts.placements.clear();
  ts.selection = null;

  const tailles = Array(ts.nbGroupes).fill(0);
  const ajouter = (j, g) => { tailles[g]++; ts.placements.set(j.profilId, { groupe: g + 1, place: tailles[g] }); };
  const parCp = (role) => aPlacer.filter((j) => j.role === role).sort((a, b) => b.cp - a.cp);

  let tour = 0;
  for (const role of ['Tank', 'Heal']) {
    for (const j of parCp(role)) {
      // Prochain groupe qui a encore de la place, en tournant
      for (let essai = 0; essai < ts.nbGroupes; essai++) {
        const g = (tour + essai) % ts.nbGroupes;
        if (tailles[g] < 6) { ajouter(j, g); tour = g + 1; break; }
      }
    }
    tour = 0;
  }
  const autres = aPlacer.filter((j) => j.role !== 'Tank' && j.role !== 'Heal').sort((a, b) => b.cp - a.cp);
  for (const j of autres) {
    // Le groupe le moins rempli
    let meilleur = -1;
    for (let g = 0; g < ts.nbGroupes; g++) if (tailles[g] < 6 && (meilleur < 0 || tailles[g] < tailles[meilleur])) meilleur = g;
    if (meilleur >= 0) ajouter(j, meilleur);
  }
  dessinerTeamsheet('⚡ Répartition proposée. Ajuste si besoin, puis enregistre.');
}

// Déplace les joueurs dans le vocal de leur groupe (Réserve pour les autres), par lots
async function deplacerDansVocaux(depart) {
  for (const b of editeurTeamsheet.querySelectorAll('.ts-outils button')) b.disabled = true;
  let message;
  try {
    const r = await appelApi('/api/deplacer', 'POST', { evenement_id: ts.evenement.id, depart });
    message = r.texte;
    if (r.suivant < r.total) {
      dessinerTeamsheet(message);
      const suite = boutonOutil(`➡️ Continuer (${r.total - r.suivant} restants)`, () => deplacerDansVocaux(r.suivant));
      editeurTeamsheet.querySelector('.ts-message').after(suite);
      return;
    }
  } catch (erreur) {
    message = '❌ ' + erreur.message + ' (enregistre d\'abord la teamsheet si tu viens de la modifier)';
  }
  dessinerTeamsheet(message);
}

async function sauverTeamsheet(publier) {
  const boutons = editeurTeamsheet.querySelectorAll('.ts-outils button');
  for (const b of boutons) b.disabled = true;

  const placements = [...ts.placements].map(([profil_id, p]) => ({ profil_id, groupe: p.groupe, place: p.place }));
  const { data: { session } } = await supabase.auth.getSession();
  let message;
  try {
    const r = await fetch('/api/teamsheet', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token ?? ''}` },
      body: JSON.stringify({
        evenement_id: ts.evenement.id,
        nb_groupes: ts.nbGroupes,
        noms_groupes: Array.from({ length: ts.nbGroupes }, (_, k) => ts.noms[k] ?? ''),
        placements,
        publier,
        mentionner: publier && ts.mentionner
      })
    });
    const resultat = await r.json();
    if (!r.ok) throw new Error(resultat.erreur ?? 'Erreur inconnue.');
    ts.evenement.nb_groupes = ts.nbGroupes;
    ts.evenement.noms_groupes = [...ts.noms];
    message = resultat.avertissement ?? (publier ? '✅ Teamsheet enregistrée et publiée sur Discord.' : '✅ Teamsheet enregistrée.');
  } catch (erreur) {
    message = '❌ ' + erreur.message;
  }
  dessinerTeamsheet(message);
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
