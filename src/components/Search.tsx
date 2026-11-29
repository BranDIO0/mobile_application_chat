import { useRef, type KeyboardEvent, type ReactNode } from 'react';
import { ChevronDown, ChevronUp, Search, X } from 'lucide-react';
import type { ChatSearch } from '../hooks/useChatSearch';
import { findRanges } from '../utils/search';

/** Hebt alle Vorkommen von `query` in `text` hervor; `activeOcc` wird stärker markiert (AC 3). */
export function Highlight({
  text,
  query,
  activeOcc = -1,
}: {
  text: string;
  query: string;
  activeOcc?: number;
}) {
  const ranges = findRanges(text, query);
  if (ranges.length === 0) return <>{text}</>;

  const parts: ReactNode[] = [];
  let pos = 0;
  ranges.forEach(([start, end], i) => {
    if (start > pos) parts.push(text.slice(pos, start));
    const current = i === activeOcc;
    parts.push(
      <mark
        key={start}
        className={`search-hit${current ? ' current' : ''}`}
        aria-current={current ? 'true' : undefined}
      >
        {text.slice(start, end)}
      </mark>,
    );
    pos = end;
  });
  if (pos < text.length) parts.push(text.slice(pos));
  return <>{parts}</>;
}

/** Suchfeld mit Lupe und ×-Button zum Leeren (AC 5). */
export function SearchField({
  value,
  onChange,
  label,
  placeholder,
  variant = 'light',
  autoFocus,
  onKeyDown,
}: {
  value: string;
  onChange: (v: string) => void;
  label: string;
  placeholder?: string;
  variant?: 'light' | 'dark';
  autoFocus?: boolean;
  onKeyDown?: (e: KeyboardEvent<HTMLInputElement>) => void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <div className={`search-field ${variant}`}>
      <Search size={16} strokeWidth={2.2} className="search-field-icon" aria-hidden />
      <input
        ref={ref}
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={onKeyDown}
        placeholder={placeholder ?? label}
        aria-label={label}
        autoFocus={autoFocus}
        enterKeyHint="search"
        autoComplete="off"
        spellCheck={false}
      />
      {value && (
        <button
          type="button"
          className="search-clear"
          aria-label="Suche leeren"
          onClick={() => {
            onChange('');
            ref.current?.focus();
          }}
        >
          <X size={14} strokeWidth={2.6} />
        </button>
      )}
    </div>
  );
}

/** Lupe im Chat-Header, öffnet/schließt die Suche im Chat (AC 2). */
export function ChatSearchToggle({ search }: { search: ChatSearch }) {
  return (
    <button
      type="button"
      className={`icon-btn${search.open ? ' active' : ''}`}
      aria-label={search.open ? 'Suche im Chat schließen' : 'Im Chat suchen'}
      aria-expanded={search.open}
      onClick={search.toggle}
    >
      <Search size={21} />
    </button>
  );
}

/** Suchleiste unter dem Chat-Header: Feld, Zähler „2 / 7“, Vor/Zurück (AC 2/3/5). */
export function ChatSearchBar({ search: s }: { search: ChatSearch }) {
  const searched = s.activeQuery.trim().length > 0 && !s.pending;
  const noHits = searched && s.hits.length === 0;

  return (
    <div className="chat-search" role="search">
      <div className="chat-search-bar">
        <SearchField
          value={s.query}
          onChange={s.setQuery}
          label="In diesem Chat suchen"
          autoFocus
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              if (e.shiftKey) s.next();
              else s.prev(); // Enter = nächster älterer Treffer (nach oben)
            } else if (e.key === 'Escape') {
              e.preventDefault();
              s.close();
            }
          }}
        />
        <span className="chat-search-count" aria-live="polite" aria-atomic="true">
          {searched && s.hits.length > 0 && (
            <>
              <span className="visually-hidden">Treffer </span>
              {s.activeIndex + 1} / {s.hits.length}
            </>
          )}
        </span>
        <button
          type="button"
          className="icon-btn search-nav"
          aria-label="Vorheriger (älterer) Treffer"
          onClick={s.prev}
          disabled={s.hits.length === 0}
        >
          <ChevronUp size={20} />
        </button>
        <button
          type="button"
          className="icon-btn search-nav"
          aria-label="Nächster (neuerer) Treffer"
          onClick={s.next}
          disabled={s.hits.length === 0}
        >
          <ChevronDown size={20} />
        </button>
        <button type="button" className="text-btn" onClick={s.close}>
          Fertig
        </button>
      </div>
      {noHits && (
        <div className="chat-search-empty" role="status">
          Keine Treffer gefunden
        </div>
      )}
    </div>
  );
}
