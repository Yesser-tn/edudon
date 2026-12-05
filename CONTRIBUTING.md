# Contribuer

1. Partez de `stable-clean` et créez une branche : `feat/…`, `fix/…`.
2. Faites une chose à la fois, avec un message clair : `fix(messages): …`, `feat(profile): …`.
3. Vérifiez avant d'envoyer :
   ```bash
   cd backend  && ./mvnw test -Dtest=TraductionsTest
   cd frontend && npm run build
   ```
4. Ouvrez une pull request vers `stable-clean`. `main` ne reçoit que ce qui est prêt à être mis en ligne.

## Règles du projet

- **Textes** : toujours en français **et** en arabe (`frontend/src/app/_i18n`, `backend/src/main/resources/i18n/ar.tsv`). Arabe simple, phrases courtes. Pas d'emoji dans l'interface.
- **Public** : élèves et étudiants autant que parents. On dit « bénéficiaire » ou « personne ».
- **Base de données** : une nouvelle migration `V7__…sql`, jamais la modification d'une ancienne.
- **Vie privée** : jamais d'entité JPA renvoyée par l'API, seulement des DTO.
- **Interface** : boutons d'au moins 44 px, vérifiée en arabe et sur téléphone.
- **Secrets** : uniquement dans `.env`, qui n'est jamais envoyé.
