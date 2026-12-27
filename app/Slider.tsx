export function Slider({
  min,
  max,
  step,
  value,
  title,
  unit,
  change,
  color,
}: {
  min: number;
  max: number;
  step: number;
  value: number;
  title: string;
  unit: string;
  change: (v: number) => void;
  color?: string;
}) {
  return (
    <label
      className="slider"
      style={{ "--accent": color || "var(--mint)" } as React.CSSProperties}
    >
      <span>
        {color && <i />}
        {title}
        <b>
          {value} <small>{unit}</small>
        </b>
      </span>
      <input
        aria-label={title}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => change(+e.target.value)}
        style={
          {
            "--fill": ((value - min) / (max - min)) * 100 + "%",
          } as React.CSSProperties
        }
      />
    </label>
  );
}
