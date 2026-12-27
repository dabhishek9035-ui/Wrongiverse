import { useState } from "react";
import { api, due, compatible, type Notebook, type Entry } from "./notebook";
import { catalog, conditions } from "./labs";
import {
  Trash2,
  Download,
  ArrowRight,
  Bookmark,
  FlaskConical,
  Box,
  Plus,
} from "lucide-react";

export type Actions = {
  notebook: Notebook;
  request: (fn: () => Promise<void>) => void;
  busy: boolean;
};
export function Account({
  notebook: n,
  request,
  busy,
  reset,
}: Actions & { reset: () => void }) {
  const [newAccount, register] = useState(false),
    [confirm, confirmDelete] = useState(false);
  const u = n.profile;
  const [consent, opt] = useState(!!u?.policy),
    [days, keep] = useState(u?.days || 90);
  const leave = (mode: string) =>
    request(async () => {
      if (u) {
        await api("v2/leave/" + mode, {});
        n.setProfile(null);
      } else n.clear();
      reset();
    });
  return (
    <>
      <h2>{u ? u.name : newAccount ? "Create an account" : "Sign in"}</h2>
      {!u ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const values = Object.fromEntries(new FormData(e.currentTarget));
            request(async () => {
              n.setProfile(
                await api(
                  "v2/auth/" + (newAccount ? "register" : "login"),
                  values,
                ),
              );
              reset();
            });
          }}
        >
          <p>
            Accounts are local to this server. Guest experiments stay in this
            browser and are separate from your account.
          </p>
          <label>
            Username
            <input
              name="name"
              autoComplete="username"
              required
              pattern={"[a-zA-Z0-9_\\-]{3,32}"}
              placeholder="3–32 letters, digits, - or _"
            />
          </label>
          <label>
            Password
            <input
              name="password"
              type="password"
              required
              minLength={10}
              maxLength={128}
              autoComplete={newAccount ? "new-password" : "current-password"}
              placeholder="At least 10 characters"
            />
          </label>
          <button className="play" disabled={busy}>
            {newAccount ? "Create account" : "Sign in"}
          </button>
          <button
            type="button"
            className="link"
            onClick={() => register(!newAccount)}
          >
            {newAccount ? "Use an existing account" : "Create a local account"}
          </button>
        </form>
      ) : (
        <>
          <label>
            Keep records for{" "}
            <select value={days} onChange={(e) => keep(+e.target.value)}>
              {[7, 30, 90, 365].map((d) => (
                <option key={d} value={d}>
                  {d} days
                </option>
              ))}
            </select>
          </label>
          <p>Shorter retention immediately removes older records.</p>
          <label>
            <input
              type="checkbox"
              checked={consent}
              onChange={(e) => opt(e.target.checked)}
            />{" "}
            Participate in the local pilot
          </label>
          <p>
            Optional. Assigns a fixed or adaptive sequence and includes future
            predictions and quiz scores in local evaluation. Opting out excludes
            previous records from future pilot reports. No data is published.
          </p>
          {u.policy && <p>Current sequence · {u.policy}</p>}
          <button
            className="test"
            disabled={busy}
            onClick={() =>
              request(async () => {
                n.setProfile(await api("v2/preferences", { days, consent }));
                reset();
              })
            }
          >
            Save settings
          </button>
          <button
            className="link"
            disabled={busy}
            onClick={() => leave("logout")}
          >
            Sign out
          </button>
        </>
      )}
      <hr />
      <button onClick={n.download}>
        <Download />
        Export {u ? "account" : "guest"} data
      </button>
      {!confirm ? (
        <button onClick={() => confirmDelete(true)}>
          <Trash2 />
          {u ? "Delete account" : "Clear guest data"}
        </button>
      ) : (
        <>
          <p>
            This permanently removes{" "}
            {u
              ? "your account and all its experiments"
              : "all guest records from this browser"}
            .
          </p>
          <button
            className="danger"
            disabled={busy}
            onClick={() => leave("delete")}
          >
            Confirm deletion
          </button>
        </>
      )}
    </>
  );
}
export function HistoryPanel({
  notebook: n,
  request,
  busy,
  reopen,
  revisit,
  projects,
  generate,
  removed,
}: Actions & {
  reopen: (e: Entry) => void;
  revisit: (e: Entry) => void;
  projects: boolean;
  generate: () => void;
  removed: (id: string) => void;
}) {
  const [filter, select] = useState("all"),
    [remove, confirm] = useState("");
  const items = n.entries.filter(
    (e) =>
      e.kind !== "reflection" &&
      (!projects || e.kind === "project") &&
      (filter === "all" ||
        filter === e.kind ||
        (filter === "due" && due(n.entries, e))),
  );
  return (
    <>
      <h2>{projects ? "My projects" : "Notebook"}</h2>
      {projects ? (
        <button className="test" onClick={generate}>
          New project <Plus />
        </button>
      ) : (
        <div className="filters">
          {["all", "save", "trial", "due"].map((v, i) => (
            <button
              key={v}
              aria-pressed={filter === v}
              onClick={() => select(v)}
            >
              {["All", "Saved", "Trials", "Review"][i]}
            </button>
          ))}
        </div>
      )}
      <p>
        {n.profile
          ? "Private to " + n.profile.name
          : "Guest · This browser only"}{" "}
        · {items.length} records
      </p>
      {!items.length && (
        <p>
          {projects
            ? "Generate a project from a belief to see it here."
            : filter === "due"
              ? "New transfer questions unlock 24 hours after each prediction."
              : "Save a universe or test your belief to add a record."}
        </p>
      )}
      {items.map((e) => (
        <article key={e.id}>
          {compatible(e) ? (
            <>
              <button className="entry" onClick={() => reopen(e)}>
                <span>
                  {e.project ? (
                    <Box size={15} />
                  ) : e.kind === "save" ? (
                    <Bookmark size={15} />
                  ) : (
                    <FlaskConical size={15} />
                  )}{" "}
                  {e.project
                    ? e.project.title + " · v" + e.project.revision
                    : catalog[e.setup.room].title +
                      " · " +
                      (e.kind === "save" ? "Saved universe" : "Trial")}
                </span>
                {e.belief}
                <small>{conditions(e.setup)}</small>
                <small>
                  {e.project && e.project.source + " · "}
                  {new Date(e.created).toLocaleString()} · Station {e.seed}
                </small>
              </button>
              {n.entries
                .filter((a) => a.parent === e.id && a.kind === "reflection")
                .map((a) => (
                  <p key={a.id}>
                    {a.delayed ? "Next-day review" : "Reflection"} · {a.reason}
                  </p>
                ))}
              {due(n.entries, e) && (
                <button className="link" onClick={() => revisit(e)}>
                  Review now <ArrowRight />
                </button>
              )}
            </>
          ) : (
            <p>
              Unavailable record · This lab version is unsupported. You can
              still export its data.
            </p>
          )}
          <button
            className="discard"
            aria-label={remove === e.id ? "Confirm removal" : "Remove record"}
            title="Remove record"
            disabled={busy}
            onClick={() =>
              remove === e.id
                ? request(async () => {
                    await n.remove(e.id);
                    if (e.project) removed(e.id);
                  })
                : confirm(e.id)
            }
          >
            {remove === e.id ? "Delete?" : <Trash2 size={15} />}
          </button>
        </article>
      ))}
      <button onClick={n.download}>
        <Download />
        Export notebook
      </button>
    </>
  );
}
