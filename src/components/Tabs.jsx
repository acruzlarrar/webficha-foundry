import { useMemo, useState } from 'react';
import { ChangeFlash, NumberTicker } from './fx.jsx';
import { ItemImage, Divider } from './Icons.jsx';
import { formatMod, formatNumber } from '../lib/app/format.js';
import { enrichHTML } from '../lib/foundry/enrichers.js';
import { ABILITIES, SPELL_LEVELS } from '../lib/foundry/labels.js';

const fold = (t) => String(t ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

function useSearch() {
  const [query, setQuery] = useState('');
  const q = fold(query.trim());
  return { query, setQuery, match: (...fields) => !q || fields.some((f) => fold(f).includes(q)) };
}

function SearchBox({ query, setQuery, placeholder }) {
  return (
    <label className="search">
      <span className="visually-hidden">{placeholder}</span>
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        <circle cx="11" cy="11" r="6.5" />
        <path d="m16 16 4 4" strokeLinecap="round" />
      </svg>
      <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={placeholder} />
    </label>
  );
}

export function Uses({ uses }) {
  if (!uses) return null;
  if (uses.max == null) return <span className="uses">— usos</span>;
  return (
    <span className="uses" title={uses.recovery ? `Se recupera: ${uses.recovery}` : undefined}>
      <span className="uses__count">
        {uses.value}/{uses.max}
      </span>
      {uses.recovery && <span className="uses__recovery">{uses.recovery}</span>}
    </span>
  );
}

function Row({ item, onOpen, children, aside }) {
  return (
    <li>
      <button className="row" onClick={() => onOpen(item)}>
        <ItemImage item={item} size={36} />
        <span className="row__body">
          <span className="row__name">{item.name}</span>
          {children && <span className="row__meta">{children}</span>}
        </span>
        {aside && <span className="row__aside">{aside}</span>}
      </button>
    </li>
  );
}

function Damage({ damage, label }) {
  if (!damage) return null;
  return (
    <span className="damage">
      {label && <span className="damage__label">{label}</span>}
      <ChangeFlash watch={damage.formula}>
        <strong>{damage.formula ?? '—'}</strong>
      </ChangeFlash>{' '}
      {damage.types}
      {damage.crit && damage.crit !== damage.formula && <span className="damage__crit">crít. {damage.crit}</span>}
    </span>
  );
}

function AttackCard({ attack, onOpen }) {
  return (
    <li>
      <button className={`attack ${attack.equipped ? '' : 'attack--stowed'}`} onClick={() => onOpen(attack)}>
        <ItemImage item={attack} size={40} />
        <span className="attack__body">
          <span className="attack__name">
            {attack.name}
            {!attack.proficient && <span className="tag tag--warn">sin competencia</span>}
          </span>
          <span className="attack__meta">
            {ABILITIES[attack.ability].abbr} · {attack.range}
            {attack.mastery && <> · maestría <em>{attack.mastery}</em></>}
          </span>
          <span className="attack__damage">
            <Damage damage={attack.damage} />
            {attack.versatile && <Damage damage={attack.versatile} label="a dos manos" />}
          </span>
        </span>
        <span className="attack__to-hit">
          <span className="attack__bonus"><NumberTicker value={attack.attack} format={formatMod} /></span>
          <span className="attack__hint">ataque</span>
        </span>
      </button>
    </li>
  );
}

export function AttacksTab({ sheet, onOpen }) {
  const equipped = sheet.attacks.filter((a) => a.equipped);
  const rest = sheet.attacks.filter((a) => !a.equipped);
  if (!sheet.attacks.length) return <p className="empty">Este personaje no tiene armas.</p>;
  return (
    <div className="tab-panel">
      {equipped.length > 0 && (
        <>
          <h3 className="section-title">Equipadas</h3>
          <ul className="attack-list">
            {equipped.map((a) => (
              <AttackCard key={a.id} attack={a} onOpen={onOpen} />
            ))}
          </ul>
        </>
      )}
      {rest.length > 0 && (
        <>
          <h3 className="section-title">En la mochila</h3>
          <ul className="attack-list">
            {rest.map((a) => (
              <AttackCard key={a.id} attack={a} onOpen={onOpen} />
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

export function FeaturesTab({ sheet, onOpen }) {
  const search = useSearch();
  if (!sheet.features.length) return <p className="empty">Sin rasgos.</p>;
  const groups = sheet.features
    .map((g) => ({ ...g, features: g.features.filter((f) => search.match(f.name)) }))
    .filter((g) => g.features.length);
  return (
    <div className="tab-panel">
      <SearchBox {...search} placeholder="Buscar rasgo" />
      {!groups.length && <p className="empty">Nada coincide con la búsqueda.</p>}
      {groups.map((group) => (
        <section key={group.key}>
          <h3 className="section-title">{group.label}</h3>
          <ul className="rows">
            {group.features.map((f) => (
              <Row key={f.id} item={f} onOpen={onOpen} aside={<Uses uses={f.uses} />}>
                {f.activation}
              </Row>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

export function SpellsTab({ sheet, onOpen }) {
  const { spells } = sheet;
  const search = useSearch();
  if (!spells.list.length) return <p className="empty">Este personaje no tiene conjuros.</p>;
  const groups = spells.groups
    .map((g) => ({ ...g, spells: g.spells.filter((sp) => search.match(sp.name, sp.school)) }))
    .filter((g) => g.spells.length);
  return (
    <div className="tab-panel">
      <div className="spell-stats">
        {spells.casting.map((c) => (
          <div key={c.ability} className="spell-stat">
            <span className="stat__label">Aptitud mágica</span>
            <span className="spell-stat__ability">{ABILITIES[c.ability].name}</span>
            <span className="spell-stat__numbers">
              <span>
                <strong>{c.dc}</strong> CD
              </span>
              <span>
                <strong>{formatMod(c.attack)}</strong> ataque
              </span>
            </span>
          </div>
        ))}
      </div>
      {spells.slots.length > 0 && (
        <div className="slots">
          {spells.slots.map((s) => (
            <div key={s.key} className="slot">
              <span className="slot__level">{s.pact ? `Pacto (nv. ${s.level})` : `Nivel ${s.level}`}</span>
              <span className="slot__pips">
                {Array.from({ length: s.max }, (_, i) => (
                  <span key={i} className={`pip ${i < s.value ? 'pip--on' : ''}`} />
                ))}
              </span>
              <span className="slot__count">
                {s.value}/{s.max}
              </span>
            </div>
          ))}
        </div>
      )}
      {spells.list.length > 6 && <SearchBox {...search} placeholder="Buscar conjuro" />}
      {groups.map((g) => (
        <section key={g.key}>
          <h3 className="section-title">
            {SPELL_LEVELS[g.level]} <span className="section-title__note">{g.methodLabel}</span>
          </h3>
          <ul className="rows">
            {g.spells.map((s) => (
              <Row key={s.id} item={s} onOpen={onOpen} aside={<Uses uses={s.uses} />}>
                {[s.school, s.activation, s.range, s.concentration && 'concentración', s.ritual && 'ritual']
                  .filter(Boolean)
                  .join(' · ')}
                {s.dc != null && ` · CD ${s.dc}`}
              </Row>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

const COINS = [
  ['pp', 'pp', 'platino'],
  ['gp', 'po', 'oro'],
  ['ep', 'pe', 'electro'],
  ['sp', 'pl', 'plata'],
  ['cp', 'pc', 'cobre'],
];

export function InventoryTab({ sheet, onOpen }) {
  const inv = sheet.inventory;
  const heavy = inv.encumbrance >= 1;
  const search = useSearch();
  const groups = inv.groups
    .map((g) => ({ ...g, items: g.items.filter((it) => search.match(it.name)) }))
    .filter((g) => g.items.length);
  return (
    <div className="tab-panel">
      <div className="purse">
        <div className="coins">
          {COINS.map(([key, abbr, name]) => (
            <div key={key} className={`coin coin--${key}`} title={name}>
              <span className="coin__value">{formatNumber(inv.currency[key] ?? 0)}</span>
              <span className="coin__abbr">{abbr}</span>
            </div>
          ))}
        </div>
        <div className={`carry ${heavy ? 'carry--over' : ''}`}>
          <div className="carry__text">
            <span className="stat__label">Carga</span>
            <span>
              <strong>{formatNumber(inv.weight)}</strong> / {formatNumber(inv.capacity)} lb
            </span>
          </div>
          <div className="carry__bar">
            <span style={{ width: `${inv.encumbrance * 100}%` }} />
          </div>
        </div>
      </div>
      <SearchBox {...search} placeholder="Buscar objeto" />
      {!groups.length && <p className="empty">Nada coincide con la búsqueda.</p>}
      {groups.map((g) => (
        <section key={g.key}>
          <h3 className="section-title">{g.label}</h3>
          <ul className="rows">
            {g.items.map((it) => (
              <Row
                key={it.id}
                item={it}
                onOpen={onOpen}
                aside={
                  <span className="inv-aside">
                    <span className="inv-aside__qty">×{it.quantity}</span>
                    <span className="inv-aside__weight">{it.weight ? `${formatNumber(it.weight * it.quantity)} lb` : '—'}</span>
                  </span>
                }
              >
                {it.equipped && <span className="tag">equipado</span>}
                {it.attuned && <span className="tag tag--violet">sintonizado</span>}
                {it.attuned === false && <span className="tag tag--muted">sin sintonizar</span>}
                {it.uses && it.uses.max > 1 && <span className="tag tag--muted">{it.uses.value}/{it.uses.max} usos</span>}
              </Row>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

export function BiographyTab({ sheet }) {
  const bio = sheet.biography;
  const html = useMemo(() => enrichHTML(bio.value), [bio.value]);
  const extras = [
    ['Rasgos de personalidad', bio.trait],
    ['Ideales', bio.ideal],
    ['Vínculos', bio.bond],
    ['Defectos', bio.flaw],
    ['Apariencia', bio.appearance],
    ['Fe', bio.faith],
  ].filter(([, v]) => v);
  return (
    <div className="tab-panel prose-wrap">
      {bio.physical.length > 0 && (
        <dl className="bio-facts">
          {bio.physical.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      )}
      {html ? <div className="prose" dangerouslySetInnerHTML={{ __html: html }} /> : <p className="empty">Sin biografía.</p>}
      {extras.map(([k, v]) => (
        <section key={k}>
          <Divider />
          <h3 className="section-title">{k}</h3>
          <div className="prose" dangerouslySetInnerHTML={{ __html: enrichHTML(v) }} />
        </section>
      ))}
    </div>
  );
}
