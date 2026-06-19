import { useRef, useEffect, useState, type KeyboardEvent } from 'react'
import { Send, Square, Play, Wifi, WifiOff } from 'lucide-react'
import type { ChatMessage, ScanState } from '@/types'
import { ChatBubble } from './ChatBubble'

interface Props {
  messages: ChatMessage[]
  scan: ScanState
  connected: boolean
  onStart: (url: string) => void
  onStop: () => void
  onSendMessage: (text: string) => void
}

export function ChatPanel({ messages, scan, connected, onStart, onStop, onSendMessage }: Props) {
  const bottomRef  = useRef<HTMLDivElement>(null)
  const inputRef   = useRef<HTMLInputElement>(null)
  const [input, setInput] = useState('')
  const [targetUrl, setTargetUrl] = useState('')

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    console.debug(`[cabal:ChatPanel] messages updated — count=${messages.length}`)
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const handleSend = () => {
    const text = input.trim()
    if (!text) return
    console.log(`[cabal:ChatPanel] onSendMessage — text="${text.slice(0, 80)}${text.length > 80 ? '…' : ''}"`)
    onSendMessage(text)
    setInput('')
  }

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  const handleStart = () => {
    const url = targetUrl.trim()
    if (!url) return
    console.log(`[cabal:ChatPanel] onStart called — url=${url}`)
    onStart(url)
  }

  const PHASE_COLORS: Record<string, string> = {
    idle:   '#6b7280',
    recon:  '#38bdf8',
    vuln:   '#f59e0b',
    auth:   '#818cf8',
    report: '#34d399',
    done:   '#00f5d4',
    error:  '#ef4444',
  }

  return (
    <div className="chat-panel">

      {/* ── Header ── */}
      <div className="chat-header">
        <div className="chat-header-left">
          <span className="chat-title">CABAL</span>
          <span className="chat-subtitle">red team orchestrator</span>
        </div>
        <div className="chat-header-right">
          <div className="conn-badge">
            {connected
              ? <Wifi size={12} className="conn-icon conn-icon--on"  />
              : <WifiOff size={12} className="conn-icon conn-icon--off" />}
          </div>
          <div
            className="phase-badge"
            style={{ color: PHASE_COLORS[scan.phase] ?? '#6b7280',
                     borderColor: PHASE_COLORS[scan.phase] ?? '#6b7280' }}
          >
            {scan.phase.toUpperCase()}
          </div>
        </div>
      </div>

      {/* ── Findings bar ── */}
      {scan.running && (
        <div className="findings-bar">
          {(['CRITICAL','HIGH','MEDIUM','LOW'] as const).map(sev => (
            scan.findingCounts[sev] > 0 && (
              <span key={sev} className={`findings-badge findings-badge--${sev.toLowerCase()}`}>
                {sev[0]}{scan.findingCounts[sev]}
              </span>
            )
          ))}
          {scan.targetUrl && (
            <span className="findings-target">{scan.targetUrl}</span>
          )}
        </div>
      )}

      {/* ── Messages ── */}
      <div className="chat-messages">
        {messages.map(m => <ChatBubble key={m.id} message={m} />)}
        <div ref={bottomRef} />
      </div>

      {/* ── Target input (only when idle) ── */}
      {!scan.running && (
        <div className="target-row">
          <input
            className="target-input"
            placeholder="https://target.localhost:8080"
            value={targetUrl}
            onChange={e => setTargetUrl(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleStart()}
          />
          <button
            className="btn-start"
            onClick={handleStart}
            disabled={!targetUrl.trim()}
          >
            <Play size={14} />
            <span>Scan</span>
          </button>
        </div>
      )}

      {/* ── Chat input (when scan is running) ── */}
      {scan.running && (
        <div className="chat-input-row">
          <button className="btn-stop" onClick={() => { console.log('[cabal:ChatPanel] onStop called'); onStop() }} title="Stop scan">
            <Square size={14} />
          </button>
          <input
            ref={inputRef}
            className="chat-input"
            placeholder="Ask the agents…"
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
          />
          <button className="btn-send" onClick={handleSend} disabled={!input.trim()}>
            <Send size={14} />
          </button>
        </div>
      )}

    </div>
  )
}
