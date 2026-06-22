import { Suspense, useEffect, useState } from 'react'
import { useScan } from '@/hooks/useScan'
import { ChatPanel } from '@/components/chat/ChatPanel'
import { GraphScene } from '@/components/graph/GraphScene'
import { GraphLegend } from '@/components/graph/GraphLegend'

function GraphFallback() {
  return (
    <div className="graph-fallback">
      <div className="graph-fallback-ring" />
      <span className="graph-fallback-text">initialising 3D renderer...</span>
    </div>
  )
}

export default function App() {
  const { scan, messages, graphData, newFinding, connected, startScan, stopScan, sendUserMessage } = useScan()
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    const saved = localStorage.getItem('cabal-theme')
    if (saved === 'dark' || saved === 'light') return saved
    return window.matchMedia?.('(prefers-color-scheme: light)').matches ? 'light' : 'dark'
  })

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    localStorage.setItem('cabal-theme', theme)
  }, [theme])

  console.log(`[cabal:App] render — nodes=${graphData.nodes.length}, links=${graphData.links.length}, phase=${scan.phase}, running=${scan.running}, connected=${connected}`)

  return (
    <div className="layout">
      <div className="scanlines" aria-hidden="true" />

      <aside className="layout-chat">
        <ChatPanel
          messages={messages}
          scan={scan}
          connected={connected}
          theme={theme}
          onToggleTheme={() => setTheme(t => (t === 'dark' ? 'light' : 'dark'))}
          onStart={startScan}
          onStop={stopScan}
          onSendMessage={sendUserMessage}
        />
      </aside>

      <main className="layout-graph">
        <Suspense fallback={<GraphFallback />}>
          <GraphScene data={graphData} newFinding={newFinding} />
        </Suspense>

        <GraphLegend />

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
