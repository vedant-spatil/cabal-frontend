# cabal-frontend

React + Three.js frontend for the Cabal red team orchestrator.

## Stack

- **React 19** + TypeScript
- **@react-three/fiber** + **@react-three/drei** — Three.js in React
- **JetBrains Mono** — monospace throughout (load-bearing, not decorative)
- Native browser **WebSocket** — single persistent connection per scan session

## Dev setup

```bash
cp .env.example .env
npm install
npm run dev          # http://localhost:3000
```

## Environment variables

| Variable        | Default                    | Purpose                  |
|-----------------|----------------------------|--------------------------|
| `VITE_API_URL`  | `http://localhost:8000`    | REST API base            |
| `VITE_WS_URL`   | `ws://localhost:8000`      | WebSocket base           |

## WebSocket event protocol

The frontend expects a single WebSocket at `/ws/session/{scan_id}`.
All messages are JSON with the shape `{ type, scan_id, timestamp, payload }`.

Supported event types (defined in `src/types/index.ts`):
- `agent_thought` — streaming token from an agent
- `tool_call` / `tool_result` — MCP tool activity
- `finding_created` — new vulnerability, triggers graph pulse + severity badge
- `graph_update` — node/link deltas applied incrementally to the 3D scene
- `phase_change` — recon → vuln → auth → report
- `scan_complete` / `scan_error`

## Structure

```
src/
├── types/index.ts          — all shared TS types
├── hooks/
│   ├── useWebSocket.ts     — persistent WS connection
│   └── useScan.ts          — scan lifecycle + event routing
├── components/
│   ├── chat/
│   │   ├── ChatPanel.tsx   — full chat UI (messages + inputs)
│   │   └── ChatBubble.tsx  — individual message row
│   └── graph/
│       ├── GraphScene.tsx  — Three.js canvas + nodes + edges
│       └── GraphLegend.tsx — colour key overlay
├── styles/global.css       — all styling (tokens, layout, components)
└── App.tsx                 — 40/60 split layout
```