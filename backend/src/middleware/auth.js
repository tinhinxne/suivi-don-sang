const jwt = require('jsonwebtoken');
const db = require('../db');

// Vérifie le jeton, puis relit le compte en base à CHAQUE requête :
// un compte désactivé (ou supprimé) est bloqué immédiatement, sans attendre
// l'expiration du jeton (8 h), et le rôle utilisé est celui de la base.
async function authenticate(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Token manquant' });

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return res.status(401).json({ error: 'Token invalide ou expiré' });
  }

  try {
    const [rows] = await db.query(
      'SELECT id, role, statut, hopital_id FROM utilisateurs WHERE id = ?', [payload.id]);
    const u = rows[0];
    // 401 (et non 403) : le front déconnecte l'utilisateur sur toute réponse 401
    if (!u || u.statut !== 'actif')
      return res.status(401).json({ error: 'Compte désactivé ou introuvable' });
    req.user = { id: u.id, role: u.role, hopital_id: u.hopital_id };
    next();
  } catch (e) {
    next(e);
  }
}

const requireRole = (...roles) => (req, res, next) =>
  roles.includes(req.user.role)
    ? next()
    : res.status(403).json({ error: 'Accès refusé pour ce rôle' });

module.exports = { authenticate, requireRole };