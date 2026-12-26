import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
    Background,
    BackgroundVariant,
    Controls,
    MiniMap,
    ReactFlow,
    ReactFlowProvider,
    addEdge,
    useReactFlow,
    type Connection,
    type Edge,
    type NodeTypes,
    type OnEdgesChange,
    type OnNodesChange,
} from '@xyflow/react'

import '@xyflow/react/style.css'
import type { Page } from '../App'
import { SpofNodeComponent } from '../components/canvas/SpofNode'

import {getFallbackStarterGraph,parseValidDraft,serializeGraph,toFlowEdge,toFlowGraph,} from '../data/starterGraphs'

import { DEFAULT_CANVAS_CONFIG,NODE_SPECS,type ChallengeDetail,type ChallengeListItem,type InfraKind,type SpofEdge,type SpofNode,} from '../types/flow'
import { simulateTraffic } from '../utils/trafficSim'
import '../styles/workspace.css'

interface WorkspaceProps {
    onNavigate: (page: Page) => void
    userId?: string
}

const API_BASE = ((import.meta.env.VITE_API_BASE_URL as string | undefined) ?? '/api').replace(/\/$/, '')

const nodeTypes = {
    spofNode: SpofNodeComponent,
} satisfies NodeTypes

function draftKey(userId: string, challengeId: string): string {
    return `spof:draft:${userId}:${challengeId}`
}

function getInitialSlug(): string {
    const param = new URLSearchParams(window.location.search).get('challenge')
    return param && param.trim() ? param.trim() : 'checkout-payment-api'
}

function buildFallbackDetail(slug: string): ChallengeDetail {
    return {
        id: `local:${slug}`,
        category_id: 'local',
        slug,
        title: 'Checkout Payment API',
        difficulty: 'easy',
        points: 100,
        summary:
            'Keep live card/UPI authorizations running at 2,000 RPS without losing a payment if one server crashes.',
        description:
            'Evening checkout traffic (800 orders/s × 2.5 calls = 2,000 RPS, 60% writes) currently hits a single Payment API instance backed by one Primary DB. A single crash or deploy drops active payments.',
        requirements: [
            'Route client traffic through a redundant Load Balancer tier',
            'Keep every tier at or below 85% load at 2,000 RPS',
            'Survive losing any 1 server or DB instance (N-1 failover) without exceeding 100%',
        ],
        canvas_config: {
            max_nodes: 10,
            max_replicas: 8,
            allowed_nodes: ['load_balancer', 'api', 'db_primary'],
            workload: {
                rps: 2000,
                read_ratio: 0.4,
            },
        },
        starter_graph: {
            nodes: [
                {
                    id: 'client-1',
                    kind: 'client',
                    label: 'Client Traffic',
                    replicas: 1,
                    x: 420,
                    y: 220,
                    locked: true,
                },
                {
                    id: 'api-1',
                    kind: 'api',
                    label: 'Payment API',
                    replicas: 1,
                    x: 700,
                    y: 220,
                },
                {
                    id: 'db-1',
                    kind: 'db_primary',
                    label: 'Primary DB',
                    replicas: 1,
                    x: 980,
                    y: 220,
                },
            ],
            edges: [
                { id: 'e-client-api', source: 'client-1', target: 'api-1' },
                { id: 'e-api-db', source: 'api-1', target: 'db-1' },
            ],
        },
    }
}

interface WorkspaceEditorProps {
    challenge: ChallengeDetail
    challenges: ChallengeListItem[]
    activeSlug: string
    userId: string
    loadError: string | null
    onSelectSlug: (slug: string) => void
    onNavigate: (page: Page) => void
}

function WorkspaceEditor({
    challenge,
    challenges,
    activeSlug,
    userId,
    loadError,
    onSelectSlug,
    onNavigate,
}: WorkspaceEditorProps) {
    const { screenToFlowPosition, updateNodeData, fitView } = useReactFlow<SpofNode, SpofEdge>()
    const stageRef = useRef<HTMLDivElement | null>(null)

    const config = challenge.canvas_config ?? DEFAULT_CANVAS_CONFIG
    const starterSerialized = useMemo(
        () => challenge.starter_graph ?? getFallbackStarterGraph(challenge.slug),
        [challenge.starter_graph, challenge.slug]
    )
    const lockedIds = useMemo(
        () => starterSerialized.nodes.filter(n => n.locked).map(n => n.id),
        [starterSerialized]
    )

    const initialGraph = useMemo(() => {
        const stored = parseValidDraft(
            window.localStorage.getItem(draftKey(userId, challenge.id)),
            lockedIds
        )
        return toFlowGraph(stored ?? starterSerialized)
    }, [userId, challenge.id, lockedIds, starterSerialized])

    const [nodes, setNodes] = useState<SpofNode[]>(initialGraph.nodes)
    const [edges, setEdges] = useState<SpofEdge[]>(initialGraph.edges)
    const [ingressRps, setIngressRps] = useState<number>(config.workload.rps)
    const [faultIds, setFaultIds] = useState<Set<string>>(new Set())
    const [testReport, setTestReport] = useState<{ ok: boolean; message: string } | null>(null)
    const [showJson, setShowJson] = useState(false)
    const [panelOpen, setPanelOpen] = useState(true)

    const lockedIdsRef = useRef<Set<string>>(new Set(lockedIds))
    useEffect(() => {
        lockedIdsRef.current = new Set(nodes.filter(n => n.data.locked).map(n => n.id))
    }, [nodes])

    // Debounced per-problem draft persistence (stores pure topology, no UI metrics)
    useEffect(() => {
        const timer = window.setTimeout(() => {
            try {
                const payload = serializeGraph(nodes, edges)
                window.localStorage.setItem(draftKey(userId, challenge.id), JSON.stringify(payload))
            } catch {
                // Ignore storage quota errors in private browsing
            }
        }, 250)
        return () => window.clearTimeout(timer)
    }, [nodes, edges, userId, challenge.id])

    const simulation = useMemo(
        () => simulateTraffic(nodes, edges, ingressRps, config.workload.read_ratio),
        [nodes, edges, ingressRps, config.workload.read_ratio]
    )

    const displayNodes = useMemo(
        () =>
            nodes.map(n => ({
                ...n,
                data: {
                    ...n.data,
                    maxReplicas: config.max_replicas,
                    hasFault: faultIds.has(n.id),
                    metrics: simulation.metrics.get(n.id),
                },
            })),
        [nodes, config.max_replicas, faultIds, simulation.metrics]
    )

    const onNodesChange: OnNodesChange<SpofNode> = useCallback(changes => {
        for (const change of changes.getByType('remove')) {
            if (lockedIdsRef.current.has(change.id)) {
                changes.remove(change)
            }
        }
        setNodes(nds => changes.applyTo(nds))
    }, [])

    const onEdgesChange: OnEdgesChange<SpofEdge> = useCallback(changes => {
        setEdges(eds => changes.applyTo(eds))
    }, [])

    const isValidConnection = useCallback(
        (conn: Edge | Connection) => {
            if (!conn.source || !conn.target || conn.source === conn.target) return false
            const target = nodes.find(n => n.id === conn.target)
            if (target?.data.kind === 'client') return false
            return !edges.some(e => e.source === conn.source && e.target === conn.target)
        },
        [nodes, edges]
    )

    const onConnect = useCallback((conn: Connection) => {
        setEdges(eds =>
            addEdge(
                toFlowEdge({
                    id: `e-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
                    source: conn.source,
                    target: conn.target,
                }),
                eds
            )
        )
        setFaultIds(new Set())
        setTestReport(null)
    }, [])

    const canSpawnMore = nodes.length < config.max_nodes

    function spawnNode(kind: InfraKind, clientPoint?: { x: number; y: number }) {
        if (!canSpawnMore) return
        const spec = NODE_SPECS[kind]
        const rect = stageRef.current?.getBoundingClientRect()
        const offset = (nodes.length % 5) * 24
        const xBias = panelOpen ? 0.62 : 0.45

        const pos = screenToFlowPosition(
            clientPoint ?? {
                x: rect ? rect.left + rect.width * xBias + offset : 480 + offset,
                y: rect ? rect.top + rect.height * 0.4 + offset : 240 + offset,
            }
        )

        const newNode: SpofNode = {
            id: `n-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
            type: 'spofNode',
            position: pos,
            selected: true,
            data: {
                kind,
                label: spec.label,
                replicas: Math.min(config.max_replicas, spec.defaultReplicas),
            },
        }

        setNodes(prev => [...prev.map(n => ({ ...n, selected: false })), newNode])
        setFaultIds(new Set())
        setTestReport(null)
    }

    function onDragStartNode(event: React.DragEvent<HTMLButtonElement>, kind: InfraKind) {
        if (!canSpawnMore) {
            event.preventDefault()
            return
        }
        event.dataTransfer.setData('application/spof-node', kind)
        event.dataTransfer.effectAllowed = 'move'
    }

    function onDragOverCanvas(event: React.DragEvent<HTMLDivElement>) {
        event.preventDefault()
        event.dataTransfer.dropEffect = 'move'
    }

    function onDropCanvas(event: React.DragEvent<HTMLDivElement>) {
        event.preventDefault()
        const kind = event.dataTransfer.getData('application/spof-node') as InfraKind
        if (!kind || !(kind in NODE_SPECS)) return
        spawnNode(kind, { x: event.clientX, y: event.clientY })
    }


    const selectedNode = nodes.find(n => n.selected) ?? null
    const selectedEdge = edges.find(e => e.selected) ?? null

    function updateSelectedReplicas(delta: number) {
        if (!selectedNode || selectedNode.data.kind === 'client') return
        const next = Math.min(config.max_replicas, Math.max(1, selectedNode.data.replicas + delta))
        updateNodeData(selectedNode.id, { replicas: next })
        setFaultIds(new Set())
        setTestReport(null)
    }

    function renameSelectedNode(nextLabel: string) {
        if (!selectedNode) return
        updateNodeData(selectedNode.id, { label: nextLabel })
    }

    function deleteSelection() {
        if (selectedNode) {
            if (selectedNode.data.locked) return
            setNodes(prev => prev.filter(n => n.id !== selectedNode.id))
            setEdges(prev =>
                prev.filter(e => e.source !== selectedNode.id && e.target !== selectedNode.id)
            )
            setFaultIds(new Set())
            setTestReport(null)
            return
        }
        if (selectedEdge) {
            setEdges(prev => prev.filter(e => e.id !== selectedEdge.id))
            setFaultIds(new Set())
            setTestReport(null)
        }
    }

    function resetCanvas() {
        window.localStorage.removeItem(draftKey(userId, challenge.id))
        const fresh = toFlowGraph(starterSerialized)
        setNodes(fresh.nodes)
        setEdges(fresh.edges)
        setIngressRps(config.workload.rps)
        setFaultIds(new Set())
        setTestReport(null)
        requestAnimationFrame(() => fitView({ padding: '15%' }))
    }

    function runPreflightCheck() {
        if (nodes.length === 0) {
            setFaultIds(new Set())
            setTestReport({ ok: false, message: 'Canvas is empty. Add components from the panel first.' })
            return
        }

        if (simulation.hasCycle) {
            setFaultIds(new Set())
            setTestReport({
                ok: false,
                message: 'Cycle detected in graph links. Remove the backward loop to evaluate flow.',
            })
            return
        }

        const spofNodes = nodes.filter(n => simulation.metrics.get(n.id)?.isSpof)
        const overloadedNodes = nodes.filter(n => simulation.metrics.get(n.id)?.isOverloaded)
        const nextFaults = new Set<string>([
            ...simulation.isolatedIds,
            ...spofNodes.map(n => n.id),
            ...overloadedNodes.map(n => n.id),
        ])
        setFaultIds(nextFaults)

        if (simulation.isolatedIds.length > 0) {
            const names = nodes
                .filter(n => simulation.isolatedIds.includes(n.id))
                .map(n => n.data.label)
                .join(', ')
            setTestReport({ ok: false, message: `Disconnected nodes: ${names}.` })
            return
        }

        if (!simulation.hasClientToDbPath) {
            setTestReport({
                ok: false,
                message: 'No valid path from a client node to a Primary DB.',
            })
            return
        }

        if (spofNodes.length > 0) {
            const names = spofNodes.map(n => `${n.data.label} (1x)`).join(', ')
            setTestReport({
                ok: false,
                message: `Single points of failure (${spofNodes.length}): ${names}.`,
            })
            return
        }

        if (overloadedNodes.length > 0) {
            const names = overloadedNodes
                .map(n => {
                    const util = simulation.metrics.get(n.id)?.utilizationPct ?? 0
                    return `${n.data.label} (${util}%)`
                })
                .join(', ')
            setTestReport({
                ok: false,
                message: `Overloaded at ${ingressRps.toLocaleString()} RPS: ${names}.`,
            })
            return
        }

        setTestReport({
            ok: true,
            message: `Pre-flight passed at ${ingressRps.toLocaleString()} RPS: ${nodes.length} nodes, ${edges.length} links, 0 SPOFs.`,
        })
    }

    const serialized = useMemo(() => serializeGraph(nodes, edges), [nodes, edges])

    return (
        <div className="workspace-page">
            <header className="workspace-header">
                <div className="workspace-header-left">
                    <button
                        type="button"
                        className="brand-button"
                        onClick={() => onNavigate('home')}
                    >
                        <span className="brand-icon" aria-hidden="true">S</span>
                        <span>SPOF</span>
                    </button>

                    <select
                        aria-label="Select challenge"
                        className="challenge-select"
                        value={activeSlug}
                        onChange={e => onSelectSlug(e.target.value)}
                    >
                        {challenges.length > 0 ? (
                            challenges.map((item, idx) => (
                                <option key={item.id} value={item.slug}>
                                    #{idx + 1} · {item.title} ({item.difficulty})
                                </option>
                            ))
                        ) : (
                            <option value={activeSlug}>
                                #1 · {challenge.title} ({challenge.difficulty})
                            </option>
                        )}
                    </select>
                </div>

                <div className="workspace-header-actions">
                    <label className="ws-rps-control">
                        <span>{ingressRps.toLocaleString()} RPS</span>
                        <input
                            type="range"
                            min={200}
                            max={15000}
                            step={200}
                            value={ingressRps}
                            onChange={e => setIngressRps(Number(e.target.value))}
                        />
                    </label>
                    <button
                        type="button"
                        className="ws-btn-secondary"
                        onClick={() => setShowJson(prev => !prev)}
                    >
                        {showJson ? 'Hide JSON' : 'JSON'}
                    </button>
                    <button type="button" className="ws-btn-secondary" onClick={resetCanvas}>
                        Reset
                    </button>
                    <button type="button" className="ws-btn-primary" onClick={runPreflightCheck}>
                        Run Check
                    </button>
                </div>
            </header>

            <main className="workspace-main">
                <section className="canvas-pane">
                    <div className="canvas-stage" ref={stageRef}
                          onDragOver={onDragOverCanvas}
                          onDrop={onDropCanvas}
                    >
                        <ReactFlow
                            nodes={displayNodes}
                            edges={edges}
                            nodeTypes={nodeTypes}
                            onNodesChange={onNodesChange}
                            onEdgesChange={onEdgesChange}
                            onConnect={onConnect}
                            isValidConnection={isValidConnection}
                            forceColorMode="dark"
                            snapToGrid
                            snapGrid={[16, 16]}
                            fitView
                            fitViewOptions={{ padding: '15%' }}
                            deleteKeyCode={['Backspace', 'Delete']}
                        >
                            <Background
                                variant={BackgroundVariant.Dots}
                                gap={16}
                                size={1.2}
                                color="#1e293b"
                            />
                            <Controls position="top-right" />
                            <MiniMap
                                position="bottom-right"
                                pannable
                                zoomable
                                nodeColor={n => {
                                    const m = simulation.metrics.get(n.id)
                                    if (faultIds.has(n.id) || m?.isOverloaded) return '#ef4444'
                                    if (m?.isSpof) return '#f59e0b'
                                    return '#22c55e'
                                }}
                            />
                        </ReactFlow>

                        <aside
                            className={`problem-drawer ${panelOpen ? 'is-open' : 'is-closed'}`}
                            aria-label="Challenge sidebar"
                        >
                            <div
                                id="challenge-drawer-panel"
                                className="problem-pane"
                                aria-hidden={!panelOpen}
                            >
                                {loadError && <div className="ws-banner">{loadError}</div>}

                                <div className="drawer-section">
                                    <div className="problem-meta">
                                        <span className={`diff-badge ${challenge.difficulty}`}>
                                            {challenge.difficulty}
                                        </span>
                                        <span className="points-badge">{challenge.points} pts</span>
                                        {challenge.category && (
                                            <span className="cat-badge">{challenge.category.name}</span>
                                        )}
                                    </div>
                                    <h1 className="drawer-title">{challenge.title}</h1>
                                    <p className="problem-summary">{challenge.summary}</p>
                                </div>

                                <div className="problem-block">
                                    <h2>Fragile v1 Context</h2>
                                    <p>{challenge.description}</p>
                                </div>

                                <div className="problem-block">
                                    <h2>Pass Criteria</h2>
                                    <ul>
                                        {challenge.requirements.map((req, i) => (
                                            <li key={i}>{req}</li>
                                        ))}
                                    </ul>
                                </div>

                                <div className="problem-block">
                                    <h2>Workload & Limits</h2>
                                    <div className="drawer-stats-grid">
                                        <div className="drawer-stat">
                                            <span>Target Load</span>
                                            <strong>{config.workload.rps.toLocaleString()} RPS</strong>
                                        </div>
                                        <div className="drawer-stat">
                                            <span>Read / Write</span>
                                            <strong>
                                                {Math.round(config.workload.read_ratio * 100)}% /{' '}
                                                {Math.round((1 - config.workload.read_ratio) * 100)}%
                                            </strong>
                                        </div>
                                        <div className="drawer-stat">
                                            <span>Node Cap</span>
                                            <strong>
                                                {nodes.length} / {config.max_nodes}
                                            </strong>
                                        </div>
                                        <div className="drawer-stat">
                                            <span>Max Replicas</span>
                                            <strong>{config.max_replicas}x / node</strong>
                                        </div>
                                    </div>
                                </div>

                                <div className="problem-block">
                                    <div className="drawer-section-header">
                                        <h2>Allowed Nodes</h2>
                                        <span className="drawer-count">
                                            {nodes.length}/{config.max_nodes}
                                        </span>
                                    </div>
                                    <div className="drawer-node-grid">
                                        {config.allowed_nodes.map(kind => {
                                            const spec = NODE_SPECS[kind]
                                            return (
                                               <button
                                                    key={kind}
                                                    type="button"
                                                    className="drawer-node-btn"
                                                    disabled={!canSpawnMore}
                                                    draggable={canSpawnMore}
                                                    onDragStart={e => onDragStartNode(e, kind)}
                                                    onClick={() => spawnNode(kind)}
                                                    title={`Drag or click to add ${spec.label} (${spec.capacityPerReplica.toLocaleString()} RPS per replica)`}
                                                > 
                                                    <div className="drawer-node-btn-top">
                                                        <span
                                                            className="spof-kind-badge"
                                                            style={{
                                                                borderColor: spec.color,
                                                                color: spec.color,
                                                            }}
                                                        >
                                                            {spec.shortLabel}
                                                        </span>
                                                        <span className="drawer-node-plus">+</span>
                                                    </div>
                                                    <span className="drawer-node-label">
                                                        {spec.label}
                                                    </span>
                                                    <span className="drawer-node-meta">
                                                        {spec.capacityPerReplica > 0
                                                            ? `${spec.capacityPerReplica.toLocaleString()} RPS / 1x`
                                                            : spec.role}
                                                    </span>
                                                </button>
                                            )
                                        })}
                                    </div>
                                </div>

                                <div className="problem-block">
                                    <div className="drawer-section-header">
                                        <h2>Live Status</h2>
                                        <span className="drawer-count">
                                            {ingressRps.toLocaleString()} RPS
                                        </span>
                                    </div>
                                    <div className="drawer-stats-grid three">
                                        <div
                                            className={`drawer-stat ${simulation.spofCount > 0 ? 'is-warn' : 'is-ok'}`}
                                        >
                                            <span>SPOFs</span>
                                            <strong>{simulation.spofCount}</strong>
                                        </div>
                                        <div
                                            className={`drawer-stat ${simulation.overloadedCount > 0 ? 'is-crit' : 'is-ok'}`}
                                        >
                                            <span>Overload</span>
                                            <strong>{simulation.overloadedCount}</strong>
                                        </div>
                                        <div
                                            className={`drawer-stat ${simulation.totalShedRps > 0 ? 'is-crit' : 'is-ok'}`}
                                        >
                                            <span>Shed / s</span>
                                            <strong>{simulation.totalShedRps.toLocaleString()}</strong>
                                        </div>
                                    </div>
                                    {(simulation.hasCycle || !simulation.hasClientToDbPath) && (
                                        <p className="drawer-alert">
                                            {simulation.hasCycle
                                                ? 'Cycle detected — remove backward links to restore flow.'
                                                : 'No path from Client Traffic to a Primary DB.'}
                                        </p>
                                    )}
                                </div>

                                {showJson && (
                                    <div className="problem-block">
                                        <h2>Serialized Payload</h2>
                                        <pre className="json-preview">
                                            {JSON.stringify(serialized, null, 2)}
                                        </pre>
                                    </div>
                                )}
                            </div>

                            <button
                                type="button"
                                className="drawer-toggle"
                                aria-expanded={panelOpen}
                                aria-controls="challenge-drawer-panel"
                                aria-label={panelOpen ? 'Hide challenge panel' : 'Show challenge panel'}
                                title={panelOpen ? 'Slide left' : 'Open challenge panel'}
                                onClick={() => setPanelOpen(prev => !prev)}
                            >
                                <span aria-hidden="true">{panelOpen ? '‹' : '›'}</span>
                            </button>
                        </aside>
                    </div>

                    <div className="canvas-inspector">
                        {selectedNode ? (
                            <div className="inspector-controls">
                                <div className="inspector-name">
                                    <input
                                        type="text"
                                        aria-label="Node label"
                                        value={selectedNode.data.label}
                                        maxLength={32}
                                        onChange={e => renameSelectedNode(e.target.value)}
                                    />
                                    {selectedNode.data.kind !== 'client' && (
                                        <span>({selectedNode.data.replicas}x)</span>
                                    )}
                                    {selectedNode.data.locked && (
                                        <span className="spof-lock">LOCKED</span>
                                    )}
                                </div>
                                <div className="inspector-buttons">
                                    {selectedNode.data.kind !== 'client' && (
                                        <>
                                            <button
                                                type="button"
                                                disabled={selectedNode.data.replicas <= 1}
                                                onClick={() => updateSelectedReplicas(-1)}
                                            >
                                                -1
                                            </button>
                                            <button
                                                type="button"
                                                disabled={selectedNode.data.replicas >= config.max_replicas}
                                                onClick={() => updateSelectedReplicas(1)}
                                            >
                                                +1
                                            </button>
                                        </>
                                    )}
                                    {!selectedNode.data.locked && (
                                        <button
                                            type="button"
                                            className="danger"
                                            onClick={deleteSelection}
                                        >
                                            Delete Node
                                        </button>
                                    )}
                                </div>
                            </div>
                        ) : selectedEdge ? (
                            <div className="inspector-controls">
                                <span>
                                    Link:{' '}
                                    <strong>
                                        {nodes.find(n => n.id === selectedEdge.source)?.data.label ??
                                            selectedEdge.source}
                                    </strong>{' '}
                                    to{' '}
                                    <strong>
                                        {nodes.find(n => n.id === selectedEdge.target)?.data.label ??
                                            selectedEdge.target}
                                    </strong>
                                </span>
                                <div className="inspector-buttons">
                                    <button
                                        type="button"
                                        className="danger"
                                        onClick={deleteSelection}
                                    >
                                        Remove Link
                                    </button>
                                </div>
                            </div>
                        ) : (
                            <span className="ws-muted">
                                Drag right dot to left dot to link · Use card +/- to scale · Drafts auto-save per challenge
                            </span>
                        )}

                        {simulation.hasCycle && !testReport && (
                            <div className="test-report fail" role="status">
                                Cycle detected — traffic stops propagating past loops.
                            </div>
                        )}

                        {testReport && (
                            <div
                                className={`test-report ${testReport.ok ? 'pass' : 'fail'}`}
                                role="status"
                            >
                                {testReport.message}
                            </div>
                        )}
                    </div>
                </section>
            </main>
        </div>
    )
}

function Workspace({ onNavigate, userId = 'guest' }: WorkspaceProps) {
    const [challenges, setChallenges] = useState<ChallengeListItem[]>([])
    const [activeSlug, setActiveSlug] = useState<string>(getInitialSlug)
    const [activeChallenge, setActiveChallenge] = useState<ChallengeDetail>(() =>
        buildFallbackDetail(getInitialSlug())
    )
    const [loadError, setLoadError] = useState<string | null>(null)

    useEffect(() => {
        let cancelled = false
        fetch(`${API_BASE}/challenges`, {
            credentials: 'include',
            headers: { Accept: 'application/json' },
        })
            .then(async res => {
                if (!res.ok) throw new Error('Failed to load challenges')
                return res.json() as Promise<{ challenges: ChallengeListItem[] }>
            })
            .then(payload => {
                if (cancelled) return
                setChallenges(payload.challenges)
                if (payload.challenges.length > 0) {
                    setActiveSlug(prev =>
                        payload.challenges.some(c => c.slug === prev)
                            ? prev
                            : payload.challenges[0].slug
                    )
                }
            })
            .catch(() => {
                if (!cancelled) {
                    setLoadError('Backend offline — running with local starter topology.')
                }
            })

        return () => {
            cancelled = true
        }
    }, [])

    useEffect(() => {
        let cancelled = false
        const url = new URL(window.location.href)
        url.searchParams.set('challenge', activeSlug)
        window.history.replaceState({}, '', url.toString())

        fetch(`${API_BASE}/challenges/${encodeURIComponent(activeSlug)}`, {
            credentials: 'include',
            headers: { Accept: 'application/json' },
        })
            .then(async res => {
                if (!res.ok) throw new Error('Challenge not found')
                return res.json() as Promise<{ challenge: ChallengeDetail }>
            })
            .then(payload => {
                if (!cancelled) {
                    setActiveChallenge(payload.challenge)
                    setLoadError(null)
                }
            })
            .catch(() => {
                if (!cancelled) {
                    setActiveChallenge(buildFallbackDetail(activeSlug))
                }
            })

        return () => {
            cancelled = true
        }
    }, [activeSlug])

    return (
        <ReactFlowProvider>
            <WorkspaceEditor
                key={activeChallenge.id}
                challenge={activeChallenge}
                challenges={challenges}
                activeSlug={activeSlug}
                userId={userId}
                loadError={loadError}
                onSelectSlug={setActiveSlug}
                onNavigate={onNavigate}
            />
        </ReactFlowProvider>
    )
}

export default Workspace
