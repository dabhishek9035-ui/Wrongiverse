import { useState, useEffect } from "react";
import { Sparkles, ArrowRight } from "lucide-react";
import { api, type Entry, type Result } from "./notebook";
import {
  catalog,
  chooseLaw,
  conditions,
  defaults,
  type Room,
  type Settings,
} from "./labs";

type Status = {
  configured: boolean;
  model?: string;
  connected?: boolean;
  notice?: string;
};
type Proposal = {
  s?: Settings;
  room?: Room;
  interpretation?: string;
  question?: string;
  source: string;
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
  apply,
}: {
  apply: (s: Settings, belief: string, source: string) => void;
}) {
  const [text, set] = useState(""),
    [result, output] = useState<Proposal>(),
    [busy, wait] = useState(false),
    [status, show] = useState<Status>(),
    [error, fail] = useState("");
  useEffect(() => {
    api("v3/agents/status")
      .then(show)
      .catch(() => fail("Lab API unavailable."));
  }, []);
  async function run(check = false) {
    wait(true);
    fail("");
    try {
      if (check) {
        show(await api("v3/agents/check", {}));
        return;
      }
      const response = await api("v3/agents/interpret", { text, room: "auto" });
      if (response.question) {
        output(response);
        return;
      }
      const s =
        response.setup || chooseLaw(defaults[response.room], response.law);
      if (s.room === "gravity") s.air = response.air;
      output({ ...response, s });
    } catch (e) {
      fail(e.message);
    } finally {
      wait(false);
    }
  }
  function change(t: string) {
    set(t);
    output(undefined);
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
        What do you think will happen? The guide will match your idea to a
        supported experiment.
      </p>
      <textarea
        autoFocus
        disabled={busy}
        value={text}
        maxLength={500}
        onChange={(e) => change(e.target.value)}
        placeholder="I think a heavier satellite goes around a planet faster…"
        aria-label="Describe your belief"
      />
      {!result && (
        <div className="examples">
          {[
            "Heavier satellites orbit faster",
            "A cart needs a continuous push",
            "Longer pendulums swing faster",
          ].map((t) => (
            <button disabled={busy} key={t} onClick={() => change(t)}>
              {t}
            </button>
          ))}
        </div>
      )}
      {result?.notice && (
        <p role="alert">{result.notice} · using local rules.</p>
      )}
      {result?.question && <p>{result.question}</p>}
      {error && <p role="alert">{error}</p>}
      {result?.s ? (
        <>
          <h3>
            {catalog[result.s.room].title} lab · {result.source}
          </h3>
          <p>{result.interpretation}</p>
          <p>{conditions(result.s)}</p>
          <button
            className="test"
            onClick={() => apply(result.s!, text, result.source)}
          >
            Open this experiment <ArrowRight />
          </button>
        </>
      ) : (
        <button
          className="test"
          disabled={busy || text.trim().length < 2}
          onClick={() => run()}
        >
          {busy ? "Working…" : "Design experiment"} <ArrowRight />
        </button>
      )}
      <p>
        If connected, the guide sends this belief to OpenAI. Review the proposed
        interpretation and adjust any illustrative settings in the lab.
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
