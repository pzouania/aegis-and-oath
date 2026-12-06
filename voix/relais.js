// =========================================================
// Aegis and Oath : programme vocal (relais des shotcallers)
// ---------------------------------------------------------
// - "Aegis QG" écoute le salon QG, uniquement les membres qui ont le rôle Shotcaller
// - leurs voix sont mélangées puis rediffusées par les Speakers
//   dans les salons de groupe (1 à 8) et la Réserve
// - le programme suit la table `relais` de Supabase : /relais demarrer, /relais arreter,
//   arrêt automatique, et signale sa présence (🟢 dans /relais statut)
//
// Lancement : node --env-file=.env relais.js          (normal)
//             node --env-file=.env relais.js --test   (vérifie bots, salons et permissions)
// =========================================================

import { createRequire } from 'node:module';
import { Readable } from 'node:stream';
import { Client, Events, GatewayIntentBits, Options, PermissionFlagsBits } from 'discord.js';
import {
  joinVoiceChannel, createAudioPlayer, createAudioResource, entersState,
  StreamType, EndBehaviorType, NoSubscriberBehavior, VoiceConnectionStatus, generateDependencyReport
} from '@discordjs/voice';

const require = createRequire(import.meta.url);
const MODE_TEST = process.argv.includes('--test');

// ---------- Configuration (.env) ----------
const ENV = process.env;
const SUPABASE_URL = (ENV.SUPABASE_URL ?? '').replace(/\/$/, '');
const SUPABASE_CLE = ENV.SUPABASE_SECRET_KEY ?? '';
const SERVEUR_ID = ENV.DISCORD_SERVEUR_ID ?? '';
const SPEAKERS = [
  ...Array.from({ length: 8 }, (_, i) => ({ nom: `Speaker ${i + 1}`, salon: `Groupe ${i + 1}`, index: i, token: ENV[`TOKEN_SPEAKER_${i + 1}`] })),
  { nom: 'Speaker Réserve', salon: 'Réserve', index: 'reserve', token: ENV.TOKEN_SPEAKER_RESERVE }
].filter((s) => s.token);

const INTERVALLE_SUIVI = 5000;      // lecture de la table relais
const INTERVALLE_PRESENCE = 20000;  // signal "programme en ligne" (le site le considère hors ligne après 90 s)
const TRAME = 960;                  // 20 ms à 48 kHz
const OCTETS_TRAME = TRAME * 2 * 2; // stéréo, 16 bits
const FIN_PAROLE = 10;              // 10 trames muettes (200 ms) = fin de la prise de parole

function journal(...args) {
  console.log(new Date().toLocaleString('fr-FR', { timeZone: 'Europe/Paris' }), '|', ...args);
}

function verifierConfig() {
  const manque = [];
  if (!SUPABASE_URL) manque.push('SUPABASE_URL');
  if (!SUPABASE_CLE) manque.push('SUPABASE_SECRET_KEY');
  if (!SERVEUR_ID) manque.push('DISCORD_SERVEUR_ID');
  if (!ENV.TOKEN_QG) manque.push('TOKEN_QG');
  if (!SPEAKERS.length) manque.push('au moins un TOKEN_SPEAKER_…');
  if (manque.length) {
    console.error(`❌ Il manque dans le fichier .env : ${manque.join(', ')}`);
    process.exit(1);
  }
}

// ---------- Opus (encodage / décodage) ----------
// @discordjs/opus (rapide) si installé, sinon opusscript (plus lent, sans compilation)
function creerOpus() {
  try {
    const { OpusEncoder } = require('@discordjs/opus');
    const e = new OpusEncoder(48000, 2);
    try { e.setBitrate(64000); } catch { /* ancienne version */ }
    return { encoder: (pcm) => e.encode(pcm), decoder: (p) => e.decode(p), liberer() {} };
  } catch {
    const OpusScript = require('opusscript');
    const e = new OpusScript(48000, 2, OpusScript.Application.AUDIO);
    return { encoder: (pcm) => e.encode(pcm, TRAME), decoder: (p) => e.decode(p), liberer: () => e.delete() };
  }
}

// ---------- Supabase ----------
async function supabase(chemin, options = {}) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/${chemin}`, {
    ...options,
    headers: { apikey: SUPABASE_CLE, 'Content-Type': 'application/json', ...(options.headers ?? {}) }
  });
  const texte = await r.text();
  if (!r.ok) throw new Error(`Supabase ${r.status} : ${texte.slice(0, 200)}`);
  return texte ? JSON.parse(texte) : null;
}

async function lireGuilde() {
  const lignes = await supabase(
    `guildes?discord_guild_id=eq.${SERVEUR_ID}&select=id,nom,role_shotcaller_id,salon_qg_id,salon_reserve_id,salons_groupes`
  );
  if (!lignes?.length) throw new Error(`Aucune guilde liée au serveur Discord ${SERVEUR_ID} (vérifie DISCORD_SERVEUR_ID).`);
  return lignes[0];
}

async function lireRelais(guildeId) {
  return (await supabase(`relais?guilde_id=eq.${guildeId}&select=actif,etat,arret_prevu`))?.[0] ?? null;
}

async function ecrireRelais(guildeId, champs) {
  await supabase('relais?on_conflict=guilde_id', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify({ guilde_id: guildeId, ...champs, programme_vu_le: new Date().toISOString() })
  });
}

// ---------- Connexion des bots ----------
function creerClient() {
  return new Client({
    intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildVoiceStates],
    makeCache: Options.cacheWithLimits({
      ...Options.DefaultMakeCacheSettings,
      MessageManager: 0, ReactionManager: 0, PresenceManager: 0, ThreadManager: 0,
      GuildMemberManager: { maxSize: 200, keepOverLimit: (m) => m.id === m.client.user.id }
    })
  });
}

async function connecter(nom, token) {
  const client = creerClient();
  const pret = new Promise((ok) => client.once(Events.ClientReady, ok));
  await client.login(token).catch((e) => { throw new Error(`${nom} : connexion refusée (token invalide ?) ${e.message}`); });
  await pret;
  const serveur = await client.guilds.fetch(SERVEUR_ID).catch(() => null);
  if (!serveur) throw new Error(`${nom} (${client.user.tag}) n'est pas sur le serveur. Invite-le avec son lien.`);
  journal(`✅ ${nom} connecté : ${client.user.tag}`);
  return { nom, client, serveur };
}

// ---------- Mélangeur : voix des shotcallers -> une seule voix ----------
class Melangeur {
  constructor() {
    this.voix = new Map();  // userId -> { file: [pcm], demarre, fini, opus }
    this.sorties = [];
    this.muettes = FIN_PAROLE;
    this.debutRafale = 0;   // diagnostic : moment où la voix repart vers les salons
    this.fileMax = 0;       // diagnostic : plus grande attente (en trames de 20 ms)
    this.encodeur = creerOpus();
    this.minuteur = null;
  }

  ajouterPaquet(userId, paquetOpus) {
    let v = this.voix.get(userId);
    if (!v) { v = { file: [], demarre: false, fini: false, opus: creerOpus() }; this.voix.set(userId, v); }
    v.fini = false;
    try {
      const pcm = v.opus.decoder(paquetOpus);
      if (pcm?.length === OCTETS_TRAME) {
        v.file.push(pcm);
        if (v.file.length > 8) v.file.shift(); // limite le retard à ~160 ms
        this.fileMax = Math.max(this.fileMax, v.file.length);
      }
    } catch { /* paquet abîmé : ignoré */ }
  }

  finParole(userId) {
    const v = this.voix.get(userId);
    if (v) v.fini = true;
  }

  // Une trame toutes les 20 ms
  trame() {
    const actives = [];
    for (const [id, v] of this.voix) {
      if (!v.demarre && (v.file.length >= 2 || (v.fini && v.file.length))) v.demarre = true; // petit tampon contre les saccades
      if (v.demarre && v.file.length) actives.push(v.file.shift());
      else if (v.fini && !v.file.length) { v.opus.liberer(); this.voix.delete(id); }
      else if (v.demarre && !v.file.length) v.demarre = false;
    }
    if (!actives.length) {
      if (++this.muettes === FIN_PAROLE) for (const s of this.sorties) s.finir();
      return;
    }
    if (this.muettes >= FIN_PAROLE) this.debutRafale = performance.now();
    this.muettes = 0;
    let pcm = actives[0];
    if (actives.length > 1) {
      pcm = Buffer.alloc(OCTETS_TRAME);
      for (let o = 0; o < OCTETS_TRAME; o += 2) {
        let somme = 0;
        for (const a of actives) somme += a.readInt16LE(o);
        pcm.writeInt16LE(Math.max(-32768, Math.min(32767, somme)), o);
      }
    }
    const paquet = this.encodeur.encoder(pcm);
    for (const s of this.sorties) s.envoyer(paquet);
  }

  demarrer() {
    // horloge qui rattrape son retard pour rester à 20 ms en moyenne
    let prochain = performance.now();
    const tic = () => {
      this.trame();
      prochain += 20;
      this.minuteur = setTimeout(tic, Math.max(0, prochain - performance.now()));
    };
    this.minuteur = setTimeout(tic, 20);
  }

  arreter() {
    clearTimeout(this.minuteur);
    for (const s of this.sorties) s.finir();
    for (const v of this.voix.values()) v.opus.liberer();
    this.voix.clear();
  }
}

// Une sortie = le lecteur audio d'un Speaker. Un flux par prise de parole,
// pour que le bot n'apparaisse "en train de parler" que quand un shotcaller parle.
class Sortie {
  constructor(lecteur) { this.lecteur = lecteur; this.flux = null; this.attenteMax = 0; }
  envoyer(paquet) {
    if (!this.flux) {
      this.flux = new Readable({ objectMode: true, read() {} });
      this.lecteur.play(createAudioResource(this.flux, { inputType: StreamType.Opus }));
    }
    if (this.flux.readableLength < 10) this.flux.push(paquet);
    this.attenteMax = Math.max(this.attenteMax, this.flux.readableLength);
  }
  finir() {
    if (this.flux) { this.flux.push(null); this.flux = null; }
  }
}

// ---------- Le relais ----------
class Relais {
  constructor(qg, speakers) {
    this.qg = qg;
    this.speakers = speakers;
    this.actif = false;
    this.config = null;
    this.connexions = []; // { nom, connexion, salonId, lecteur? }
    this.melangeur = null;
    this.roles = new Map(); // userId -> { ok, t }
    this.noms = new Map();  // userId -> pseudo (journal)
    this.debutLecture = 0;  // diagnostic : le Speaker 1 se met à jouer
    this.problemes = [];
  }

  cleConfig(g) {
    return JSON.stringify([g.role_shotcaller_id, g.salon_qg_id, g.salon_reserve_id, g.salons_groupes]);
  }

  // salon de diffusion de chaque Speaker
  salonDe(speaker, g) {
    return speaker.index === 'reserve' ? g.salon_reserve_id : (g.salons_groupes ?? [])[speaker.index];
  }

  async rejoindre(bot, salonId, groupe, ecoute) {
    const connexion = joinVoiceChannel({
      channelId: salonId,
      guildId: SERVEUR_ID,
      adapterCreator: bot.serveur.voiceAdapterCreator,
      group: groupe,           // un groupe par bot : plusieurs bots dans le même serveur
      selfDeaf: !ecoute,
      selfMute: ecoute
    });
    connexion.on(VoiceConnectionStatus.Disconnected, async () => {
      try {
        await Promise.race([
          entersState(connexion, VoiceConnectionStatus.Signalling, 5000),
          entersState(connexion, VoiceConnectionStatus.Connecting, 5000)
        ]);
      } catch {
        connexion.destroy(); // le suivi le reconnectera
      }
    });
    connexion.on('error', (e) => journal(`⚠️ ${bot.nom} : ${e.message}`));
    await entersState(connexion, VoiceConnectionStatus.Ready, 20000);
    return connexion;
  }

  async estShotcaller(userId) {
    const memo = this.roles.get(userId);
    if (memo && Date.now() - memo.t < 60000) return memo.ok;
    let ok = false;
    try {
      const membre = await this.qg.serveur.members.fetch(userId);
      ok = !membre.user.bot && membre.roles.cache.has(this.config.role_shotcaller_id);
      this.noms.set(userId, membre.displayName);
    } catch { ok = false; }
    this.roles.set(userId, { ok, t: Date.now() });
    return ok;
  }

  ecouter(connexion) {
    const recepteur = connexion.receiver;
    recepteur.speaking.on('start', async (userId) => {
      if (recepteur.subscriptions.has(userId)) return;
      const t0 = performance.now();
      if (!(await this.estShotcaller(userId))) return;
      if (recepteur.subscriptions.has(userId) || !this.melangeur) return;
      const tRole = performance.now();
      const st = { premier: 0, dernier: 0, n: 0, trouMax: 0 };
      if (this.melangeur) { this.melangeur.fileMax = 0; for (const s of this.melangeur.sorties) s.attenteMax = 0; }
      const flux = recepteur.subscribe(userId, { end: { behavior: EndBehaviorType.AfterSilence, duration: 500 } });
      flux.on('data', (paquet) => {
        const t = performance.now();
        if (!st.premier) st.premier = t; else st.trouMax = Math.max(st.trouMax, t - st.dernier);
        st.dernier = t; st.n++;
        this.melangeur?.ajouterPaquet(userId, paquet);
      });
      const fin = () => {
        this.melangeur?.finParole(userId);
        if (!st.n) return;
        const m = this.melangeur;
        const ms = (x) => (x > 0 ? `${Math.round(x - t0)} ms` : '?');
        const duree = ((st.dernier - st.premier) / 1000).toFixed(1);
        journal(`🗣️ ${this.noms.get(userId) ?? userId} : rôle vérifié ${ms(tRole)} · 1er paquet ${ms(st.premier)} · ` +
          `envoi aux salons ${ms(m?.debutRafale >= t0 ? m.debutRafale : 0)} · Speaker 1 joue ${ms(this.debutLecture >= t0 ? this.debutLecture : 0)} | ` +
          `${st.n} paquets en ${duree} s (${Math.round(st.n / Math.max(0.1, duree))}/s), plus grand trou ${Math.round(st.trouMax)} ms, ` +
          `attente max ${m?.fileMax ?? 0}+${Math.max(0, ...(m?.sorties ?? []).map((s) => s.attenteMax))} trames`);
      };
      flux.once('end', fin);
      flux.on('error', () => this.melangeur?.finParole(userId));
    });
  }

  async demarrer(g) {
    if (!g.salon_qg_id) throw new Error('salon QG non réglé (site > Réglages)');
    this.config = g;
    this.roles.clear();
    this.problemes = [];
    if (!g.role_shotcaller_id) this.problemes.push('rôle Shotcaller non réglé');
    this.melangeur = new Melangeur();

    // Speakers d'abord, pour que la voix parte partout dès que le QG est prêt
    for (const sp of this.speakers) {
      const salonId = this.salonDe(sp, g);
      if (!salonId) continue;
      try {
        const connexion = await this.rejoindre(sp, salonId, `speaker-${sp.index}`, false);
        const lecteur = createAudioPlayer({ behaviors: { noSubscriber: NoSubscriberBehavior.Play, maxMissedFrames: 25 } });
        lecteur.on('error', (e) => journal(`⚠️ ${sp.nom} (lecture) : ${e.message}`));
        if (!this.connexions.some((c) => !c.ecoute)) {
          lecteur.on('stateChange', (avant, apres) => {
            if (apres.status === 'playing' && avant.status !== 'playing') this.debutLecture = performance.now();
          });
        }
        connexion.subscribe(lecteur);
        this.melangeur.sorties.push(new Sortie(lecteur));
        this.connexions.push({ bot: sp, connexion, salonId, groupe: `speaker-${sp.index}`, lecteur });
      } catch (e) {
        this.problemes.push(`${sp.nom} n'a pas pu rejoindre ${sp.salon}`);
        journal(`❌ ${sp.nom} -> ${sp.salon} : ${e.message}`);
      }
    }

    try {
      const connexion = await this.rejoindre(this.qg, g.salon_qg_id, 'qg', true);
      this.ecouter(connexion);
      this.connexions.push({ bot: this.qg, connexion, salonId: g.salon_qg_id, groupe: 'qg', ecoute: true });
    } catch (e) {
      this.arreter();
      throw new Error(`Aegis QG n'a pas pu rejoindre le salon QG (${e.message})`);
    }

    this.melangeur.demarrer();
    this.actif = true;
    const nb = this.connexions.length - 1;
    journal(`🎙️ Relais démarré : QG -> ${nb} salon(s)`);
    return nb;
  }

  // Reconnecte un bot éjecté (déconnexion, salon supprimé...)
  async reparer() {
    for (const c of this.connexions) {
      if (c.connexion.state.status !== VoiceConnectionStatus.Destroyed) continue;
      try {
        c.connexion = await this.rejoindre(c.bot, c.salonId, c.groupe, !!c.ecoute);
        if (c.ecoute) this.ecouter(c.connexion);
        else c.connexion.subscribe(c.lecteur);
        journal(`🔁 ${c.bot.nom} reconnecté`);
      } catch (e) {
        journal(`❌ ${c.bot.nom} : reconnexion impossible (${e.message})`);
      }
    }
  }

  arreter() {
    this.melangeur?.arreter();
    this.melangeur = null;
    for (const c of this.connexions) {
      c.lecteur?.stop(true);
      if (c.connexion.state.status !== VoiceConnectionStatus.Destroyed) c.connexion.destroy();
    }
    if (this.connexions.length) journal('⏹️ Relais arrêté');
    this.connexions = [];
    this.actif = false;
  }

  message() {
    if (!this.actif) return null;
    const nb = this.connexions.filter((c) => !c.ecoute).length;
    return `relais actif vers ${nb} salon(s)` + (this.problemes.length ? ` · ⚠️ ${this.problemes.join(', ')}` : '');
  }
}

// ---------- Mode test : vérifie tout sans démarrer de relais ----------
async function test(qg, speakers) {
  const g = await lireGuilde();
  console.log(`\nGuilde : ${g.nom}`);
  const verifier = async (bot, salonId, libelle, perms) => {
    if (!salonId) return console.log(`   ⚪ ${libelle} : salon non réglé (site > Réglages)`);
    const salon = await bot.serveur.channels.fetch(salonId).catch(() => null);
    if (!salon) return console.log(`   ❌ ${libelle} : salon introuvable ou invisible pour ${bot.nom}`);
    const moi = await bot.serveur.members.fetchMe();
    const manque = perms.filter(([, p]) => !salon.permissionsFor(moi).has(p)).map(([n]) => n);
    console.log(manque.length
      ? `   ❌ ${libelle} (#${salon.name}) : il manque à ${bot.nom} -> ${manque.join(', ')}`
      : `   ✅ ${libelle} (#${salon.name}) : ${bot.nom} OK`);
  };
  const VOIR = ['Voir le salon', PermissionFlagsBits.ViewChannel];
  const CO = ['Se connecter', PermissionFlagsBits.Connect];
  const PARLER = ['Parler', PermissionFlagsBits.Speak];
  console.log(`Rôle Shotcaller : ${g.role_shotcaller_id ? '✅ réglé' : '❌ non réglé'}`);
  await verifier(qg, g.salon_qg_id, 'QG', [VOIR, CO]);
  for (const sp of speakers) {
    const salonId = sp.index === 'reserve' ? g.salon_reserve_id : (g.salons_groupes ?? [])[sp.index];
    await verifier(sp, salonId, sp.salon, [VOIR, CO, PARLER]);
  }
  const r = await lireRelais(g.id);
  console.log(`\nTable relais : ${r ? `actif=${r.actif}, état=${r.etat}` : 'pas encore de ligne (normal)'}`);
  console.log('\n' + generateDependencyReport());
}

// ---------- Programme principal ----------
async function main() {
  verifierConfig();
  journal('Démarrage du programme vocal Aegis and Oath');

  const qg = await connecter('Aegis QG', ENV.TOKEN_QG);
  const speakers = [];
  for (const s of SPEAKERS) {
    try { speakers.push({ ...s, ...(await connecter(s.nom, s.token)) }); }
    catch (e) { journal(`❌ ${e.message}`); }
  }

  if (MODE_TEST) {
    await test(qg, speakers);
    for (const b of [qg, ...speakers]) await b.client.destroy();
    process.exit(0);
  }

  const relais = new Relais(qg, speakers);
  let guilde = await lireGuilde();
  let derniereConfig = relais.cleConfig(guilde);
  let dernierePresence = 0;
  let occupe = false;
  let dernierEchec = 0; // après un échec, nouvel essai au bout d'une minute

  const suivre = async () => {
    if (occupe) return;
    occupe = true;
    try {
      guilde = await lireGuilde();
      const r = await lireRelais(guilde.id);
      const expire = r?.arret_prevu && new Date(r.arret_prevu).getTime() <= Date.now();
      const voulu = !!r?.actif && !expire;
      const config = relais.cleConfig(guilde);

      // réglages modifiés pendant le relais : on redémarre avec les nouveaux salons
      if (relais.actif && config !== derniereConfig) {
        journal('Réglages modifiés : redémarrage du relais');
        relais.arreter();
      }
      derniereConfig = config;

      if (voulu && !relais.actif && Date.now() - dernierEchec > 60000) {
        try {
          await relais.demarrer(guilde);
          await ecrireRelais(guilde.id, { etat: 'en_cours', message: relais.message() });
          dernierEchec = 0;
        } catch (e) {
          dernierEchec = Date.now();
          journal(`❌ ${e.message}`);
          await ecrireRelais(guilde.id, { etat: 'erreur', message: `⚠️ ${e.message}`.slice(0, 300) });
        }
        dernierePresence = Date.now();
      } else if (!voulu && relais.actif) {
        dernierEchec = 0;
        relais.arreter();
        await ecrireRelais(guilde.id, expire
          ? { actif: false, etat: 'arrete', arret_prevu: null, message: null }
          : { etat: 'arrete', message: null });
        dernierePresence = Date.now();
      } else {
        if (relais.actif) await relais.reparer();
        if (Date.now() - dernierePresence >= INTERVALLE_PRESENCE) {
          await ecrireRelais(guilde.id, relais.actif ? { message: relais.message() } : (voulu ? {} : { message: null }));
          dernierePresence = Date.now();
        }
      }
    } catch (e) {
      journal(`⚠️ Suivi : ${e.message}`);
    } finally {
      occupe = false;
    }
  };

  await suivre();
  setInterval(suivre, INTERVALLE_SUIVI);
  journal('🟢 Programme en ligne, en attente de /relais demarrer');

  const quitter = async () => {
    journal('Arrêt du programme…');
    relais.arreter();
    for (const b of [qg, ...speakers]) await b.client.destroy().catch(() => {});
    process.exit(0);
  };
  process.on('SIGINT', quitter);
  process.on('SIGTERM', quitter);
}

main().catch((e) => {
  console.error('❌ Erreur fatale :', e);
  process.exit(1);
});
