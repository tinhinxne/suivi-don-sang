// Source unique de la matrice « qui a le droit de faire quoi » :
// utilisée par les tests 403 ET pour générer le tableau du rapport
// (node test/matrice.js > docs/matrice-rbac.md).
const ADMIN = 'administrateur', AGENT = 'agent_centre', MED = 'medecin';
const ROLES = [ADMIN, AGENT, MED];
const TOUS = ROLES;

// [méthode, chemin, rôles autorisés, note]
const ROUTES = [
  ['GET',   '/api/auth/me',                         TOUS,          'Son propre profil'],
  ['PATCH', '/api/auth/me',                         TOUS,          'Modifier son nom / email'],
  ['PATCH', '/api/auth/me/password',                TOUS,          'Changer son mot de passe'],
  ['GET',   '/api/auth/utilisateurs',               [ADMIN],       'Liste du personnel'],
  ['POST',  '/api/auth/utilisateurs',               [ADMIN],       'Créer un compte'],
  ['PATCH', '/api/auth/utilisateurs/1',             [ADMIN],       'Modifier un compte'],
  ['PATCH', '/api/auth/utilisateurs/1/statut',      [ADMIN],       'Activer / désactiver un compte'],
  ['GET',   '/api/roles',                           [ADMIN],       'Liste des rôles'],
  ['POST',  '/api/roles',                           [ADMIN],       'Créer un rôle'],
  ['GET',   '/api/hopitaux',                        TOUS,          ''],
  ['POST',  '/api/hopitaux',                        [ADMIN],       'Ajouter un hôpital'],
  ['GET',   '/api/donneurs',                        [ADMIN, AGENT], ''],
  ['GET',   '/api/donneurs/1',                      [ADMIN, AGENT], ''],
  ['POST',  '/api/donneurs',                        [ADMIN, AGENT], ''],
  ['PUT',   '/api/donneurs/1',                      [ADMIN, AGENT], ''],
  ['GET',   '/api/dons',                            [ADMIN, AGENT], ''],
  ['GET',   '/api/dons/1',                          [ADMIN, AGENT], ''],
  ['POST',  '/api/dons',                            [AGENT],       'Enregistrer un don'],
  ['GET',   '/api/poches/stock',                    TOUS,          'Stock par groupe'],
  ['GET',   '/api/poches',                          [ADMIN, AGENT], ''],
  ['GET',   '/api/poches/1',                        [ADMIN, AGENT], ''],
  ['GET',   '/api/poches/1/blockchain',             [ADMIN, AGENT], ''],
  ['PATCH', '/api/poches/1/demarrer-analyse',       [AGENT],       ''],
  ['POST',  '/api/poches/1/analyses',               [AGENT],       ''],
  ['PATCH', '/api/poches/1/stocker',                [AGENT],       ''],
  ['PATCH', '/api/poches/1/groupe',                 [AGENT],       ''],
  ['GET',   '/api/demandes',                        TOUS,          'Le médecin ne voit que ses demandes'],
  ['POST',  '/api/demandes',                        [MED],         'Créer une demande'],
  ['PATCH', '/api/demandes/1/traiter',              [AGENT],       'Traiter une demande'],
  ['GET',   '/api/distributions',                   [ADMIN, AGENT], ''],
  ['GET',   '/api/distributions/poches-disponibles/1', [AGENT],    ''],
  ['POST',  '/api/distributions',                   [AGENT],       'Distribuer des poches'],
  ['GET',   '/api/stats/admin',                     [ADMIN],       'Tableau de bord admin'],
  ['GET',   '/api/stats/agent',                     [AGENT],       'Tableau de bord agent'],
];

module.exports = { ROLES, ROUTES };
// Génération du tableau Markdown pour le rapport (écrit en UTF-8)
if (require.main === module) {
  const fs = require('fs');
  const path = require('path');
  const cell = (allowed, r) => (allowed.includes(r) ? '✅' : '❌');

  const lines = [];
  lines.push('# Matrice des droits (RBAC)', '');
  lines.push('| Méthode | Route | ' + ROLES.join(' | ') + ' | Remarque |');
  lines.push('|---|---|' + ROLES.map(() => ':---:').join('|') + '|---|');
  for (const [m, p, allowed, note] of ROUTES)
    lines.push(`| ${m} | \`${p}\` | ${ROLES.map((r) => cell(allowed, r)).join(' | ')} | ${note} |`);
  lines.push('', 'Route publique : `POST /api/auth/login` (aucun jeton requis).');
  lines.push('Tout refus de rôle renvoie **403** ; absence de jeton ou compte désactivé renvoie **401**.');

  const dossier = path.join(__dirname, '..', 'docs');
  fs.mkdirSync(dossier, { recursive: true });
  fs.writeFileSync(path.join(dossier, 'matrice-rbac.md'), lines.join('\n') + '\n', 'utf8');
  console.log('docs/matrice-rbac.md généré');
}