import { useState } from "react";
import { ArrowRight, Check } from "lucide-react";
import {
  cart,
  catalog,
  conditions,
  describe,
  explanation,
  fit,
  lawTitle,
  type Settings,
} from "./labs";
import { Plot, Times } from "./Simulator";
import { api, type Entry } from "./notebook";
import questions from "./questions.json";
import { Coach } from "./Agents";
import { Discovery } from "./Discovery";
import { bodies, contact } from "./impact";
export function Report({
  entry: e,
  probe,
  next,
  review,
}: {
  entry: Entry;
  probe: (name: string, config: Settings) => void;
  next: () => void;
  review: () => void;
}) {
  const s = e.setup,
    lab = catalog[s.room],
    r = e.result!,
    trial = e.trial!;
  return (
    <>
      <h2>Experiment report</h2>
      <p>{e.belief}</p>
      <p>
        {conditions(s)} · {lab.measure}
      </p>
      <Times s={s} compare />
      {s.room === "impact" && (
        <p>
          Peak force magnitudes · A is the {bodies[s.a].toLowerCase()} and B is
          the {bodies[s.b].toLowerCase()}. Reference contact lasts{" "}
          {(contact(s, true).duration * 1000).toFixed(2)} ms. The plot uses
          opposite signs for the two force directions.
        </p>
      )}
      <Plot s={s} />
      <p>{lab.question}</p>
      <p>
        You predicted <b>{lab.answers[trial.choice]}</b>. Real physics gives{" "}
        <b>{lab.answers[r.correct]}</b>. {e.reason}
      </p>
      {s.room === "motion" && (
        <p>
          Cart A · {cart(s, 0, s.pushTime, true).release.toFixed(2)} m/s at
          release, {cart(s, 0, s.pushTime + 3, true).v.toFixed(2)} m/s three
          seconds later.
        </p>
      )}
      <p>{explanation(s)}</p>
      <Coach entry={e} probe={probe} />
      <details>
        <summary>Possible explanations</summary>
        <p>
          Estimates from predictions only. These weights have not been
          calibrated with students.
        </p>
        {lab.models.map((h, i) => (
          <div key={h} className="row">
            {h}
            <b>{Math.round(r.posterior[i] * 100)}%</b>
          </div>
        ))}
      </details>
      {r.next && (
        <button className="test" onClick={next}>
          Next · {r.next[1]}
          <ArrowRight />
        </button>
      )}
      <button className="link" onClick={review}>
        Check my understanding
      </button>
    </>
  );
}
type Ask = { busy: boolean; request: (fn: () => Promise<void>) => void };
function Options({
  items,
  index,
  choose,
}: {
  items: string[];
  index: number;
  choose: (v: number) => void;
}) {
  return (
    <div className="options">
      {items.map((v, i) => (
        <button aria-pressed={index === i} key={v} onClick={() => choose(i)}>
          {v}
        </button>
      ))}
    </div>
  );
}
export function Prediction({
  s,
  busy,
  name,
  predict,
}: {
  s: Settings;
  busy: boolean;
  name: string;
  predict: (i: number, text: string) => void;
}) {
  const [choice, choose] = useState(-1),
    [reason, explain] = useState("");
  const lab = catalog[s.room];
  return (
    <>
      <h2>{name || "Predict the real outcome"}</h2>
      <p>{conditions(s)}</p>
      <p>{lab.question}</p>
      <Options items={lab.answers} index={choice} choose={choose} />
      <textarea
        maxLength={500}
        aria-label="Reason"
        placeholder="Why do you think so?"
        value={reason}
        onChange={(e) => explain(e.target.value)}
      />
      <button
        className="play"
        disabled={choice < 0 || busy}
        onClick={() => predict(choice, reason)}
      >
        {busy ? "Checking…" : "Run comparison"}
        <ArrowRight />
      </button>
    </>
  );
}
export function Reflection({
  s,
  delayed,
  request,
  busy,
  save,
}: Ask & {
  s: Settings;
  delayed: boolean;
  save: (a: number, reason: string) => Promise<void>;
}) {
  const [answer, choose] = useState(-1),
    [reason, explain] = useState(""),
    [follow, ask] = useState("");
  const q = questions[s.room][Number(delayed)];
  const lunar = s.room === "gravity" && !delayed;
  if (follow)
    return (
      <>
        <h2>
          {lunar
            ? "Same time, different forces"
            : answer === q.correct
              ? "That prediction fits"
              : "Revisit the prediction"}
        </h2>
        <p>{q.why}</p>
        <p>You wrote “{reason}”</p>
        <p>{follow}</p>
      </>
    );
  return (
    <>
      <h2>{q.title}</h2>
      <p>{q.text}</p>
      <Options items={q.options} index={answer} choose={choose} />
      <textarea
        aria-label={lunar ? "Moon explanation" : "Explanation"}
        value={reason}
        placeholder="Explain your choice"
        onChange={(e) => explain(e.target.value)}
        maxLength={500}
      />
      <button
        className="play"
        disabled={busy || answer < 0 || reason.trim().length < 2}
        onClick={() =>
          request(async () => {
            await save(answer, reason);
            const fallback = "What could you change to test your explanation?";
            ask(
              lunar
                ? (
                    await api("tutor/respond", { text: reason }).catch(
                      () => null,
                    )
                  )?.question || fallback
                : fallback,
            );
          })
        }
      >
        Reflect
        <Check />
      </button>
    </>
  );
}
export function Fit({
  s,
  apply,
}: {
  s: Settings;
  apply: (s: Settings) => void;
}) {
  const [data, set] = useState(["", ""]),
    [error, fail] = useState(""),
    [proposal, propose] = useState<Settings | null>(null);
  const motion = s.room === "motion";
  const [extended, extend] = useState(false);
  if (extended) return <Discovery apply={apply} />;
  return (
    <>
      <h2>Fit your prediction</h2>
      {s.room === "gravity" && (
        <button className="link" onClick={() => extend(true)}>
          Discover equations with six predictions →
        </button>
      )}
      <p>
        {s.room === "motion"
          ? "Cart A leaves a push at 4 m/s. On a frictionless track, predict its speed one and two seconds later."
          : s.room === "gravity"
            ? "A 1 kg ball drops 20 m in a vacuum in 2.02 s. Predict the fall times for two masses at this height."
            : "A 1 m pendulum at 5° on Earth takes 2.01 s per cycle. Predict periods for two masses."}
      </p>
      {[0, 1].map((i) => (
        <label key={i}>
          {motion ? i + 1 + " s · speed (m/s)" : (i ? 4 : 1) + " kg · time (s)"}
          <input
            type="number"
            min="0.01"
            step=".01"
            value={data[i]}
            onChange={(e) => {
              set(data.map((v, j) => (i === j ? e.target.value : v)));
              propose(null);
              fail("");
            }}
          />
        </label>
      ))}
      <button
        className="test"
        onClick={() => {
          try {
            propose(fit(s, +data[0], +data[1]));
          } catch (e) {
            fail(e.message);
          }
        }}
      >
        Estimate relationship
      </button>
      {error && <p role="alert">{error}</p>}
      {proposal && (
        <>
          <p>
            Candidate · {lawTitle(proposal)}. {describe(proposal)}
          </p>
          <p>
            {motion
              ? "Would it eventually stop if there were no friction?"
              : s.room === "pendulum"
                ? "What if only the string length doubled?"
                : "Would changing only the radius affect the time in a vacuum?"}
          </p>
          <button className="play" onClick={() => apply(proposal)}>
            Apply fit
          </button>
        </>
      )}
    </>
  );
}
