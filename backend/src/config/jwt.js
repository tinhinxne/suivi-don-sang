// Configuration JWT unique, partagée par la signature (routes/auth.js)
// et la vérification (middleware/auth.js).
require('dotenv').config();
const jwt = require('jsonwebtoken');

const SECRET = process.env.JWT_SECRET;

// Le serveur refuse de démarrer sans secret solide.
if (!SECRET || SECRET.length < 32) {
  throw new Error(
    'JWT_SECRET manquant ou trop court (32 caractères minimum). ' +
    'Générez-en un : node -e "console.log(require(\'crypto\').randomBytes(48).toString(\'hex\'))"'
  );
}

const OPTIONS = {
  algorithm: 'HS256',
  issuer: 'suivi-don-sang-api',
  audience: 'suivi-don-sang-app',
};
const EXPIRES_IN = process.env.JWT_EXPIRES_IN || '8h';

const signToken = (payload) =>
  jwt.sign(payload, SECRET, { ...OPTIONS, expiresIn: EXPIRES_IN });

const verifyToken = (token) =>
  jwt.verify(token, SECRET, {
    algorithms: [OPTIONS.algorithm],
    issuer: OPTIONS.issuer,
    audience: OPTIONS.audience,
  });

module.exports = { signToken, verifyToken };