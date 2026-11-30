const router = require('express').Router();
const { body } = require('express-validator');
const db = require('../db');
const bc = require('../blockchain');
const validate = require('../middleware/validate');
const { authenticate, requireRole } = require('../middleware/auth');

router.use(authenticate, requireRole('administrateur', 'agent_centre'));

// Un don ne peut pas être dans le futur, ni remonter à plus de 30 jours
const JOURS_MAX_PASSE = 30;
// Délai minimum entre deux dons d'un même donneur : 8 semaines
const DELAI_ENTRE_DONS = 56;

// Registre : une ligne par poche (c'est ce que la page « Dons » affiche)
router.get('/', async (_req, res) => {
  const [rows] = await db.query(
    `SELECT p.id_poche, p.chain_id, p.statut, p.groupe_sanguin, p.tx_hash,
            d.id_don, d.date_collecte, d.lieu, d.volume_ml,
            dn.id AS donneur_id, CONCAT(dn.prenom,' ',dn.nom) AS donneur,
            u.nom AS agent
     FROM poches p
     JOIN dons d ON d.id_don = p.don_id
     JOIN donneurs dn ON dn.id = d.donneur_id
     JOIN utilisateurs u ON u.id = d.agent_id
     ORDER BY p.id_poche DESC`);
  res.json(rows);
});

router.get('/:id', async (req, res) => {
  const [rows] = await db.query('SELECT * FROM dons WHERE id_don = ?', [req.params.id]);
  if (!rows[0]) return res.status(404).json({ error: 'Don introuvable' });
  const [poches] = await db.query('SELECT * FROM poches WHERE don_id = ?', [req.params.id]);
  res.json({ ...rows[0], poches });
});

// Enregistrement d'un don : base de données + blockchain
router.post('/', requireRole('agent_centre'),
  body('donneur_id').isInt(),
  body('lieu').notEmpty(),
  body('volume_ml').optional().isInt({ min: 1 }),
  body('nb_poches').optional().isInt({ min: 1, max: 10 }),
  body('date_collecte').optional().isISO8601().custom((v) => {
    const d = new Date(v);
    const maintenant = new Date();
    const limite = new Date();
    limite.setDate(limite.getDate() - JOURS_MAX_PASSE);
    limite.setHours(0, 0, 0, 0); // le 30e jour est accepté en entier
    if (d > maintenant) throw new Error('La date de collecte ne peut pas être dans le futur');
    if (d < limite) throw new Error(`La date de collecte ne peut pas remonter à plus de ${JOURS_MAX_PASSE} jours`);
    return true;
  }),
  validate,
  async (req, res) => {
    const { donneur_id, lieu, date_collecte } = req.body;
    const volume = req.body.volume_ml || 450;
    const nb = req.body.nb_poches || 1;
    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();

      // FOR UPDATE : deux enregistrements simultanés du même donneur passent l'un après l'autre
      const [dn] = await conn.query(
        'SELECT groupe_sanguin FROM donneurs WHERE id = ? FOR UPDATE', [donneur_id]);
      if (!dn[0]) { await conn.rollback(); return res.status(404).json({ error: 'Donneur introuvable' }); }
      const groupe = dn[0].groupe_sanguin;

      const jour = date_collecte || new Date();
      const [proches] = await conn.query(
        `SELECT 1 FROM dons
         WHERE donneur_id = ? AND ABS(DATEDIFF(date_collecte, ?)) < ? LIMIT 1`,
        [donneur_id, jour, DELAI_ENTRE_DONS]);
      if (proches.length) {
        await conn.rollback();
        return res.status(409).json({
          error: 'Un délai de 8 semaines minimum est requis entre deux dons de ce donneur',
        });
      }

      const [r] = await conn.query(
        `INSERT INTO dons (donneur_id, agent_id, date_collecte, lieu, volume_ml, groupe_sanguin)
         VALUES (?,?,?,?,?,?)`,
        [donneur_id, req.user.id, date_collecte || new Date(), lieu, volume, groupe]);

      const poches = [];
      let premierHash = null;
      for (let i = 0; i < nb; i++) {
        const [p] = await conn.query(
          'INSERT INTO poches (don_id, groupe_sanguin) VALUES (?,?)', [r.insertId, groupe]);

        // Blockchain : le contrat renvoie le numéro de la poche (chain_id)
        const tx = await bc.send('enregistrerDon', bc.donneurId(donneur_id), bc.groupeIndex(groupe));
        if (tx) {
          await conn.query('UPDATE poches SET chain_id = ?, tx_hash = ? WHERE id_poche = ?',
            [tx.chainId, tx.hash, p.insertId]);
          premierHash = premierHash || tx.hash;
        }
        poches.push({ id_poche: p.insertId, chain_id: tx ? tx.chainId : null });
      }

      if (premierHash) await conn.query('UPDATE dons SET tx_hash = ? WHERE id_don = ?', [premierHash, r.insertId]);
      await conn.query('UPDATE donneurs SET dernier_don = DATE(?) WHERE id = ?',
        [date_collecte || new Date(), donneur_id]);

      await conn.commit();
      res.status(201).json({ id_don: r.insertId, poches });
    } catch (e) {
      await conn.rollback();
      throw e;
    } finally {
      conn.release();
    }
  });

module.exports = router;