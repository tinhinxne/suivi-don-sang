const router = require('express').Router();
const { body } = require('express-validator');
const db = require('../db');
const validate = require('../middleware/validate');
const { authenticate, requireRole } = require('../middleware/auth');

router.use(authenticate, requireRole('administrateur'));

const toRole = (r) => ({
  code: r.code,
  actions: JSON.parse(r.actions),
  full: Boolean(r.acces_complet),
});

// Liste des rôles (page « Rôles et permissions » + formulaire de création de compte)
router.get('/', async (_req, res) => {
  const [rows] = await db.query('SELECT code, actions, acces_complet FROM roles ORDER BY id');
  res.json(rows.map(toRole));
});

// Création d'un rôle
router.post('/',
  body('code').trim().toLowerCase().matches(/^[a-z0-9_]{2,50}$/),
  body('actions').isArray({ min: 1 }),
  body('actions.*').isString().notEmpty(),
  body('full').isBoolean().toBoolean(),
  validate,
  async (req, res) => {
    const { code, actions, full } = req.body;
    await db.query('INSERT INTO roles (code, actions, acces_complet) VALUES (?,?,?)',
      [code, JSON.stringify(actions), full ? 1 : 0]);
    res.status(201).json({ ok: true });
  });

module.exports = router;