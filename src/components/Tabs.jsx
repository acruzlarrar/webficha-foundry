import { useMemo, useState } from 'react';
import { ChangeFlash, NumberTicker } from './fx.jsx';
import { ItemImage, Divider } from './Icons.jsx';
import { formatMod, formatNumber } from '../lib/app/format.js';
import { enrichHTML } from '../lib/foundry/enrichers.js';
import { ABILITIES, SPELL_LEVELS } from '../lib/foundry/labels.js';
import { Rollable } from './dice/DiceProvider.jsx';
import { attackRequests } from '../lib/dice/requests.js';
import { withBonus } from '../lib/dice/roll.js';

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
  if (uses.max == null) return <span className="uses">— uses</span>;
  return (
    <span className="uses" title={uses.recovery ? `Recovers on: ${uses.recovery}` : undefined}>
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

function Damage({ damage, label, request, critRequest }) {
  if (!damage) return null;
  return (
    <span className="damage">
      {label && <span className="damage__label">{label}</span>}
      <Rollable className="damage__roll" request={request}>
        <ChangeFlash watch={damage.formula}>
          <strong>{damage.formula ?? '—'}</strong>
        </ChangeFlash>{' '}
        {damage.types}
      </Rollable>
      {damage.crit && damage.crit !== damage.formula && (
        <Rollable className="damage__crit" request={critRequest}>
          crit {damage.crit}
        </Rollable>
      )}
    </span>
  );
}

function AttackCard({ attack, onOpen }) {
  const req = attackRequests(attack);
  return (
    <li>
      <div className={`attack ${attack.equipped ? '' : 'attack--stowed'}`}>
        <button className="attack__open" onClick={() => onOpen(attack)} aria-label={`${attack.name} details`}>
          <ItemImage item={attack} size={40} />
        </button>
        <span className="attack__body">
          <button className="attack__name" onClick={() => onOpen(attack)}>
            {attack.name}
            {!attack.proficient && <span className="tag tag--warn">not proficient</span>}
          </button>
          <span className="attack__meta">
            {ABILITIES[attack.ability].abbr} · {attack.range}
            {attack.mastery && <> · mastery <em>{attack.mastery}</em></>}
          </span>
          <span className="attack__damage">
            <Damage damage={attack.damage} request={req.damage} critRequest={req.crit} />
            {attack.versatile && <Damage damage={attack.versatile} label="two-handed" request={req.versatile} />}
          </span>
        </span>
        <Rollable className="attack__to-hit" request={req.attack} title={`Roll an attack with ${attack.name}`}>
          <span className="attack__bonus"><NumberTicker value={attack.attack} format={formatMod} /></span>
          <span className="attack__hint">to hit</span>
        </Rollable>
      </div>
    </li>
  );
}

export function AttacksTab({ sheet, onOpen }) {
  const equipped = sheet.attacks.filter((a) => a.equipped);
  const rest = sheet.attacks.filter((a) => !a.equipped);
  if (!sheet.attacks.length) return <p className="empty">This character has no weapons.</p>;
  return (
    <div className="tab-panel">
      {equipped.length > 0 && (
        <>
          <h3 className="section-title">Equipped</h3>
          <ul className="attack-list">
            {equipped.map((a) => (
              <AttackCard key={a.id} attack={a} onOpen={onOpen} />
            ))}
          </ul>
        </>
      )}
      {rest.length > 0 && (
        <>
          <h3 className="section-title">Carried</h3>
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
  if (!sheet.features.length) return <p className="empty">No features.</p>;
  const groups = sheet.features
    .map((g) => ({ ...g, features: g.features.filter((f) => search.match(f.name)) }))
    .filter((g) => g.features.length);
  return (
    <div className="tab-panel">
      <SearchBox {...search} placeholder="Search features" />
      {!groups.length && <p className="empty">Nothing matches your search.</p>}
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
  if (!spells.list.length) return <p className="empty">This character has no spells.</p>;
  const groups = spells.groups
    .map((g) => ({ ...g, spells: g.spells.filter((sp) => search.match(sp.name, sp.school)) }))
    .filter((g) => g.spells.length);
  return (
    <div className="tab-panel">
      <div className="spell-stats">
        {spells.casting.map((c) => (
          <div key={c.ability} className="spell-stat">
            <span className="stat__label">Spellcasting</span>
            <span className="spell-stat__ability">{ABILITIES[c.ability].name}</span>
            <span className="spell-stat__numbers">
              <span>
                <strong>{c.dc}</strong> save DC
              </span>
              <Rollable
                className="spell-stat__attack"
                request={{ label: `Spell attack (${ABILITIES[c.ability].abbr})`, formula: withBonus('1d20', c.attack), kind: 'attack' }}
              >
                <strong>{formatMod(c.attack)}</strong> spell attack
              </Rollable>
            </span>
          </div>
        ))}
      </div>
      {spells.slots.length > 0 && (
        <div className="slots">
          {spells.slots.map((s) => (
            <div key={s.key} className="slot">
              <span className="slot__level">{s.pact ? `Pact (lvl ${s.level})` : `Level ${s.level}`}</span>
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
      {spells.list.length > 6 && <SearchBox {...search} placeholder="Search spells" />}
      {groups.map((g) => (
        <section key={g.key}>
          <h3 className="section-title">
            {SPELL_LEVELS[g.level]} <span className="section-title__note">{g.methodLabel}</span>
          </h3>
          <ul className="rows">
            {g.spells.map((s) => (
              <Row key={s.id} item={s} onOpen={onOpen} aside={<Uses uses={s.uses} />}>
                {[s.school, s.activation, s.range, s.concentration && 'concentration', s.ritual && 'ritual']
                  .filter(Boolean)
                  .join(' · ')}
                {s.dc != null && ` · DC ${s.dc}`}
              </Row>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

const COINS = [
  ['pp', 'pp', 'platinum'],
  ['gp', 'gp', 'gold'],
  ['ep', 'ep', 'electrum'],
  ['sp', 'sp', 'silver'],
  ['cp', 'cp', 'copper'],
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
            <span className="stat__label">Encumbrance</span>
            <span>
              <strong>{formatNumber(inv.weight)}</strong> / {formatNumber(inv.capacity)} lb
            </span>
          </div>
          <div className="carry__bar">
            <span style={{ width: `${inv.encumbrance * 100}%` }} />
          </div>
        </div>
      </div>
      <SearchBox {...search} placeholder="Search items" />
      {!groups.length && <p className="empty">Nothing matches your search.</p>}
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
                {it.equipped && <span className="tag">equipped</span>}
                {it.attuned && <span className="tag tag--violet">attuned</span>}
                {it.attuned === false && <span className="tag tag--muted">not attuned</span>}
                {it.uses && it.uses.max > 1 && <span className="tag tag--muted">{it.uses.value}/{it.uses.max} uses</span>}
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
    ['Personality traits', bio.trait],
    ['Ideals', bio.ideal],
    ['Bonds', bio.bond],
    ['Flaws', bio.flaw],
    ['Appearance', bio.appearance],
    ['Faith', bio.faith],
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
      {html ? <div className="prose" dangerouslySetInnerHTML={{ __html: html }} /> : <p className="empty">No biography.</p>}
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
