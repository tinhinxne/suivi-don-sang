const router = require('express').Router();
const { body } = require('express-validator');
const db = require('../db');
const validate = require('../middleware/validate');
const { authenticate, requireRole } = require('../middleware/auth');

router.use(authenticate);

router.get('/', async (_req, res) => {
  const [rows] = await db.query('SELECT * FROM hopitaux ORDER BY nom');
  res.json(rows);
});

router.post('/', requireRole('administrateur'),
  body('nom').trim().notEmpty().withMessage('Le nom est obligatoire')
    .isLength({ max: 150 }).withMessage('Nom trop long'),
  body('ville').trim().notEmpty().withMessage('La ville est obligatoire')
    .isLength({ max: 100 }).withMessage('Ville trop longue'),
  validate,
  async (req, res) => {
    const { nom, ville } = req.body;
    const [rows] = await db.query('SELECT 1 FROM hopitaux WHERE nom = ? AND ville = ?', [nom, ville]);
    if (rows.length) return res.status(409).json({ error: 'Cet hôpital existe déjà' });
    const [r] = await db.query('INSERT INTO hopitaux (nom, ville) VALUES (?,?)', [nom, ville]);
    res.status(201).json({ id: r.insertId });
  });

module.exports = router;
