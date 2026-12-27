import { useState } from "react";
import { api } from "./notebook";
import type { Settings } from "./labs";
type Candidate = {
  name: string;
  formula: string;
  train: number;
  check: number;
  estimate: number;
  valid: boolean;
  setup: Settings | null;
};
type Report = {
  candidates: Candidate[];
  ambiguous: boolean;
  extended: boolean;
  version: string;
};
export function Discovery({ apply }: { apply: (s: Settings) => void }) {
  const [times, set] = useState(["", "", "", "", "", ""]),
    [result, show] = useState<Report | null>(null),
    [error, fail] = useState(""),
    [busy, wait] = useState(false);
  function edit(values: string[]) {
    set(values);
    show(null);
    fail("");
  }
  async function check() {
    wait(true);
    fail("");
    try {
      show(await api("v3/discovery/fit", { times: times.map(Number) }));
    } catch (e) {
      fail(e.message);
    } finally {
      wait(false);
    }
  }
  return (
    <>
      <h2>Discover a falling law</h2>
      <p>
        Predict the time to fall 20 m in a vacuum. The first five values fit the
        equation. The 6 kg case tests it independently.
      </p>
      <button
        className="link"
        disabled={busy}
        onClick={() => edit(["2.40", "2.02", "1.70", "1.43", "1.20", "1.29"])}
      >
        Try sample predictions
      </button>
      <div className="fit-values">
        {[0.5, 1, 2, 4, 8, 6].map((m, i) => (
          <label key={m}>
            {m} kg · s {i === 5 ? "(held out)" : ""}
            <input
              type="number"
              disabled={busy}
              min=".1"
              max="15"
              step=".01"
              value={times[i]}
              onChange={(e) =>
                edit(times.map((t, j) => (i === j ? e.target.value : t)))
              }
            />
          </label>
        ))}
      </div>
      <button
        className="test"
        disabled={busy || times.some((t) => +t < 0.1 || +t > 15)}
        onClick={check}
      >
        {busy ? "Fitting…" : "Compare equations"}
      </button>
      {error && <p role="alert">{error}</p>}
      {result && (
        <>
          <p>
            x = mass / 1 kg · t₀ = 2.019 s. Validated range 0.5–10 kg.{" "}
            {result.extended
              ? "Extended symbolic search."
              : "Known law families."}
          </p>
          {result.candidates.map((c, i) => (
            <div className="fit-score" key={i}>
              <strong>{c.name}</strong>
              <p>{c.formula}</p>
              <p>
                Training RMSE {c.train.toFixed(3)} s · predicted at 6 kg{" "}
                {c.estimate.toFixed(3)} s · error {c.check.toFixed(3)} s
              </p>
              {c.setup ? (
                <button className="test" onClick={() => apply(c.setup!)}>
                  Confirm and use this law
                </button>
              ) : (
                <p>
                  {!c.valid
                    ? "Outside the test tolerance. Revisit your predictions."
                    : "Research only · cannot change the reference model."}
                </p>
              )}
            </div>
          ))}
          {result.ambiguous && (
            <p>
              The predictions support multiple explanations. What time would you
              predict for a 10 kg sphere?
            </p>
          )}
        </>
      )}
    </>
  );
}
