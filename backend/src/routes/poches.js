const router = require('express').Router();
const { body } = require('express-validator');
const db = require('../db');
const bc = require('../blockchain');
const validate = require('../middleware/validate');
const { authenticate, requireRole } = require('../middleware/auth');

router.use(authenticate);

// Stock par groupe : accessible aussi au médecin (page « Poches disponibles »)
router.get('/stock', async (_req, res) => {
  const [rows] = await db.query(
    `SELECT groupe_sanguin, COUNT(*) AS nb_poches FROM poches
     WHERE statut = 'stocke' GROUP BY groupe_sanguin`);
  res.json(rows);
});

router.use(requireRole('administrateur', 'agent_centre'));

router.get('/', async (req, res) => {
  const { statut, groupe } = req.query;
  const where = [], params = [];
    if (statut) { where.push('p.statut IN (?)'); params.push(String(statut).split(',')); }
  if (groupe) { where.push('p.groupe_sanguin = ?'); params.push(groupe); }
  const [rows] = await db.query(
    `SELECT p.*, d.date_collecte, d.lieu, CONCAT(dn.prenom,' ',dn.nom) AS donneur, dn.id AS donneur_id
     FROM poches p JOIN dons d ON d.id_don = p.don_id JOIN donneurs dn ON dn.id = d.donneur_id
     ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY p.id_poche DESC`, params);
  res.json(rows);
});

// Traçabilité : poche + don + analyses + distribution (base de données)
router.get('/:id', async (req, res) => {
  const [p] = await db.query('SELECT * FROM poches WHERE id_poche = ?', [req.params.id]);
  if (!p[0]) return res.status(404).json({ error: 'Poche introuvable' });
  const [don] = await db.query('SELECT * FROM dons WHERE id_don = ?', [p[0].don_id]);
  const [analyses] = await db.query('SELECT * FROM analyses WHERE poche_id = ? ORDER BY date_analyse', [req.params.id]);
  const [dist] = p[0].distribution_id
    ? await db.query('SELECT * FROM distributions WHERE id = ?', [p[0].distribution_id]) : [[]];
  res.json({ ...p[0], don: don[0], analyses, distribution: dist[0] || null });
});


// Noms et remarques connus en base, pour un historique lisible
async function infosEtapes(poche) {
  const [[collecte]] = await db.query(
    `SELECT u.nom FROM dons d JOIN utilisateurs u ON u.id = d.agent_id
     WHERE d.id_don = ?`, [poche.don_id]);
  const [[analyse]] = await db.query(
    `SELECT u.nom, a.remarque FROM analyses a JOIN utilisateurs u ON u.id = a.agent_id
     WHERE a.poche_id = ? ORDER BY a.id DESC LIMIT 1`, [poche.id_poche]);
  const [[distribution]] = poche.distribution_id
    ? await db.query(
        `SELECT u.nom FROM distributions d JOIN utilisateurs u ON u.id = d.agent_id
         WHERE d.id = ?`, [poche.distribution_id])
    : [[]];

  return {
    enregistre: { agent: collecte?.nom },
    valide: { agent: analyse?.nom, detail: analyse?.remarque ? `Remarque : ${analyse.remarque}` : null },
    rejete: { agent: analyse?.nom, detail: analyse?.remarque ? `Motif : ${analyse.remarque}` : null },
    reserve: { agent: distribution?.nom },
    distribue: { agent: distribution?.nom },
  };
}




// Traçabilité : état + historique lus sur la blockchain, comparés à la base
const LIBELLE = Object.fromEntries(bc.STATUTS_DB.map((s, i) => [s, bc.STATUTS[i]]));

router.get('/:id/blockchain', async (req, res) => {
  const [p] = await db.query(
      `SELECT p.id_poche, p.chain_id, p.groupe_sanguin, p.statut, p.don_id, p.distribution_id,
          d.date_collecte,d.donneur_id
     FROM poches p JOIN dons d ON d.id_don = p.don_id WHERE p.id_poche = ?`, [req.params.id]);
  if (!p[0]) return res.status(404).json({ error: 'Poche introuvable' });
  const poche = p[0];

  const avertissements = [];
  let blockchain = { actif: bc.enabled(), etat: null, etapes: [] };

  if (!bc.enabled()) {
    avertissements.push("La blockchain n'est pas configurée : impossible de vérifier cette poche.");
  } else if (!poche.chain_id) {
    avertissements.push("Cette poche n'a pas de numéro blockchain : elle n'a jamais été enregistrée sur la chaîne.");
  } else {
    blockchain = await bc.historique(poche.chain_id);

        const infos = await infosEtapes(poche);
    blockchain.etapes = blockchain.etapes.map((e) => ({
      ...e,
      agent: infos[e.statut]?.agent || null,
      detail: infos[e.statut]?.detail || null,
    }));
    
    if (!blockchain.etat) {
      avertissements.push("Cette poche existe en base mais est introuvable sur la blockchain.");
    } else {
      if (blockchain.etat.statut !== poche.statut) {
        avertissements.push(
          `Le statut ne correspond pas : la base indique « ${LIBELLE[poche.statut]} », la blockchain indique « ${LIBELLE[blockchain.etat.statut]} ».`);
      }
      if (blockchain.etat.groupe !== poche.groupe_sanguin) {
        avertissements.push(
          `Le groupe sanguin ne correspond pas : base « ${poche.groupe_sanguin} », blockchain « ${blockchain.etat.groupe} ».`);
      }

      // ← COLLE TON BLOC ICI, juste après la vérification du groupe
      if (blockchain.etat.donneur !== bc.donneurId(poche.donneur_id)) {
        avertissements.push(
          "Le donneur ne correspond pas : le donneur enregistré en base n'est pas celui inscrit sur la blockchain.");
      }

    }
  }

  res.json({
    id_poche: poche.id_poche,
    chain_id: poche.chain_id,
    groupe_sanguin: poche.groupe_sanguin,
    statut_base: poche.statut,
    date_collecte: poche.date_collecte,
    blockchain,
    avertissements,
  });
});





// Démarrer l'analyse : enregistre -> en_analyse (base + blockchain)
router.patch('/:id/demarrer-analyse', requireRole('agent_centre'), async (req, res) => {
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const [p] = await conn.query(
      'SELECT chain_id, statut FROM poches WHERE id_poche = ? FOR UPDATE', [req.params.id]);
    if (!p[0]) { await conn.rollback(); return res.status(404).json({ error: 'Poche introuvable' }); }
    if (p[0].statut !== 'enregistre') {
      await conn.rollback();
      return res.status(409).json({ error: "L'analyse de cette poche est déjà démarrée" });
    }
    if (bc.enabled() && !p[0].chain_id) {
      await conn.rollback();
      return res.status(409).json({ error: "Cette poche n'est pas enregistrée sur la blockchain" });
    }

    const tx = await bc.send('demarrerAnalyse', p[0].chain_id);
    await conn.query("UPDATE poches SET statut = 'en_analyse' WHERE id_poche = ?", [req.params.id]);
    await conn.commit();
    res.json({ ok: true, tx_hash: tx ? tx.hash : null });
  } catch (e) { await conn.rollback(); throw e; } finally { conn.release(); }
});













// Résultat d'analyse : conforme -> valide, non conforme -> rejete (base + blockchain)
// L'analyse doit avoir été démarrée avant.
router.post('/:id/analyses', requireRole('agent_centre'),
  body('resultat').isIn(['conforme', 'non_conforme']),
  body('remarque').optional({ values: 'falsy' }).isString(),
  body('remarque')
    .if(body('resultat').equals('non_conforme'))
    .trim()
    .notEmpty()
    .withMessage('Le motif du rejet est obligatoire'),
  validate,

  async (req, res) => {
    const { resultat, remarque } = req.body;
    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();
      const [p] = await conn.query(
        'SELECT chain_id, statut FROM poches WHERE id_poche = ? FOR UPDATE', [req.params.id]);
      if (!p[0]) { await conn.rollback(); return res.status(404).json({ error: 'Poche introuvable' }); }
      if (p[0].statut !== 'en_analyse') {
        await conn.rollback();
        return res.status(409).json({ error: "L'analyse doit d'abord être démarrée" });
      }
      if (bc.enabled() && !p[0].chain_id) {
        await conn.rollback();
        return res.status(409).json({ error: "Cette poche n'est pas enregistrée sur la blockchain" });
      }

      const [r] = await conn.query(
        'INSERT INTO analyses (poche_id, agent_id, resultat, remarque) VALUES (?,?,?,?)',
        [req.params.id, req.user.id, resultat, remarque || null]);

      const tx = await bc.send(
        resultat === 'conforme' ? 'validerDon' : 'rejeterDon',
        p[0].chain_id,
        bc.hashAnalyse({ poche: Number(req.params.id), resultat, remarque: remarque || null, analyse: r.insertId }));

      if (tx) await conn.query('UPDATE analyses SET tx_hash = ? WHERE id = ?', [tx.hash, r.insertId]);
      await conn.query('UPDATE poches SET statut = ? WHERE id_poche = ?',
        [resultat === 'conforme' ? 'valide' : 'rejete', req.params.id]);

      await conn.commit();
      res.status(201).json({ id: r.insertId, tx_hash: tx ? tx.hash : null });
    } catch (e) { await conn.rollback(); throw e; } finally { conn.release(); }
  });

// Mise en stock : valide -> stocke (base + blockchain)
router.patch('/:id/stocker', requireRole('agent_centre'), async (req, res) => {
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const [p] = await conn.query(
      'SELECT chain_id, statut FROM poches WHERE id_poche = ? FOR UPDATE', [req.params.id]);
    if (!p[0]) { await conn.rollback(); return res.status(404).json({ error: 'Poche introuvable' }); }
    if (p[0].statut !== 'valide') {
      await conn.rollback();
      return res.status(409).json({ error: 'Seule une poche validée par l\'analyse peut être mise en stock' });
    }
    if (bc.enabled() && !p[0].chain_id) {
      await conn.rollback();
      return res.status(409).json({ error: "Cette poche n'est pas enregistrée sur la blockchain" });
    }

    const tx = await bc.send('stockerDon', p[0].chain_id);
    await conn.query(
      "UPDATE poches SET statut = 'stocke', tx_hash_stockage = ? WHERE id_poche = ?",
      [tx ? tx.hash : null, req.params.id]);

    await conn.commit();
    res.json({ ok: true, tx_hash: tx ? tx.hash : null });
  } catch (e) { await conn.rollback(); throw e; } finally { conn.release(); }
});



// Correction du groupe sanguin : possible seulement avant la validation (base + blockchain)
router.patch('/:id/groupe', requireRole('agent_centre'),
  body('groupe_sanguin').isIn(bc.GROUPES),
  body('motif').trim().notEmpty().withMessage('Le motif de la correction est obligatoire'),
  validate,
  async (req, res) => {
    const { groupe_sanguin, motif } = req.body;
    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();
      const [p] = await conn.query(
        'SELECT chain_id, statut, groupe_sanguin FROM poches WHERE id_poche = ? FOR UPDATE', [req.params.id]);
      if (!p[0]) { await conn.rollback(); return res.status(404).json({ error: 'Poche introuvable' }); }
      if (!['enregistre', 'en_analyse'].includes(p[0].statut)) {
        await conn.rollback();
        return res.status(409).json({ error: "Le groupe sanguin ne peut plus être modifié : l'analyse est terminée" });
      }
      if (p[0].groupe_sanguin === groupe_sanguin) {
        await conn.rollback();
        return res.status(409).json({ error: 'Cette poche a déjà ce groupe sanguin' });
      }
      if (bc.enabled() && !p[0].chain_id) {
        await conn.rollback();
        return res.status(409).json({ error: "Cette poche n'est pas enregistrée sur la blockchain" });
      }

      const tx = await bc.send('corrigerGroupe', p[0].chain_id, bc.groupeIndex(groupe_sanguin), motif);
      await conn.query('UPDATE poches SET groupe_sanguin = ? WHERE id_poche = ?', [groupe_sanguin, req.params.id]);

      await conn.commit();
      res.json({ ok: true, tx_hash: tx ? tx.hash : null });
    } catch (e) { await conn.rollback(); throw e; } finally { conn.release(); }
  });

module.exports = router;
