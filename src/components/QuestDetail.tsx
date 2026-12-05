import {
  forksOf,
  garlandUrl,
  isBasePatch,
  latestPatch,
  msqIcon,
  msqIconSmall,
  questById,
  questCategory,
  questAtStep,
  questProgress,
  totalSteps,
  wikiUrl,
  type Progress,
  type Quest,
} from '../lib/msq';
import { pathDoneBefore, setCurrent, setPathDone, stepFor, type Saved } from '../lib/progress';
import Panel from './Panel';

interface Props {
  quest: Quest;
  saved: Saved;
  onUpdate: (fn: (s: Saved) => Saved) => void;
  onSelect: (q: Quest) => void;
}

export default function QuestDetail({ quest, saved, onUpdate, onSelect }: Props) {
  const step = stepFor(quest, saved);
  const { expansion, patch, overall, inExpansion, inPatch, remaining } = questProgress(quest, step);
  const isCurrent = saved.current === quest.id;
  const base = isBasePatch(patch.id);
  const prev = quest.prev.map((id) => questById.get(id)!);
  const next = quest.next.map((id) => questById.get(id)!);

  return (
    <div className="detail">
      <Panel title="Current Quest" aside={`Quest ${step} of ${totalSteps}`}>
        <div className="quest-hero">
          <img className="quest-icon" src={msqIcon} alt="" width={72} height={72} />
          <div>
            <p className="quest-cat">{questCategory(quest)}</p>
            <h1 className="quest-name">{quest.name}</h1>
            <dl className="quest-specs">
              <div>
                <dt>Area</dt>
                <dd>{quest.location ?? '—'}</dd>
              </div>
              <div>
                <dt>Level</dt>
                <dd>{quest.level ?? '—'}</dd>
              </div>
              <div>
                <dt>Patch</dt>
                <dd>{patch.id}</dd>
              </div>
            </dl>
          </div>
        </div>
        <p className="quest-status">
          <span className={`tag ${base ? 'tag-base' : 'tag-post'}`}>{base ? 'Base Story' : 'Post-Expansion'}</span>
          {base ? (
            <>
              Part of the <strong>{expansion.name}</strong> base story, released in Patch {patch.id}.
            </>
          ) : (
            <>
              Part of the Patch {patch.id} story, <strong>“{patch.name}”</strong>, which continues after the{' '}
              {expansion.name} base story.
            </>
          )}
        </p>
        {quest.revisedIn && <p className="quest-note">This quest was revised in Patch {quest.revisedIn}.</p>}
        <div className="tracker">
          {isCurrent ? (
            <>
              <span className="tracker-saved">
                <img src={msqIconSmall} alt="" width={20} height={20} />
                Your current quest
              </span>
              <span className="muted">Saved in this browser.</span>
            </>
          ) : (
            <>
              <button type="button" className="btn btn-gold" onClick={() => onUpdate((s) => setCurrent(s, quest))}>
                Set as My Current Quest
              </button>
              <span className="muted">Saved in this browser, so the site remembers where you are.</span>
            </>
          )}
        </div>
      </Panel>

      {forksOf(quest).map(({ fork, branch }) => (
        <Panel key={fork.join} title="Story Paths" aside={`${fork.branches.length} paths`}>
          <p className="home-lead">
            The story splits here into paths you can play in any order. Tick the ones you finished before this one so
            your quest count stays right.
          </p>
          <table className="db-table paths">
            <thead>
              <tr>
                <th>Path</th>
                <th>Area</th>
                <th className="num">Quests</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {fork.branches.map((ids, i) => {
                const first = questById.get(ids[0])!;
                const here = i === branch;
                const done = !here && pathDoneBefore(fork, saved, branch, i);
                return (
                  <tr key={ids[0]} className={here ? 'current' : undefined}>
                    <td>
                      <span className="chain-name">
                        <img src={msqIconSmall} alt="" width={20} height={20} />
                        {first.name}
                      </span>
                    </td>
                    <td>{first.location}</td>
                    <td className="num">{ids.length}</td>
                    <td className="status">
                      {here ? (
                        <>You are here</>
                      ) : (
                        <label className="check">
                          <input
                            type="checkbox"
                            checked={done}
                            onChange={(e) => onUpdate((s) => setPathDone(s, fork, branch, i, e.target.checked))}
                          />
                          Completed
                        </label>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Panel>
      ))}

      <Panel
        title="Main Scenario"
        className="progress-panel"
        aside={
          <>
            <span className="exp-bar-track head-track" role="progressbar" aria-label="Main Scenario" aria-valuenow={Math.floor(overall.pct)} aria-valuemin={0} aria-valuemax={100}>
              <span style={{ width: `${overall.pct}%` }} />
            </span>
            <span className="head-value">
              {overall.done} / {overall.total}
              <b>{Math.floor(overall.pct)}%</b>
            </span>
          </>
        }
      >
        <ExpBar label={expansion.name} p={inExpansion} />
        <div className="patch-bars-head">
          <span className="exp-bar-label">Patches</span>
          <span className="exp-bar-value">
            Patch {patch.id}: {inPatch.done} / {inPatch.total}
            <b>{Math.floor(inPatch.pct)}%</b>
          </span>
        </div>
        <ol className="patch-bars">
          {expansion.patches.map((p) => {
            const done = Math.min(Math.max(step - p.first, 0), p.count);
            const state = p.id === patch.id ? 'current' : step > p.last ? 'done' : 'todo';
            return (
              <li key={p.id} style={{ flexGrow: p.count }}>
                <button
                  type="button"
                  className={`patch-bar ${state}`}
                  title={`Patch ${p.id}: ${p.name} (${p.count} quests)`}
                  onClick={() => onSelect(questAtStep(p.first))}
                >
                  <span className="exp-bar-track">
                    <span style={{ width: `${(done / p.count) * 100}%` }} />
                  </span>
                  <span className="patch-bar-id">{p.id}</span>
                </button>
              </li>
            );
          })}
        </ol>
        <p className="remaining">
          {next.length === 0 ? (
            <>You have reached the latest main scenario quest. You are caught up with Patch {latestPatch.id}!</>
          ) : (
            <>
              <strong>{remaining}</strong> quests remain, including this one, before you are caught up with Patch{' '}
              {latestPatch.id}.
            </>
          )}
        </p>
      </Panel>

      <Panel title={`${expansion.name} Patches`}>
        <table className="db-table">
          <thead>
            <tr>
              <th>Patch</th>
              <th>Title</th>
              <th className="num">Quests</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {expansion.patches.map((p) => {
              const state = step > p.last ? 'done' : p.id === patch.id ? 'current' : 'todo';
              return (
                <tr key={p.id} className={state}>
                  <td className="patch-id">{p.id}</td>
                  <td>{isBasePatch(p.id) ? `${expansion.name} (Base Story)` : p.name}</td>
                  <td className="num">{p.count}</td>
                  <td className="status">
                    {state === 'done' && 'Completed'}
                    {state === 'current' && (
                      <>
                        <img src={msqIconSmall} alt="" width={18} height={18} /> You are here
                      </>
                    )}
                    {state === 'todo' && <span className="muted">Not started</span>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Panel>

      <Panel title="Quest Chain">
        <table className="db-table chain">
          <thead>
            <tr>
              <th>Title</th>
              <th>Area</th>
              <th className="num">Level</th>
            </tr>
          </thead>
          <tbody>
            <ChainRows label="Previous Quest" quests={prev} onSelect={onSelect} empty="This is the first quest of your adventure." />
            <tr className="current">
              <td colSpan={3}>
                <span className="chain-label">Current Quest</span>
                <span className="chain-name">
                  <img src={msqIconSmall} alt="" width={20} height={20} />
                  {quest.name}
                </span>
              </td>
            </tr>
            <ChainRows label="Next Quest" quests={next} onSelect={onSelect} empty="No further quests yet. More will arrive in a future patch." />
          </tbody>
        </table>
        <div className="btn-row">
          <a className="btn" href={garlandUrl(quest)} target="_blank" rel="noreferrer">
            View on Garland Tools
          </a>
          <a className="btn" href={wikiUrl(quest)} target="_blank" rel="noreferrer">
            Read on Console Games Wiki
          </a>
        </div>
      </Panel>
    </div>
  );
}

// Styled after the in-game EXP bar.
function ExpBar({ label, p }: { label: string; p: Progress }) {
  return (
    <div className="exp-bar">
      <div className="exp-bar-text">
        <span className="exp-bar-label">{label}</span>
        <span className="exp-bar-value">
          {p.done.toLocaleString()} / {p.total.toLocaleString()}
          <b>{Math.floor(p.pct)}%</b>
        </span>
      </div>
      <div className="exp-bar-track" role="progressbar" aria-label={label} aria-valuenow={Math.floor(p.pct)} aria-valuemin={0} aria-valuemax={100}>
        <span style={{ width: `${p.pct}%` }} />
      </div>
    </div>
  );
}

function ChainRows({ label, quests, onSelect, empty }: { label: string; quests: Quest[]; onSelect: (q: Quest) => void; empty: string }) {
  if (quests.length === 0) {
    return (
      <tr>
        <td colSpan={3}>
          <span className="chain-label">{label}</span>
          <span className="muted">{empty}</span>
        </td>
      </tr>
    );
  }
  return (
    <>
      {quests.map((q) => (
        <tr key={q.id}>
          <td>
            <span className="chain-label">{label}</span>
            <button type="button" className="chain-name link" onClick={() => onSelect(q)}>
              <img src={msqIconSmall} alt="" width={20} height={20} />
              {q.name}
            </button>
          </td>
          <td>{q.location}</td>
          <td className="num">{q.level}</td>
        </tr>
      ))}
    </>
  );
}
