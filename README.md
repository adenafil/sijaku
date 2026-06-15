# SIJAKU - Sistem Informasi Penjadwalan Kuliah UISI

Monorepo untuk sistem penjadwalan perkuliahan Universitas Internasional Semen Indonesia (UISI) menggunakan algoritma optimasi metaheuristik (Simulated Annealing + Tabu Search).

## 🏗️ Arsitektur

```
┌─────────────────────────────────────────────────────────────┐
│                        Client Layer                          │
│              TanStack Start + React + shadcn/ui             │
│                        (@sijaku/web)                        │
└───────────────────────────┬─────────────────────────────────┘
                            │ HTTPS / WebSocket
                            ▼
┌─────────────────────────────────────────────────────────────┐
│                        API Layer                             │
│                    NestJS + Prisma                          │
│                        (@sijaku/api)                        │
└───────────────────────────┬─────────────────────────────────┘
                            │ REST API
                            ▼
┌─────────────────────────────────────────────────────────────┐
│                      Worker Layer                            │
│       Bun + Simulated Annealing + Tabu Search               │
│                       (@sijaku/worker)                      │
└─────────────────────────────────────────────────────────────┘
```

## 📁 Struktur Project

```
sijaku/
├── apps/
│   ├── api/           # NestJS REST API (Port 3000)
│   ├── web/           # TanStack Start Frontend (Port 5173)
│   └── worker/        # Optimization Worker (Bun)
├── package.json       # Root workspace configuration
├── turbo.json         # Turborepo task pipeline
└── README.md         # This file
```

## 🚀 Tech Stack

| Layer | Technology | Purpose |
|-------|-----------|---------|
| **Frontend** | TanStack Start + React | Full-stack React dengan SSR |
| **UI** | shadcn/ui | Component library |
| **State** | TanStack Query | Server state management |
| **API** | NestJS | REST API framework |
| **ORM** | Prisma | Database ORM |
| **Database** | MySQL 8.0 | Primary database |
| **Worker** | Bun | Optimization runtime |
| **Algorithm** | SA + TS Hybrid | Metaheuristic optimization |
| **Monorepo** | Turborepo + Bun | Build system & workspace |

## 🛠️ Prerequisites

- [Bun](https://bun.sh) canary channel
- [Node.js](https://nodejs.org) (v20+) - untuk NestJS
- MySQL 8.0

This repository tracks Bun through `.bun-version`, which is currently set to
`canary`. Use Bun canary locally so your environment matches CI and the VPS
deploy target.

## 📦 Installation

```bash
# Clone repository
git clone git@github.com:adenafil/sijaku.git
cd sijaku

# Install dependencies
bun install --frozen-lockfile

# Setup environment
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env

# Setup database (jika belum ada)
bun run db:migrate
```

## 🏃 Development

### Run all apps (parallel)

```bash
bun run dev
```

Services akan berjalan di:
- Web: http://localhost:5173
- API: http://localhost:3000

### Run individual app

```bash
# Frontend only
bun run dev --filter=@sijaku/web

# API only
bun run dev --filter=@sijaku/api

# Worker only
bun run dev --filter=@sijaku/worker
```

## 🔨 Build

```bash
# Build all apps
bun run build

# Build specific app
bun run build --filter=@sijaku/web
```

## 🧪 Testing

```bash
# Run all tests
bun run test

# Run tests for specific app
bun run test --filter=@sijaku/api
```

## 📋 Available Scripts

| Command | Description |
|---------|-------------|
| `bun run dev` | Start all apps in development mode |
| `bun run build` | Build all apps for production |
| `bun run lint` | Run ESLint on all apps |
| `bun run lint:fix` | Run ESLint fixes on all apps |
| `bun run test` | Run tests on all apps |
| `bun run typecheck` | Run TypeScript type checking |
| `bun run boundaries` | Check Turborepo package boundaries |
| `bun run clean` | Clean build outputs |

CI runs `bun install --frozen-lockfile`, `bunx turbo run lint typecheck test
build --affected`, and `bunx turbo boundaries`. Keep Bun as the workspace
manager, use the version from `.bun-version`, and don't install dependencies
from package subdirectories with npm.

## 🎯 Features

### Core Features
- [x] Dashboard Analytics
- [x] Master Data Management (Dosen, MK, Ruang)
- [x] Import/Export Excel
- [x] Manual Schedule Editor (Drag-Drop)
- [x] Real-time Optimization Monitor
- [x] Schedule Visualization & Filter
- [x] System Performance Monitor

### Algorithm Features
- [x] Simulated Annealing v2.0
- [x] Embedded Tabu Search
- [x] Adaptive Reheating
- [x] Targeted Fix Operators
- [x] State Caching
- [x] Progress Tracking

## 📚 Documentation

- [PRD.md](./PRD.md) - Product Requirements Document
- [API Documentation](./apps/api/README.md)
- [Web Documentation](./apps/web/README.md)
- [Worker Documentation](./apps/worker/README.md)

## 🤝 Contributing

1. Fork repository
2. Create feature branch (`git checkout -b feature/amazing-feature`)
3. Commit changes (`git commit -m 'feat: add amazing feature'`)
4. Push to branch (`git push origin feature/amazing-feature`)
5. Open Pull Request

## 📝 License

This project is licensed under the MIT License.

## 👥 Team

- **Developer**: [adenafil](https://github.com/adenafil)
- **Institution**: Universitas Internasional Semen Indonesia (UISI)

---

<div align="center">
  <sub>Built with ❤️ using Turborepo + Bun</sub>
</div>
