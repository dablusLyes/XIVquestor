import { useEffect, useRef, useState } from 'react';
import {
  actionById,
  jobIcon,
  formatCoords,
  jobQuestUrl,
  roleOf,
  roles,
  type Job,
  type JobQuest,
} from '../lib/jobs';
import { expansions, msqIconSmall } from '../lib/msq';
import ActionChip from './ActionTooltip';
import Panel, { Diamond } from './Panel';

interface Props {
  job: Job | null;
  highlight?: number;
  onSelectJob: (key: string) => void;
}

// The Job Quests section: a job picker, or one job's quest list with the actions each quest grants.
export default function JobQuests({ job, highlight, onSelectJob }: Props) {
  // The index already lists every job, so the side picker only appears on a job's page.
  if (!job) return <JobIndex onSelectJob={onSelectJob} />;
  return (
    <div className="columns">
      <main>
        <JobDetail key={job.key} job={job} highlight={highlight} />
      </main>
      <aside>
        <Panel title="Jobs" className="job-picker">
          {roles.map((r) => (
            <div key={r.name} className="job-picker-group">
              <h3>{r.name}</h3>
              <ul>
                {r.jobs.map((j) => (
                  <li key={j.key}>
                    <button
                      type="button"
                      className={j === job ? 'active' : undefined}
                      aria-current={j === job ? 'page' : undefined}
                      onClick={() => onSelectJob(j.key)}
                    >
                      <img src={jobIcon(j.icon)} alt="" width={22} height={22} />
                      {j.name}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </Panel>
      </aside>
    </div>
  );
}

function JobIndex({ onSelectJob }: { onSelectJob: (key: string) => void }) {
  return (
    <div className="detail">
      <Panel title="Choose Your Job">
        <p className="home-lead">
          Pick a job to see every one of its quests in order, the level each one needs, and the actions it teaches you.
        </p>
        {roles.map((r) => (
          <section key={r.name} className="job-group">
            <h3>{r.name}</h3>
            <ul className="job-grid">
              {r.jobs.map((j) => (
                <li key={j.key}>
                  <button type="button" className="job-tile" onClick={() => onSelectJob(j.key)}>
                    <img src={jobIcon(j.icon)} alt="" width={40} height={40} />
                    <span>
                      <strong>{j.name}</strong>
                      <JobBadges job={j} />
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </Panel>
    </div>
  );
}

// The level a job starts at, the expansion it needs (A Realm Reborn jobs need none), and the class it grows out of.
function JobBadges({ job }: { job: Job }) {
  const exp = expansions.find((e) => e.name === job.unlock.expansion && e.key !== 'arr');
  const isLaunchJob = job.unlock.patch?.endsWith('.0');
  return (
    <span className="job-badges">
      <b className="hl-level" title={`Starts at level ${job.startLevel}`}>
        Lv. {job.startLevel}
      </b>
      {exp && (
        <b className="hl-exp" title={isLaunchJob ? `Requires ${exp.name}` : `Added in ${exp.name}`}>
          {exp.short}
        </b>
      )}
      {job.baseClass && (
        <span className="badge-class" title={`Unlocked from ${job.baseClass.name}`}>
          <img src={jobIcon(job.baseClass.icon)} alt="" width={16} height={16} />
          {job.baseClass.abbr}
        </span>
      )}
    </span>
  );
}

function JobDetail({ job, highlight }: { job: Job; highlight?: number }) {
  const [onlyUnlocks, setOnlyUnlocks] = useState(false);
  const highlightRef = useRef<HTMLTableRowElement>(null);

  // A quest picked from search: show the full list and bring its row into view.
  useEffect(() => {
    if (!highlight) return;
    setOnlyUnlocks(false);
    requestAnimationFrame(() => highlightRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }));
  }, [highlight]);
  const role = roleOf(job);
  const actionCount = job.quests.reduce((n, q) => n + q.actions.length, 0);
  const visible = onlyUnlocks ? job.quests.filter((q) => q.actions.length || q.unlocksJob) : job.quests;
  const classQuests = visible.filter((q) => q.fromClass);
  const jobQuests = visible.filter((q) => !q.fromClass);
  const levels = (list: JobQuest[]) => (list.length ? `Lv. ${list[0].level}–${list.at(-1)!.level}` : '');

  return (
    <div className="detail">
      <Panel title={job.name} aside={`${job.quests.length} quests`}>
        <div className="quest-hero">
          <img className="quest-icon" src={jobIcon(job.icon)} alt="" width={72} height={72} />
          <div>
            <p className="quest-cat">{role.name}</p>
            <h1 className="quest-name">{job.name}</h1>
            <p className="job-blurb">
              <JobBlurb job={job} role={role.name} />
            </p>
            <dl className="quest-specs">
              <div>
                <dt>Starts at</dt>
                <dd>Lv. {job.startLevel}</dd>
              </div>
              {job.baseClass && (
                <div>
                  <dt>Base class</dt>
                  <dd>{job.baseClass.name}</dd>
                </div>
              )}
              <div>
                <dt>Actions from quests</dt>
                <dd>{actionCount}</dd>
              </div>
            </dl>
          </div>
        </div>
      </Panel>

      <Panel
        title="Quest List"
        aside={
          <label className="toggle">
            <input type="checkbox" checked={onlyUnlocks} onChange={(e) => setOnlyUnlocks(e.target.checked)} />
            Only quests that unlock actions
          </label>
        }
      >
        <table className="db-table job-table">
          <thead>
            <tr>
              <th className="num">Lv.</th>
              <th>Quest</th>
              <th>Unlocks</th>
              <th className="col-patch">Patch</th>
            </tr>
          </thead>
          <tbody>
            {job.baseClass && classQuests.length > 0 && (
              <GroupRow label={`${job.baseClass.name} Quests`} icon={job.baseClass.icon} levels={levels(classQuests)} />
            )}
            {classQuests.map((q) => (
              <QuestRow key={q.id} q={q} job={job} rowRef={q.id === highlight ? highlightRef : undefined} />
            ))}
            {jobQuests.length > 0 && <GroupRow label={`${job.name} Quests`} icon={job.icon} levels={levels(jobQuests)} />}
            {jobQuests.map((q) => (
              <QuestRow key={q.id} q={q} job={job} rowRef={q.id === highlight ? highlightRef : undefined} />
            ))}
          </tbody>
        </table>
        <p className="panel-note">
          <Diamond /> Most actions are learned simply by leveling up. This list shows only the ones a quest teaches you.
        </p>
      </Panel>
    </div>
  );
}

// Garland's class/job category names, rephrased to read inside a sentence.
function categoryText(category: string | undefined) {
  if (!category || category === 'All Classes') return 'any class';
  if (/Disciples? of War or Magic/.test(category)) return 'any combat job';
  return category;
}

function Where({ q }: { q: { location: string | null; coords?: [number, number] } }) {
  if (!q.location) return null;
  return (
    <>
      {' '}
      in {q.location}
      {q.coords && <span className="coords">({formatCoords(q.coords)})</span>}
    </>
  );
}

const Lv = ({ n }: { n: number }) => <b className="hl-level">Lv. {n}</b>;

const MsqName = ({ name }: { name: string }) => (
  <span className="hl-msq">
    <img src={msqIconSmall} alt="Main scenario quest" width={18} height={18} />“{name}”
  </span>
);

// One or two sentences on what the job is and how to unlock it, built from the quest data,
// with the requirements (levels, main scenario quest, expansion) picked out.
function JobBlurb({ job, role }: { job: Job; role: string }) {
  const u = job.unlock;
  const start = (
    <>
      <strong className="hl-quest">“{u.quest.name}”</strong>
      <Where q={u.quest} />
    </>
  );
  const needs = u.level != null && (
    <>
      {' '}
      at <Lv n={u.level} /> on {categoryText(u.category)}
      {u.msq && (
        <>
          , after <MsqName name={u.msq} />
        </>
      )}
    </>
  );
  const isLaunchJob = u.patch?.endsWith('.0') && u.expansion && u.expansion !== 'A Realm Reborn';

  // The role and starting level are already shown around the blurb, so it only covers the unlock.
  if (job.baseClass) {
    return (
      <>
        Reach <Lv n={30} /> as a {job.baseClass.name}
        {u.msq && (
          <>
            {' '}
            and finish <MsqName name={u.msq} />
          </>
        )}
        , then start {start}.
      </>
    );
  }
  return (
    <>
      {role === 'Limited Job' && (
        <>
          Added in <b className="hl-exp">Patch {u.patch}</b>.{' '}
        </>
      )}
      Start {start}
      {needs}.
      {isLaunchJob && (
        <>
          {' '}
          Requires <b className="hl-exp">{u.expansion}</b>.
        </>
      )}
    </>
  );
}

function GroupRow({ label, icon, levels }: { label: string; icon: number; levels: string }) {
  return (
    <tr className="group-row">
      <th colSpan={4}>
        <img src={jobIcon(icon)} alt="" width={20} height={20} />
        {label}
        <span>{levels}</span>
      </th>
    </tr>
  );
}

// Quests that unlock a class or job (reward.job) refer to it by its class/job id, which is also its icon id.
const classJobById = new Map(
  roles.flatMap((r) => r.jobs.flatMap((j) => [[j.icon, j], ...(j.baseClass ? [[j.baseClass.icon, j.baseClass]] : [])] as [number, { name: string; icon: number }][])),
);

function QuestRow({ q, job, rowRef }: { q: JobQuest; job: Job; rowRef?: React.Ref<HTMLTableRowElement> }) {
  const unlocked = q.unlocksJob ? classJobById.get(q.unlocksJob) : undefined;
  const learner = q.fromClass && job.baseClass ? job.baseClass : job;
  return (
    <tr ref={rowRef} className={rowRef ? 'current' : undefined}>
      <td className="num">{q.level}</td>
      <td>
        <a className="link quest-link" href={jobQuestUrl(q)} target="_blank" rel="noreferrer">
          {q.name}
        </a>
        {q.location && (
          <span className="quest-where">
            {q.location}
            {q.coords && <span className="coords">{formatCoords(q.coords)}</span>}
          </span>
        )}
      </td>
      <td>
        {q.actions.length === 0 && !unlocked && <span className="muted">—</span>}
        <ul className="unlocks">
          {unlocked && (
            <li>
              <img src={jobIcon(unlocked.icon)} alt="" width={28} height={28} />
              Unlocks {unlocked.name}
            </li>
          )}
          {q.actions.map((id) => {
            return (
              <li key={id}>
                <ActionChip action={actionById(id)} acquiredBy={learner} />
              </li>
            );
          })}
        </ul>
      </td>
      <td className="col-patch">{q.patch}</td>
    </tr>
  );
}
