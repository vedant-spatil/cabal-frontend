import { Suspense } from 'react'
import { useScan } from '@/hooks/useScan'
import { ChatPanel } from '@/components/chat/ChatPanel'
import { GraphScene } from '@/components/graph/GraphScene'
import { GraphLegend } from '@/components/graph/GraphLegend'

function GraphFallback() {
  return (
    <div className="graph-fallback">
      <div className="graph-fallback-ring" />
      <span className="graph-fallback-text">initialising 3D renderer…</span>
    </div>
  )
}

export default function App() {
  const { scan, messages, graphData, newFinding, connected, startScan, stopScan, sendUserMessage } = useScan()

  console.log(`[cabal:App] render — nodes=${graphData.nodes.length}, links=${graphData.links.length}, phase=${scan.phase}, running=${scan.running}, connected=${connected}`)

  return (
    <div className="layout">
      {/* ── Scanline overlay (CRT texture aesthetic risk) ── */}
      <div className="scanlines" aria-hidden="true" />

      {/* ── Left: chat ── */}
      <aside className="layout-chat">
        <ChatPanel
          messages={messages}
          scan={scan}
          connected={connected}
          onStart={startScan}
          onStop={stopScan}
          onSendMessage={sendUserMessage}
        />
      </aside>

      {/* ── Right: 3D graph ── */}
      <main className="layout-graph">
        <Suspense fallback={<GraphFallback />}>
          <GraphScene data={graphData} newFinding={newFinding} />
        </Suspense>

        <GraphLegend />

        {/* Empty state */}
        {graphData.nodes.length === 0 && !scan.running && (
          <div className="graph-empty">
            <p className="graph-empty-label">attack surface graph</p>
            <p className="graph-empty-hint">nodes will appear as agents discover assets</p>
          </div>
        )}
      </main>
    </div>
  )
}
