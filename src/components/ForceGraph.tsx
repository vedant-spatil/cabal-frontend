import ForceGraph2D from "react-force-graph-2d"
import { useRef, useCallback } from "react"
const NODE_COLORS: Record<string, string> = {
Target: "#7c3aed", // purple
Port: "#0d9488", // teal
Endpoint: "#1d6fe8", // blue
Technology: "#d97706", // amber
Finding: "#e05252", // red/coral
CVE: "#dc2626", // bright red
Parameter: "#16a34a", // green
}
interface Props {
data: { nodes: any[]; links: any[] }
onNodeClick?: (node: any) => void
}
export function ForceGraph({ data, onNodeClick }: Props) {
  console.log(`[cabal:ForceGraph] render — nodes=${data.nodes.length}, links=${data.links.length}`)
  const fgRef = useRef<any>()
const nodeColor = useCallback((n: any) =>
NODE_COLORS[n.label] ?? "#64748b", [])
const nodeLabel = useCallback((n: any) =>
n.props?.url ?? n.props?.path ?? n.props?.number ?? n.label, [])
const nodeRadius = useCallback((n: any) =>
n.label === "Finding" ? 8 : n.label === "Target" ? 10 : 5, [])
return (
<ForceGraph2D
ref={fgRef}
graphData={data}
nodeColor={nodeColor}
nodeLabel={nodeLabel}
nodeVal={nodeRadius}
nodeRelSize={1}
linkColor={() => "rgba(148,163,184,0.4)"}
linkWidth={1}
onNodeClick={onNodeClick}
backgroundColor="transparent"
width={680}
height={480}
/>
)
}