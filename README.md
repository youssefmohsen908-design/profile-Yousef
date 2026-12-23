<div align="center">

# Youssef Mohsen Portfolio

**A bilingual (Arabic / English) portfolio with its own admin dashboard and API**

![Next.js](https://img.shields.io/badge/Next.js-15-000?logo=nextdotjs)
![React](https://img.shields.io/badge/React-19-20232a?logo=react)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript&logoColor=white)
![MySQL](https://img.shields.io/badge/MySQL-8-4479a1?logo=mysql&logoColor=white)
![License](https://img.shields.io/badge/license-MIT-green)

</div>

## Features
| Visitors | Admin | Security |
|---|---|---|
| Arabic and English, RTL and LTR | Edit all page content | Email and password |
| Projects gallery and order requests | Upload images and video | CSRF token, strict cookies |
| Services, experience, certificates | Read messages and orders | Rate limits, 5 messages per phone daily |
| Keyword-based site assistant | Change password, sign out everywhere | Input allow-list, upload type checks |

## Architecture
One Node.js application, so it fits a single hosting slot.

```mermaid
flowchart LR
  V[Visitor] --> F[frontend]
  A[Admin] --> D[admin]
  F --> API[backend /api/v1]
  D --> API
  API --> DB[(MySQL)]
  API --> M[Brevo email]
```

## Project structure
```
src/
├── frontend/   Public portfolio: page, components, styles
├── admin/      Login, dashboard, password form
├── backend/    API, database, validation, uploads, moderation
├── shared/     Browser API client
└── app/        Next.js routes (thin entry files only)
public/         Images
tests/          Unit tests
scripts/        Encrypted database backup
docs/           Deployment and recovery guide
```

## Quick start
Needs Node.js 22 and MySQL 8.

```bash
cp .env.example .env.local   # then fill in the values
npm install
npm run dev                  # http://localhost:3000, admin at /admin/login
```

| Command | Purpose |
|---|---|
| `npm test` | Unit tests |
| `npm run build` | Production build |
| `npm run typecheck` | TypeScript check |
| `npm start` | Run the built app |

## Documentation
- [Deployment, backups and known limitations](docs/DEPLOYMENT.md)
- [Security policy](SECURITY.md)
