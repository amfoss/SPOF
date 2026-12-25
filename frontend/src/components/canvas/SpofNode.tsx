import { memo } from 'react'
import { Handle, Position, useReactFlow, type NodeProps } from '@xyflow/react'
import { NODE_SPECS, type SpofEdge, type SpofNode } from '../../types/flow'

export const SpofNodeComponent = memo(function SpofNodeComponent({
    id,
    data,
    selected,
}: NodeProps<SpofNode>) {
    const { updateNodeData } = useReactFlow<SpofNode, SpofEdge>()
    const spec = NODE_SPECS[data.kind]
    const metrics = data.metrics
    const maxReplicas = data.maxReplicas ?? 8
    const isClient = data.kind === 'client'

    const utilPct = metrics?.utilizationPct ?? 0
    const clampedBar = Math.min(100, Math.max(0, utilPct))
    const barTone = utilPct >= 100 ? 'crit' : utilPct >= 75 ? 'warn' : 'ok'

    const cardClasses = [
        'spof-node',
        selected ? 'is-selected' : '',
        data.hasFault ? 'is-fault' : '',
        metrics?.isOverloaded ? 'is-overloaded' : '',
        metrics?.isSpof ? 'is-spof' : '',
    ]
        .filter(Boolean)
        .join(' ')

    function stepReplicas(delta: number) {
        const next = Math.min(maxReplicas, Math.max(1, data.replicas + delta))
        updateNodeData(id, { replicas: next })
    }

    return (
        <div className={cardClasses}>
            {!isClient && (
                <Handle type="target" position={Position.Left} className="spof-handle" />
            )}

            <div className="spof-node-header">
                <span
                    className="spof-kind-badge"
                    style={{ borderColor: spec.color, color: spec.color }}
                >
                    {spec.shortLabel}
                </span>
                <span className="spof-node-title" title={data.label}>
                    {data.label}
                </span>
                {data.locked && <span className="spof-lock">LOCK</span>}
            </div>

            {metrics && (
                <div className="spof-node-metrics">
                    {isClient ? (
                        <div className="spof-metric-line">
                            <span>OUT</span>
                            <strong>{metrics.outgoingRps.toLocaleString()} RPS</strong>
                        </div>
                    ) : (
                        <>
                            <div className="spof-metric-line">
                                <span>{metrics.incomingRps.toLocaleString()} RPS</span>
                                <span>/ {metrics.capacityRps.toLocaleString()}</span>
                            </div>

                            <div className="spof-util-track" aria-hidden="true">
                                <div
                                    className={`spof-util-fill ${barTone}`}
                                    style={{ width: `${clampedBar}%` }}
                                />
                            </div>

                            <div className="spof-status-row">
                                {metrics.isOverloaded ? (
                                    <span className="spof-pill overload">
                                        OVERLOAD {utilPct}%
                                    </span>
                                ) : metrics.shedRps > 0 ? (
                                    <span className="spof-pill shed">
                                        SHED {metrics.shedRps.toLocaleString()}/s
                                    </span>
                                ) : (
                                    <span className="spof-pill ok">{utilPct}% load</span>
                                )}
                                {metrics.isSpof && (
                                    <span className="spof-pill spof">SPOF 1x</span>
                                )}
                            </div>
                        </>
                    )}
                </div>
            )}

            {!isClient && (
                <div className="spof-stepper nodrag nopan">
                    <button
                        type="button"
                        className="spof-step-btn"
                        aria-label={`Decrease ${data.label} replicas`}
                        disabled={data.replicas <= 1}
                        onClick={e => {
                            e.stopPropagation()
                            stepReplicas(-1)
                        }}
                    >
                        -
                    </button>
                    <span className="spof-replica-val">{data.replicas}x</span>
                    <button
                        type="button"
                        className="spof-step-btn"
                        aria-label={`Increase ${data.label} replicas`}
                        disabled={data.replicas >= maxReplicas}
                        onClick={e => {
                            e.stopPropagation()
                            stepReplicas(1)
                        }}
                    >
                        +
                    </button>
                </div>
            )}

            <Handle type="source" position={Position.Right} className="spof-handle" />
        </div>
    )
})
