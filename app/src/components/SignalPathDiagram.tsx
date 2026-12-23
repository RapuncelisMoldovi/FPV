import type { SignalPathNode, SignalPathStatus } from "../../../features/betaflight/betaflight.js";

const NODE_WIDTH = 60;
const NODE_HEIGHT = 54;
const GAP = 6;
const START_X = 8;

export function SignalPathDiagram({ status }: { status: SignalPathStatus }) {
  const videoSummary = status.video.map((node) => `${node.label}: ${node.status}`).join(", ");
  const controlSummary = status.control.map((node) => `${node.label}: ${node.status}`).join(", ");
  return (
    <section className="signal-path" aria-labelledby="signal-path-title">
      <div className="panel-heading">
        <h2 id="signal-path-title">Тракт сигнала</h2>
      </div>
      <svg
        className="signal-path-svg"
        viewBox="0 0 340 232"
        role="img"
        aria-label={`Видеотракт: ${videoSummary}. Радиотракт: ${controlSummary}.`}
      >
        <defs>
          <marker id="signal-arrow" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
            <path d="M0,0 L6,3 L0,6 z" className="signal-arrow-head" />
          </marker>
        </defs>
        <text x="8" y="16" className="signal-path-heading">ВИДЕОТРАКТ</text>
        <SignalRow nodes={status.video} y={26} />
        <text x="8" y="128" className="signal-path-heading">РАДИОТРАКТ</text>
        <SignalRow nodes={status.control} y={138} />
      </svg>
    </section>
  );
}

function SignalRow({ nodes, y }: { nodes: SignalPathNode[]; y: number }) {
  return (
    <g>
      {nodes.map((node, index) => {
        const x = START_X + index * (NODE_WIDTH + GAP);
        return (
          <g key={node.id} className={`signal-node ${node.status}`} data-signal-node={node.id} data-status={node.status}>
            <title>{`${node.label}: ${node.detail} · ${node.status}`}</title>
            <rect x={x} y={y} width={NODE_WIDTH} height={NODE_HEIGHT} rx="5" />
            <circle cx={x + NODE_WIDTH - 9} cy={y + 9} r="3" className="signal-node-dot" />
            <text x={x + NODE_WIDTH / 2} y={y + 23} textAnchor="middle" className="signal-node-label">{node.label}</text>
            <text x={x + NODE_WIDTH / 2} y={y + 39} textAnchor="middle" className="signal-node-detail">{node.detail}</text>
            {index < nodes.length - 1 && (
              <line
                x1={x + NODE_WIDTH + 1}
                y1={y + NODE_HEIGHT / 2}
                x2={x + NODE_WIDTH + GAP - 2}
                y2={y + NODE_HEIGHT / 2}
                className="signal-arrow"
                markerEnd="url(#signal-arrow)"
              />
            )}
          </g>
        );
      })}
    </g>
  );
}
