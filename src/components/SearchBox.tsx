import { Fragment, useEffect, useId, useMemo, useRef, useState } from 'react';
import { SEARCH_SUGGESTIONS } from '../config';
import { jobIcon } from '../lib/jobs';
import { patchOf } from '../lib/msq';
import { findQuest, searchAll, type SearchResult } from '../lib/search';

interface Props {
  onSelect: (r: SearchResult) => void;
  autoFocus?: boolean;
  large?: boolean;
  /** Whether "/" focuses this box; only one box on the page should claim it. */
  shortcut?: boolean;
}

// With SEARCH_SUGGESTIONS on, matching quests appear in a dropdown while typing. With it off
// (spoiler-free), nothing is suggested: the full quest name has to be entered and submitted.
export default function SearchBox({ onSelect, autoFocus, large, shortcut }: Props) {
  const [term, setTerm] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [notFound, setNotFound] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();
  const hintId = useId();
  // Grouped, main scenario first; each group keeps the best-match order.
  const results = useMemo(() => {
    if (!SEARCH_SUGGESTIONS) return [];
    const all = searchAll(term);
    return [...all.filter((r) => r.kind === 'msq'), ...all.filter((r) => r.kind === 'job')];
  }, [term]);
  const showList = SEARCH_SUGGESTIONS && open && term.trim().length > 0;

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
    setNotFound(null);
    inputRef.current?.blur();
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!term.trim()) return;
    const found = showList && results[active] ? results[active] : findQuest(term);
    if (found) choose(found);
    else setNotFound(term.trim());
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Escape') {
      setOpen(false);
      inputRef.current?.blur();
    } else if (showList && e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((i) => Math.min(i + 1, results.length - 1));
    } else if (showList && e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    }
  }

  return (
    <form className={`search ${large ? 'search-large' : ''}`} role="search" onSubmit={submit}>
      <input
        ref={inputRef}
        type="text"
        aria-label="Quest name"
        {...(SEARCH_SUGGESTIONS
          ? {
              role: 'combobox',
              'aria-expanded': showList,
              'aria-controls': listId,
              'aria-autocomplete': 'list' as const,
              'aria-activedescendant': showList && results[active] ? `${listId}-${active}` : undefined,
            }
          : {})}
        aria-describedby={notFound ? hintId : undefined}
        aria-invalid={notFound ? true : undefined}
        autoComplete="off"
        spellCheck={false}
        placeholder="Search for a quest name"
        value={term}
        autoFocus={autoFocus}
        onChange={(e) => {
          setTerm(e.target.value);
          setOpen(true);
          setNotFound(null);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => {
          setNotFound(null);
          setTimeout(() => setOpen(false), 120);
        }}
        onKeyDown={onKeyDown}
      />
      {shortcut && (
        <kbd className="search-kbd" aria-hidden="true">
          /
        </kbd>
      )}
      <button type="submit" className="search-icon" aria-label="Search">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
      </button>
      {notFound && !showList && (
        <p className="search-hint" id={hintId} role="alert">
          No quest is named “{notFound}”. Copy the full name from your Journal.
        </p>
      )}
      {showList && (
        <ul className="search-results" id={listId} role="listbox">
          {results.length === 0 && (
            <li className="search-empty">No main scenario or job quest matches “{term}”. Try a shorter part of the name.</li>
          )}
          {results.map((r, i) => {
            const q = r.quest;
            const cls = r.kind === 'job' && r.quest.fromClass ? r.job.baseClass : undefined;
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
                        <img src={jobIcon(cls ? cls.icon : r.job.icon)} alt="" width={16} height={16} />
                        {cls ? cls.name : r.job.name}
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
    </form>
  );
}
