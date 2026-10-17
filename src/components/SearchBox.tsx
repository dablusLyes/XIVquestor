import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { patchOf, searchQuests, type Quest } from '../lib/msq';

interface Props {
  onSelect: (q: Quest) => void;
  autoFocus?: boolean;
  large?: boolean;
}

export default function SearchBox({ onSelect, autoFocus, large }: Props) {
  const [term, setTerm] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();
  const results = useMemo(() => searchQuests(term), [term]);

  useEffect(() => setActive(0), [term]);

  // "/" focuses search from anywhere, like many search-first sites.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === '/' && document.activeElement !== inputRef.current) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  function choose(q: Quest) {
    onSelect(q);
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
        placeholder="Search main scenario quests"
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
      <kbd className="search-kbd" aria-hidden="true">/</kbd>
      {showList && (
        <ul className="search-results" id={listId} role="listbox">
          {results.length === 0 && <li className="search-empty">No main story quest matches “{term}”. Try a shorter part of the name.</li>}
          {results.map((q, i) => {
            const { expansion } = patchOf(q);
            return (
              <li
                key={q.id}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={i === active}
                className={i === active ? 'active' : undefined}
                onMouseEnter={() => setActive(i)}
                onMouseDown={(e) => {
                  e.preventDefault();
                  choose(q);
                }}
              >
                <span className="result-name">{q.name}</span>
                <span className="result-meta">{q.location}</span>
                <span className="result-patch">
                  {expansion.name}
                  <b>Patch {q.patch}</b>
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
