import { X, AlertTriangle, Info, AlertCircle } from "lucide-react"

const SEVERITY_ICON = {
    CRITICAL: <AlertCircle className="text-red-500" size={16}/>,
    HIGH: <AlertTriangle className="text-orange-500" size={16}/>,
    MEDIUM: <AlertTriangle className="text-yellow-500" size={16}/>,
    LOW: <Info className="text-blue-400" size={16}/>,
}

export function FindingsDrawer({ node, onClose }: any) {
    if (!node) return null
    return (
        <div className="fixed right-0 top-0 h-full w-80 bg-black/80 backdrop-blur
        border-l border-white/10 p-6 overflow-y-auto z-50">

            <button onClick={onClose} className="absolute top-4 right-4 text-white/60hover:text-white"><X size={20}/></button>

            <p className="text-white/40 text-xs uppercase tracking-widest mb-1">{node.label}</p>

            <h2 className="text-white text-lg font-medium mb-4">{node.props?.url ?? node.props?.path ?? node.props?.number}</h2>
            
            {node.props?.severity && (
                <div className="flex items-center gap-2 mb-3">
                    {SEVERITY_ICON[node.props.severity as keyof typeof SEVERITY_ICON]}
                    <span className="text-white text-sm">{node.props.severity}</span>
                </div>
            )}
            {node.props?.description && (
                <p className="text-white/70 text-sm leading-relaxed">{node.props.description}</p>
            )}
        </div>
    )
}
