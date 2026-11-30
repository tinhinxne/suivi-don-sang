const router = require('express').Router();
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { body } = require('express-validator');
const db = require('../db');
const validate = require('../middleware/validate');
const { authenticate, requireRole } = require('../middleware/auth');

router.post('/login',
  body('email').isEmail(), body('password').notEmpty(), validate,
  async (req, res) => {
    const [rows] = await db.query('SELECT * FROM utilisateurs WHERE email = ?', [req.body.email]);
    const u = rows[0];
    if (!u || u.statut !== 'actif' || !(await bcrypt.compare(req.body.password, u.password_hash)))
      return res.status(401).json({ error: 'Identifiants incorrects' });
    await db.query('UPDATE utilisateurs SET derniere_connexion = NOW() WHERE id = ?', [u.id]);
    const token = jwt.sign({ id: u.id, role: u.role, hopital_id: u.hopital_id },
      process.env.JWT_SECRET, { expiresIn: '8h' });
    res.json({ token, user: { id: u.id, nom: u.nom, email: u.email, role: u.role, hopital_id: u.hopital_id } });
  });

// Création de comptes : réservée à l'administrateur
router.post('/utilisateurs', authenticate, requireRole('administrateur'),
  body('nom').notEmpty(), body('email').isEmail(), body('password').isLength({ min: 8 }),
  body('role').customSanitizer((v) => (typeof v === 'string' ? v.toLowerCase() : v))
    .custom(async (v) => {
      if (v === 'administrateur') throw new Error('Rôle non autorisé');
      const [rows] = await db.query('SELECT 1 FROM roles WHERE code = ?', [v]);
      if (!rows.length) throw new Error('Rôle inconnu');
      return true;
    }),
  // Un médecin doit être rattaché à un hôpital existant
  body('hopital_id').custom(async (v, { req }) => {
    if (req.body.role !== 'medecin') return true;
    if (!Number.isInteger(Number(v)) || Number(v) < 1)
      throw new Error('Choisissez l’hôpital du médecin');
    const [rows] = await db.query('SELECT 1 FROM hopitaux WHERE id = ?', [v]);
    if (!rows.length) throw new Error('Hôpital inconnu');
    return true;
  }),
  validate,
  async (req, res) => {
    const { nom, email, password, role, hopital_id } = req.body;
    const hash = await bcrypt.hash(password, 10);
    const [r] = await db.query(
      'INSERT INTO utilisateurs (nom, email, password_hash, role, hopital_id) VALUES (?,?,?,?,?)',
      [nom, email, hash, role, role === 'medecin' ? hopital_id : null]);
    res.status(201).json({ id: r.insertId });
  });

router.get('/utilisateurs', authenticate, requireRole('administrateur'), async (_req, res) => {
  const [rows] = await db.query(
    'SELECT id, nom, email, role, statut, derniere_connexion, hopital_id FROM utilisateurs');
  res.json(rows);
});

router.get('/me', authenticate, async (req, res) => {
  const [rows] = await db.query(
    `SELECT u.id, u.nom, u.email, u.role, u.hopital_id,
            h.nom AS hopital_nom, h.ville AS hopital_ville
     FROM utilisateurs u LEFT JOIN hopitaux h ON h.id = u.hopital_id
     WHERE u.id = ?`, [req.user.id]);
  if (!rows[0]) return res.status(404).json({ error: 'Utilisateur introuvable' });
  res.json(rows[0]);
});
router.patch('/utilisateurs/:id/statut', authenticate, requireRole('administrateur'),
  body('statut').isIn(['actif', 'inactif']), validate,
  async (req, res) => {
    if (Number(req.params.id) === req.user.id)
      return res.status(409).json({ error: 'Vous ne pouvez pas désactiver votre propre compte' });
    const [r] = await db.query('UPDATE utilisateurs SET statut = ? WHERE id = ?',
      [req.body.statut, req.params.id]);
    if (!r.affectedRows) return res.status(404).json({ error: 'Utilisateur introuvable' });
    res.json({ ok: true });
  });
  // Modifier ses propres informations (nom, email) : tout utilisateur connecté
router.patch('/me', authenticate,
  body('nom').trim().notEmpty().withMessage('Le nom est obligatoire')
    .isLength({ max: 100 }).withMessage('Nom trop long'),
  body('email').trim().isEmail().withMessage('Email invalide')
    .isLength({ max: 150 }).withMessage('Email trop long'),
  validate,
  async (req, res) => {
    const { nom, email } = req.body;
    try {
      await db.query('UPDATE utilisateurs SET nom = ?, email = ? WHERE id = ?',
        [nom, email, req.user.id]);
    } catch (e) {
      if (e.code === 'ER_DUP_ENTRY')
        return res.status(409).json({ error: 'Cet email est déjà utilisé' });
      throw e;
    }
    const [rows] = await db.query(
      'SELECT id, nom, email, role, hopital_id FROM utilisateurs WHERE id = ?', [req.user.id]);
    res.json(rows[0]);
  });

// Changer son mot de passe (l'ancien est exigé)
router.patch('/me/password', authenticate,
  body('ancien_password').notEmpty().withMessage('Ancien mot de passe requis'),
  body('nouveau_password').isLength({ min: 8, max: 72 })
    .withMessage('Le nouveau mot de passe doit contenir entre 8 et 72 caractères'),
  validate,
  async (req, res) => {
    const { ancien_password, nouveau_password } = req.body;
    const [rows] = await db.query(
      'SELECT password_hash FROM utilisateurs WHERE id = ?', [req.user.id]);
    if (!rows[0]) return res.status(404).json({ error: 'Utilisateur introuvable' });

    // 400 (et non 401) : le front déconnecte l'utilisateur sur toute réponse 401
    if (!(await bcrypt.compare(ancien_password, rows[0].password_hash)))
      return res.status(400).json({ error: 'Ancien mot de passe incorrect' });
    if (ancien_password === nouveau_password)
      return res.status(400).json({ error: 'Le nouveau mot de passe doit être différent' });

    const hash = await bcrypt.hash(nouveau_password, 10);
    await db.query('UPDATE utilisateurs SET password_hash = ? WHERE id = ?',
      [hash, req.user.id]);
    res.json({ ok: true });
  });
module.exports = router;

