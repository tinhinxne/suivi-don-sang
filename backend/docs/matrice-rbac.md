# Matrice des droits (RBAC)

| Méthode | Route | administrateur | agent_centre | medecin | Remarque |
|---|---|:---:|:---:|:---:|---|
| GET | `/api/auth/me` | ✅ | ✅ | ✅ | Son propre profil |
| PATCH | `/api/auth/me` | ✅ | ✅ | ✅ | Modifier son nom / email |
| PATCH | `/api/auth/me/password` | ✅ | ✅ | ✅ | Changer son mot de passe |
| GET | `/api/auth/utilisateurs` | ✅ | ❌ | ❌ | Liste du personnel |
| POST | `/api/auth/utilisateurs` | ✅ | ❌ | ❌ | Créer un compte |
| PATCH | `/api/auth/utilisateurs/1` | ✅ | ❌ | ❌ | Modifier un compte |
| PATCH | `/api/auth/utilisateurs/1/statut` | ✅ | ❌ | ❌ | Activer / désactiver un compte |
| GET | `/api/roles` | ✅ | ❌ | ❌ | Liste des rôles |
| POST | `/api/roles` | ✅ | ❌ | ❌ | Créer un rôle |
| GET | `/api/hopitaux` | ✅ | ✅ | ✅ |  |
| POST | `/api/hopitaux` | ✅ | ❌ | ❌ | Ajouter un hôpital |
| GET | `/api/donneurs` | ✅ | ✅ | ❌ |  |
| GET | `/api/donneurs/1` | ✅ | ✅ | ❌ |  |
| POST | `/api/donneurs` | ✅ | ✅ | ❌ |  |
| PUT | `/api/donneurs/1` | ✅ | ✅ | ❌ |  |
| GET | `/api/dons` | ✅ | ✅ | ❌ |  |
| GET | `/api/dons/1` | ✅ | ✅ | ❌ |  |
| POST | `/api/dons` | ❌ | ✅ | ❌ | Enregistrer un don |
| GET | `/api/poches/stock` | ✅ | ✅ | ✅ | Stock par groupe |
| GET | `/api/poches` | ✅ | ✅ | ❌ |  |
| GET | `/api/poches/1` | ✅ | ✅ | ❌ |  |
| GET | `/api/poches/1/blockchain` | ✅ | ✅ | ❌ |  |
| PATCH | `/api/poches/1/demarrer-analyse` | ❌ | ✅ | ❌ |  |
| POST | `/api/poches/1/analyses` | ❌ | ✅ | ❌ |  |
| PATCH | `/api/poches/1/stocker` | ❌ | ✅ | ❌ |  |
| PATCH | `/api/poches/1/groupe` | ❌ | ✅ | ❌ |  |
| GET | `/api/demandes` | ✅ | ✅ | ✅ | Le médecin ne voit que ses demandes |
| POST | `/api/demandes` | ❌ | ❌ | ✅ | Créer une demande |
| PATCH | `/api/demandes/1/traiter` | ❌ | ✅ | ❌ | Traiter une demande |
| GET | `/api/distributions` | ✅ | ✅ | ❌ |  |
| GET | `/api/distributions/poches-disponibles/1` | ❌ | ✅ | ❌ |  |
| POST | `/api/distributions` | ❌ | ✅ | ❌ | Distribuer des poches |
| GET | `/api/stats/admin` | ✅ | ❌ | ❌ | Tableau de bord admin |
| GET | `/api/stats/agent` | ❌ | ✅ | ❌ | Tableau de bord agent |

Route publique : `POST /api/auth/login` (aucun jeton requis).
Tout refus de rôle renvoie **403** ; absence de jeton ou compte désactivé renvoie **401**.
