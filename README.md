# Taskboard — Opgavestyring

Tilgængelig opgavestyring bygget til brugere med rystesygdom og hukommelsesbesvær. Next.js + Turso, deployet på Vercel.

## Features

- ✅ **Dagligt overblik** — åbner med "I dag"-visning med kun relevante opgaver
- ✅ **Store touch targets** — minimum 56px på alle interaktive elementer
- ✅ **Undo-slet** — 10 sekunders fortryd-mulighed i stedet for konfirm-dialog
- ✅ **Checklister** — nedbryd opgaver i delmål med progress-bar
- ✅ **Logbog / noter** — løbende noter med tidsstempel per opgave
- ✅ **Stemme-input** — indtal noter via mikrofon (Web Speech API, dansk)
- ✅ **Ekstra afstand** — 14px gap mellem interaktive elementer
- ✅ **Lyst, roligt design** — god kontrast, bløde farver
- ✅ **Auto-refresh** — opdaterer hvert 30. sekund

## Quick Setup

```bash
# Installer
npm install

# Opret database (lokal SQLite)
npm run db:setup

# Start
npm run dev
```

## Deploy til Vercel

1. Push til GitHub
2. Forbind med Vercel Dashboard
3. Tilføj environment variables:
   - `TURSO_DATABASE_URL` — fra `turso db show taskboard --url`
   - `TURSO_AUTH_TOKEN` — fra `turso db tokens create taskboard`

## Tech Stack

- **Frontend**: Next.js 14 + React 18 + TypeScript
- **Database**: Turso (SQLite on edge) / lokal SQLite til dev
- **Hosting**: Vercel
- **Stemme**: Web Speech API (da-DK)
