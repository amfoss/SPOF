import type { Edge, Node } from '@xyflow/react'

export type Difficulty = 'easy' | 'medium' | 'hard'

export type InfraKind =
    | 'client'
    | 'rate_limiter'
    | 'load_balancer'
    | 'api'
    | 'cache'
    | 'queue'
    | 'worker'
    | 'db_primary'
    | 'db_replica'

export type NodeRole = 'source' | 'edge' | 'compute' | 'cache' | 'async' | 'storage'

export interface NodeSpec {
    kind: InfraKind
    label: string
    shortLabel: string
    role: NodeRole
    defaultReplicas: number
    capacityPerReplica: number
    color: string
}

export const NODE_SPECS: Record<InfraKind, NodeSpec> = {
    client: {
        kind: 'client',
        label: 'Client Traffic',
        shortLabel: 'CLT',
        role: 'source',
        defaultReplicas: 1,
        capacityPerReplica: 0,
        color: '#38bdf8',
    },
    rate_limiter: {
        kind: 'rate_limiter',
        label: 'Rate Limiter',
        shortLabel: 'RL',
        role: 'edge',
        defaultReplicas: 2,
        capacityPerReplica: 6000,
        color: '#a855f7',
    },
    load_balancer: {
        kind: 'load_balancer',
        label: 'Load Balancer',
        shortLabel: 'LB',
        role: 'edge',
        defaultReplicas: 2,
        capacityPerReplica: 5000,
        color: '#6366f1',
    },
    api: {
        kind: 'api',
        label: 'API Server',
        shortLabel: 'API',
        role: 'compute',
        defaultReplicas: 2,
        capacityPerReplica: 1000,
        color: '#22c55e',
    },
    cache: {
        kind: 'cache',
        label: 'Redis Cache',
        shortLabel: 'CACHE',
        role: 'cache',
        defaultReplicas: 2,
        capacityPerReplica: 4000,
        color: '#ef4444',
    },
    queue: {
        kind: 'queue',
        label: 'Message Queue',
        shortLabel: 'MQ',
        role: 'async',
        defaultReplicas: 2,
        capacityPerReplica: 4000,
        color: '#f59e0b',
    },
    worker: {
        kind: 'worker',
        label: 'Worker Pool',
        shortLabel: 'WRK',
        role: 'compute',
        defaultReplicas: 2,
        capacityPerReplica: 1200,
        color: '#14b8a6',
    },
    db_primary: {
        kind: 'db_primary',
        label: 'Primary DB',
        shortLabel: 'DB-P',
        role: 'storage',
        defaultReplicas: 1,
        capacityPerReplica: 1500,
        color: '#3b82f6',
    },
    db_replica: {
        kind: 'db_replica',
        label: 'Read Replica',
        shortLabel: 'DB-R',
        role: 'storage',
        defaultReplicas: 2,
        capacityPerReplica: 2000,
        color: '#06b6d4',
    },
}

export interface NodeMetrics {
    incomingRps: number
    outgoingRps: number
    capacityRps: number
    shedRps: number
    utilizationPct: number
    isSpof: boolean
    isOverloaded: boolean
    isReachable: boolean
}

export interface SimulationResult {
    metrics: Map<string, NodeMetrics>
    hasCycle: boolean
    isolatedIds: string[]
    hasClientToDbPath: boolean
    totalShedRps: number
    spofCount: number
    overloadedCount: number
}

//
export type SpofNodeData = {
    kind: InfraKind
    label: string
    replicas: number
    locked?: boolean
    maxReplicas?: number
    hasFault?: boolean
    metrics?: NodeMetrics
}

export type SpofNode = Node<SpofNodeData, 'spofNode'>
export type SpofEdge = Edge

export interface SerializedNode {
    id: string
    kind: InfraKind
    label: string
    replicas: number
    x: number
    y: number
    locked?: boolean
}

export interface SerializedEdge {
    id: string
    source: string
    target: string
}

export interface SerializedGraph {
    nodes: SerializedNode[]
    edges: SerializedEdge[]
}

export interface WorkloadProfile {
    rps: number
    read_ratio: number
}

export interface CanvasConfig {
    max_nodes: number
    max_replicas: number
    allowed_nodes: InfraKind[]
    workload: WorkloadProfile
}

export const DEFAULT_CANVAS_CONFIG: CanvasConfig = {
    max_nodes: 16,
    max_replicas: 8,
    allowed_nodes: [
        'rate_limiter',
        'load_balancer',
        'api',
        'cache',
        'queue',
        'worker',
        'db_primary',
        'db_replica',
    ],
    workload: {
        rps: 2000,
        read_ratio: 0.8,
    },
}

export interface ChallengeCategory {
    id: string
    slug: string
    name: string
}

export interface ChallengeListItem {
    id: string
    category_id: string
    slug: string
    title: string
    difficulty: Difficulty
    points: number
    summary: string
    category?: ChallengeCategory
}

export interface ChallengeDetail extends ChallengeListItem {
    description: string
    requirements: string[]
    canvas_config?: CanvasConfig | null
    starter_graph?: SerializedGraph | null
}
