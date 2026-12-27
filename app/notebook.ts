import { useState, useEffect } from "react";
import { lawTitle, catalog, measure, isRoom, type Settings } from "./labs";
import { impactName } from "./impact";
import { prior } from "./physics";

export type Policy = "fixed" | "adaptive";
export type Trial = {
  setup: Settings;
  choice: number;
  prior: number[];
  observed: number[];
  alternative: number[];
  seen: string[];
  policy: Policy;
};
export type Result = {
  posterior: number[];
  reference: number[];
  alternative: number[];
  next: null | [number, string, Settings];
  seen: string[];
  correct: number;
};
export type ProjectInfo = {
  title: string;
  source: string;
  interpretation: string;
  notice?: string;
  revision: number;
};
export type Entry = {
  version: 2;
  id: string;
  kind: "trial" | "save" | "reflection" | "project";
  project?: ProjectInfo;
  setup: Settings;
  created: number;
  seed: number;
  belief: string;
  reason: string;
  trial?: Trial;
  result?: Result;
  answer?: number;
  parent?: string;
  delayed?: boolean;
  pilot?: Policy;
};
export type Profile = {
  name: string;
  days: number;
  policy: Policy | null;
  entries: Entry[];
};
const guestKey = "wv-v2-guest";
export async function api(
  path: string,
  body?: unknown,
  method = body ? "POST" : "GET",
) {
  const response = await fetch("/api/" + path, {
    method,
    headers: { "Content-Type": "application/json", "X-WV": "2" },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });
  if (!response.ok) {
    const data = await response.json().catch(() => null);
    throw Error(
      typeof data?.detail === "string"
        ? data.detail
        : "Could not process this request. Check the fields and the FastAPI service.",
    );
  }
  return response.json();
}
function legacy(): Entry[] {
  const old = JSON.parse(localStorage.getItem("wv-history") || "[]");
  return old.flatMap((h) => {
    const setup: Settings = { ...h.setup, room: "gravity" };
    const r = h.result;
    if (!r?.posterior || !Object.hasOwn(catalog.gravity.laws, setup.law))
      return [];
    const id = crypto.randomUUID();
    const base = {
      version: 2,
      id,
      setup,
      created: Date.parse(h.date) || Date.now(),
      seed: 1,
      belief: h.belief || lawTitle(setup),
    };
    const [a, b] = measure(setup, true);
    const result = {
      ...r,
      correct: Math.abs(a - b) < 0.005 ? 2 : Number(a > b),
      next: null,
      seen: [],
    };
    const trial = {
      setup,
      prior,
      observed: r.reference,
      alternative: r.alternative,
      choice: h.choice,
      seen: [],
      policy: "adaptive",
    };
    return [
      { ...base, kind: "trial", trial, result, reason: h.reason },
      ...(h.transfer
        ? [
            {
              ...base,
              id: crypto.randomUUID(),
              kind: "reflection",
              reason: h.transfer,
              parent: id,
            },
          ]
        : []),
    ];
  });
}
function readGuest() {
  const existing = localStorage.getItem(guestKey);
  const entries: Entry[] = existing ? JSON.parse(existing) : legacy();
  if (!existing) {
    localStorage.setItem(guestKey, JSON.stringify(entries));
    localStorage.removeItem("wv-history");
  }
  return entries;
}
export const compatible = (e: Entry) =>
  e.version === 2 && isRoom(e.setup?.room) && !!lawTitle(e.setup);
export const due = (entries: Entry[], e: Entry) =>
  e.kind === "trial" &&
  Date.now() - e.created >= 86400000 &&
  !entries.some(
    (r) => r.parent === e.id && r.kind === "reflection" && r.delayed,
  );
export function useNotebook() {
  const [profile, setProfile] = useState<Profile | null>(null),
    [guest, setGuest] = useState<Entry[]>([]);
  const [ready, setReady] = useState(false),
    [notice, notify] = useState("");
  const entries = profile?.entries || guest;
  function write(items: Entry[]) {
    localStorage.setItem(guestKey, JSON.stringify(items));
    setGuest(items);
  }
  useEffect(() => {
    let active = true;
    try {
      setGuest(readGuest());
    } catch {
      notify(
        "Could not read guest history. Export any existing browser data before resetting.",
      );
    }
    api("v2/profile")
      .then((u) => {
        if (active) setProfile(u);
      })
      .catch(() => {
        if (active)
          notify("Notebook service offline. Check your local server.");
      })
      .finally(() => {
        if (active) setReady(true);
      });
    return () => {
      active = false;
    };
  }, []);
  async function append(data: Omit<Entry, "id" | "version" | "created">) {
    if (!ready) throw Error("Loading your notebook…");
    const item: Entry = {
      ...data,
      id: crypto.randomUUID(),
      version: 2,
      created: Date.now(),
    };
    if (profile) {
      const entry: Entry = await api("v2/records", item);
      setProfile({ ...profile, entries: [entry, ...entries] });
      return entry;
    }
    if (item.trial) item.result = await api("v2/check", item.trial);
    write([item, ...readGuest()]);
    return item;
  }
  async function revise(entry: Entry, setup: Settings, belief: string) {
    const project = entry.project!;
    const change = { setup, belief, revision: project.revision };
    if (profile) {
      const updated: Entry = await api(
        "v4/projects/" + entry.id,
        change,
        "PUT",
      );
      setProfile({
        ...profile,
        entries: entries.map((e) => (e.id === entry.id ? updated : e)),
      });
      return updated;
    }
    const latest = readGuest();
    if (
      latest.find((e) => e.id === entry.id)?.project?.revision !==
      project.revision
    )
      throw Error("This project changed in another tab. Reload the notebook.");
    const updated = {
      ...entry,
      setup,
      belief,
      project: {
        ...project,
        title: setup.room === "impact" ? impactName(setup) : project.title,
        revision: project.revision + 1,
      },
    };
    write(latest.map((e) => (e.id === entry.id ? updated : e)));
    return updated;
  }
  async function remove(id: string) {
    if (profile) setProfile(await api("v2/records/" + id, undefined, "DELETE"));
    else
      write(
        readGuest().filter(
          (e) => e.id !== id && !(e.kind === "reflection" && e.parent === id),
        ),
      );
  }
  function download() {
    const blob = new Blob([JSON.stringify(profile || { entries }, null, 2)], {
      type: "application/json",
    });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "wrongiverse-notebook.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
  return {
    profile,
    setProfile,
    entries,
    append,
    revise,
    remove,
    download,
    ready,
    notice,
    clear: () => write([]),
  };
}
export type Notebook = ReturnType<typeof useNotebook>;
