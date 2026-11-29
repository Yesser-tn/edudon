# Guide de Déploiement & Hébergement — EduDon

Ce guide explique comment héberger la plateforme **EduDon** en production de manière sécurisée et fonctionnelle.

---

## Architecture de Déploiement

```text
       Internet / Utilisateurs
                 │
                 ▼
       ┌───────────────────┐
       │     Nginx :80     │  (Frontend Angular + Reverse Proxy)
       └─────────┬─────────┘
                 │
        ┌────────┴────────┐
        ▼                 ▼
 ┌──────────────┐  ┌──────────────┐
 │  / (Angular) │  │  /api/ +     │
 │  Static SPA  │  │  /uploads/   │
 └──────────────┘  └──────┬───────┘
                          ▼
                 ┌──────────────────┐
                 │  Spring Boot     │ :8081
                 │  Backend (Java)  │
                 └────────┬─────────┘
                          │
                          ▼
               ┌──────────────────────┐
               │  PostgreSQL Database │
               │  :5432               │
               └──────────────────────┘
```

---

## Option 1 : Déploiement sur un VPS (Recommandé — OVH, Hetzner, DigitalOcean)

C'est la solution la plus simple, économique et performante grâce à **Docker Compose**.

### 1. Prérequis sur le serveur (Ubuntu / Debian)
```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y docker.io docker-compose-plugin git
sudo systemctl enable --now docker
```

### 2. Cloner le projet
```bash
git clone <URL_DU_DEPOT> /opt/edudon
cd /opt/edudon
```

### 3. Configurer les variables d'environnement
Créez votre fichier `.env` à partir de `.env.example` :
```bash
cp .env.example .env
nano .env
```

Renseignez notamment :
- `ADMIN_PASSWORD` : mot de passe du premier administrateur (10 caractères au moins)
- `POSTGRES_PASSWORD` : Mot de passe fort pour PostgreSQL
- `JWT_SECRET` : Clé secrète JWT (chaîne hexadécimale de 64 caractères)
- `MAIL_USERNAME` et `MAIL_PASSWORD` : Vos identifiants SMTP Gmail (Mot de passe d'application 16 caractères)
- `APP_BASE_URL` : Votre nom de domaine (ex: `https://votre-domaine.com` ou `http://IP_SERVEUR`)

### 4. Lancer l'application
```bash
docker compose up -d --build
```

L'application répond sur le port `80`. Ajoutez HTTPS avant de l'ouvrir au public (voir « Sécurité » plus bas).

Pour vérifier les logs :
```bash
docker compose logs -f
```

---

## Option 2 : Déploiement Cloud (Railway / Render)

Si vous préférez un hébergement sans gérer de serveur Linux :

### Sur Railway (railway.app)
1. Créez un compte sur [Railway](https://railway.app).
2. Cliquez sur **New Project** > **Provision PostgreSQL**.
3. Ajoutez le service **Backend** lié au sous-dossier `backend` (Railway détecte automatiquement le `Dockerfile`).
   - Ajoutez les variables d'environnement fournies par PostgreSQL (`DATABASE_URL`, `JWT_SECRET`, etc.).
4. Ajoutez le service **Frontend** lié au sous-dossier `frontend` (`Dockerfile`).

---

## Option 3 : Lancement Local (Développement)

### Backend
Assurez-vous que PostgreSQL est lancé et que la base `smartschool_donate` existe (ou définissez `DB_URL`).
Le schéma est créé et mis à jour par Flyway au démarrage (`backend/src/main/resources/db/migration`).
Sauvegardez toujours une base existante (`pg_dump -Fc`) avant de déployer une nouvelle migration :
```powershell
cd backend
.\mvnw.cmd spring-boot:run
```
Le backend démarrera sur `http://localhost:8081/api`.

### Frontend
```powershell
cd frontend
npm start
```
Accessible sur `http://localhost:4200`.

---

## Compte Administrateur Initial

Lors du premier démarrage, un compte administrateur est automatiquement initialisé :
- **Email** : `admin@edudon.local`
- **Mot de passe** : celui de `ADMIN_PASSWORD` ; à défaut, un mot de passe aléatoire affiché une seule fois dans les logs

*(Pensez à modifier le mot de passe depuis l'interface après votre première connexion)*

## Sécurité
- HTTPS obligatoire en production (Let's Encrypt, ou un proxy comme Caddy devant nginx).
- `POSTGRES_PASSWORD`, `JWT_SECRET` et `ADMIN_PASSWORD` doivent être définis. Une base déjà créée garde son ancien mot de passe : changez-le aussi dans PostgreSQL (`ALTER USER`).
- Si un proxy est placé devant nginx, configurez `set_real_ip_from` / `real_ip_header`, sinon les limites par visiteur compteront tout le monde comme une seule personne.
