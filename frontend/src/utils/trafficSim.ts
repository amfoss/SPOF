import {
    NODE_SPECS,
    type NodeMetrics,
    type SimulationResult,
    type SpofEdge,
    type SpofNode,
} from '../types/flow'

const CACHE_HIT_RATE = 0.8

interface Flow {
    read: number
    write: number
}

function addFlow(map: Map<string, Flow>, id: string, read: number, write: number): void {
    if (read <= 0 && write <= 0) return
    const prev = map.get(id)
    if (prev) {
        prev.read += read
        prev.write += write
    } else {
        map.set(id, { read, write })
    }
}

function nodeCapacity(node: SpofNode): number {
    if (node.data.kind === 'client') return 0
    return Math.max(0, node.data.replicas) * NODE_SPECS[node.data.kind].capacityPerReplica
}

function splitWeighted(
    map: Map<string, Flow>,
    targetIds: string[],
    read: number,
    write: number,
    nodeById: Map<string, SpofNode>
): void {
    if (targetIds.length === 0 || (read <= 0 && write <= 0)) return

    const caps = targetIds.map(id => {
        const node = nodeById.get(id)
        return node ? nodeCapacity(node) : 0
    })
    const totalCap = caps.reduce((sum, c) => sum + c, 0)

    for (let i = 0; i < targetIds.length; i++) {
        const share = totalCap > 0 ? caps[i] / totalCap : 1 / targetIds.length
        addFlow(map, targetIds[i], read * share, write * share)
    }
}

export function simulateTraffic(
    nodes: SpofNode[],
    edges: SpofEdge[],
    ingressRps: number,
    readRatio: number
): SimulationResult {
    const safeIngress = Math.max(0, ingressRps)
    const safeReadRatio = Math.min(1, Math.max(0, readRatio))

    const nodeById = new Map<string, SpofNode>()
    const outgoing = new Map<string, string[]>()
    const inDegree = new Map<string, number>()
    const totalDegree = new Map<string, number>()

    for (const node of nodes) {
        nodeById.set(node.id, node)
        outgoing.set(node.id, [])
        inDegree.set(node.id, 0)
        totalDegree.set(node.id, 0)
    }

    const seenPairs = new Set<string>()
    for (const edge of edges) {
        if (!nodeById.has(edge.source) || !nodeById.has(edge.target)) continue
        if (edge.source === edge.target) continue
        const pairKey = `${edge.source}->${edge.target}`
        if (seenPairs.has(pairKey)) continue
        seenPairs.add(pairKey)

        outgoing.get(edge.source)?.push(edge.target)
        inDegree.set(edge.target, (inDegree.get(edge.target) ?? 0) + 1)
        totalDegree.set(edge.source, (totalDegree.get(edge.source) ?? 0) + 1)
        totalDegree.set(edge.target, (totalDegree.get(edge.target) ?? 0) + 1)
    }

    // BFS reachability from client nodes
    const clientNodes = nodes.filter(n => n.data.kind === 'client')
    const reachableIds = new Set<string>()
    const bfsQueue: string[] = []

    for (const client of clientNodes) {
        reachableIds.add(client.id)
        bfsQueue.push(client.id)
    }

    for (let i = 0; i < bfsQueue.length; i++) {
        const current = bfsQueue[i]
        for (const next of outgoing.get(current) ?? []) {
            if (!reachableIds.has(next)) {
                reachableIds.add(next)
                bfsQueue.push(next)
            }
        }
    }

    // Kahn's topological sort
    const topoQueue: string[] = []
    for (const node of nodes) {
        if ((inDegree.get(node.id) ?? 0) === 0) {
            topoQueue.push(node.id)
        }
    }

    const topoOrder: string[] = []
    for (let i = 0; i < topoQueue.length; i++) {
        const current = topoQueue[i]
        topoOrder.push(current)
        for (const next of outgoing.get(current) ?? []) {
            const nextDeg = (inDegree.get(next) ?? 0) - 1
            inDegree.set(next, nextDeg)
            if (nextDeg === 0) {
                topoQueue.push(next)
            }
        }
    }

    const hasCycle = topoOrder.length < nodes.length
    const flowMap = new Map<string, Flow>()
    const metrics = new Map<string, NodeMetrics>()

    const perClientIngress = clientNodes.length > 0 ? safeIngress / clientNodes.length : 0

    let totalShedRps = 0
    let spofCount = 0
    let overloadedCount = 0

    for (const nodeId of topoOrder) {
        const node = nodeById.get(nodeId)
        if (!node) continue

        const isReachable = reachableIds.has(nodeId)
        const targets = outgoing.get(nodeId) ?? []
        const capacityRps = nodeCapacity(node)

        if (node.data.kind === 'client') {
            const outRead = perClientIngress * safeReadRatio
            const outWrite = perClientIngress * (1 - safeReadRatio)

            if (targets.length > 0 && perClientIngress > 0) {
                splitWeighted(flowMap, targets, outRead, outWrite, nodeById)
            }

            metrics.set(nodeId, {
                incomingRps: 0,
                outgoingRps: targets.length > 0 ? Math.round(perClientIngress) : 0,
                capacityRps: 0,
                shedRps: 0,
                utilizationPct: 0,
                isSpof: false,
                isOverloaded: false,
                isReachable: true,
            })
            continue
        }

        const inFlow = flowMap.get(nodeId) ?? { read: 0, write: 0 }
        const incoming = inFlow.read + inFlow.write

        // Goodput cap: node only processes and forwards up to its capacity
        const passRatio =
            incoming <= 0 || capacityRps <= 0 ? 0 : Math.min(1, capacityRps / incoming)
        const passedRead = inFlow.read * passRatio
        const passedWrite = inFlow.write * passRatio
        const shedRps = Math.max(0, incoming - (passedRead + passedWrite))

        // Inline cache serves CACHE_HIT_RATE of reads from RAM; misses + all writes continue
        const outRead =
            node.data.kind === 'cache' ? passedRead * (1 - CACHE_HIT_RATE) : passedRead
        const outWrite = passedWrite
        const forwardedTotal = outRead + outWrite

        if (targets.length > 0 && forwardedTotal > 0) {
            const primaryDbs = targets.filter(id => nodeById.get(id)?.data.kind === 'db_primary')
            const replicaDbs = targets.filter(id => nodeById.get(id)?.data.kind === 'db_replica')
            const queues = targets.filter(id => nodeById.get(id)?.data.kind === 'queue')

            if (primaryDbs.length > 0 && replicaDbs.length > 0) {
                splitWeighted(flowMap, primaryDbs, 0, outWrite, nodeById)
                splitWeighted(flowMap, replicaDbs, outRead, 0, nodeById)
                if (queues.length > 0) {
                    splitWeighted(flowMap, queues, 0, outWrite, nodeById)
                }
            } else {
                splitWeighted(flowMap, targets, outRead, outWrite, nodeById)
            }
        }

        const utilizationPct = capacityRps > 0 ? Math.round((incoming / capacityRps) * 100) : 0
        const isOverloaded =
            capacityRps > 0 && node.data.kind !== 'rate_limiter' && incoming > capacityRps
        const isSpof = isReachable && node.data.replicas <= 1

        totalShedRps += Math.round(shedRps)
        if (isSpof) spofCount += 1
        if (isOverloaded) overloadedCount += 1

        metrics.set(nodeId, {
            incomingRps: Math.round(incoming),
            outgoingRps: targets.length > 0 ? Math.round(forwardedTotal) : 0,
            capacityRps,
            shedRps: Math.round(shedRps),
            utilizationPct,
            isSpof,
            isOverloaded,
            isReachable,
        })
    }

    // Populate fallback metrics for nodes stuck in a cycle
    for (const node of nodes) {
        if (!metrics.has(node.id)) {
            const isReachable = reachableIds.has(node.id)
            const isSpof = node.data.kind !== 'client' && isReachable && node.data.replicas <= 1
            if (isSpof) spofCount += 1

            metrics.set(node.id, {
                incomingRps: 0,
                outgoingRps: 0,
                capacityRps: nodeCapacity(node),
                shedRps: 0,
                utilizationPct: 0,
                isSpof,
                isOverloaded: false,
                isReachable,
            })
        }
    }

    const isolatedIds = nodes
        .filter(n =>
            clientNodes.length > 0 ? !reachableIds.has(n.id) : (totalDegree.get(n.id) ?? 0) === 0
        )
        .map(n => n.id)

    const hasClientToDbPath = nodes.some(
        n => n.data.kind === 'db_primary' && reachableIds.has(n.id)
    )

    return {
        metrics,
        hasCycle,
        isolatedIds,
        hasClientToDbPath,
        totalShedRps,
        spofCount,
        overloadedCount,
    }
}
