const router = require('express').Router();
const db = require('../db');
const { authenticate, requireRole } = require('../middleware/auth');

router.use(authenticate);

const GROUPES = ['O+', 'A+', 'B+', 'AB+', 'O-', 'A-', 'B-', 'AB-'];

// Tableau de bord administrateur : comptes, connexions, répartition par rôle
router.get('/admin', requireRole('administrateur'), async (_req, res) => {
  const [[totaux]] = await db.query(
    `SELECT COUNT(*) AS total,
            COALESCE(SUM(statut = 'actif'), 0)   AS actifs,
            COALESCE(SUM(statut = 'inactif'), 0) AS inactifs,
            COALESCE(SUM(DATE(derniere_connexion) = CURDATE()), 0) AS connexions_aujourdhui,
            MAX(CASE WHEN DATE(derniere_connexion) = CURDATE() THEN derniere_connexion END) AS derniere_connexion
     FROM utilisateurs`);
  const [roles] = await db.query(
    'SELECT role, COUNT(*) AS nb FROM utilisateurs GROUP BY role');
  const [connexions] = await db.query(
    `SELECT id, nom, role, derniere_connexion FROM utilisateurs
     WHERE derniere_connexion IS NOT NULL ORDER BY derniere_connexion DESC LIMIT 4`);

  res.json({
    total: Number(totaux.total),
    actifs: Number(totaux.actifs),
    inactifs: Number(totaux.inactifs),
    connexions_aujourdhui: Number(totaux.connexions_aujourdhui),
    derniere_connexion: totaux.derniere_connexion,
    par_role: roles.map((r) => ({ role: r.role, nb: Number(r.nb) })),
    dernieres_connexions: connexions,
  });
});

// Tableau de bord agent du centre : poches à analyser, stock, demandes en attente
router.get('/agent', requireRole('agent_centre'), async (_req, res) => {
  const [[kpi]] = await db.query(
    `SELECT
       (SELECT COUNT(*) FROM poches WHERE statut IN ('enregistre','en_analyse')) AS en_attente_analyse,
       (SELECT COUNT(*) FROM poches WHERE statut = 'stocke')                     AS poches_disponibles,
       (SELECT COUNT(*) FROM demandes WHERE statut = 'en_attente')               AS demandes_en_attente`);
  const [stock] = await db.query(
    "SELECT groupe_sanguin, COUNT(*) AS nb FROM poches WHERE statut = 'stocke' GROUP BY groupe_sanguin");
  const parGroupe = Object.fromEntries(stock.map((s) => [s.groupe_sanguin, Number(s.nb)]));

  res.json({
    en_attente_analyse: Number(kpi.en_attente_analyse),
    poches_disponibles: Number(kpi.poches_disponibles),
    demandes_en_attente: Number(kpi.demandes_en_attente),
    stock_par_groupe: GROUPES.map((g) => ({ groupe_sanguin: g, nb: parGroupe[g] || 0 })),
  });
});

module.exports = router;