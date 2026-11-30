import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

// Adresse du projet et clé publique (Publishable key) de Supabase.
// Cette clé peut être dans le code : ce sont les règles RLS qui protègent les données.
const SUPABASE_URL = 'https://rfngifdockexdhjkoees.supabase.co';
const SUPABASE_KEY = 'sb_publishable_wtA02qcbhrT6s7aC71o0GA_GTFG86My';

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

const vueConnexion = document.getElementById('vue-connexion');
const vueAccueil = document.getElementById('vue-accueil');
const zoneErreur = document.getElementById('erreur');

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
  zoneErreur.hidden = true;

  if (!session) {
    vueConnexion.hidden = false;
    vueAccueil.hidden = true;
    return;
  }

  const { data: profil, error } = await supabase
    .from('profiles')
    .select('pseudo_discord, avatar_url')
    .eq('id', session.user.id)
    .single();

  if (error) {
    afficherErreur('Impossible de charger ton profil : ' + error.message);
    return;
  }

  document.getElementById('pseudo').textContent = profil.pseudo_discord ?? 'Aventurier';
  const avatar = document.getElementById('avatar');
  if (profil.avatar_url) {
    avatar.src = profil.avatar_url;
    avatar.hidden = false;
  }

  vueConnexion.hidden = true;
  vueAccueil.hidden = false;
}

function afficherErreur(message) {
  zoneErreur.textContent = message;
  zoneErreur.hidden = false;
}
