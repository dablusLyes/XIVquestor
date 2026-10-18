import { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { actionIcon, jobIcon, type Action, type DescriptionPart } from '../lib/jobs';

interface Props {
  action: Action;
  acquiredBy: { name: string; icon: number };
}

const seconds = (s: number) => `${s.toFixed(2)}s`;

// An action's icon and name; hovering or focusing it opens a tooltip styled after the in-game one.
export default function ActionChip({ action, acquiredBy }: Props) {
  const [anchor, setAnchor] = useState<DOMRect | null>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);

  const open = (e: React.SyntheticEvent<HTMLElement>) => setAnchor(e.currentTarget.getBoundingClientRect());
  const close = () => {
    setAnchor(null);
    setPos(null);
  };

  // Place the tooltip under the action (or above it if it would run off screen), kept inside the viewport.
  useLayoutEffect(() => {
    if (!anchor || !tipRef.current) return;
    const { width, height } = tipRef.current.getBoundingClientRect();
    const left = Math.min(Math.max(anchor.left, 8), window.innerWidth - width - 8);
    const below = anchor.bottom + 6;
    const top = below + height > window.innerHeight - 8 ? Math.max(anchor.top - height - 6, 8) : below;
    setPos({ left, top });
  }, [anchor]);

  // A fixed tooltip would drift away from its action on scroll, so close it.
  useLayoutEffect(() => {
    if (!anchor) return;
    window.addEventListener('scroll', close, { passive: true });
    return () => window.removeEventListener('scroll', close);
  }, [anchor]);

  const range = action.range === -1 ? 3 : (action.range ?? 0);

  return (
    <span className="action-chip" tabIndex={0} onMouseEnter={open} onMouseLeave={close} onFocus={open} onBlur={close}>
      <img src={actionIcon(action)} alt="" width={28} height={28} loading="lazy" />
      <strong>{action.name}</strong>
      {anchor &&
        createPortal(
          <div
            ref={tipRef}
            className="xiv-tip"
            role="tooltip"
            style={pos ? { left: pos.left, top: pos.top } : { left: -9999, top: 0 }}
          >
            <div className="xiv-tip-head">
              <img src={actionIcon(action)} alt="" width={40} height={40} />
              <div className="xiv-tip-title">
                <strong>{action.name}</strong>
                <span>{action.category}</span>
              </div>
              <dl className="xiv-tip-range">
                <div>
                  <dt>Range</dt>
                  <dd>{range}y</dd>
                </div>
                <div>
                  <dt>Radius</dt>
                  <dd>{action.radius}y</dd>
                </div>
              </dl>
            </div>
            <dl className="xiv-tip-stats">
              <div>
                <dt>Cast</dt>
                <dd>{action.cast > 0 ? seconds(action.cast) : 'Instant'}</dd>
              </div>
              <div>
                <dt>Recast</dt>
                <dd>{seconds(action.recast)}</dd>
              </div>
              {action.cost != null && (
                <div>
                  <dt>{action.resource} Cost</dt>
                  <dd>{action.cost}</dd>
                </div>
              )}
            </dl>
            <div className="xiv-tip-desc">
              {action.description.map((line, i) => (
                <p key={i}>
                  {line.map((part, j) => (
                    <Part key={j} part={part} />
                  ))}
                </p>
              ))}
            </div>
            <dl className="xiv-tip-foot">
              <div>
                <dt>Acquired</dt>
                <dd>
                  <img src={jobIcon(acquiredBy.icon)} alt="" width={18} height={18} />
                  {acquiredBy.name} Lv. {action.level}
                </dd>
              </div>
              {action.affinity && (
                <div>
                  <dt>Affinity</dt>
                  <dd>{action.affinity}</dd>
                </div>
              )}
            </dl>
          </div>,
          document.body,
        )}
    </span>
  );
}

function Part({ part }: { part: DescriptionPart }) {
  if (typeof part === 'string') return <>{part}</>;
  return <span className={`hl-${part[0]}`}>{part[1]}</span>;
}
