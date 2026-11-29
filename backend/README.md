# EduDon · backend

Spring Boot 3.5, Java 21, PostgreSQL.

| Commande | Effet |
|---|---|
| `./mvnw spring-boot:run` | http://localhost:8081/api |
| `./mvnw test -Dtest=TraductionsTest` | chaque message existe en arabe (sans base de données) |
| `./mvnw verify` | tous les tests (base vide nécessaire : `DB_URL`, `DB_PASSWORD`) |

**Attention** : démarrer l'application migre la base indiquée par `DB_URL`. Utilisez une base vide pour les tests.

Migrations : `src/main/resources/db/migration` (`V7__…` pour la prochaine, ne jamais modifier une ancienne).
