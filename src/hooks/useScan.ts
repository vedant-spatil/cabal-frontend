import { useState, useCallback, useRef, useEffect } from 'react'
import { useWebSocket } from './useWebSocket'
import type {
  ScanState, ScanPhase, ChatMessage, GraphData, GraphNode, GraphLink,
  AgentThoughtPayload, ToolCallPayload, ToolResultPayload,
  FindingPayload, GraphUpdatePayload, PhaseChangePayload, WsEvent,
} from '@/types'

const API = import.meta.env.VITE_API_URL ?? 'http://localhost:8000'

function uid() {
  return Math.random().toString(36).slice(2, 10)
}

export function useScan() {
  console.log('[cabal:useScan] hook initialising')
  const [scan, setScan] = useState<ScanState>({
    scanId: null,
    phase: 'idle',
    targetUrl: '',
    running: false,
    findingCounts: { CRITICAL: 0, HIGH: 0, MEDIUM: 0, LOW: 0, INFO: 0 },
  })
  console.debug('[cabal:useScan] initial scan state:', { scanId: null, phase: 'idle', running: false })

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'system',
      content: 'Cabal is ready. Enter a target to begin.',
      timestamp: new Date(),
    },
  ])

  const [graphData, setGraphData] = useState<GraphData>({ nodes: [], links: [] })
  const [newFinding, setNewFinding] = useState<FindingPayload | null>(null)

  // Load graph data from the REST API when the scanId is set
  useEffect(() => {
    if (!scan.scanId) {
      console.debug('[cabal:useScan] useEffect(fetchGraph) skipped — no scanId')
      return
    }
    const fetchGraph = async () => {
      console.log(`[cabal:useScan] fetching graph data for scanId=${scan.scanId}`)
      try {
        const res = await fetch(`${API}/graph/${scan.scanId}`)
        if (res.ok) {
          const data = await res.json()
          console.log(`[cabal:useScan] graph fetch OK — nodes=${data.nodes?.length ?? 0}, links=${data.links?.length ?? 0}`)
          setGraphData(data)
        } else {
          console.warn(`[cabal:useScan] graph fetch returned status ${res.status}`)
        }
      } catch (err) {
        console.warn('[cabal:useScan] graph fetch FAILED:', err)
      }
    }
    fetchGraph()
  }, [scan.scanId])

  // Track streaming message id so we can append tokens to it
  const streamingIdRef = useRef<Record<string, string>>({})

  // ── Message helpers ──────────────────────────────────────────────────────

  const pushMessage = useCallback((msg: Omit<ChatMessage, 'id' | 'timestamp'>) => {
    setMessages(prev => [...prev, { ...msg, id: uid(), timestamp: new Date() }])
  }, [])

  const appendToken = useCallback((agent: string, token: string, done: boolean) => {
    const key = `stream-${agent}`
    setMessages(prev => {
      const existingId = streamingIdRef.current[key]
      if (!existingId) {
        // Start a new streaming message
        const id = uid()
        streamingIdRef.current[key] = id
        return [...prev, {
          id, role: 'agent', agent, content: token,
          streaming: !done, timestamp: new Date(),
        }]
      }
      // Append to the existing streaming message
      return prev.map(m =>
        m.id === existingId
          ? { ...m, content: m.content + token, streaming: !done }
          : m
      )
    })
    if (done) delete streamingIdRef.current[key]
  }, [])

  // ── WS event handlers ────────────────────────────────────────────────────

  const { connected, send } = useWebSocket({
    scanId: scan.scanId,

    onEvent: {
      agent_thought: (p: AgentThoughtPayload) => {
        console.debug(`[cabal:useScan] WS event=agent_thought — agent=${p.agent}, done=${p.done}, token_len=${p.token.length}`)
        appendToken(p.agent, p.token, p.done)
      },

      tool_call: (p: ToolCallPayload) => {
        console.log(`[cabal:useScan] WS event=tool_call — agent=${p.agent}, tool=${p.tool}`, p.args)
        pushMessage({
          role: 'tool',
          agent: p.agent,
          tool: p.tool,
          content: `→ ${p.tool}(${JSON.stringify(p.args)})`,
        })
      },

      tool_result: (p: ToolResultPayload) => {
        console.log(`[cabal:useScan] WS event=tool_result — agent=${p.agent}, tool=${p.tool}, success=${p.success}`)
        pushMessage({
          role: 'tool',
          agent: p.agent,
          tool: p.tool,
          content: p.success ? `✓ ${p.summary}` : `✗ ${p.summary}`,
        })
      },

      finding_created: (p: FindingPayload) => {
        console.log(`[cabal:useScan] WS event=finding_created — severity=${p.severity}, type=${p.vuln_type}, endpoint=${p.endpoint}`)
        pushMessage({
          role: 'system',
          content: `[${p.severity}] ${p.vuln_type} — ${p.endpoint}`,
          severity: p.severity,
        })
        setScan(s => ({
          ...s,
          findingCounts: {
            ...s.findingCounts,
            [p.severity]: (s.findingCounts[p.severity] ?? 0) + 1,
          },
        }))
        setNewFinding(p)
        setTimeout(() => setNewFinding(null), 2000)
      },

      graph_update: (p: GraphUpdatePayload) => {
        const incomingNodes = p.nodes?.length ?? 0
        const incomingLinks = p.links?.length ?? 0
        console.log(`[cabal:useScan] WS event=graph_update — incoming nodes=${incomingNodes}, links=${incomingLinks}`)

        // Bug 4: Diagnostic — warn if nodes arrived but links are empty
        if (incomingNodes > 0 && incomingLinks === 0) {
          console.warn('[cabal:useScan] graph_update WARNING: nodes received but links=0. Possible serialization or relationship extraction bug on backend.', p)
        }
        // Bug 4: Warn on completely empty payload (no-op update)
        if (incomingNodes === 0 && incomingLinks === 0) {
          console.warn('[cabal:useScan] graph_update WARNING: empty payload received — both nodes and links are 0.', p)
        }

        setGraphData(prev => ({
          nodes: mergeNodes(prev.nodes, p.nodes ?? []),
          links: mergeLinks(prev.links, p.links ?? []),
        }))
      },

      phase_change: (p: PhaseChangePayload, ev: WsEvent) => {
        console.log(`[cabal:useScan] WS event=phase_change — from=${p.from} to=${p.to}`)
        setScan(s => ({ ...s, phase: p.to as ScanPhase }))
        pushMessage({
          role: 'system',
          content: `Phase: ${p.from} → ${p.to}`,
        })
      },

      scan_complete: () => {
        console.log('[cabal:useScan] WS event=scan_complete')
        setScan(s => ({ ...s, phase: 'done', running: false }))
        pushMessage({ role: 'system', content: 'Scan complete.' })
      },

      scan_error: (p: { message: string }) => {
        console.warn(`[cabal:useScan] WS event=scan_error — ${p.message}`)
        setScan(s => ({ ...s, phase: 'error', running: false }))
        pushMessage({ role: 'system', content: `Error: ${p.message}` })
      },
    },

    onOpen: () =>
      pushMessage({ role: 'system', content: 'Connected to Cabal backend.' }),

    onClose: () =>
      pushMessage({ role: 'system', content: 'Disconnected.' }),
  })

  // ── Scan actions ─────────────────────────────────────────────────────────

  const startScan = useCallback(async (targetUrl: string) => {
    console.log(`[cabal:useScan] startScan() called — targetUrl=${targetUrl}`)
    setMessages([{
      id: 'welcome', role: 'system',
      content: `Starting scan on ${targetUrl} …`,
      timestamp: new Date(),
    }])
    setGraphData({ nodes: [], links: [] })
    streamingIdRef.current = {}

    try {
      const res = await fetch(`${API}/api/scan/start`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ target_url: targetUrl }),
      })

      if (!res.ok) {
        const details = await res.text()
        throw new Error(details || `HTTP ${res.status}`)
      }

      const { scan_id } = await res.json()
      if (!scan_id) {
        throw new Error('Backend did not return a scan_id')
      }

      console.log(`[cabal:useScan] startScan() received scan_id=${scan_id}`)
      setScan(s => ({
        ...s,
        scanId: scan_id,
        targetUrl,
        phase: 'recon',
        running: true,
        findingCounts: { CRITICAL: 0, HIGH: 0, MEDIUM: 0, LOW: 0, INFO: 0 },
      }))
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to start scan'
      console.warn('[cabal:useScan] startScan() failed:', message)
      setScan(s => ({
        ...s,
        scanId: null,
        targetUrl,
        phase: 'error',
        running: false,
      }))
      pushMessage({ role: 'system', severity: 'HIGH', content: `Scan start failed: ${message}` })
    }
  }, [])

  const stopScan = useCallback(async () => {
    console.log(`[cabal:useScan] stopScan() called — scanId=${scan.scanId}`)
    if (!scan.scanId) {
      console.warn('[cabal:useScan] stopScan() aborted — no scanId')
      return
    }
    await fetch(`${API}/api/scan/${scan.scanId}/stop`, { method: 'POST' })
    setScan(s => ({ ...s, running: false, phase: 'idle' }))
  }, [scan.scanId])

  const sendUserMessage = useCallback((text: string) => {
    console.log(`[cabal:useScan] sendUserMessage() — text="${text.slice(0, 80)}${text.length > 80 ? '…' : ''}"`)
    pushMessage({ role: 'user', content: text })
    send({ type: 'user_message', text })
  }, [pushMessage, send])

  return {
    scan, messages, graphData, newFinding,
    connected, startScan, stopScan, sendUserMessage,
  }
}

// ── Graph merge helpers ───────────────────────────────────────────────────

function mergeNodes(existing: GraphNode[], incoming: GraphNode[]): GraphNode[] {
  const map = new Map(existing.map(n => [n.id, n]))
  incoming.forEach(n => {
    if (!map.has(n.id)) map.set(n.id, n)
    else map.set(n.id, { ...map.get(n.id)!, ...n })
  })
  const merged = Array.from(map.values())
  console.debug(`[cabal:useScan] mergeNodes — existing=${existing.length}, incoming=${incoming.length}, merged=${merged.length}`)
  return merged
}

function mergeLinks(existing: GraphLink[], incoming: GraphLink[]): GraphLink[] {
  const key = (l: GraphLink) => `${l.source}→${l.type}→${l.target}`
  const set = new Set(existing.map(key))
  const merged = [...existing, ...incoming.filter(l => !set.has(key(l)))]
  console.debug(`[cabal:useScan] mergeLinks — existing=${existing.length}, incoming=${incoming.length}, merged=${merged.length}`)
  return merged
}
