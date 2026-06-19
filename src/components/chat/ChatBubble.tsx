import type { ChatMessage } from '@/types'
import clsx from 'clsx'

const SEVERITY_CLASS: Record<string, string> = {
  CRITICAL: 'msg-critical',
  HIGH:     'msg-high',
  MEDIUM:   'msg-medium',
  LOW:      'msg-low',
  INFO:     'msg-info',
}

interface Props { message: ChatMessage }

export function ChatBubble({ message: m }: Props) {
  console.debug(`[cabal:ChatBubble] render — role=${m.role}, agent=${m.agent ?? 'n/a'}, content="${m.content.slice(0, 60)}${m.content.length > 60 ? '…' : ''}"`)
  const isUser   = m.role === 'user'
  const isTool   = m.role === 'tool'
  const isSystem = m.role === 'system'

  return (
    <div className={clsx('msg-row', {
      'msg-row--user':   isUser,
      'msg-row--tool':   isTool,
      'msg-row--system': isSystem,
      'msg-row--agent':  m.role === 'agent',
      ...(m.severity ? { [SEVERITY_CLASS[m.severity]]: true } : {}),
    })}>

      {/* Role label */}
      {!isUser && (
        <div className="msg-label">
          {isTool && m.tool
            ? <><span className="msg-agent">{m.agent}</span> <span className="msg-tool">:{m.tool}</span></>
            : <span className="msg-agent">{m.role === 'agent' ? m.agent : 'system'}</span>
          }
        </div>
      )}

      {/* Content */}
      <div className={clsx('msg-bubble', {
        'msg-bubble--user':   isUser,
        'msg-bubble--tool':   isTool,
        'msg-bubble--system': isSystem,
        'msg-bubble--agent':  m.role === 'agent',
        ...(m.severity ? { [`msg-bubble--${m.severity.toLowerCase()}`]: true } : {}),
      })}>
        <span className="msg-text">
          {m.content}
          {m.streaming && <span className="msg-cursor">▋</span>}
        </span>
      </div>

      {/* Timestamp */}
      <div className="msg-time">
        {m.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
      </div>
    </div>
  )
}
