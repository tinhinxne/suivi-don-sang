require('dotenv').config();
const { ethers } = require('ethers');
const contrat = require('./blockchain/contract.json'); // adresse + ABI générés par le déploiement

// Même ordre que dans le contrat
const GROUPES = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
const STATUTS = ['Enregistré', 'En analyse', 'Validé', 'Rejeté', 'Stocké', 'Réservé', 'Distribué'];
const STATUTS_DB = ['enregistre', 'en_analyse', 'valide', 'rejete', 'stocke', 'reserve', 'distribue'];
const groupeIndex = (g) => GROUPES.indexOf(g);

// Copie JS de estCompatible() du contrat
const antigenes = (g) => ({ a: g.startsWith('A'), b: g.includes('B'), rh: g.endsWith('+') });
function estCompatible(donneur, receveur) {
  const d = antigenes(donneur), r = antigenes(receveur);
  return !((d.a && !r.a) || (d.b && !r.b) || (d.rh && !r.rh));
}

const adresse = process.env.CONTRACT_ADDRESS || contrat.address;
const enabled = () => Boolean(adresse && process.env.BLOCKCHAIN_PRIVATE_KEY);



// Sans blockchain configurée, le système refuse de démarrer :
// il ne doit jamais enregistrer des dons hors du registre.
if (!enabled() || !process.env.BLOCKCHAIN_RPC_URL) {
  throw new Error(
    'Blockchain non configurée : vérifiez CONTRACT_ADDRESS, BLOCKCHAIN_PRIVATE_KEY et BLOCKCHAIN_RPC_URL dans le .env');
}



let contract;
function getContract() {
  if (!contract) {
    const provider = new ethers.JsonRpcProvider(process.env.BLOCKCHAIN_RPC_URL);
    const signer = new ethers.NonceManager(new ethers.Wallet(process.env.BLOCKCHAIN_PRIVATE_KEY, provider));
    contract = new ethers.Contract(adresse, contrat.abi, signer);
  }
  return contract;
}

// Identifiants pseudonymisés : aucune donnée personnelle sur la chaîne
const donneurId   = (id) => ethers.id(`donneur-${id}`);
const medecinId   = (id) => ethers.id(`medecin-${id}`);
const demandeRef  = (id) => ethers.id(`demande-${id}`);
const motifHash   = (txt) => ethers.id(txt);
const hashAnalyse = (obj) => ethers.id(JSON.stringify(obj));

// Envoie une transaction.
// Renvoie { hash, chainId } ou null si la blockchain n'est pas configurée.
// chainId n'est rempli que pour enregistrerDon (numéro donné par le contrat).
async function send(fn, ...args) {
  if (!enabled()) return null;
  const c = getContract();
  const receipt = await (await c[fn](...args)).wait();
  let chainId = null;
  if (fn === 'enregistrerDon') {
    for (const log of receipt.logs) {
      try {
        const p = c.interface.parseLog(log);
        if (p?.name === 'DonEnregistre') chainId = Number(p.args.donId);
      } catch { /* log d'un autre contrat */ }
    }
    if (chainId === null) throw new Error('Événement DonEnregistre introuvable');
  }
  return { hash: receipt.hash, chainId };
}

// État + historique d'une poche, lus sur la blockchain (écran « Traçabilité »)
async function historique(chainId) {
  if (!enabled()) return { actif: false };
  const c = getContract();

  let don, etapes;
  try {
    don = await c.getDon(chainId);
    etapes = await c.getHistorique(chainId);
  } catch (e) {
    // Don inexistant sur la chaîne : ce n'est pas une panne
    if (/Don introuvable/.test(e.reason || e.shortMessage || e.message)) {
      return { actif: true, etat: null, etapes: [], corrections: [] };
    }
    throw e; // vraie panne (nœud éteint...) : on laisse remonter
  }
  // Les événements donnent le hash de transaction et le bloc de chaque étape.
  // Ils sont dans le même ordre que l'historique du contrat.
  const logs = [
    ...(await c.queryFilter(c.filters.DonEnregistre(chainId))),
    ...(await c.queryFilter(c.filters.StatutChange(chainId))),
  ].sort((a, b) => a.blockNumber - b.blockNumber || a.index - b.index);




  // Corrections de groupe : événement GroupeCorrige (pas dans l'historique du contrat)
  const corrections = (await c.queryFilter(c.filters.GroupeCorrige(chainId))).map((l) => ({
    statut: 'groupe_corrige',
    ancien: GROUPES[Number(l.args.ancien)],
    nouveau: GROUPES[Number(l.args.nouveau)],
    motif: l.args.motif,
    acteur: l.args.par,
    date: Number(l.args.date),
    hash: l.transactionHash,
    bloc: l.blockNumber,
  }));

  return {
    actif: true,
    etat: {
      statut: STATUTS_DB[Number(don.statut)],
      groupe: GROUPES[Number(don.groupe)],
      donneur: don.donneurId,
    },
    corrections,
    etapes: etapes.map((e, i) => ({
      statut: STATUTS_DB[Number(e.statut)],
      acteur: e.par,
      date: Number(e.date),
      hash: logs[i] ? logs[i].transactionHash : null,
      bloc: logs[i] ? logs[i].blockNumber : null,
    })),
  };
}


// Cette adresse a-t-elle le rôle d'agent dans le contrat ?
async function estAgent(adresse) {
  if (!enabled()) return false;
  const c = getContract();
  return c.hasRole(await c.AGENT_ROLE(), adresse);
}


module.exports = {
  enabled,estAgent, send, historique, estCompatible, groupeIndex,
  donneurId, medecinId, demandeRef, motifHash, hashAnalyse,
  GROUPES, STATUTS, STATUTS_DB,
};