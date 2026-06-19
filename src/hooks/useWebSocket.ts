import { useEffect, useRef, useCallback, useState } from 'react'
import type { WsEvent, WsEventType } from '@/types'

type Handler<T = unknown> = (payload: T, event: WsEvent) => void
type HandlerMap = Partial<Record<WsEventType, Handler<any>>>

interface UseWebSocketOptions {
  scanId: string | null
  onEvent: HandlerMap
  onOpen?: () => void
  onClose?: () => void
  onError?: (e: Event) => void
}

const WS_BASE = import.meta.env.VITE_WS_URL ?? 'ws://localhost:8000'

export function useWebSocket({ scanId, onEvent, onOpen, onClose, onError }: UseWebSocketOptions) {
  const wsRef = useRef<WebSocket | null>(null)
  const handlersRef = useRef<HandlerMap>(onEvent)
  const [connected, setConnected] = useState(false)

  // Keep handlers ref fresh without triggering reconnect
  useEffect(() => { handlersRef.current = onEvent })

  const connect = useCallback((id: string) => {
    const wsUrl = `${WS_BASE}/ws/session/${id}`
    console.log(`[cabal:useWebSocket] connect() called — scan_id=${id}, url=${wsUrl}`)
    // Tear down any existing connection cleanly
    if (wsRef.current) {
      console.debug('[cabal:useWebSocket] tearing down existing connection before reconnect')
      wsRef.current.onclose = null
      wsRef.current.close()
    }

    const ws = new WebSocket(wsUrl)
    wsRef.current = ws

    ws.onopen = () => {
      console.log('[cabal:useWebSocket] ws.onopen — connection established')
      setConnected(true)
      onOpen?.()
    }

    ws.onmessage = (e: MessageEvent) => {
      let event: WsEvent
      try {
        event = JSON.parse(e.data)
      } catch {
        console.warn('[cabal:useWebSocket] non-JSON message received', e.data)
        return
      }
      console.debug(`[cabal:useWebSocket] ws.onmessage — type=${event.type}`, event.payload)
      const handler = handlersRef.current[event.type]
      if (!handler) {
        console.warn(`[cabal:useWebSocket] no handler registered for event type "${event.type}"`)
      }
      handler?.(event.payload, event)
    }

    ws.onerror = (e) => {
      console.warn('[cabal:useWebSocket] ws.onerror — WebSocket error', e)
      onError?.(e)
    }

    ws.onclose = (ev) => {
      console.log(`[cabal:useWebSocket] ws.onclose — code=${ev.code}, reason="${ev.reason}", wasClean=${ev.wasClean}`)
      setConnected(false)
      onClose?.()
    }
  }, [onOpen, onClose, onError])

  const disconnect = useCallback(() => {
    console.log('[cabal:useWebSocket] disconnect() called')
    wsRef.current?.close()
    wsRef.current = null
    setConnected(false)
  }, [])

  const send = useCallback((data: unknown) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      console.debug('[cabal:useWebSocket] send()', data)
      wsRef.current.send(JSON.stringify(data))
    } else {
      console.warn('[cabal:useWebSocket] send() called but WebSocket not OPEN — readyState=', wsRef.current?.readyState)
    }
  }, [])

  // Auto-connect when scanId changes
  useEffect(() => {
    if (scanId) {
      connect(scanId)
    } else {
      disconnect()
    }
    return () => disconnect()
  }, [scanId]) // eslint-disable-line

  return { connected, send, disconnect }
}
