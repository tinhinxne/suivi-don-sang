const router = require('express').Router();
const bcrypt = require('bcrypt');
const { signToken } = require('../config/jwt');
const { body } = require('express-validator');
const db = require('../db');
const validate = require('../middleware/validate');
const { authenticate, requireRole } = require('../middleware/auth');
const rateLimit = require('express-rate-limit');
const { ethers } = require('ethers');


const bc = require('../blockchain');

const limiteConnexion = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    const secondes = Math.max(1, Math.ceil((req.rateLimit.resetTime - Date.now()) / 1000));
    res.status(429).json({
      error: 'Trop de tentatives de connexion. Réessayez dans 15 minutes.',
      retry_after: secondes,
    });
  },
});

// Mot de passe fort : 12 à 72 caractères avec majuscule, chiffre et symbole.
// 72 est la limite de bcrypt : au-delà, il ignorerait la fin du mot de passe.
const motDePasseFort = (champ) =>
  body(champ)
    .isLength({ min: 12, max: 72 })
    .withMessage('Le mot de passe doit contenir entre 12 et 72 caractères')
    .matches(/[A-Z]/).withMessage('Le mot de passe doit contenir au moins une majuscule')
    .matches(/[0-9]/).withMessage('Le mot de passe doit contenir au moins un chiffre')
    .matches(/[^A-Za-z0-9]/).withMessage('Le mot de passe doit contenir au moins un symbole');

router.post('/login', limiteConnexion,
  body('email').isEmail(), body('password').notEmpty(), validate,
  async (req, res) => {
    const [rows] = await db.query('SELECT * FROM utilisateurs WHERE email = ?', [req.body.email]);
    const u = rows[0];
    if (!u || u.statut !== 'actif' || !(await bcrypt.compare(req.body.password, u.password_hash)))
      return res.status(401).json({ error: 'Identifiants incorrects' });
    await db.query('UPDATE utilisateurs SET derniere_connexion = NOW() WHERE id = ?', [u.id]);
    const token = signToken({ id: u.id, role: u.role, hopital_id: u.hopital_id });
    // res.json({ token, user: { id: u.id, nom: u.nom, email: u.email, role: u.role, hopital_id: u.hopital_id } });
    res.json({ token, user: { id: u.id, nom: u.nom, email: u.email, role: u.role, hopital_id: u.hopital_id, must_change_password: !!u.must_change_password } });
  });

// Règles communes à la création et à la modification d'un compte
const roleValide = () =>
  body('role').customSanitizer((v) => (typeof v === 'string' ? v.toLowerCase() : v))
    .custom(async (v) => {
      if (v === 'administrateur') throw new Error('Rôle non autorisé');
      const [rows] = await db.query('SELECT 1 FROM roles WHERE code = ?', [v]);
      if (!rows.length) throw new Error('Rôle inconnu');
      return true;
    });

// Un médecin doit être rattaché à un hôpital existant
const hopitalValide = () =>
  body('hopital_id').custom(async (v, { req }) => {
    if (req.body.role !== 'medecin') return true;
    if (!Number.isInteger(Number(v)) || Number(v) < 1)
      throw new Error('Choisissez l’hôpital du médecin');
    const [rows] = await db.query('SELECT 1 FROM hopitaux WHERE id = ?', [v]);
    if (!rows.length) throw new Error('Hôpital inconnu');
    return true;
  });

// Création de comptes : réservée à l'administrateur
router.post('/utilisateurs', authenticate, requireRole('administrateur'),
  body('nom').notEmpty(), body('email').isEmail(), motDePasseFort('password'),
  roleValide(),
  hopitalValide(),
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

// Modification d'un compte du personnel : réservée à l'administrateur
router.patch('/utilisateurs/:id', authenticate, requireRole('administrateur'),
  body('nom').trim().notEmpty().withMessage('Le nom est obligatoire')
    .isLength({ max: 100 }).withMessage('Nom trop long'),
  body('email').trim().isEmail().withMessage('Email invalide')
    .isLength({ max: 150 }).withMessage('Email trop long'),
  roleValide(),
  hopitalValide(),
  validate,
  async (req, res) => {
    const [rows] = await db.query('SELECT role FROM utilisateurs WHERE id = ?', [req.params.id]);
    if (!rows[0]) return res.status(404).json({ error: 'Utilisateur introuvable' });
    if (rows[0].role === 'administrateur')
      return res.status(403).json({ error: 'Un compte administrateur ne se modifie pas ici' });
    const { nom, email, role, hopital_id } = req.body;
    try {
      await db.query(
        'UPDATE utilisateurs SET nom = ?, email = ?, role = ?, hopital_id = ? WHERE id = ?',
        [nom, email, role, role === 'medecin' ? hopital_id : null, req.params.id]);
    } catch (e) {
      if (e.code === 'ER_DUP_ENTRY')
        return res.status(409).json({ error: 'Cet email est déjà utilisé' });
      throw e;
    }
    res.json({ ok: true });
  });

router.get('/me', authenticate, async (req, res) => {
  const [rows] = await db.query(
    `SELECT u.id, u.nom, u.email, u.role, u.hopital_id,u.adresse_blockchain,
    
    
    
    u.must_change_password,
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
  motDePasseFort('nouveau_password'),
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
   await db.query('UPDATE utilisateurs SET password_hash = ?, must_change_password = 0 WHERE id = ?',
  [hash, req.user.id]);

  
    res.json({ ok: true });
  });

  


  // Parmi les adresses proposées par MetaMask, renvoie la première qui est libre
// (pas encore liée à un compte) et qui a le rôle d'agent dans le contrat.
router.post('/me/wallet/libre', authenticate,
  body('adresses').isArray({ min: 1, max: 30 }),
  body('adresses.*').custom((v) => ethers.isAddress(v)),
  validate,
  async (req, res) => {
    const adresses = req.body.adresses.map((a) => a.toLowerCase());
    const [pris] = await db.query(
      'SELECT adresse_blockchain FROM utilisateurs WHERE adresse_blockchain IN (?)', [adresses]);
    const prises = new Set(pris.map((r) => r.adresse_blockchain));
    for (const a of adresses) {
      if (prises.has(a)) continue;
      if (await bc.estAgent(a)) return res.json({ adresse: a });
    }
    res.status(404).json({
      error: "Aucun compte MetaMask disponible : tous sont déjà attribués ou n'ont pas le rôle d'agent",
    });
  });
  


// Lier une adresse blockchain (MetaMask) à son propre compte.
// La signature prouve que la personne possède bien la clé de cette adresse.
router.post('/me/wallet', authenticate,
  body('address').custom((v) => ethers.isAddress(v)).withMessage('Adresse invalide'),
  body('signature').isString().notEmpty(),
  validate,
  async (req, res) => {
    const address = req.body.address.toLowerCase();
    const message = `Qatra - lier le compte ${req.user.id} a l'adresse ${address}`;

    let signataire;
    try {
      signataire = ethers.verifyMessage(message, req.body.signature).toLowerCase();
    } catch {
      return res.status(400).json({ error: 'Signature invalide' });
    }
    if (signataire !== address)
      return res.status(400).json({ error: "La signature ne correspond pas à l'adresse" });

    try {
      await db.query('UPDATE utilisateurs SET adresse_blockchain = ? WHERE id = ?',
        [address, req.user.id]);
    } catch (e) {
      if (e.code === 'ER_DUP_ENTRY')
        return res.status(409).json({ error: 'Cette adresse est déjà liée à un autre compte' });
      throw e;
    }
    res.json({ ok: true, adresse: address });
  });







module.exports = router;
