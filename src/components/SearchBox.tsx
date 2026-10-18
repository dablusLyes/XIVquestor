import { Fragment, useEffect, useId, useMemo, useRef, useState } from 'react';
import { patchOf } from '../lib/msq';
import { jobIcon } from '../lib/jobs';
import { searchAll, type SearchResult } from '../lib/search';

interface Props {
  onSelect: (r: SearchResult) => void;
  autoFocus?: boolean;
  large?: boolean;
  /** Whether "/" focuses this box; only one box on the page should claim it. */
  shortcut?: boolean;
}

export default function SearchBox({ onSelect, autoFocus, large, shortcut }: Props) {
  const [term, setTerm] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();
  // Grouped, main scenario first; each group keeps the best-match order.
  const results = useMemo(() => {
    const all = searchAll(term);
    return [...all.filter((r) => r.kind === 'msq'), ...all.filter((r) => r.kind === 'job')];
  }, [term]);

  useEffect(() => setActive(0), [term]);

  // "/" focuses search from anywhere, like many search-first sites.
  useEffect(() => {
    if (!shortcut) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === '/' && document.activeElement !== inputRef.current) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [shortcut]);

  function choose(r: SearchResult) {
    onSelect(r);
    setTerm('');
    setOpen(false);
    inputRef.current?.blur();
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setOpen(true);
      setActive((i) => Math.min(i + 1, results.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter' && results[active]) {
      e.preventDefault();
      choose(results[active]);
    } else if (e.key === 'Escape') {
      setOpen(false);
      inputRef.current?.blur();
    }
  }

  const showList = open && term.trim().length > 0;

  return (
    <div className={`search ${large ? 'search-large' : ''}`}>
      <svg className="search-icon" viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-3.5-3.5" />
      </svg>
      <input
        ref={inputRef}
        type="text"
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-activedescendant={showList && results[active] ? `${listId}-${active}` : undefined}
        aria-autocomplete="list"
        autoComplete="off"
        spellCheck={false}
        placeholder="Search for a quest name"
        value={term}
        autoFocus={autoFocus}
        onChange={(e) => {
          setTerm(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 120)}
        onKeyDown={onKeyDown}
      />
      {shortcut && (
        <kbd className="search-kbd" aria-hidden="true">
          /
        </kbd>
      )}
      {showList && (
        <ul className="search-results" id={listId} role="listbox">
          {results.length === 0 && <li className="search-empty">No main scenario or job quest matches “{term}”. Try a shorter part of the name.</li>}
          {results.map((r, i) => {
            const q = r.quest;
            return (
              <Fragment key={q.id}>
                {(i === 0 || results[i - 1].kind !== r.kind) && (
                  <li className="search-group" role="presentation">
                    {r.kind === 'msq' ? 'Main Scenario Quests' : 'Job Quests'}
                  </li>
                )}
                <li
                  id={`${listId}-${i}`}
                  role="option"
                  aria-selected={i === active}
                  className={i === active ? 'active' : undefined}
                  onMouseEnter={() => setActive(i)}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    choose(r);
                  }}
                >
                  <span className="result-name">{q.name}</span>
                  <span className="result-meta">{q.location}</span>
                  {r.kind === 'msq' ? (
                    <span className="result-patch">
                      {patchOf(r.quest).expansion.name}
                      <b>Patch {r.quest.patch}</b>
                    </span>
                  ) : (
                    <span className="result-patch result-job">
                      <span>
                        <img src={jobIcon(r.quest.fromClass && r.job.baseClass ? r.job.baseClass.icon : r.job.icon)} alt="" width={16} height={16} />
                        {r.quest.fromClass && r.job.baseClass ? r.job.baseClass.name : r.job.name}
                      </span>
                      <b>Lv. {r.quest.level}</b>
                    </span>
                  )}
                </li>
              </Fragment>
            );
          })}
        </ul>
      )}
    </div>
  );
}
