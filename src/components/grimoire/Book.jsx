import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import SchoolSeal from './SchoolSeal.jsx';
import { buildPages, isPrepared, LEVEL_TITLES, levelLabel } from '../../lib/grimoire/spellbook.js';
import { useSwipe } from '../fx.jsx';

const SINGLE_BELOW = 720; // px de ancho del libro: por debajo, una sola página

function SpellEntry({ spell, onOpen }) {
  const prepared = isPrepared(spell);
  const classes = ['gb-spell', `gb-spell--${spell.schoolKey ?? 'none'}`, prepared ? 'is-prepared' : '', spell.schoolKey === 'ill' ? 'is-illusion' : ''].filter(Boolean).join(' ');
  return (
    <button type="button" className={classes} onClick={() => onOpen(spell)} title={`Read ${spell.name}`}>
      {prepared && <span className="gb-spell__ribbon" aria-label="Prepared" />}
      <SchoolSeal school={spell.schoolKey} size={38} title={spell.school ?? undefined} />
      <span className="gb-spell__body">
        <span className="gb-spell__name">
          {spell.name}
          {spell.ritual && (
            <abbr className="gb-mark gb-mark--ritual" title="Ritual">
              R
            </abbr>
          )}
          {spell.concentration && (
            <abbr className="gb-mark gb-mark--conc" title="Concentration">
              C
            </abbr>
          )}
        </span>
        <span className="gb-spell__line">
          {levelLabel(spell.level)} · {spell.school ?? 'Unknown school'}
          {prepared && <em> · prepared</em>}
        </span>
        <dl className="gb-spell__facts">
          <div>
            <dt>Casting</dt>
            <dd>{spell.activation ?? '—'}</dd>
          </div>
          <div>
            <dt>Range</dt>
            <dd>{spell.range ?? '—'}</dd>
          </div>
          <div>
            <dt>Components</dt>
            <dd>{spell.components || '—'}</dd>
          </div>
          <div>
            <dt>Duration</dt>
            <dd>{spell.duration ?? '—'}</dd>
          </div>
        </dl>
      </span>
    </button>
  );
}

function Page({ page, side, title, onOpen, onJump }) {
  if (!page) {
    return (
      <div className={`gb-page gb-page--${side} gb-page--blank`} aria-hidden="true">
        <SchoolSeal school="div" size={64} />
      </div>
    );
  }
  return (
    <section className={`gb-page gb-page--${side} gb-page--${page.kind}`} aria-label={`Page ${page.number}`}>
      <header className="gb-page__head">{title}</header>
      {page.kind === 'chapter' ? (
        <div className="gb-chapter">
          <span className="gb-chapter__orn" aria-hidden="true">
            ❦
          </span>
          <h3 className="gb-chapter__title">{LEVEL_TITLES[page.level] ?? levelLabel(page.level)}</h3>
          <p className="gb-chapter__sub">
            {page.entries.length} spell{page.entries.length === 1 ? '' : 's'}
            {page.level > 0 ? ` · ${levelLabel(page.level)}` : ''}
          </p>
          <ol className="gb-index">
            {page.entries.map((e) => (
              <li key={e.name} className={[e.prepared ? 'is-prepared' : '', e.schoolKey === 'ill' ? 'is-illusion' : ''].join(' ')}>
                <button type="button" onClick={() => onJump(e.page)}>
                  <span className="gb-index__name">{e.name}</span>
                  <span className="gb-index__dots" aria-hidden="true" />
                  <span className="gb-index__page">{e.page}</span>
                </button>
              </li>
            ))}
          </ol>
        </div>
      ) : (
        <div className="gb-entries">
          {page.spells.map((s) => (
            <SpellEntry key={s.id ?? s.name} spell={s} onOpen={onOpen} />
          ))}
        </div>
      )}
      <footer className="gb-page__num">{page.number}</footer>
    </section>
  );
}

/** El libro: doble página que se hojea (flechas, teclado y deslizar); en pantallas estrechas, una sola página. */
export default function Book({ spells, onOpen, perPage = 3 }) {
  const pages = useMemo(() => buildPages(spells, perPage), [spells, perPage]);
  const wrapRef = useRef(null);
  const [single, setSingle] = useState(false);
  const [index, setIndex] = useState(0); // primera página visible (0-based)
  const [turn, setTurn] = useState(null); // 'next' | 'prev' (para la animación)
  const step = single ? 1 : 2;

  useLayoutEffect(() => {
    const el = wrapRef.current;
    if (!el) return undefined;
    const measure = () => setSingle(el.clientWidth < SINGLE_BELOW);
    measure();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    ro?.observe(el);
    return () => ro?.disconnect();
  }, []);

  // Al cambiar los filtros o el modo, se vuelve al principio (en doble página, siempre empezando en par).
  useEffect(() => setIndex(0), [pages]);
  useEffect(() => setIndex((i) => (single ? i : i - (i % 2))), [single]);

  const go = (dir) => {
    const next = Math.min(Math.max(0, index + dir * step), Math.max(0, pages.length - 1));
    const aligned = single ? next : next - (next % 2);
    if (aligned === index) return;
    setTurn(dir > 0 ? 'next' : 'prev');
    setIndex(aligned);
  };

  const jump = (pageNumber) => {
    const target = pageNumber - 1;
    const aligned = single ? target : target - (target % 2);
    setTurn(aligned > index ? 'next' : 'prev');
    setIndex(aligned);
  };

  const swipeHandlers = useSwipe(
    () => go(1),
    () => go(-1),
  );
  // El gesto se queda en el libro: si subiera, la ficha cambiaría de pestaña.
  const swipe = {
    onTouchStart: (e) => {
      e.stopPropagation();
      swipeHandlers.onTouchStart(e);
    },
    onTouchEnd: (e) => {
      e.stopPropagation();
      swipeHandlers.onTouchEnd(e);
    },
  };

  const onKey = (e) => {
    if (e.key === 'ArrowRight' || e.key === 'PageDown') {
      e.preventDefault();
      go(1);
    } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
      e.preventDefault();
      go(-1);
    }
  };

  const titleFor = (p) => (p ? (LEVEL_TITLES[p.level] ?? levelLabel(p.level)) : '');
  const left = pages[index];
  const right = single ? null : pages[index + 1];
  const last = Math.max(0, pages.length - 1);
  const atEnd = single ? index >= last : index + 2 > last;

  if (!pages.length) {
    return (
      <div className="gb-book gb-book--empty" ref={wrapRef}>
        <div className="gb-page gb-page--single gb-page--blank">
          <p>No spell in this book matches.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="gb-wrap" ref={wrapRef}>
      <div
        className={`gb-book ${single ? 'gb-book--single' : ''}`}
        tabIndex={0}
        onKeyDown={onKey}
        role="region"
        aria-roledescription="book"
        aria-label={`Spellbook, page ${index + 1}${right ? `–${index + 2}` : ''} of ${pages.length}`}
        {...swipe}
      >
        <div key={`${index}-${single}`} className={`gb-spread ${turn ? `is-turning-${turn}` : ''}`} onAnimationEnd={() => setTurn(null)}>
          <Page page={left} side={single ? 'single' : 'left'} title={titleFor(left)} onOpen={onOpen} onJump={jump} />
          {!single && <Page page={right} side="right" title={titleFor(right ?? left)} onOpen={onOpen} onJump={jump} />}
        </div>
      </div>
      <nav className="gb-nav" aria-label="Turn pages">
        <button type="button" className="gb-nav__btn" onClick={() => go(-1)} disabled={index === 0} aria-label="Previous page">
          ‹
        </button>
        <span className="gb-nav__where">
          {index + 1}
          {right ? `–${index + 2}` : ''} / {pages.length}
        </span>
        <button type="button" className="gb-nav__btn" onClick={() => go(1)} disabled={atEnd} aria-label="Next page">
          ›
        </button>
      </nav>
    </div>
  );
}
