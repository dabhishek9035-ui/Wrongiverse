import { useState } from "react";
import {
  ArrowRight,
  Bookmark,
  ChevronDown,
  FlaskConical,
  MoveVertical,
  SlidersHorizontal,
  Sparkles,
  Wind,
} from "lucide-react";
import {
  catalog,
  chooseLaw,
  describe,
  lawTitle,
  rooms,
  type Settings,
} from "./labs";
import { Slider } from "./Slider";
import { bodies, impactName, stiffness } from "./impact";
import type { Entry } from "./notebook";
export function Controls({
  s,
  project,
  belief,
  source,
  update,
  open,
  saved,
  save,
  busy,
  carry,
}: {
  s: Settings;
  project?: Entry;
  belief: string;
  source: string;
  update: (s: Settings, b?: string) => void;
  open: (m: "belief" | "predict" | "fit") => void;
  saved: boolean;
  save: () => void;
  busy: boolean;
  carry: () => void;
}) {
  const [advanced, more] = useState(false);
  const lab = catalog[s.room];
  const patch = (values: object) => update({ ...s, ...values });
  const control = (
    key: string,
    title: string,
    min: number,
    max: number,
    step: number,
    unit: string,
  ) => (
    <Slider
      {...{ min, max, step, title, unit }}
      value={s[key]}
      change={(v) => patch({ [key]: v })}
    />
  );
  const pair = (
    key: "mass" | "length" | "radius" | "axis",
    label: string,
    min: number,
    max: number,
    step: number,
    unit: string,
    scale = 1,
  ) =>
    [0, 1].map((i) => (
      <Slider
        key={key + i}
        {...{ min, max, step, unit }}
        value={+(s[key][i] * scale).toFixed(2)}
        title={lab.object + (i ? " B" : " A") + label}
        color={i ? "#ff9954" : "#49d7ff"}
        change={(v) =>
          patch({ [key]: s[key].map((n, j) => (i === j ? v / scale : n)) })
        }
      />
    ));
  return (
    <aside>
      <div className="scroll">
        <div className="row">
          <div className="eyebrow">
            <span />{" "}
            {project
              ? "PROJECT · REV " + project.project.revision
              : s.room === "impact"
                ? "IMPACT LAB"
                : "LAB 0" + (rooms.findIndex((r) => r === s.room) + 1)}
          </div>
          <button
            className="save"
            disabled={busy || (!!project && saved)}
            title="Save universe"
            onClick={save}
          >
            <Bookmark fill={saved ? "currentColor" : "none"} />
            {saved ? "Saved" : project ? "Save changes" : "Save"}
          </button>
        </div>
        <h1>{s.room === "impact" ? impactName(s) : lab.title + " lab"}</h1>
        <div className="row">
          <h3>
            <Sparkles />
            Your belief
          </h3>
          <button className="link" onClick={() => open("belief")}>
            Edit
          </button>
        </div>
        {project && <p className="project-claim">“{belief}”</p>}
        <div className="belief">
          <select
            aria-label="Active belief"
            value={s.law}
            onChange={(e) => {
              const next = chooseLaw(s, e.target.value);
              update(next, lawTitle(next));
            }}
          >
            {Object.entries(lab.laws).map(([k, v]) => (
              <option key={k} value={k}>
                {String(v)}
              </option>
            ))}
          </select>
          <ChevronDown size={16} />
        </div>
        <p>
          {source && source + " · "}
          {describe(s)}
        </p>
        {project?.project?.notice && (
          <p role="status">{project.project.notice}</p>
        )}
        {s.room === "impact" ? (
          <>
            <hr />
            <h3>
              <SlidersHorizontal />
              Collision setup
            </h3>
            <div className="body-pickers">
              {(["a", "b"] as const).map((key) => (
                <label key={key}>
                  {key === "a" ? "A · Striker" : "B · Target"}
                  <select
                    value={s[key]}
                    onChange={(e) => patch({ [key]: e.target.value })}
                  >
                    {Object.entries(bodies)
                      .filter(([id]) =>
                        key === "a"
                          ? id !== "wall"
                          : !["glove", "hammer"].includes(id),
                      )
                      .map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                  </select>
                </label>
              ))}
            </div>
            <label className="material-select">
              Contact surface
              <select
                value={s.material}
                onChange={(e) => patch({ material: e.target.value })}
              >
                {Object.keys(stiffness).map((m) => (
                  <option key={m} value={m}>
                    {m[0].toUpperCase() + m.slice(1)}
                  </option>
                ))}
              </select>
            </label>
            {control("speed", "Impact speed", 0.5, 10, 0.5, "m/s")}
            {s.mass.map((value, i) =>
              i && s.b === "wall" ? null : (
                <Slider
                  key={i}
                  value={value}
                  title={
                    (i ? "B · " + bodies[s.b] : "A · " + bodies[s.a]) + " mass"
                  }
                  min={0.1}
                  max={50}
                  step={0.1}
                  unit="kg"
                  color={i ? "#ff9954" : "#49d7ff"}
                  change={(v) =>
                    patch({ mass: s.mass.map((x, j) => (j === i ? v : x)) })
                  }
                />
              ),
            )}
            {s.law !== "reciprocal" &&
              control("ratio", "Force ratio", 1.1, 3, 0.1, "×")}
            <p>
              {s.b === "wall" ? "Wall fixed to supports. " : ""}Illustrative
              spring model.{" "}
              {s.a === "glove" ? "The gloved hand is a test rig. " : ""}Adjust
              the assumed values above.
            </p>
          </>
        ) : (
          <>
            {s.room !== "orbit" && (
              <button className="link fit-link" onClick={() => open("fit")}>
                Fit a law to my predictions
              </button>
            )}
            <hr />
            <h3>
              <SlidersHorizontal />
              Object mass
            </h3>
            {pair("mass", "", 0.5, 10, 0.5, "kg")}
            <hr />
            <h3>
              <MoveVertical />
              {s.room === "motion"
                ? "Track conditions"
                : s.room === "pendulum"
                  ? "Suspension"
                  : "Environment"}
            </h3>
            {s.room === "orbit" ? (
              <>
                {pair("axis", " axis", 9000, 26000, 500, "km")}
                {control("eccentricity", "Eccentricity", 0, 0.25, 0.01, "")}
                {control("planet", "Planet mass", 0.5, 3, 0.1, "M⊕")}
                <p>
                  One playback spans one reference orbit of the slower
                  satellite. Sizes of spacecraft are exaggerated.
                </p>
              </>
            ) : s.room === "gravity" ? (
              <>
                {control("height", "Drop height", 2, 30, 1, "m")}
                <div className="row air">
                  <Wind size={17} />
                  Air resistance
                  <button
                    role="switch"
                    aria-label="Air resistance"
                    aria-checked={s.air}
                    onClick={() => patch({ air: !s.air })}
                  >
                    <span />
                  </button>
                </div>
              </>
            ) : s.room === "motion" ? (
              <>
                {control("force", "Push force", 1, 12, 0.5, "N")}
                {control("pushTime", "Push duration", 0.5, 2, 0.25, "s")}
                {control("friction", "Friction coefficient", 0, 0.3, 0.01, "μ")}
                {s.force <= s.friction * 9.81 * s.mass[0] && (
                  <p>
                    Cart A cannot start under this force. Increase the push or
                    reduce friction.
                  </p>
                )}
              </>
            ) : (
              <>
                {pair("length", " length", 0.5, 3, 0.1, "m")}
                {control("angle", "Release angle", 5, 60, 1, "°")}
                {control("gravity", "Local gravity", 1, 25, 0.01, "m/s²")}
              </>
            )}
          </>
        )}
        <button
          className="advanced"
          aria-expanded={advanced}
          onClick={() => more(!advanced)}
        >
          Advanced settings <ChevronDown size={15} />
        </button>
        {advanced && (
          <div className="extra">
            {s.room === "gravity" &&
              pair("radius", " radius", 5, 20, 1, "cm", 100)}
            {["mass", "size", "heavy"].includes(s.law) &&
              control("exponent", "Law exponent", 0.25, 1, 0.01, "")}
            {s.law === "push" &&
              control("loss", "Extra slowing", 0.1, 2, 0.1, "m/s²")}
            {(s.room === "gravity" || s.room === "pendulum") && (
              <button className="link" onClick={carry}>
                Use {s.room === "gravity" ? "pendulum" : "gravity"} lab’s mass
                law
              </button>
            )}
            <p>
              {lab.help} Visual dimensions adapt to the viewport.{" "}
              {s.room === "impact"
                ? "Time is slowed around first contact. Force meters report magnitudes."
                : s.room === "orbit"
                  ? "Axes are measured in kilometres and periods in minutes."
                  : "Measurements use SI units."}
            </p>
          </div>
        )}
      </div>
      <footer>
        <button className="test" onClick={() => open("predict")}>
          <FlaskConical size={18} />
          Test my belief
          <ArrowRight size={17} />
        </button>
      </footer>
    </aside>
  );
}
