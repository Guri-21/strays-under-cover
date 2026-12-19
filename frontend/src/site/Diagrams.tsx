import { useState } from 'react'
import { useLoopsAllowed, useOnScreen } from './motion'

interface FlowNode {
  id: string
  x: number
  y: number
  label: string
  meta: string
  core?: boolean
}
interface FlowEdge {
  d: string
}

const CYCLE = 3.2 // seconds, one loop for the whole diagram
const STAGGER = 0.3 // each line starts a beat after the one before

/**
 * A node-and-line diagram with one light that runs along each line in turn. The light only runs
 * while the diagram is on screen; on phones and under reduced motion the lines stay still.
 */
function Flow({ w, h, nodes, edges, label }: { w: number; h: number; nodes: FlowNode[]; edges: FlowEdge[]; label: string }) {
  const allowed = useLoopsAllowed()
  const [paused, setPaused] = useState(false)
  const [ref, onScreen] = useOnScreen<SVGSVGElement>()

  return (
    <>
    <svg ref={ref} className="flow" viewBox={`0 0 ${w} ${h}`} role="img" aria-label={label}>
      {edges.map((e, i) => (
        <path key={`l${i}`} d={e.d} className="flow-line" fill="none" />
      ))}
      {allowed &&
        !paused &&
        onScreen &&
        edges.map((e, i) => {
          const a = (i * STAGGER) / CYCLE
          const b = (i * STAGGER + 0.7) / CYCLE
          const fade = Math.min(1, b + 0.04)
          return (
            <circle key={`p${i}`} r="4" className="flow-pulse" opacity="0">
              <animateMotion dur={`${CYCLE}s`} repeatCount="indefinite" path={e.d} keyPoints="0;0;1;1" keyTimes={`0;${a};${b};1`} calcMode="linear" />
              <animate attributeName="opacity" dur={`${CYCLE}s`} repeatCount="indefinite" values="0;1;1;0;0" keyTimes={`0;${a};${b};${fade};1`} />
            </circle>
          )
        })}
      {nodes.map((n) => (
        <g key={n.id} transform={`translate(${n.x - 62} ${n.y - 27})`}>
          <rect width="124" height="54" rx="12" className={n.core ? 'flow-tile is-core' : 'flow-tile'} />
          <text x="62" y="23" textAnchor="middle" className="flow-name">{n.label}</text>
          <text x="62" y="41" textAnchor="middle" className="flow-meta">{n.meta}</text>
        </g>
      ))}
    </svg>
    {allowed && (
      <button type="button" className="link-btn" onClick={() => setPaused((p) => !p)}>
        {paused ? 'Play motion' : 'Pause motion'}
      </button>
    )}
    </>
  )
}

/** The AWS services and how a report moves through them. */
export function ArchitectureDiagram() {
  return (
    <Flow
      w={520}
      h={330}
      label="Architecture: the web app calls API Gateway, which runs a Lambda. The Lambda checks the photo with Rekognition, stores it in S3, saves the report in DynamoDB and starts a Step Functions timer. The timer calls a second Lambda that emails volunteers through SES. Volunteers sign in with Cognito."
      nodes={[
        { id: 'web', x: 70, y: 45, label: 'Web app', meta: 'React' },
        { id: 'apigw', x: 260, y: 45, label: 'API Gateway', meta: 'HTTP API' },
        { id: 'cognito', x: 450, y: 45, label: 'Cognito', meta: 'Volunteers' },
        { id: 'rek', x: 70, y: 165, label: 'Rekognition', meta: 'Is it a dog?' },
        { id: 'lapi', x: 260, y: 165, label: 'Lambda', meta: 'API', core: true },
        { id: 'db', x: 450, y: 165, label: 'DynamoDB', meta: 'S3 for photos' },
        { id: 'sfn', x: 450, y: 285, label: 'Step Functions', meta: 'Timers' },
        { id: 'lesc', x: 260, y: 285, label: 'Lambda', meta: 'Escalate' },
        { id: 'ses', x: 70, y: 285, label: 'SES', meta: 'Email' },
      ]}
      edges={[
        { d: 'M132 45 H198' },
        { d: 'M388 45 H322' },
        { d: 'M260 72 V138' },
        { d: 'M198 165 H132' },
        { d: 'M322 165 H388' },
        { d: 'M322 180 H350 V285 H388' },
        { d: 'M388 285 H322' },
        { d: 'M198 285 H132' },
      ]}
    />
  )
}
