import { useEffect, useMemo, useRef, useState } from 'react';
import { exportItem, exportFileName } from '../../lib/enchant/foundry-export.js';
import { rarityByKey } from '../../lib/enchant/rules.js';

/** Export to Foundry: el JSON del objeto encantado para copiarlo o descargarlo e importarlo en Foundry. */
export default function ExportDialog({ project, enchanter, onClose }) {
  const item = useMemo(() => exportItem(project, { enchanter }), [project, enchanter]);
  const json = useMemo(() => JSON.stringify(item, null, 2), [item]);
  const [copied, setCopied] = useState(false);
  const [manual, setManual] = useState(false);
  const closeRef = useRef(null);
  const rarity = rarityByKey((item.system.rarities ?? [item.system.rarity])[0]);

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(json);
      setCopied(true);
    } catch {
      setManual(true);
    }
  };

  const download = () => {
    const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = exportFileName(project);
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="modal-backdrop" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal card wk-dialog wk-dialog--export" role="dialog" aria-modal="true" aria-labelledby="wk-export-title">
        <h2 id="wk-export-title" className="modal__title">
          Export to Foundry
        </h2>
        <div className="wk-export__item">
          <strong>{item.name}</strong>
          <span className={`wk-rarity wk-rarity--${rarity?.key ?? 'common'}`}>{rarity?.label ?? 'Magic'}</span>
          <small>
            Magical{item.system.attunement === 'required' ? ' · requires attunement' : ''} · based on {project.baseItem?.name ?? 'a tattoo'}
          </small>
        </div>
        <ol className="wk-export__steps">
          <li>Copy or download the item below.</li>
          <li>
            In Foundry, create an item in the <em>Items</em> sidebar, right-click it and choose <strong>Import Data</strong>.
          </li>
          <li>Paste or pick the file, then drag the item onto the character sheet.</li>
        </ol>
        <textarea className="wk-input wk-export__json" readOnly rows={manual ? 14 : 8} value={json} aria-label="Item JSON" ref={(el) => manual && el?.select()} />
        {manual && <p className="wk-hint">Your browser didn't let us copy: the text is selected, copy it by hand.</p>}
        <div className="modal__actions">
          <button ref={closeRef} type="button" className="button button--ghost" onClick={onClose}>
            Close
          </button>
          <button type="button" className="button button--ghost" onClick={copy}>
            {copied ? 'Copied ✓' : 'Copy'}
          </button>
          <button type="button" className="button button--accent" onClick={download}>
            Download .json
          </button>
        </div>
      </div>
    </div>
  );
}
