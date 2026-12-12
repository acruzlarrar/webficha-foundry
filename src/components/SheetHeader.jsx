import { useRef, useState } from 'react';
import { Icon } from './Icons.jsx';
import { Tilt } from './fx.jsx';
import { formatDate, relativeAge, ageInDays, formatNumber } from '../lib/app/format.js';

export default function SheetHeader({ sheet, portrait, onPortrait, onOpen }) {
  const fileRef = useRef(null);
  const { header } = sheet;
  const stale = (ageInDays(sheet.exportedAt) ?? 0) > 14;
  // El retrato de Foundry suele ser una URL externa: si no carga, se muestra la inicial.
  const [failed, setFailed] = useState(null);
  const source = portrait ?? sheet.img;
  const image = source && source !== failed ? source : null;

  return (
    <header className="sheet-header card reveal" style={{ '--i': 0 }} data-note-anchor="header">
      <div className="portrait">
        <Tilt>
        <button className="portrait__frame" onClick={() => fileRef.current?.click()} title="Change portrait">
          {image ? <img src={image} alt={`Portrait of ${sheet.name}`} onError={() => setFailed(image)} /> : <span className="portrait__initial">{sheet.name.trim()[0]}</span>}
          <span className="portrait__edit">
            <Icon name="camera" size={16} />
          </span>
          <span className="portrait__glare" />
        </button>
        </Tilt>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onPortrait(file);
            e.target.value = '';
          }}
        />
        {portrait && (
          <button className="link-button portrait__remove" onClick={() => onPortrait(null)}>
            Remove portrait
          </button>
        )}
      </div>

      <div className="sheet-header__main">
        <h1 className="sheet-name">{sheet.name}</h1>
        <p className="sheet-subtitle">
          {header.classes.map((c, i) => (
            <span key={c.name}>
              {i > 0 && ' · '}
              <button className="inline-link" onClick={() => onOpen(c.detail)}>
                {c.name} {c.levels}
              </button>
              {c.subclass && (
                <>
                  {' '}
                  (
                  <button className="inline-link" onClick={() => onOpen(c.subclassDetail)}>
                    {c.subclass}
                  </button>
                  )
                </>
              )}
            </span>
          ))}
        </p>
        <dl className="header-facts">
          <div>
            <dt>Species</dt>
            <dd>
              {header.speciesDetail ? (
                <button className="inline-link" onClick={() => onOpen(header.speciesDetail)}>
                  {header.species}
                </button>
              ) : (
                '—'
              )}
            </dd>
          </div>
          <div>
            <dt>Background</dt>
            <dd>
              {header.backgroundDetail ? (
                <button className="inline-link" onClick={() => onOpen(header.backgroundDetail)}>
                  {header.background}
                </button>
              ) : (
                '—'
              )}
            </dd>
          </div>
          <div>
            <dt>Level</dt>
            <dd>{header.level}</dd>
          </div>
          <div>
            <dt>XP</dt>
            <dd>{formatNumber(header.xp)}</dd>
          </div>
          {header.alignment && (
            <div>
              <dt>Alignment</dt>
              <dd>{header.alignment}</dd>
            </div>
          )}
        </dl>
        <p className={`export-date ${stale ? 'export-date--stale' : ''}`} title={formatDate(sheet.exportedAt)}>
          Exported {relativeAge(sheet.exportedAt)} · {formatDate(sheet.exportedAt)}
          {stale && ' · may be out of date'}
        </p>
      </div>
    </header>
  );
}
