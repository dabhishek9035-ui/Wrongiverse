import { useState, useEffect } from "react";
import { Sparkles, ArrowRight, LoaderCircle } from "lucide-react";
import { api, type Entry, type Result } from "./notebook";
import type { Settings } from "./labs";
import type { Actions } from "./NotebookPanels";

type Status = {
  configured: boolean;
  model?: string;
  connected?: boolean;
  notice?: string;
};
type Feedback = {
  source: string;
  notice?: string;
  answer: string;
  evidence?: string;
  hypothesis: string;
  probe: string;
  probeTrial?: Result["next"];
};

export function Guide({
  notebook,
  request,
  busy,
  apply,
}: Actions & { apply: (e: Entry) => void }) {
  const [text, set] = useState(""),
    [status, show] = useState<Status>(),
    [step, progress] = useState(""),
    [question, ask] = useState("");
  useEffect(() => {
    api("v3/agents/status")
      .then(show)
      .catch(() => ask("Lab API unavailable."));
  }, []);
  function run(check = false) {
    request(async () => {
      ask("");
      if (check) {
        progress("Checking connection…");
        show(await api("v3/agents/check", {}));
        return;
      }
      progress("Designing your simulation…");
      const data = await api("v4/projects/generate", { text: text.trim() });
      if (data.question) {
        ask([data.notice, data.question].filter(Boolean).join(" · "));
        return;
      }
      progress("Saving your project…");
      const saved = await notebook.append({
        kind: "project",
        reason: "",
        belief: text.trim(),
        project: data.project,
        setup: data.setup,
        seed: data.seed,
      });
      apply(saved);
    });
  }
  return (
    <>
      <h2>Build from a belief</h2>
      <div className="agent-status">
        <Sparkles size={15} />
        {!status
          ? "Checking…"
          : !status.configured
            ? "Local rules · no key"
            : status.connected
              ? "OpenAI verified · " + status.model
              : status.connected === false
                ? status.notice
                : "OpenAI configured · " + status.model}
        {status?.configured && (
          <button disabled={busy} onClick={() => run(true)}>
            Check
          </button>
        )}
      </div>
      <p>
        Describe what happens and why. We’ll build a 3D experiment and save it
        as a new project in your notebook.
      </p>
      <textarea
        autoFocus
        disabled={busy}
        value={text}
        maxLength={500}
        onChange={(e) => {
          set(e.target.value);
          ask("");
        }}
        placeholder="When I punch a wall, my hand feels more force than the wall."
        aria-label="Describe your belief"
      />
      {!question && (
        <div className="examples">
          {[
            "Punching a wall puts more force on my hand than on the wall.",
            "When a truck hits a car, the heavier vehicle exerts more force.",
            "Heavier satellites orbit faster",
          ].map((t) => (
            <button disabled={busy} key={t} onClick={() => set(t)}>
              {t}
            </button>
          ))}
        </div>
      )}
      {question && <p role="alert">{question}</p>}
      <button
        className="test"
        disabled={busy || !notebook.ready || text.trim().length < 2}
        onClick={() => run()}
      >
        {busy ? (
          <>
            <LoaderCircle className="spin" />
            <span role="status">{step}</span>
          </>
        ) : (
          <>
            Generate project <ArrowRight />
          </>
        )}
      </button>
      <p>
        Supports collisions, gravity, motion, pendulums and orbits. Your belief
        goes to OpenAI if connected.{" "}
        {notebook.profile
          ? "Saved to " + notebook.profile.name + "."
          : "Guest projects stay in this browser."}
      </p>
    </>
  );
}

export function Coach({
  entry: e,
  probe,
}: {
  entry: Entry;
  probe: (name: string, config: Settings) => void;
}) {
  const [result, show] = useState<Feedback>(),
    [question, ask] = useState(""),
    [busy, wait] = useState(false),
    [error, fail] = useState("");
  async function send() {
    wait(true);
    fail("");
    try {
      const answer = await api("v3/agents/coach", {
        trial: e.trial,
        reason: e.reason,
        question,
        previous: result
          ? (result.answer + " " + result.probe).slice(0, 800)
          : "",
      });
      show(answer);
      ask("");
    } catch (e) {
      fail(e.message);
    } finally {
      wait(false);
    }
  }
  return (
    <div className="coach">
      <h3>
        <Sparkles /> Reasoning coach
      </h3>
      {result ? (
        <>
          <p>
            {result.source} · {result.hypothesis}
          </p>
          {result.evidence && <p>{result.evidence}</p>}
          <p>{result.answer}</p>
          <strong>{result.probe}</strong>
          {result.notice && <p role="alert">{result.notice}</p>}
        </>
      ) : (
        <p>
          Ask why the models differ or have the coach check your reasoning. This
          sends reference measurements, settings and your explanation to OpenAI
          if configured.
        </p>
      )}
      {error && <p role="alert">{error}</p>}
      {!e.pilot && result?.probeTrial && (
        <button
          className="link"
          onClick={() => probe(result.probeTrial![1], result.probeTrial![2])}
        >
          Test this reasoning · {result.probeTrial[1]}
          <ArrowRight />
        </button>
      )}
      <form
        onSubmit={(event) => {
          event.preventDefault();
          send();
        }}
      >
        <input
          aria-label="Ask the coach"
          disabled={busy}
          placeholder={result ? "Ask a follow-up…" : "Optional question…"}
          value={question}
          onChange={(e) => ask(e.target.value)}
          maxLength={400}
        />
        <button disabled={busy || (result && !question.trim())}>
          {busy ? "Thinking…" : result ? "Ask" : "Explain"}
          <ArrowRight />
        </button>
      </form>
    </div>
  );
}
