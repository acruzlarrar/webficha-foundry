import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { darkerDice } from '../../lib/app/themes.js';
import { planRoll, randomValues, resolveRoll } from '../../lib/dice/roll.js';
import RollCard from './RollCard.jsx';
import DiceTray from './DiceTray.jsx';

const DiceContext = createContext({ roll: () => {} });
export const useDice = () => useContext(DiceContext);

const D20_KINDS = new Set(['check', 'save', 'attack', 'death', 'initiative']);
const THEME_COLORS = {
  check: '#613f75',
  save: '#613f75',
  attack: '#613f75',
  initiative: '#613f75',
  death: '#34213f',
  damage: '#ef798a',
  healing: '#7d82b8',
  custom: '#7d82b8',
};
const HISTORY_SIZE = 25;
const SETTLE_VISIBLE_MS = 2200;

function supports3D() {
  try {
    const canvas = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (canvas.getContext('webgl2') || canvas.getContext('webgl')));
  } catch {
    return false;
  }
}

/** Color de cada tipo de tirada: el del tema si hay uno (las de muerte, más oscuras); si no, los de siempre. */
function colorFor(kind, themed) {
  if (!themed) return THEME_COLORS[kind] ?? THEME_COLORS.custom;
  return kind === 'death' ? darkerDice(themed) : themed;
}

export function DiceProvider({ enabled3D, onToggle3D, diceColor = null, children }) {
  const colorRef = useRef(diceColor);
  colorRef.current = diceColor;
  const [result, setResult] = useState(null);
  const [history, setHistory] = useState([]);
  const [rolling, setRolling] = useState(false);
  const [stageVisible, setStageVisible] = useState(false);
  const [trayMode, setTrayMode] = useState(0);
  const boxPromise = useRef(null);
  const rollId = useRef(0);
  const hideTimer = useRef(null);

  const getBox = useCallback(() => {
    if (!boxPromise.current) {
      boxPromise.current = (async () => {
        const { default: DiceBox } = await import('@3d-dice/dice-box');
        const small = window.innerWidth < 640;
        const box = new DiceBox({
          container: '#dice-stage',
          assetPath: `${import.meta.env.BASE_URL}dice-box/`,
          theme: 'default',
          themeColor: THEME_COLORS.check,
          scale: small ? 5 : 6,
          gravity: 1.6,
          throwForce: 6,
          spinForce: 5,
          startingHeight: 9,
          settleTimeout: 4500,
          lightIntensity: 1.1,
          shadowTransparency: 0.75,
          offscreen: true,
        });
        await box.init();
        return box;
      })().catch((err) => {
        console.warn('3D dice unavailable, using random numbers instead.', err);
        boxPromise.current = null;
        throw err;
      });
    }
    return boxPromise.current;
  }, []);

  const roll = useCallback(
    async (request) => {
      let plan;
      try {
        const mode = D20_KINDS.has(request.kind) ? Math.sign((request.mode ?? 0) + trayMode) : 0;
        plan = planRoll({ ...request, mode });
      } catch (err) {
        setResult({ error: err.message, label: request.label, at: Date.now() });
        return;
      }
      const id = ++rollId.current;
      clearTimeout(hideTimer.current);
      setRolling(true);
      setResult(null);

      let values = null;
      if (enabled3D && plan.dice.length && supports3D()) {
        try {
          setStageVisible(true);
          const box = await getBox();
          if (id !== rollId.current) return;
          box.show();
          const dice = plan.dice.map((g) => ({ qty: g.qty, sides: g.sides }));
          const rolled = await box.roll(dice, { themeColor: colorFor(plan.kind, colorRef.current) });
          if (id !== rollId.current) return;
          values = rolled.map((r) => ({ sides: r.sides, value: r.value }));
        } catch {
          values = null;
        }
      }
      if (id !== rollId.current) return;
      if (!values) values = randomValues(plan);

      const resolved = resolveRoll(plan, values);
      setResult(resolved);
      setHistory((h) => [resolved, ...h].slice(0, HISTORY_SIZE));
      setRolling(false);
      hideTimer.current = setTimeout(() => {
        setStageVisible(false);
        setTimeout(() => {
          if (id === rollId.current) boxPromise.current?.then((box) => box.clear()).catch(() => {});
        }, 400);
      }, SETTLE_VISIBLE_MS);
    },
    [enabled3D, getBox, trayMode],
  );

  useEffect(() => () => clearTimeout(hideTimer.current), []);

  const value = useMemo(() => ({ roll, rolling, trayMode }), [roll, rolling, trayMode]);

  return (
    <DiceContext.Provider value={value}>
      {children}
      <div id="dice-stage" className={`dice-stage ${stageVisible ? 'dice-stage--visible' : ''}`} aria-hidden="true" />
      <RollCard result={result} rolling={rolling} onClose={() => setResult(null)} onRoll={roll} />
      <DiceTray
        onRoll={roll}
        history={history}
        mode={trayMode}
        onMode={setTrayMode}
        enabled3D={enabled3D}
        onToggle3D={onToggle3D}
        onClearHistory={() => setHistory([])}
      />
    </DiceContext.Provider>
  );
}

/** Botón que lanza una tirada al pulsarlo. */
export function Rollable({ request, className = '', title, children, ...rest }) {
  const { roll } = useDice();
  if (!request?.formula) return <span className={className}>{children}</span>;
  return (
    <button
      type="button"
      className={`rollable ${className}`}
      title={title ?? `Roll ${request.label}`}
      onClick={(e) => {
        e.stopPropagation();
        roll(request);
      }}
      {...rest}
    >
      {children}
    </button>
  );
}
