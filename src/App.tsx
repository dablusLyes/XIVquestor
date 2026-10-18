import { useCallback, useEffect, useState } from 'react';
import ExpansionBanners from './components/ExpansionBanners';
import JobQuests from './components/JobQuests';
import Panel, { Diamond } from './components/Panel';
import QuestDetail from './components/QuestDetail';
import SearchBox from './components/SearchBox';
import {
  expansions,
  generatedAt,
  isBasePatch,
  latestPatch,
  msqIcon,
  msqIconSmall,
  patchOf,
  questAtStep,
  questById,
  totalSteps,
  type Quest,
} from './lib/msq';
import { jobByKey, type Job } from './lib/jobs';
import type { SearchResult } from './lib/search';

// ?quest=<id> shows an MSQ quest; ?jobs shows the job list and ?jobs=<key> one job's quests,
// with &q=<id> highlighting one of them (set when a job quest is picked from search).
interface Route {
  quest: Quest | null;
  jobs: boolean;
  job: Job | null;
  highlight?: number;
}

function routeFromUrl(): Route {
  const params = new URLSearchParams(location.search);
  if (params.has('jobs')) {
    const job = jobByKey.get(params.get('jobs') ?? '') ?? null;
    return { quest: null, jobs: true, job, highlight: Number(params.get('q')) || undefined };
  }
  return { quest: questById.get(Number(params.get('quest'))) ?? null, jobs: false, job: null };
}

export default function App() {
  const [route, setRoute] = useState<Route>(routeFromUrl);
  const { quest, jobs, job, highlight } = route;

  useEffect(() => {
    const onPop = () => setRoute(routeFromUrl());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  useEffect(() => {
    document.title = quest
      ? `${quest.name} | XIVquestor`
      : job
        ? `${job.name} Quests | XIVquestor`
        : jobs
          ? 'Job Quests | XIVquestor'
          : 'XIVquestor | Main Scenario Progress';
  }, [quest, jobs, job]);

  const select = useCallback((q: Quest) => {
    setRoute({ quest: q, jobs: false, job: null });
    history.pushState(null, '', `?quest=${q.id}`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const selectJob = useCallback((key: string | null, questId?: number) => {
    setRoute({ quest: null, jobs: true, job: key ? jobByKey.get(key) ?? null : null, highlight: questId });
    history.pushState(null, '', key ? `?jobs=${key}${questId ? `&q=${questId}` : ''}` : '?jobs');
    // A highlighted quest scrolls itself into view instead.
    if (!questId) window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const onSearch = useCallback(
    (r: SearchResult) => (r.kind === 'msq' ? select(r.quest) : selectJob(r.job.key, r.quest.id)),
    [select, selectJob],
  );

  const goHome = (e: React.MouseEvent) => {
    e.preventDefault();
    setRoute({ quest: null, jobs: false, job: null });
    history.pushState(null, '', location.pathname);
  };

  const current = quest ? patchOf(quest) : null;

  return (
    <>
      <div className="topbar">
        <div className="wrap">
          <span className="topbar-site">FFXIV Fan Tool</span>
          <span className="topbar-version">Data: Patch {latestPatch.id}</span>
        </div>
      </div>

      <header className="masthead">
        <div className="wrap masthead-inner">
          <a href="./" className="wordmark" onClick={goHome}>
            <img src={msqIcon} alt="" width={52} height={52} />
            <span>
              <span className="wordmark-name">XIVquestor</span>
              <span className="wordmark-sub">
                <i /> Main Scenario Progress <i />
              </span>
            </span>
          </a>
          <div className="masthead-search">
            <SearchBox onSelect={onSearch} shortcut />
          </div>
        </div>
      </header>

      <nav className="mainnav" aria-label="Expansions">
        <div className="wrap">
          {expansions.map((e) => (
            <button
              key={e.name}
              type="button"
              className={current?.expansion.name === e.name ? 'active' : undefined}
              onClick={() => select(questAtStep(e.first))}
            >
              {e.name}
            </button>
          ))}
          <button type="button" className={`mainnav-jobs ${jobs ? 'active' : ''}`} onClick={() => selectJob(null)}>
            Job Quests
          </button>
        </div>
      </nav>

      <div className="crumbs">
        <ol className="wrap">
          <li>
            <a href="./" onClick={goHome}>
              Home
            </a>
          </li>
          {jobs && (
            <>
              <li aria-current={job ? undefined : 'page'}>
                {job ? (
                  <button type="button" onClick={() => selectJob(null)}>
                    Job Quests
                  </button>
                ) : (
                  'Job Quests'
                )}
              </li>
              {job && <li aria-current="page">{job.name}</li>}
            </>
          )}
          {quest && current && (
            <>
              <li>
                <button type="button" onClick={() => select(questAtStep(current.expansion.first))}>
                  {current.expansion.name}
                </button>
              </li>
              <li>
                <button type="button" onClick={() => select(questAtStep(current.patch.first))}>
                  Patch {current.patch.id}
                  {!isBasePatch(current.patch.id) && ` ${current.patch.name}`}
                </button>
              </li>
              <li aria-current="page">{quest.name}</li>
            </>
          )}
        </ol>
      </div>

      <div className="wrap page">
        <h1 className="pill">{jobs ? 'Job Quests' : 'Main Scenario Progress'}</h1>
        {jobs ? (
          <JobQuests job={job} highlight={highlight} onSelectJob={selectJob} />
        ) : (
          <div className="columns">
            <main>
              {quest ? (
                <QuestDetail key={quest.id} quest={quest} onSelect={select} />
              ) : (
                <Home onSelect={select} onSearch={onSearch} />
              )}
            </main>
            <aside>
              <ExpansionBanners quest={quest} onSelect={select} />
            </aside>
          </div>
        )}
      </div>

      <footer className="footer">
        <div className="wrap">
          <p>
            Quest data from{' '}
            <a href="https://www.garlandtools.org" target="_blank" rel="noreferrer">
              Garland Tools
            </a>{' '}
            and game assets via{' '}
            <a href="https://v2.xivapi.com" target="_blank" rel="noreferrer">
              XIVAPI
            </a>
            , last updated {generatedAt.toLocaleDateString()}.
          </p>
          <p>
            FINAL FANTASY is a registered trademark of Square Enix Holdings Co., Ltd. © SQUARE ENIX. XIVquestor is a fan
            project and is not affiliated with Square Enix.
          </p>
        </div>
      </footer>
    </>
  );
}

function Home({ onSelect, onSearch }: { onSelect: (q: Quest) => void; onSearch: (r: SearchResult) => void }) {
  return (
    <div className="detail">
      <Panel title="Find Your Current Quest">
        <div className="home-search">
          <p className="home-lead">
            Enter the name of the main scenario quest you are on to see which expansion and patch it belongs to, and how
            much of the story remains.
          </p>
          <SearchBox onSelect={onSearch} autoFocus large />
        </div>
      </Panel>

      <Panel title="Where to Find Your Current Quest">
        <ol className="howto">
          <li>
            Open the <strong>Journal</strong> in game (default key <kbd>J</kbd>).
          </li>
          <li>
            Look under <strong>Main Scenario</strong> for the quest marked with
            <img src={msqIconSmall} alt="the meteor icon" width={22} height={22} />.
          </li>
          <li>Type its name into the search box above.</li>
        </ol>
      </Panel>

      <Panel title="The Main Scenario at a Glance" aside={`${totalSteps} quests`}>
        <table className="db-table">
          <thead>
            <tr>
              <th>Expansion</th>
              <th>First Quest</th>
              <th className="num">Quests</th>
              <th className="num">Patches</th>
            </tr>
          </thead>
          <tbody>
            {expansions.map((e) => {
              const first = questAtStep(e.first);
              return (
                <tr key={e.name}>
                  <td>
                    <strong>{e.name}</strong>
                  </td>
                  <td>
                    <button type="button" className="chain-name link" onClick={() => onSelect(first)}>
                      <img src={msqIconSmall} alt="" width={20} height={20} />
                      {first.name}
                    </button>
                  </td>
                  <td className="num">{e.count}</td>
                  <td className="num">
                    {e.patches[0].id}–{e.patches.at(-1)!.id}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <p className="panel-note">
          <Diamond /> Quest counts follow the story order. Starting-city and Grand Company variants count as one quest.
        </p>
      </Panel>
    </div>
  );
}
