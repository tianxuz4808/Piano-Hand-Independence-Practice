// Segmented control: a row of buttons where the pressed one is the current value.
// Values are compared and passed back as strings, as before.
export function Seg({ id, label, opts, cur, onPick }) {
  return (
    <div className="seg" role="group" aria-label={label} id={id}>
      {opts.map(o => (
        <button type="button" key={String(o[0])} aria-pressed={String(String(o[0]) === String(cur))} data-v={o[0]} onClick={() => onPick(String(o[0]))}>{o[1]}</button>
      ))}
    </div>
  );
}

// Coloured square used in legends.
export const Lg = ({ c, children, style }) => <span className="lg" style={style}><i style={{ background: c }}></i>{children}</span>;

export const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
