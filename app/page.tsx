"use client";
import dynamic from "next/dynamic";
import { useState, useRef, useEffect } from "react";
import {
  Orbit,
  BookOpen,
  X,
  UserRound,
  CircleHelp,
  Compass,
  ArrowDownToLine,
  MoveRight,
  Timer,
  Satellite,
  Sparkles,
  FolderOpen,
} from "lucide-react";
import {
  catalog,
  chooseLaw,
  lawTitle,
  measure,
  rooms,
  isRoom,
  defaults,
  transferLaw,
  type Room,
  type Settings,
} from "./labs";
import { prior } from "./physics";
import { api, useNotebook, due, type Trial, type Entry } from "./notebook";
import { Account, HistoryPanel } from "./NotebookPanels";
import { Controls } from "./Controls";
import { Simulator } from "./Simulator";
import { Prediction, Report, Reflection, Fit } from "./Dialogs";
import { Guide } from "./Agents";
import { useLive } from "./Sharing";
const Observatory = dynamic(() => import("./Observatory"), { ssr: false });

type Panel =
  | "guide"
  | "projects"
  | "account"
  | "history"
  | "help"
  | "predict"
  | "report"
  | "transfer"
  | "belief"
  | "fit"
  | "error";
type Workspace = {
  s: Settings;
  seed: number;
  belief: string;
  source: string;
  entry?: Entry;
  project?: Entry;
  weights: number[];
  seen: string[];
  name: string;
  saved: boolean;
};
function fresh(s: Settings, seed = 1): Workspace {
  return {
    s,
    seed,
    belief: lawTitle(s),
    source: "",
    weights: prior,
    seen: [],
    name: "",
    saved: false,
  };
}
function initial() {
  return {
    impact: fresh(defaults.impact),
    gravity: fresh(defaults.gravity),
    motion: fresh(defaults.motion),
    pendulum: fresh(defaults.pendulum),
    orbit: fresh(defaults.orbit),
  };
}
const icons = [ArrowDownToLine, MoveRight, Timer, Satellite];
export default function App() {
  const host = useLive();
  const notebook = useNotebook();
  const [labs, setLabs] = useState(initial),
    [room, go] = useState<Room | null>(null),
    [wide, expand] = useState(false);
  const [modal, panel] = useState<Panel | null>(null),
    [draft, edit] = useState(""),
    [busy, wait] = useState(false),
    [error, fail] = useState("");
  const [delayed, later] = useState(false),
    [launch, start] = useState(false),
    [version, bump] = useState(0);
  const [seed, setSeed] = useState(1);
  const dialog = useRef<HTMLDialogElement>(null);
  const records = useRef(notebook.entries);
  useEffect(() => {
    records.current = notebook.entries;
  }, [notebook.entries]);
  const workspace = labs[room || "gravity"],
    { s, belief, source, entry } = workspace;
  useEffect(() => {
    const sync = () => {
      host.stop();
      const hash = location.hash.slice(1);
      go(isRoom(hash) ? hash : null);
      start(false);
      panel(null);
      expand(false);
      if (hash.startsWith("project/") && notebook.ready) {
        const project = records.current.find(
          (e) => e.id === hash.slice(8) && e.kind === "project",
        );
        if (project) restore(project);
        else {
          fail("This project is unavailable in the current notebook.");
          panel("projects");
        }
      }
    };
    // Loading the notebook must not close a guide the learner just opened.
    if (!notebook.ready || location.hash.startsWith("#project/")) sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, [notebook.ready]);
  useEffect(() => {
    if (modal) dialog.current?.showModal();
    function key(e: KeyboardEvent) {
      if (e.key === "Escape" && !modal) expand(false);
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [modal]);
  function open(m: Panel | null) {
    fail("");
    panel(m);
    if (m === "belief") edit(belief);
  }
  function visit(r: Room | null, projectId?: string) {
    host.stop();
    go(r);
    open(null);
    start(false);
    expand(false);
    history.pushState(
      null,
      "",
      "#" + (projectId ? "project/" + projectId : r || "observatory"),
    );
    window.scrollTo(0, 0);
  }
  function commit(w: Workspace, play = false) {
    setLabs((l) => ({ ...l, [w.s.room]: w }));
    start(play);
    bump((v) => v + 1);
  }
  function reset() {
    setLabs(initial());
    setSeed(1);
    visit(null);
  }
  function update(config: Settings, text?: string, origin = "") {
    commit({
      ...fresh(config, workspace.seed),
      project: workspace.project,
      belief: text || belief,
      source: text ? origin : source,
    });
    open(null);
  }
  async function request(f: () => Promise<void>) {
    wait(true);
    fail("");
    try {
      await f();
    } catch (e) {
      if (!modal) panel("error");
      fail(e.message);
    } finally {
      wait(false);
    }
  }
  function interpret() {
    request(async () => {
      const data = await api("v3/agents/interpret", {
        text: draft,
        room: s.room,
      });
      if (data.question)
        throw Error([data.notice, data.question].filter(Boolean).join(" · "));
      const next = data.setup || chooseLaw(s, data.law);
      if (next.room === "gravity") next.air = data.air;
      update(
        next,
        draft,
        [data.source, data.notice].filter(Boolean).join(" · "),
      );
    });
  }
  const base = { setup: s, belief, seed: workspace.seed };
  function save() {
    request(async () => {
      if (workspace.project) {
        const updated = await notebook.revise(workspace.project, s, belief);
        setLabs((l) => ({
          ...l,
          [s.room]: {
            ...l[s.room],
            project: updated,
            saved: l[s.room].s === s,
          },
        }));
        return;
      }
      await notebook.append({ ...base, kind: "save", reason: "" });
      setLabs((l) => ({ ...l, [s.room]: { ...workspace, saved: true } }));
    });
  }
  function predict(choice: number, reason: string) {
    request(async () => {
      const trial: Trial = {
        setup: s,
        choice,
        prior: workspace.weights,
        observed: measure(s, true),
        alternative: measure(s),
        seen: workspace.seen,
        policy: notebook.profile?.policy || "adaptive",
      };
      const item = await notebook.append({
        ...base,
        kind: "trial",
        trial,
        reason,
      });
      commit(
        {
          ...workspace,
          entry: item,
          weights: item.result!.posterior,
          seen: item.result!.seen,
        },
        true,
      );
      open(null);
      if (window.innerWidth <= 760) window.scrollTo(0, 0);
    });
  }
  function restore(e: Entry) {
    go(e.setup.room);
    setSeed(e.seed);
    commit({
      ...fresh(e.setup, e.seed),
      belief: e.belief,
      saved: e.kind === "save" || e.kind === "project",
      project: e.kind === "project" ? e : undefined,
      source: e.project?.source || "",
      entry: e.result ? e : undefined,
      weights: e.result?.posterior || prior,
      seen: e.result?.seen || [],
    });
  }
  function reopen(e: Entry, review = false) {
    visit(e.setup.room, e.kind === "project" ? e.id : undefined);
    restore(e);
    if (review) {
      later(true);
      open("transfer");
    } else if (e.result) open("report");
  }
  function next() {
    const [, name, config] = entry!.result!.next!;
    probe(name, config);
  }
  function probe(name: string, config: Settings) {
    const changed = config.law !== workspace.s.law;
    commit({
      ...workspace,
      s: config,
      belief: changed ? lawTitle(config) : workspace.belief,
      source: changed ? "Reasoning coach" : workspace.source,
      entry: undefined,
      name,
      saved: false,
    });
    open("predict");
  }
  const actions = { busy, request, notebook };
  function carry() {
    request(async () => {
      const from = s.room === "gravity" ? labs.pendulum : labs.gravity;
      const next = transferLaw(from.s, s);
      update(next, lawTitle(next), "Linked " + from.s.room);
    });
  }
  const account = notebook.profile?.name;
  const reviews = notebook.entries.filter((e) =>
    due(notebook.entries, e),
  ).length;
  return (
    <main className={wide ? "wide" : ""}>
      <header>
        <button className="brand" onClick={() => visit(null)}>
          <Orbit size={31} strokeWidth={2.2} />
          Wrongiverse
        </button>
        <nav aria-label="Laboratories">
          <button
            aria-current={!room ? "page" : undefined}
            onClick={() => visit(null)}
          >
            <Compass />
            Observatory
          </button>
          {rooms.map((r, i) => {
            const Icon = icons[i];
            return (
              <button
                key={r}
                aria-current={room === r ? "page" : undefined}
                onClick={() => visit(r)}
              >
                <Icon />
                {catalog[r].title}
              </button>
            );
          })}
        </nav>
        <button
          className="projects-link"
          title="My projects"
          aria-label="My projects"
          onClick={() => open("projects")}
        >
          <FolderOpen />
          <span>Projects</span>
        </button>
        <button
          className="history"
          onClick={() => open("history")}
          aria-label="Experiment history"
        >
          <BookOpen />
          <span>Notebook</span>
          {reviews > 0 && <b>{reviews}</b>}
        </button>
        <button title="How to use the lab" onClick={() => open("help")}>
          <CircleHelp />
        </button>
        <button
          className="account"
          aria-label="Account"
          disabled={!notebook.ready}
          onClick={() => open("account")}
        >
          <UserRound />
          <span>{account || "Sign in"}</span>
        </button>
      </header>
      {!room ? (
        <>
          <Observatory seed={seed} visit={visit} />
          <button className="guide-launch" onClick={() => open("guide")}>
            <Sparkles />
            Build from a belief
          </button>
          <button
            className="shuffle"
            onClick={() => {
              const n = (seed % 999) + 1;
              setSeed(n);
              setLabs({
                impact: fresh(defaults.impact, n),
                gravity: fresh(defaults.gravity, n),
                motion: fresh(defaults.motion, n),
                pendulum: fresh(defaults.pendulum, n),
                orbit: fresh(defaults.orbit, n),
              });
            }}
          >
            New station +
          </button>
        </>
      ) : (
        <>
          <Controls
            key={workspace.project?.id || room}
            {...{
              s,
              project: workspace.project,
              belief,
              source,
              update,
              open,
              save,
              carry,
              saved: workspace.saved,
              busy: busy || !notebook.ready,
            }}
          />
          <Simulator
            host={host}
            key={room + version}
            {...{
              s,
              seed: workspace.seed,
              launch,
              wide,
              expand,
              paused: !!modal,
            }}
            report={entry ? () => open("report") : undefined}
          />
        </>
      )}
      {modal && (
        <dialog
          key={modal}
          ref={dialog}
          onCancel={(e) => {
            e.preventDefault();
            if (!busy) open(null);
          }}
          aria-label="Lab notebook"
        >
          <button
            disabled={busy}
            className="close"
            title="Close"
            onClick={() => open(null)}
          >
            <X />
          </button>
          <div className="eyebrow">
            <BookOpen size={16} /> LAB NOTEBOOK
          </div>
          {(notebook.notice || error) && (
            <p role="alert">{error || notebook.notice}</p>
          )}
          {modal === "account" && <Account {...actions} reset={reset} />}
          {modal === "guide" && <Guide {...actions} apply={(e) => reopen(e)} />}
          {(modal === "history" || modal === "projects") && (
            <HistoryPanel
              {...actions}
              projects={modal === "projects"}
              generate={() => open("guide")}
              removed={(id) => {
                setLabs(
                  (all) =>
                    Object.fromEntries(
                      Object.entries(all).map(([k, v]) => [
                        k,
                        v.project?.id === id ? fresh(defaults[k], v.seed) : v,
                      ]),
                    ) as typeof all,
                );
                if (workspace.project?.id === id) visit(null);
              }}
              reopen={(e) => reopen(e)}
              revisit={(e) => reopen(e, true)}
            />
          )}
          {modal === "help" && (
            <>
              <h2>Explore the observatory</h2>
              <p>
                Build from a belief creates a saved project. Open Projects to
                return to one or generate another. Save changes updates the
                current project and keeps earlier trials intact.
              </p>
              <p>
                Drag or use the arrow keys to move between stations. Choose a
                platform or jump straight to a lab in the navigation bar. New
                station resets unsaved controls across all labs.
              </p>
              <p>
                Each room keeps its own law. {catalog[s.room].help} Select
                Compare to synchronize the two models. Drag the view to orbit,
                or scrub the timeline.
              </p>
              <p>
                Test my belief records your prediction before the comparison.
                Revisit the notebook after a day for a new transfer question.
                Sign in for a private notebook on this server.
              </p>
              <p>
                If configured, OpenAI receives belief text and Moon reflections.
                Asking the coach also sends your current trial and explanation.
                Physical measurements are computed locally and independently
                checked by the API.
              </p>
            </>
          )}
          {modal === "belief" && (
            <>
              <h2>What do you believe?</h2>
              <textarea
                autoFocus
                aria-label="Your belief"
                disabled={busy}
                value={draft}
                maxLength={500}
                onChange={(e) => edit(e.target.value)}
              />
              <p>
                Try “{lawTitle(defaults[s.room])}”. Review the proposed law
                before starting.
              </p>
              <button
                className="play"
                disabled={busy || draft.trim().length < 2}
                onClick={interpret}
              >
                {busy ? "Reading…" : "Apply belief"}
              </button>
            </>
          )}
          {modal === "fit" && (
            <Fit
              s={s}
              apply={(config) => update(config, lawTitle(config), "Fitted")}
            />
          )}
          {modal === "predict" && (
            <Prediction
              s={s}
              name={workspace.name}
              busy={busy}
              predict={predict}
            />
          )}
          {modal === "report" && entry && (
            <Report
              entry={entry}
              probe={probe}
              next={next}
              review={() => {
                later(false);
                open("transfer");
              }}
            />
          )}
          {modal === "transfer" && entry && (
            <Reflection
              s={s}
              delayed={delayed}
              busy={busy}
              request={request}
              save={async (answer, reason) => {
                await notebook.append({
                  ...base,
                  kind: "reflection",
                  parent: entry.id,
                  answer,
                  reason,
                  delayed,
                });
              }}
            />
          )}
        </dialog>
      )}
    </main>
  );
}
