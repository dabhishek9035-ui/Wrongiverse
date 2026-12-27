"use client";
import { useState, useEffect } from "react";
import type { Snapshot } from "../Sharing";
import { Simulator } from "../Simulator";
import { catalog, lawTitle } from "../labs";
import { api } from "../notebook";
export default function Viewer() {
  const [frame, show] = useState<Snapshot | null>(null),
    [error, fail] = useState("");
  useEffect(() => {
    const view = location.hash.slice(1);
    let closed = false,
      timer: number;
    async function poll() {
      try {
        const snapshot = await api("v3/live/view", { view });
        if (!closed) {
          // Keep the geometry mounted while the host clock changes.
          show((last) =>
            last &&
            JSON.stringify(last.setup) === JSON.stringify(snapshot.setup)
              ? { ...snapshot, setup: last.setup }
              : snapshot,
          );
          timer = window.setTimeout(poll, snapshot.running ? 140 : 300);
        }
      } catch (e) {
        if (!closed) fail(e.message);
      }
    }
    poll();
    return () => {
      closed = true;
      window.clearTimeout(timer);
    };
  }, []);
  if (error || !frame)
    return <div className="watch-status">{error || "Joining playback…"}</div>;
  return (
    <main className="watch">
      <header>
        <strong>Viewer · {catalog[frame.setup.room].title}</strong>
        <span>{lawTitle(frame.setup)}</span>
      </header>
      <Simulator
        key={JSON.stringify(frame.setup)}
        s={frame.setup}
        seed={frame.seed}
        launch={false}
        paused={false}
        expand={() => {}}
        wide={false}
        viewer={frame}
      />
    </main>
  );
}
