import { useRef, useMemo, useEffect } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { OrbitControls, Billboard, Text } from '@react-three/drei'
import * as THREE from 'three'
import type { GraphData, GraphNode, GraphLink, FindingPayload } from '@/types'

// ── Colour map ───────────────────────────────────────────────────────────
const NODE_COLOR: Record<string, string> = {
  Target:     '#00f5d4',   // cyan  — root
  Port:       '#38bdf8',   // sky blue
  Endpoint:   '#818cf8',   // indigo
  Technology: '#f59e0b',   // amber
  Finding:    '#ef4444',   // red
  CVE:        '#dc2626',   // bright red
  Parameter:  '#34d399',   // emerald
}

const SEVERITY_EMISSIVE: Record<string, string> = {
  CRITICAL: '#ef4444',
  HIGH:     '#f97316',
  MEDIUM:   '#eab308',
  LOW:      '#3b82f6',
  INFO:     '#6b7280',
}

const NODE_SIZE: Record<string, number> = {
  Target:     0.6,
  Port:       0.3,
  Endpoint:   0.25,
  Technology: 0.28,
  Finding:    0.4,
  CVE:        0.35,
  Parameter:  0.22,
}

// ── Layout: deterministic sphere distribution ────────────────────────────
function goldenLayout(nodes: GraphNode[]): Map<string, THREE.Vector3> {
  console.debug(`[cabal:GraphScene] goldenLayout() — positioning ${nodes.length} nodes`)
  const positions = new Map<string, THREE.Vector3>()
  const φ = Math.PI * (3 - Math.sqrt(5))
  nodes.forEach((node, i) => {
    if (node.label === 'Target') {
      positions.set(node.id, new THREE.Vector3(0, 0, 0))
      return
    }
    const r = 4 + Math.floor(i / 20) * 2.5
    const y = 1 - (i / (nodes.length - 1)) * 2
    const radius = Math.sqrt(1 - y * y)
    const θ = φ * i
    positions.set(node.id, new THREE.Vector3(
      r * radius * Math.cos(θ),
      r * y,
      r * radius * Math.sin(θ),
    ))
  })
  return positions
}

// ── Single node mesh ─────────────────────────────────────────────────────
function Node({
  node, position, isNew, isPulsing,
}: {
  node: GraphNode
  position: THREE.Vector3
  isNew: boolean
  isPulsing: boolean
}) {
  const meshRef = useRef<THREE.Mesh>(null!)
  const pulseRef = useRef(0)
  const color = NODE_COLOR[node.label] ?? '#94a3b8'
  const size  = NODE_SIZE[node.label]  ?? 0.25
  const severity = node.props?.severity as string | undefined
  const emissive = severity ? SEVERITY_EMISSIVE[severity] : color

  useFrame((_, delta) => {
    if (!meshRef.current) return
    const mat = meshRef.current.material as THREE.MeshStandardMaterial

    if (isPulsing) {
      pulseRef.current += delta * 4
      const pulse = Math.sin(pulseRef.current) * 0.5 + 0.5
      mat.emissiveIntensity = 0.4 + pulse * 1.6
      meshRef.current.scale.setScalar(1 + pulse * 0.25)
    } else {
      // Gentle idle breathe
      pulseRef.current += delta * 0.8
      mat.emissiveIntensity = 0.3 + Math.sin(pulseRef.current) * 0.1
      meshRef.current.scale.lerp(new THREE.Vector3(1, 1, 1), 0.1)
    }
  })

  return (
    <group position={position}>
      <mesh ref={meshRef}>
        <sphereGeometry args={[size, 16, 16]} />
        <meshStandardMaterial
          color={color}
          emissive={emissive}
          emissiveIntensity={0.4}
          roughness={0.2}
          metalness={0.6}
        />
      </mesh>

      {/* Glow halo for findings */}
      {node.label === 'Finding' && (
        <mesh>
          <sphereGeometry args={[size * 1.8, 12, 12]} />
          <meshBasicMaterial
            color={emissive}
            transparent
            opacity={0.08}
            side={THREE.BackSide}
          />
        </mesh>
      )}

      {/* Label — always faces camera */}
      <Billboard follow lockX={false} lockY={false} lockZ={false}>
        <Text
          position={[0, size + 0.18, 0]}
          fontSize={0.14}
          color={color}
          anchorX="center"
          anchorY="bottom"
          // font="/fonts/JetBrainsMono-Regular.woff2"
          maxWidth={3}
        >
          {(node.props?.url as string) ??
           (node.props?.path as string) ??
           (node.props?.number != null ? String(node.props.number) : node.label)}
        </Text>
      </Billboard>
    </group>
  )
}

// ── Edge line ─────────────────────────────────────────────────────────────
function Edge({ from, to }: { from: THREE.Vector3; to: THREE.Vector3 }) {
  const lineObj = useMemo(() => {
    const geom = new THREE.BufferGeometry().setFromPoints([from, to])
    const mat  = new THREE.LineBasicMaterial({ color: '#1e3a5f', transparent: true, opacity: 0.5 })
    return new THREE.Line(geom, mat)
  }, [from, to])
  return <primitive object={lineObj} />
}

// ── Camera auto-frame on first load ──────────────────────────────────────
function AutoCamera({ hasNodes }: { hasNodes: boolean }) {
  const { camera } = useThree()
  const fitted = useRef(false)

  useEffect(() => {
    if (hasNodes && !fitted.current) {
      camera.position.set(10, 8, 14)
      camera.lookAt(0, 0, 0)
      fitted.current = true
    }
  }, [hasNodes, camera])

  return null
}

// ── Scene ─────────────────────────────────────────────────────────────────
function Scene({
  data, newFinding,
}: {
  data: GraphData
  newFinding: FindingPayload | null
}) {
  const positions = useMemo(() => goldenLayout(data.nodes), [data.nodes])

  console.log(`[cabal:GraphScene] Scene render — nodes=${data.nodes.length}, links=${data.links.length}${newFinding ? `, newFinding=${newFinding.vuln_type}` : ''}`)
  if (newFinding) {
    console.debug(`[cabal:GraphScene] new finding pulse active — severity=${newFinding.severity}, type=${newFinding.vuln_type}`)
  }

  return (
    <>
      <ambientLight intensity={0.15} />
      <pointLight position={[0, 0, 0]} intensity={2} color="#00f5d4" distance={20} />
      <pointLight position={[10, 10, 10]} intensity={0.6} color="#818cf8" />
      <pointLight position={[-10, -5, -10]} intensity={0.4} color="#f59e0b" />

      <AutoCamera hasNodes={data.nodes.length > 0} />

      {/* Edges */}
      {data.links.map((link, i) => {
        const from = positions.get(link.source)
        const to   = positions.get(link.target)
        if (!from || !to) return null
        return <Edge key={i} from={from} to={to} />
      })}

      {/* Nodes */}
      {data.nodes.map(node => {
        const pos = positions.get(node.id)
        if (!pos) return null
        const isPulsing = !!(newFinding && node.label === 'Finding' &&
          node.props?.vuln_type === newFinding.vuln_type)
        return (
          <Node
            key={node.id}
            node={node}
            position={pos}
            isNew={false}
            isPulsing={isPulsing}
          />
        )
      })}

      <OrbitControls
        enablePan
        enableZoom
        enableRotate
        autoRotate={data.nodes.length === 0}
        autoRotateSpeed={0.4}
        minDistance={3}
        maxDistance={60}
      />
    </>
  )
}

// ── Public component ──────────────────────────────────────────────────────
interface Props {
  data: GraphData
  newFinding: FindingPayload | null
}

export function GraphScene({ data, newFinding }: Props) {
  console.debug(`[cabal:GraphScene] GraphScene (public) render — nodes=${data.nodes.length}, links=${data.links.length}`)
  return (
    <Canvas
      camera={{ position: [10, 8, 14], fov: 50 }}
      style={{ background: 'transparent' }}
      gl={{ antialias: true, alpha: true }}
    >
      <Scene data={data} newFinding={newFinding} />
    </Canvas>
  )
}