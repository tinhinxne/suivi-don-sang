const { test, describe, before, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const request = require('supertest');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'secret-de-test-pour-rbac-au-moins-48-caracteres-0123456789';

// --- Fausse base de données : aucune connexion MySQL nécessaire pour les tests ---
const comptes = {};
const reset = () => {
  comptes[1] = { id: 1, role: 'administrateur', statut: 'actif', hopital_id: null };
  comptes[2] = { id: 2, role: 'agent_centre',  statut: 'actif', hopital_id: null };
  comptes[3] = { id: 3, role: 'medecin',       statut: 'actif', hopital_id: 1 };
};
const dbPath = require.resolve('../src/db');
require.cache[dbPath] = {
  id: dbPath, filename: dbPath, loaded: true,
  exports: {
    query: async (sql, params = []) => {
      if (/FROM utilisateurs WHERE id = \?/.test(sql) && sql.includes('statut'))
        return [comptes[params[0]] ? [comptes[params[0]]] : []];
      return [[]]; // toute autre requête : résultat vide
    },
  },
};

const app = require('../src/server');
const { ROLES, ROUTES } = require('./matrice');
const ID = { administrateur: 1, agent_centre: 2, medecin: 3 };
const tokenDe = (role, id = ID[role]) => jwt.sign({ id, role }, process.env.JWT_SECRET, { expiresIn: '8h' });
const appeler = (m, p, token) => {
  const r = request(app)[m.toLowerCase()](p);
  return token ? r.set('Authorization', `Bearer ${token}`) : r;
};

before(() => { console.error = () => {}; }); // handlers appelés avec une base vide : bruit inutile
beforeEach(reset);

describe('RBAC : refus 403 pour chaque rôle non autorisé', () => {
  for (const [m, p, allowed] of ROUTES)
    for (const role of ROLES.filter((r) => !allowed.includes(r)))
      test(`${role} → ${m} ${p} = 403`, async () => {
        const res = await appeler(m, p, tokenDe(role));
        assert.equal(res.status, 403);
      });
});

describe('RBAC : les rôles autorisés ne sont pas bloqués', () => {
  for (const [m, p, allowed] of ROUTES)
    for (const role of allowed)
      test(`${role} → ${m} ${p} n'est ni 401 ni 403`, async () => {
        const res = await appeler(m, p, tokenDe(role));
        assert.ok(![401, 403].includes(res.status), `statut reçu : ${res.status}`);
      });
});

describe('Authentification', () => {
  for (const [m, p] of ROUTES)
    test(`sans jeton → ${m} ${p} = 401`, async () => {
      assert.equal((await appeler(m, p)).status, 401);
    });

  test('jeton invalide = 401', async () => {
    assert.equal((await appeler('GET', '/api/auth/me', 'nimportequoi')).status, 401);
  });

  test('compte désactivé : jeton encore valide mais accès bloqué tout de suite', async () => {
    const token = tokenDe('agent_centre');
    assert.notEqual((await appeler('GET', '/api/auth/me', token)).status, 401); // avant
    comptes[2].statut = 'inactif';                                               // l'admin désactive
    const res = await appeler('GET', '/api/auth/me', token);                     // même jeton
    assert.equal(res.status, 401);
  });

  test('compte supprimé : accès bloqué', async () => {
    const token = tokenDe('agent_centre');
    delete comptes[2];
    assert.equal((await appeler('GET', '/api/auth/me', token)).status, 401);
  });

  test("le rôle est relu en base : un jeton « administrateur » d'un médecin ne donne rien", async () => {
    const token = tokenDe('administrateur', 3); // jeton falsifié/ancien : id du médecin, rôle admin
    assert.equal((await appeler('GET', '/api/auth/utilisateurs', token)).status, 403);
  });

  test('changement de rôle en base : effet immédiat', async () => {
    const token = tokenDe('agent_centre');
    comptes[2].role = 'medecin';
    assert.equal((await appeler('POST', '/api/dons', token)).status, 403);
  });
});