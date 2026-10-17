import { useCallback, useEffect, useState } from 'react';
import ExpansionBanners from './components/ExpansionBanners';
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

function questFromUrl(): Quest | null {
  const id = Number(new URLSearchParams(location.search).get('quest'));
  return questById.get(id) ?? null;
}

export default function App() {
  const [quest, setQuest] = useState<Quest | null>(questFromUrl);

  useEffect(() => {
    const onPop = () => setQuest(questFromUrl());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  useEffect(() => {
    document.title = quest ? `${quest.name} | XIVquestor` : 'XIVquestor | Main Scenario Progress';
  }, [quest]);

  const select = useCallback((q: Quest) => {
    setQuest(q);
    history.pushState(null, '', `?quest=${q.id}`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const goHome = (e: React.MouseEvent) => {
    e.preventDefault();
    setQuest(null);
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
          {quest && (
            <div className="masthead-search">
              <SearchBox onSelect={select} />
            </div>
          )}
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
        </div>
      </nav>

      <div className="crumbs">
        <ol className="wrap">
          <li>
            <a href="./" onClick={goHome}>
              Home
            </a>
          </li>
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
        <h1 className="pill">Main Scenario Progress</h1>
        <div className="columns">
          <main>
            {quest ? (
              <QuestDetail key={quest.id} quest={quest} onSelect={select} />
            ) : (
              <Home onSelect={select} />
            )}
          </main>
          <aside>
            <ExpansionBanners quest={quest} onSelect={select} />
          </aside>
        </div>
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

function Home({ onSelect }: { onSelect: (q: Quest) => void }) {
  return (
    <div className="detail">
      <Panel title="Find Your Current Quest">
        <div className="home-search">
          <p className="home-lead">
            Enter the name of the main scenario quest you are on to see which expansion and patch it belongs to, and how
            much of the story remains.
          </p>
          <SearchBox onSelect={onSelect} autoFocus large />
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
