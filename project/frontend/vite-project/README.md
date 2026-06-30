# Frontend — Document Intelligence System

React 19 + Vite + Tailwind CSS v4 single-page app for the Document Intelligence
System. Talks to the FastAPI backend through a `/api` proxy.

## Requirements

- Node.js 18+ (Node 25 verified)
- npm

## Setup

```bash
cd frontend/vite-project

# Install dependencies (first time only)
npm install
```

## Run (development)

```bash
npm run dev
```

Open http://localhost:5173

The dev server proxies all `/api/*` requests to the backend at
`http://localhost:8000` (configured in [vite.config.js](vite.config.js)), so
**start the backend first** (see `../../backend/README.md`).

## Build (production)

```bash
npm run build     # outputs to dist/
npm run preview   # preview the production build locally
```

When serving the production `dist/` behind your own web server, make sure
`/api` is proxied to the backend (the Vite dev proxy only applies to `npm run
dev`).

## Scripts

| Command           | What it does                          |
| ----------------- | ------------------------------------- |
| `npm run dev`     | Start Vite dev server (HMR) on :5173  |
| `npm run build`   | Production build into `dist/`         |
| `npm run preview` | Serve the built `dist/` locally       |
| `npm run lint`    | Run ESLint                            |

## Tech / dependencies

| Package            | Purpose                          |
| ------------------ | -------------------------------- |
| react, react-dom   | UI library                       |
| react-router-dom   | Client-side routing              |
| tailwindcss (v4)   | Styling via `@tailwindcss/vite`  |
| lucide-react       | Icons                            |
| vite               | Dev server + bundler             |

## Project structure

```
src/
├── main.jsx              # Entry point — mounts <App/> inside <BrowserRouter>
├── App.jsx               # Header + route definitions
├── api.js                # fetch wrapper around the backend API
├── index.css             # Tailwind import + base styles
├── pages/
│   ├── Dashboard.jsx     # Groups + PCs overview, create group/PC
│   ├── PCDetail.jsx      # Upload files, list documents, start a scan
│   └── Results.jsx       # Polls the scan session, renders ranked results
└── components/
    ├── GroupCard.jsx     # A group with its PCs + "Add PC"
    ├── PCCard.jsx        # A single PC entry
    ├── FileUpload.jsx    # Drag & drop / browse upload (files or ZIP)
    ├── KeywordModal.jsx  # Pick preset tags + add custom keywords
    ├── ScanResults.jsx   # Overall summary + per-keyword breakdown tables
    └── Modal.jsx         # Reusable modal shell
```

## Routes

| Path                                | Screen                           |
| ----------------------------------- | -------------------------------- |
| `/`                                 | Dashboard (groups & PCs)         |
| `/pc/:pcId`                         | PC detail (upload + process)     |
| `/pc/:pcId/results/:sessionId`      | Scan results (polls, then shows) |

## Configuration

The backend URL is proxied, not hard-coded. To point at a different backend,
edit the `server.proxy` target in [vite.config.js](vite.config.js):

```js
server: {
  proxy: { '/api': 'http://localhost:8000' },
}
```
