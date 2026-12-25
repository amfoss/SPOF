import {
    NODE_SPECS,
    type InfraKind,
    type SerializedEdge,
    type SerializedGraph,
    type SerializedNode,
    type SpofEdge,
    type SpofNode,
} from '../types/flow'

function isInfraKind(value: unknown): value is InfraKind {
    return typeof value === 'string' && Object.prototype.hasOwnProperty.call(NODE_SPECS, value)
}

function isFiniteNumber(value: unknown): value is number {
    return typeof value === 'number' && Number.isFinite(value)
}

export function getFallbackStarterGraph(slug: string): SerializedGraph {
    void slug
    return {
        nodes: [
            {
                id: 'client-1',
                kind: 'client',
                label: 'Client Traffic',
                replicas: 1,
                x: 80,
                y: 220,
                locked: true,
            },
            {
                id: 'api-1',
                kind: 'api',
                label: 'Auth API',
                replicas: 1,
                x: 360,
                y: 220,
            },
            {
                id: 'db-1',
                kind: 'db_primary',
                label: 'Primary DB',
                replicas: 1,
                x: 640,
                y: 220,
            },
        ],
        edges: [
            { id: 'e-client-api', source: 'client-1', target: 'api-1' },
            { id: 'e-api-db', source: 'api-1', target: 'db-1' },
        ],
    }
}

export function toFlowEdge(edge: SerializedEdge): SpofEdge {
    return {
        id: edge.id,
        source: edge.source,
        target: edge.target,
        type: 'smoothstep',
        animated: true,
    }
}

export function toFlowGraph(graph: SerializedGraph): {
    nodes: SpofNode[]
    edges: SpofEdge[]
} {
    const nodes: SpofNode[] = graph.nodes.map(node => ({
        id: node.id,
        type: 'spofNode',
        position: { x: node.x, y: node.y },
        data: {
            kind: node.kind,
            label: node.label,
            replicas: node.replicas,
            ...(node.locked ? { locked: true } : {}),
        },
    }))

    const edges: SpofEdge[] = graph.edges.map(toFlowEdge)
    return { nodes, edges }
}

export function serializeGraph(nodes: SpofNode[], edges: SpofEdge[]): SerializedGraph {
    const serializedNodes: SerializedNode[] = nodes.map(node => ({
        id: node.id,
        kind: node.data.kind,
        label: node.data.label,
        replicas: node.data.replicas,
        x: Math.round(node.position.x),
        y: Math.round(node.position.y),
        ...(node.data.locked ? { locked: true } : {}),
    }))

    const serializedEdges: SerializedEdge[] = edges.map(edge => ({
        id: edge.id,
        source: edge.source,
        target: edge.target,
    }))

    return {
        nodes: serializedNodes,
        edges: serializedEdges,
    }
}

export function parseValidDraft(
    raw: string | null,
    lockedIds: string[]
): SerializedGraph | null {
    if (!raw) return null

    let parsed: unknown
    try {
        parsed = JSON.parse(raw)
    } catch {
        return null
    }

    if (typeof parsed !== 'object' || parsed === null) return null
    const candidate = parsed as Record<string, unknown>

    if (!Array.isArray(candidate.nodes) || !Array.isArray(candidate.edges)) {
        return null
    }

    const nodes: SerializedNode[] = []
    const nodeIds = new Set<string>()

    for (const item of candidate.nodes) {
        if (typeof item !== 'object' || item === null) return null
        const n = item as Record<string, unknown>
        if (
            typeof n.id !== 'string' ||
            n.id.length === 0 ||
            nodeIds.has(n.id) ||
            !isInfraKind(n.kind) ||
            typeof n.label !== 'string' ||
            !isFiniteNumber(n.replicas) ||
            n.replicas < 1 ||
            !isFiniteNumber(n.x) ||
            !isFiniteNumber(n.y)
        ) {
            return null
        }

        nodeIds.add(n.id)
        nodes.push({
            id: n.id,
            kind: n.kind,
            label: n.label,
            replicas: Math.floor(n.replicas),
            x: Math.round(n.x),
            y: Math.round(n.y),
            ...(n.locked === true ? { locked: true } : {}),
        })
    }

    for (const lockedId of lockedIds) {
        if (!nodeIds.has(lockedId)) return null
    }

    const edges: SerializedEdge[] = []
    const edgeIds = new Set<string>()

    for (const item of candidate.edges) {
        if (typeof item !== 'object' || item === null) return null
        const e = item as Record<string, unknown>
        if (
            typeof e.id !== 'string' ||
            e.id.length === 0 ||
            edgeIds.has(e.id) ||
            typeof e.source !== 'string' ||
            typeof e.target !== 'string' ||
            e.source === e.target ||
            !nodeIds.has(e.source) ||
            !nodeIds.has(e.target)
        ) {
            return null
        }

        edgeIds.add(e.id)
        edges.push({
            id: e.id,
            source: e.source,
            target: e.target,
        })
    }

    return { nodes, edges }
}
