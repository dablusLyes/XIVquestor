import { expansions, logoUrl, questAtStep, type Quest } from '../lib/msq';

interface Props {
  quest: Quest | null;
  step: number;
  onSelect: (q: Quest) => void;
}

// The side column of logo banners, one per expansion, marked with the reader's progress.
export default function ExpansionBanners({ quest, step, onSelect }: Props) {
  return (
    <ul className="banners">
      {expansions.map((e) => {
        const state = !quest ? 'idle' : step > e.last ? 'done' : step >= e.first ? 'current' : 'todo';
        const pct = state === 'current' ? Math.floor(((step - e.first) / e.count) * 100) : 0;
        return (
          <li key={e.name}>
            <button type="button" className={`banner exp-${e.key} ${state}`} onClick={() => onSelect(questAtStep(e.first))}>
              <img src={logoUrl(e)} alt={e.name} loading="lazy" />
              <span className="banner-foot">
                {state === 'idle' && <>{e.count} quests</>}
                {state === 'done' && <>Completed</>}
                {state === 'todo' && <>Not started</>}
                {state === 'current' && (
                  <>
                    <span className="banner-bar" aria-hidden="true">
                      <span style={{ width: `${pct}%` }} />
                    </span>
                    {pct}% complete
                  </>
                )}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
