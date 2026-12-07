// =========================================================
// Aegis and Oath : programme vocal (relais des shotcallers) — v2.5 multiserveur
// ---------------------------------------------------------
// - "Aegis QG" écoute le salon QG, uniquement les membres qui ont le rôle Shotcaller
// - leurs voix sont mélangées puis rediffusées par les Speakers
//   dans les salons de groupe (1 à 8) et la Réserve
// - les mêmes bots servent PLUSIEURS serveurs Discord en même temps : un relais
//   indépendant par guilde (Discord autorise un salon vocal par bot ET par serveur)
// - le programme suit la table `relais` de Supabase : /relais demarrer, /relais arreter,
//   démarrage et arrêt automatiques, et signale sa présence (🟢 dans /relais statut)
//
// Lancement : node --env-file=.env relais.js          (normal)
//             node --env-file=.env relais.js --test   (vérifie bots, salons et permissions)
// =========================================================

import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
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
// Facultatif : liste d'ID de serveurs autorisés, séparés par des virgules. Vide = tous les serveurs
// où la guilde a réglé un salon QG ET où les bots vocaux sont invités.
const FILTRE_SERVEURS = (ENV.DISCORD_SERVEUR_ID ?? '').split(',').map((s) => s.trim()).filter(Boolean);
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

// Guildes qui ont réglé un salon QG (filtrées par DISCORD_SERVEUR_ID si renseigné)
async function lireGuildes() {
  const lignes = await supabase(
    'guildes?salon_qg_id=not.is.null&select=id,nom,discord_guild_id,role_shotcaller_id,salon_qg_id,salon_reserve_id,salons_groupes'
  );
  return (lignes ?? []).filter((g) => g.discord_guild_id && (!FILTRE_SERVEURS.length || FILTRE_SERVEURS.includes(g.discord_guild_id)));
}

async function lireTousRelais(ids) {
  if (!ids.length) return [];
  return (await supabase(`relais?guilde_id=in.(${ids.join(',')})&select=guilde_id,actif,etat,arret_prevu`)) ?? [];
}

async function ecrireRelais(guildeId, champs) {
  await supabase('relais?on_conflict=guilde_id', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify({ guilde_id: guildeId, ...champs, programme_vu_le: new Date().toISOString() })
  });
}

// Une seule requête pour signaler la présence du programme à toutes les guildes suivies
async function signalerPresence(ids) {
  if (!ids.length) return;
  const maintenant = new Date().toISOString();
  await supabase('relais?on_conflict=guilde_id', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify(ids.map((id) => ({ guilde_id: id, programme_vu_le: maintenant })))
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
  journal(`✅ ${nom} connecté : ${client.user.tag} (${client.guilds.cache.size} serveur(s))`);
  return { nom, client };
}

// Le serveur Discord vu par un bot (null s'il n'y est pas invité)
function serveurDe(bot, serveurId) {
  return bot.client.guilds.cache.get(serveurId) ?? null;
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

// ---------- Le relais d'une guilde ----------
class Relais {
  constructor(guilde, qg, speakers) {
    this.guildeId = guilde.id;
    this.nom = guilde.nom;
    this.serveurId = guilde.discord_guild_id;
    this.qg = qg;
    this.speakers = speakers;
    this.actif = false;
    this.config = null;
    this.connexions = []; // { bot, connexion, salonId, groupe, lecteur?, ecoute? }
    this.melangeur = null;
    this.roles = new Map(); // userId -> { ok, t }
    this.noms = new Map();  // userId -> pseudo (journal)
    this.debutLecture = 0;  // diagnostic : le premier Speaker se met à jouer
    this.problemes = [];
    // état du suivi
    this.derniereConfig = null;
    this.dernierEchec = 0;
    this.dernierMessage = undefined;
    this.occupe = false;
  }

  log(texte) { journal(`[${this.nom}] ${texte}`); }

  cleConfig(g) {
    return JSON.stringify([g.role_shotcaller_id, g.salon_qg_id, g.salon_reserve_id, g.salons_groupes]);
  }

  // salon de diffusion de chaque Speaker
  salonDe(speaker, g) {
    return speaker.index === 'reserve' ? g.salon_reserve_id : (g.salons_groupes ?? [])[speaker.index];
  }

  async rejoindre(bot, salonId, groupe, ecoute) {
    const serveur = serveurDe(bot, this.serveurId);
    if (!serveur) throw new Error(`${bot.nom} n'est pas invité sur ce serveur`);
    const connexion = joinVoiceChannel({
      channelId: salonId,
      guildId: this.serveurId,
      adapterCreator: serveur.voiceAdapterCreator,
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
    connexion.on('error', (e) => this.log(`⚠️ ${bot.nom} : ${e.message}`));
    await entersState(connexion, VoiceConnectionStatus.Ready, 20000);
    return connexion;
  }

  async estShotcaller(userId) {
    const memo = this.roles.get(userId);
    if (memo && Date.now() - memo.t < 60000) return memo.ok;
    let ok = false;
    try {
      const membre = await serveurDe(this.qg, this.serveurId).members.fetch(userId);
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
      this.melangeur.fileMax = 0;
      for (const s of this.melangeur.sorties) s.attenteMax = 0;
      const flux = recepteur.subscribe(userId, { end: { behavior: EndBehaviorType.AfterSilence, duration: 500 } });
      flux.on('data', (paquet) => {
        const t = performance.now();
        if (!st.premier) st.premier = t; else st.trouMax = Math.max(st.trouMax, t - st.dernier);
        st.dernier = t; st.n++;
        this.melangeur?.ajouterPaquet(userId, paquet);
      });
      flux.once('end', () => {
        this.melangeur?.finParole(userId);
        if (!st.n) return;
        const m = this.melangeur;
        const ms = (x) => (x > 0 ? `${Math.round(x - t0)} ms` : '?');
        const duree = ((st.dernier - st.premier) / 1000).toFixed(1);
        this.log(`🗣️ ${this.noms.get(userId) ?? userId} : rôle vérifié ${ms(tRole)} · 1er paquet ${ms(st.premier)} · ` +
          `envoi aux salons ${ms(m?.debutRafale >= t0 ? m.debutRafale : 0)} · 1er Speaker joue ${ms(this.debutLecture >= t0 ? this.debutLecture : 0)} | ` +
          `${st.n} paquets en ${duree} s (${Math.round(st.n / Math.max(0.1, duree))}/s), plus grand trou ${Math.round(st.trouMax)} ms, ` +
          `attente max ${m?.fileMax ?? 0}+${Math.max(0, ...(m?.sorties ?? []).map((s) => s.attenteMax))} trames`);
      });
      flux.on('error', () => this.melangeur?.finParole(userId));
    });
  }

  async demarrer(g) {
    if (!g.salon_qg_id) throw new Error('salon QG non réglé (site > Réglages)');
    if (!serveurDe(this.qg, this.serveurId)) throw new Error("Aegis QG n'est pas invité sur ce serveur");
    this.config = g;
    this.roles.clear();
    this.problemes = [];
    if (!g.role_shotcaller_id) this.problemes.push('rôle Shotcaller non réglé');
    this.melangeur = new Melangeur();

    // Speakers d'abord (en parallèle), pour que la voix parte partout dès que le QG est prêt
    const aRejoindre = this.speakers.filter((sp) => this.salonDe(sp, g));
    const premierSpeaker = aRejoindre[0];
    const resultats = await Promise.allSettled(aRejoindre.map(async (sp) => {
      const salonId = this.salonDe(sp, g);
      const connexion = await this.rejoindre(sp, salonId, `speaker-${sp.index}`, false);
      const lecteur = createAudioPlayer({ behaviors: { noSubscriber: NoSubscriberBehavior.Play, maxMissedFrames: 25 } });
      lecteur.on('error', (e) => this.log(`⚠️ ${sp.nom} (lecture) : ${e.message}`));
      if (sp === premierSpeaker) {
        lecteur.on('stateChange', (avant, apres) => {
          if (apres.status === 'playing' && avant.status !== 'playing') this.debutLecture = performance.now();
        });
      }
      connexion.subscribe(lecteur);
      return { bot: sp, connexion, salonId, groupe: `speaker-${sp.index}`, lecteur };
    }));
    resultats.forEach((r, i) => {
      const sp = aRejoindre[i];
      if (r.status === 'fulfilled') {
        this.connexions.push(r.value);
        this.melangeur.sorties.push(new Sortie(r.value.lecteur));
      } else {
        this.problemes.push(`${sp.nom} n'a pas pu rejoindre ${sp.salon}`);
        this.log(`❌ ${sp.nom} -> ${sp.salon} : ${r.reason?.message ?? r.reason}`);
      }
    });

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
    this.log(`🎙️ Relais démarré : QG -> ${nb} salon(s)`);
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
        this.log(`🔁 ${c.bot.nom} reconnecté`);
      } catch (e) {
        this.log(`❌ ${c.bot.nom} : reconnexion impossible (${e.message})`);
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
    if (this.connexions.length) this.log('⏹️ Relais arrêté');
    this.connexions = [];
    this.actif = false;
  }

  message() {
    if (!this.actif) return null;
    const nb = this.connexions.filter((c) => !c.ecoute).length;
    return `relais actif vers ${nb} salon(s)` + (this.problemes.length ? ` · ⚠️ ${this.problemes.join(', ')}` : '');
  }

  // Une étape du suivi pour cette guilde (appelée toutes les 5 s)
  async suivre(g, r) {
    const expire = r?.arret_prevu && new Date(r.arret_prevu).getTime() <= Date.now();
    const voulu = !!r?.actif && !expire;
    const config = this.cleConfig(g);

    // réglages modifiés pendant le relais : on redémarre avec les nouveaux salons
    if (this.actif && this.derniereConfig !== null && config !== this.derniereConfig) {
      this.log('Réglages modifiés : redémarrage du relais');
      this.arreter();
    }
    this.derniereConfig = config;

    if (voulu && !this.actif && Date.now() - this.dernierEchec > 60000) {
      try {
        await this.demarrer(g);
        this.dernierMessage = this.message();
        await ecrireRelais(this.guildeId, { etat: 'en_cours', message: this.dernierMessage });
        this.dernierEchec = 0;
      } catch (e) {
        this.dernierEchec = Date.now();
        this.log(`❌ ${e.message}`);
        this.dernierMessage = `⚠️ ${e.message}`.slice(0, 300);
        await ecrireRelais(this.guildeId, { etat: 'erreur', message: this.dernierMessage });
      }
    } else if (!voulu && this.actif) {
      this.dernierEchec = 0;
      this.arreter();
      this.dernierMessage = null;
      await ecrireRelais(this.guildeId, expire
        ? { actif: false, etat: 'arrete', arret_prevu: null, message: null }
        : { etat: 'arrete', message: null });
    } else {
      if (this.actif) await this.reparer();
      // message affiché dans /relais statut : écrit seulement quand il change
      const voulueMessage = this.actif ? this.message() : (voulu ? this.dernierMessage : null);
      if (voulueMessage !== this.dernierMessage) {
        this.dernierMessage = voulueMessage;
        await ecrireRelais(this.guildeId, { message: voulueMessage });
      }
    }
  }
}

// ---------- Mode test : vérifie tout sans démarrer de relais ----------
async function test(qg, speakers) {
  const guildes = await lireGuildes();
  if (!guildes.length) console.log('\n⚠️ Aucune guilde n\'a réglé de salon QG (site > Réglages)' + (FILTRE_SERVEURS.length ? ' parmi DISCORD_SERVEUR_ID' : ''));
  const VOIR = ['Voir le salon', PermissionFlagsBits.ViewChannel];
  const CO = ['Se connecter', PermissionFlagsBits.Connect];
  const PARLER = ['Parler', PermissionFlagsBits.Speak];
  const verifier = async (bot, serveurId, salonId, libelle, perms) => {
    const serveur = serveurDe(bot, serveurId);
    if (!serveur) return console.log(`   ❌ ${libelle} : ${bot.nom} n'est pas invité sur ce serveur`);
    if (!salonId) return console.log(`   ⚪ ${libelle} : salon non réglé (site > Réglages)`);
    const salon = await serveur.channels.fetch(salonId).catch(() => null);
    if (!salon) return console.log(`   ❌ ${libelle} : salon introuvable ou invisible pour ${bot.nom}`);
    const moi = await serveur.members.fetchMe();
    const manque = perms.filter(([, p]) => !salon.permissionsFor(moi).has(p)).map(([n]) => n);
    console.log(manque.length
      ? `   ❌ ${libelle} (#${salon.name}) : il manque à ${bot.nom} -> ${manque.join(', ')}`
      : `   ✅ ${libelle} (#${salon.name}) : ${bot.nom} OK`);
  };
  const tous = await lireTousRelais(guildes.map((g) => g.id));
  for (const g of guildes) {
    console.log(`\n🏰 Guilde : ${g.nom} (serveur ${g.discord_guild_id})`);
    console.log(`Rôle Shotcaller : ${g.role_shotcaller_id ? '✅ réglé' : '❌ non réglé'}`);
    await verifier(qg, g.discord_guild_id, g.salon_qg_id, 'QG', [VOIR, CO]);
    for (const sp of speakers) {
      const salonId = sp.index === 'reserve' ? g.salon_reserve_id : (g.salons_groupes ?? [])[sp.index];
      await verifier(sp, g.discord_guild_id, salonId, sp.salon, [VOIR, CO, PARLER]);
    }
    const r = tous.find((x) => x.guilde_id === g.id);
    console.log(`Table relais : ${r ? `actif=${r.actif}, état=${r.etat}` : 'pas encore de ligne (normal)'}`);
  }
  console.log('\n' + generateDependencyReport());
}

// ---------- Programme principal ----------
async function main() {
  verifierConfig();
  journal('Démarrage du programme vocal Aegis and Oath (v2.5 multiserveur)');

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

  const relais = new Map(); // guildeId -> Relais
  const absents = new Set(); // guildes dont le serveur n'a pas Aegis QG (message déjà écrit)
  let dernierePresence = 0;
  let lecture = false;

  const suivre = async () => {
    if (lecture) return;
    lecture = true;
    try {
      const guildes = await lireGuildes();
      const lignes = new Map((await lireTousRelais(guildes.map((g) => g.id))).map((r) => [r.guilde_id, r]));
      const suivies = new Set();

      for (const g of guildes) {
        suivies.add(g.id);
        // Aegis QG pas invité sur ce serveur : on l'indique dans /relais statut
        if (!serveurDe(qg, g.discord_guild_id)) {
          const rel = relais.get(g.id);
          if (rel) { rel.arreter(); relais.delete(g.id); }
          if (!absents.has(g.id)) {
            absents.add(g.id);
            journal(`⚪ [${g.nom}] Aegis QG n'est pas invité sur ce serveur : guilde ignorée`);
            await ecrireRelais(g.id, { message: "⚠️ les bots vocaux (Aegis QG, Speakers) ne sont pas invités sur ce serveur" }).catch(() => {});
          }
          continue;
        }
        if (absents.delete(g.id)) await ecrireRelais(g.id, { message: null }).catch(() => {});

        let rel = relais.get(g.id);
        if (!rel) {
          rel = new Relais(g, qg, speakers);
          relais.set(g.id, rel);
          journal(`🏰 Guilde suivie : ${g.nom} (serveur ${g.discord_guild_id})`);
        }
        rel.nom = g.nom;
        // chaque guilde avance de son côté : un démarrage lent ne bloque pas les autres
        if (!rel.occupe) {
          rel.occupe = true;
          rel.suivre(g, lignes.get(g.id))
            .catch((e) => rel.log(`⚠️ Suivi : ${e.message}`))
            .finally(() => { rel.occupe = false; });
        }
      }

      // guilde qui a retiré son salon QG ou n'est plus autorisée : on arrête son relais
      for (const [id, rel] of relais) {
        if (!suivies.has(id)) { rel.arreter(); relais.delete(id); journal(`🏰 Guilde plus suivie : ${rel.nom}`); }
      }

      // Pour la mise à jour automatique : pas de redémarrage pendant un relais
      const actifs = [...relais.values()].filter((r) => r.actif).length;
      try { writeFileSync(join(tmpdir(), 'aegis-voix-etat.json'), JSON.stringify({ actifs, guildes: relais.size, t: Date.now() })); } catch { /* sans importance */ }

      if (Date.now() - dernierePresence >= INTERVALLE_PRESENCE) {
        await signalerPresence([...relais.keys(), ...absents]);
        dernierePresence = Date.now();
      }
    } catch (e) {
      journal(`⚠️ Suivi : ${e.message}`);
    } finally {
      lecture = false;
    }
  };

  await suivre();
  setInterval(suivre, INTERVALLE_SUIVI);
  journal(`🟢 Programme en ligne : ${relais.size} guilde(s) suivie(s), en attente de /relais demarrer`);

  const quitter = async () => {
    journal('Arrêt du programme…');
    for (const rel of relais.values()) rel.arreter();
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
