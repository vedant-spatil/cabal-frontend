// ── WebSocket event types ───────────────────────────────────────────────────
// Every message from cabal-backend is one of these shapes.

export type WsEventType =
  | 'agent_thought'      // agent reasoning token stream
  | 'tool_call'          // agent is invoking an MCP tool
  | 'tool_result'        // tool responded
  | 'finding_created'    // new vulnerability node in Neo4j
  | 'graph_update'       // node/link delta to add to the 3D scene
  | 'scan_started'
  | 'scan_complete'
  | 'scan_error'
  | 'phase_change'       // recon → vuln → auth → report

export interface WsEvent {
  type: WsEventType
  scan_id: string
  timestamp: string      // ISO-8601
  payload: unknown
}

// ── Payload shapes per event type ──────────────────────────────────────────

export interface AgentThoughtPayload {
  agent: string          // 'recon' | 'vuln' | 'auth' | 'report'
  token: string          // streaming chunk
  done: boolean
}

export interface ToolCallPayload {
  agent: string
  tool: string
  args: Record<string, unknown>
}

export interface ToolResultPayload {
  agent: string
  tool: string
  success: boolean
  summary: string        // short human-readable summary
  raw?: unknown
}

export interface FindingPayload {
  id: string
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | 'INFO'
  vuln_type: string
  endpoint: string
  description: string
  confirmed: boolean
  evidence?: Record<string, unknown>
}

export interface GraphUpdatePayload {
  nodes: GraphNode[]
  links: GraphLink[]
}

export interface PhaseChangePayload {
  from: string
  to: string
}

// ── Graph data model ───────────────────────────────────────────────────────

export type NodeLabel =
  | 'Target'
  | 'Port'
  | 'Endpoint'
  | 'Technology'
  | 'Finding'
  | 'CVE'
  | 'Parameter'

export interface GraphNode {
  id: string
  label: NodeLabel
  props: Record<string, unknown>
  // runtime fields added by the frontend scene
  x?: number
  y?: number
  z?: number
}

export interface GraphLink {
  source: string
  target: string
  type: string
}

export interface GraphData {
  nodes: GraphNode[]
  links: GraphLink[]
}

// ── Chat message model ─────────────────────────────────────────────────────

export type ChatRole = 'user' | 'agent' | 'system' | 'tool'

export interface ChatMessage {
  id: string
  role: ChatRole
  agent?: string
  content: string
  tool?: string
  severity?: FindingPayload['severity']
  timestamp: Date
  streaming?: boolean
}

// ── Scan state ─────────────────────────────────────────────────────────────

export type ScanPhase = 'idle' | 'recon' | 'vuln' | 'auth' | 'report' | 'done' | 'error'

export interface ScanState {
  scanId: string | null
  phase: ScanPhase
  targetUrl: string
  running: boolean
  findingCounts: Record<FindingPayload['severity'], number>
}
