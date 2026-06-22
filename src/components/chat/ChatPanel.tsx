import { useRef, useEffect, useState, type KeyboardEvent } from 'react'
import { Send, Square, Play, Wifi, WifiOff, MoonStar, SunMedium } from 'lucide-react'
import type { ChatMessage, ScanState } from '@/types'
import { ChatBubble } from './ChatBubble'

interface Props {
  messages: ChatMessage[]
  scan: ScanState
  connected: boolean
  theme: 'dark' | 'light'
  onToggleTheme: () => void
  onStart: (url: string) => void
  onStop: () => void
  onSendMessage: (text: string) => void
}

export function ChatPanel({ messages, scan, connected, theme, onToggleTheme, onStart, onStop, onSendMessage }: Props) {
  const bottomRef = useRef<HTMLDivElement>(null)
  const [input, setInput] = useState('')
  const [targetUrl, setTargetUrl] = useState('')

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const handleSend = () => {
    const text = input.trim()
    if (!text) return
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
      <div className="chat-header">
        <div className="chat-header-left">
          <span className="chat-title">CABAL</span>
          <span className="chat-subtitle">red team orchestrator</span>
        </div>
        <div className="chat-header-right">
          <button className="theme-toggle" onClick={onToggleTheme} type="button" aria-label="Toggle theme">
            {theme === 'dark' ? <SunMedium size={14} /> : <MoonStar size={14} />}
            <span>{theme === 'dark' ? 'Light' : 'Dark'}</span>
          </button>
          <div className="conn-badge">
            {connected
              ? <Wifi size={12} className="conn-icon conn-icon--on" />
              : <WifiOff size={12} className="conn-icon conn-icon--off" />}
          </div>
          <div
            className="phase-badge"
            style={{ color: PHASE_COLORS[scan.phase] ?? '#6b7280', borderColor: PHASE_COLORS[scan.phase] ?? '#6b7280' }}
          >
            {scan.phase.toUpperCase()}
          </div>
        </div>
      </div>

      {scan.running && (
        <div className="findings-bar">
          {(['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'] as const).map(sev => (
            scan.findingCounts[sev] > 0 && (
              <span key={sev} className={`findings-badge findings-badge--${sev.toLowerCase()}`}>
                {sev[0]}{scan.findingCounts[sev]}
              </span>
            )
          ))}
          {scan.targetUrl && <span className="findings-target">{scan.targetUrl}</span>}
        </div>
      )}

      <div className="chat-messages">
        {messages.map(m => <ChatBubble key={m.id} message={m} />)}
        <div ref={bottomRef} />
      </div>

      {!scan.running && (
        <div className="target-row">
          <input
            className="target-input"
            placeholder="https://target.localhost:8080"
            value={targetUrl}
            onChange={e => setTargetUrl(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleStart()}
          />
          <button className="btn-start" onClick={handleStart} disabled={!targetUrl.trim()}>
            <Play size={14} />
            <span>Scan</span>
          </button>
        </div>
      )}

      {scan.running && (
        <div className="chat-input-row">
          <button className="btn-stop" onClick={onStop} title="Stop scan">
            <Square size={14} />
          </button>
          <input
            className="chat-input"
            placeholder="Ask the agents..."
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
