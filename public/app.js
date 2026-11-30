import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

// Liste des armes : ajoute ici les nouvelles armes quand le jeu en sort.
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

const vueConnexion = document.getElementById('vue-connexion');
const vueAccueil = document.getElementById('vue-accueil');
const zoneErreur = document.getElementById('erreur');
const formulaire = document.getElementById('form-perso');
const champPseudo = document.getElementById('pseudo-jeu');
const champArme1 = document.getElementById('arme-1');
const champArme2 = document.getElementById('arme-2');
const champCp = document.getElementById('cp');
const btnEnregistrer = document.getElementById('btn-enregistrer');
const zoneSucces = document.getElementById('succes');
const zoneMaj = document.getElementById('maj');

let utilisateurId = null; // identifiant du compte du site
let profilId = null;       // identifiant du profil (lié à Discord)

remplirArmes();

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
    zoneMaj.hidden = true;
    zoneSucces.hidden = true;
    zoneErreur.hidden = true;
    vueConnexion.hidden = false;
    vueAccueil.hidden = true;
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
}

// Récupère le personnage du joueur (s'il existe) et remplit le formulaire
async function chargerPersonnage() {
  const { data, error } = await supabase
    .from('personnages')
    .select('pseudo_jeu, arme_1, arme_2, cp, updated_at')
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
  champCp.value = data.cp;
  afficherMaj(data.updated_at);
}

// Enregistrement du personnage
formulaire.addEventListener('submit', async (event) => {
  event.preventDefault();
  zoneErreur.hidden = true;
  zoneSucces.hidden = true;

  const pseudoJeu = champPseudo.value.trim();
  const arme1 = champArme1.value;
  const arme2 = champArme2.value;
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
  if (champCp.value === '' || !Number.isInteger(cp) || cp < 0 || cp > 100000) {
    return afficherErreur('Le CP doit être un nombre entier entre 0 et 100 000.');
  }

  btnEnregistrer.disabled = true;
  btnEnregistrer.textContent = 'Enregistrement…';

  const { data, error } = await supabase
    .from('personnages')
    .upsert(
      { user_id: profilId, pseudo_jeu: pseudoJeu, arme_1: arme1, arme_2: arme2, cp },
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
});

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

function afficherMaj(date) {
  const texte = new Date(date).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' });
  zoneMaj.textContent = 'Dernière mise à jour : ' + texte;
  zoneMaj.hidden = false;
}

function afficherErreur(message) {
  zoneErreur.textContent = message;
  zoneErreur.hidden = false;
}
