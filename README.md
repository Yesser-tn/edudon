<div align="center">

<img src="frontend/src/favicon.svg" width="88" alt="">

# EduDon · إيدودون

**Giving school supplies a second life, in Tunisia.**

تبرّع بالأدوات المدرسية

[![CI](https://github.com/Yesser-tn/edudon/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/Yesser-tn/edudon/actions/workflows/ci.yml)
![Java 21](https://img.shields.io/badge/Java-21-1b5e20)
![Spring Boot 3.5](https://img.shields.io/badge/Spring%20Boot-3.5-2e7d32)
![Angular 21](https://img.shields.io/badge/Angular-21-1f6fb5)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16%2B-1f6fb5)

</div>

![Home page](docs/screenshots/accueil.jpg)

EduDon connects people who have school supplies to give with pupils, students and parents who need them. Free, no money involved, in French and Arabic.

> [!NOTE]
> Work in progress, not online yet. The people shown in the screenshots are made up.

## What you can do

| Give | Receive |
|---|---|
| Publish an item with up to 5 photos | Search by category, keyword or region (your own governorate first), in French or Arabic |
| Choose who receives it, or reserve it for someone who asked for it | Request an item, or say what you are missing |
| Be notified when someone requests it | Be notified when an item matches your need |
| Receive a thank-you note | Say thank you, with or without anonymous publication |

Once a request is accepted, the two people can write to each other, see the route between them if they wish, and each confirm the handover.

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/trouver.jpg" alt="Finding an item"><br><sub>Finding an item</sub></td>
    <td width="50%"><img src="docs/screenshots/messages.jpg" alt="Messages"><br><sub>Messages, open once the donor accepts</sub></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/arabe.jpg" alt="The app in Arabic"><br><sub>The same page in Arabic, right to left</sub></td>
    <td><img src="docs/screenshots/mobile.jpg" alt="On a phone"><br><sub>On a phone</sub></td>
  </tr>
</table>

## Designed for the people who need it

- **Two languages**, including simple Arabic: pages, errors, notifications and emails.
- **Privacy**: phone number, email and date of birth are not shown to other members; GPS location is removed from photos; sharing your position is a choice, approximate by default and erased after the handover.
- **Safety**: you can only write to someone once the donor has accepted. An item reported by three members is hidden until it is reviewed. Administrators are notified of every report, of handovers stuck for two weeks, and get a daily summary of new members.
- **Simplicity**: large buttons, and ready-made sentences for people who find writing difficult.
- **Installable**: on Android and computers, the browser offers to install EduDon like an app (icon on the home screen, full screen). iPhone users are shown how to add it from the Share menu. Screens open without a connection, and a new version is announced with a reload button.

## Architecture

```mermaid
flowchart LR
  N["Browser"] --> W["nginx<br/>Angular 21"]
  W -- "/api" --> B["Spring Boot 3.5<br/>Java 21"]
  B --> D[("PostgreSQL")]
  B --> F["Photos"]
  B --> M["Emails (SMTP)"]
  N -. "map and route" .-> O["OpenStreetMap · OSRM"]
```

| Folder | Contents |
|---|---|
| [`backend/`](backend) | REST API, JWT security, Flyway migrations |
| [`frontend/`](frontend) | Angular application, translations, nginx configuration |
| [`docs/`](docs) | Deployment guide and screenshots |

## Getting started

### With Docker

```bash
cp .env.example .env     # fill in POSTGRES_PASSWORD, JWT_SECRET and ADMIN_PASSWORD
docker compose up -d --build
```

The app is then available at http://localhost. Full guide (in French): [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

### For development

You need Java 21, Node 22 or newer (CI uses 24) and PostgreSQL 16 or newer.

```bash
createdb -U postgres smartschool_donate

cd backend
./mvnw spring-boot:run   # http://localhost:8081/api (mvnw.cmd on Windows)
```

In another terminal:

```bash
cd frontend
npm ci
npm start                # http://localhost:4200
```

The installable-app part (service worker) only runs in a production build (`npm run build`), served over HTTPS or on localhost; `npm start` leaves it off so you always see your latest code.

Flyway creates the tables on first start. Without `ADMIN_PASSWORD`, the first administrator gets a random password, shown only once in the logs.

## Quality

- `npm run build` fails if a text is not translated.
- A test fails if a server message has no Arabic version.
- Frontend unit tests: `cd frontend && npm test`.
- On every push to GitHub: build, backend and frontend tests, and Docker images.

## Contributing and reporting

[Contribution guide (in French)](CONTRIBUTING.md) · [Report a security vulnerability (in French)](SECURITY.md)
