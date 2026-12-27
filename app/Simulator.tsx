"use client";
import dynamic from "next/dynamic";
import { useState, useRef, useEffect } from "react";
import {
  Play,
  Pause,
  RotateCcw,
  Maximize2,
  Minimize2,
  Plus,
  Minus,
  Box,
  Columns2,
  Timer,
  Crosshair,
} from "lucide-react";
import {
  cart,
  catalog,
  duration,
  measure,
  sample,
  type Settings,
} from "./labs";
const Gravity = dynamic(() => import("./Scene"), { ssr: false });
const Apparatus = dynamic(() => import("./Apparatus"), { ssr: false });
const OrbitView = dynamic(() => import("./OrbitView"), { ssr: false });
const ImpactView = dynamic(() => import("./ImpactView"), {
  ssr: false,
  loading: () => <p className="loading-rig">Assembling the collision rig…</p>,
});
import { contact, impactSeconds } from "./impact";
import { minutesPerSecond, orbitAt } from "./orbits";
import { Broadcast, type Snapshot, type Host } from "./Sharing";

export function Times({ s, compare }: { s: Settings; compare: boolean }) {
  return (
    <div className="times">
      {(compare ? [false, true] : [false]).map((ref) => (
        <div key={String(ref)}>
          <small>{ref ? "Real physics" : "Your universe"}</small>
          {measure(s, ref).map((t, i) => (
            <span key={i}>
              <strong className={i ? "orange" : "blue"}>{i ? "B" : "A"}</strong>{" "}
              {t.toFixed(3)} {catalog[s.room].unit}
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}
export function Plot({ s }: { s: Settings }) {
  const end =
      s.room === "impact" ? contact(s, true).duration : duration(s, true),
    low =
      s.room === "impact"
        ? -Math.ceil(Math.max(...measure(s), ...measure(s, true)))
        : s.room === "orbit"
          ? -Math.max(...s.axis) * (1 + s.eccentricity)
          : s.room === "pendulum"
            ? -s.angle
            : 0;
  const top =
    s.room === "orbit" || s.room === "impact"
      ? -low
      : s.room === "gravity"
        ? s.height
        : s.room === "pendulum"
          ? s.angle
          : Math.max(...measure(s), ...measure(s, true), 0.1);
  return (
    <figure>
      <figcaption>
        {catalog[s.room].axis} over time (
        {s.room === "impact" ? "ms" : s.room === "orbit" ? "min" : "s"}) ·
        dashed lines show real physics
      </figcaption>
      <svg viewBox="0 0 340 128" role="img" aria-label="Measured trajectories">
        <path d="M34 10V105H328" fill="none" stroke="#51617c" />
        <text y="15">{+top.toFixed(1)}</text>
        <text y="106">{+low.toFixed(1)}</text>
        <text x="295" y="123">
          {(s.room === "impact"
            ? end * 1000
            : s.room === "orbit"
              ? minutesPerSecond(s) * end
              : end
          ).toFixed(2)}
        </text>
        {[false, true].flatMap((ref) =>
          [0, 1].map((i) => {
            const points = Array.from({ length: 241 }, (_, j) =>
              [
                34 + (294 * j) / 240,
                105 -
                  (95 * (sample(s, i, (end * j) / 240, ref) - low)) /
                    (top - low),
              ].join(","),
            ).join(" ");
            return (
              <polyline
                key={String(ref) + i}
                points={points}
                fill="none"
                stroke={i ? "#ff9954" : "#47dcff"}
                strokeWidth={ref ? 2 : 1.5}
                strokeDasharray={ref ? "5 5" : undefined}
                strokeDashoffset={i ? 5 : 0}
              />
            );
          }),
        )}
      </svg>
    </figure>
  );
}
type Props = {
  host?: Host;
  viewer?: Snapshot;
  s: Settings;
  seed: number;
  launch: boolean;
  wide: boolean;
  expand: (v: boolean) => void;
  report?: () => void;
  paused: boolean;
};
export function Simulator({
  host,
  viewer,
  s,
  seed,
  launch,
  wide,
  expand,
  report,
  paused,
}: Props) {
  const [compare, split] = useState(launch || !!report),
    [running, run] = useState(launch),
    [time, tick] = useState(0),
    [speed, rate] = useState(1);
  const clock = useRef(0),
    [zoom, scale] = useState(1),
    [angle, orbit] = useState(0),
    guided = useRef(launch);
  const end = duration(s, compare),
    done = time >= end;
  function seek(t: number) {
    clock.current = t;
    tick(t);
  }
  useEffect(() => {
    if (host)
      host.current.current = {
        setup: s,
        seed,
        time,
        running: running && !paused,
        compare,
        speed,
      };
  }, [host, s, seed, time, running, paused, compare, speed]);
  useEffect(() => {
    if (!viewer) return;
    split(viewer.compare);
    rate(viewer.speed);
    const limit = duration(viewer.setup, viewer.compare);
    seek(Math.min(viewer.time, limit));
    run(viewer.running && viewer.time < limit);
  }, [viewer]);
  function reset() {
    run(false);
    seek(0);
    guided.current = false;
  }
  useEffect(() => {
    if (!running || paused) return;
    let id = 0,
      prev = performance.now(),
      lastTick = 0;
    function frame(now: number) {
      // The first frame timestamp can precede the event that started playback.
      // Session time must never go backwards, even when rendering is delayed.
      const step = Math.max(0, now - prev);
      const t = Math.min(end, clock.current + (step / 1000) * speed);
      prev = Math.max(prev, now);
      clock.current = t;
      if (now - lastTick > 33 || t === end) {
        tick(t);
        lastTick = now;
      }
      if (t < end) id = requestAnimationFrame(frame);
      else {
        run(false);
        if (guided.current) {
          report?.();
          guided.current = false;
        }
      }
    }
    id = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(id);
  }, [running, speed, end, paused, report]);
  const lab = catalog[s.room];
  return (
    <section className={"simulation " + s.room}>
      {host && <Broadcast host={host} />}
      <div className="switcher" inert={!!viewer}>
        {["Your universe", "Compare"].map((a, i) => (
          <button
            key={a}
            aria-pressed={compare === !!i}
            onClick={() => {
              reset();
              split(!!i);
            }}
          >
            {i ? <Columns2 /> : <Box />}
            {a}
          </button>
        ))}
      </div>
      <div
        className="views"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId))
            orbit((a) =>
              Math.max(-0.7, Math.min(0.7, a + e.movementX * 0.005)),
            );
        }}
      >
        {(compare ? [false, true] : [false]).map((refMode) => {
          const props = { refMode, clock, angle, zoom, seed };
          return (
            <div className="view" key={String(refMode)}>
              {compare && (
                <b className="caption">
                  {refMode ? "Real physics" : "Your universe"}
                </b>
              )}
              {s.room === "impact" ? (
                <ImpactView {...props} s={s} time={time} />
              ) : s.room === "orbit" ? (
                <>
                  <OrbitView {...props} s={s} />
                  <div className="telemetry">
                    {[0, 1]
                      .map((i) => {
                        const p = orbitAt(
                          s,
                          i,
                          time * minutesPerSecond(s),
                          refMode,
                        );
                        return (
                          (i ? "B" : "A") +
                          " " +
                          Math.hypot(p.vx, p.vy).toFixed(2) +
                          " km/s"
                        );
                      })
                      .join(" · ")}
                  </div>
                </>
              ) : s.room === "gravity" ? (
                <Gravity s={s} {...props} />
              ) : (
                <Apparatus {...props} s={s} />
              )}
              {s.room === "motion" && (
                <div className="telemetry">
                  {time < s.pushTime ? "Pushing" : "Released"} · A{" "}
                  {cart(s, 0, time, refMode).v.toFixed(2)} m/s · B{" "}
                  {cart(s, 1, time, refMode).v.toFixed(2)} m/s
                </div>
              )}
            </div>
          );
        })}
      </div>
      <div className="tools">
        <button
          title="Zoom in"
          onClick={() => scale(Math.min(1.5, zoom + 0.1))}
        >
          <Plus />
        </button>
        <button
          title="Zoom out"
          onClick={() => scale(Math.max(0.65, zoom - 0.1))}
        >
          <Minus />
        </button>
        <button
          title="Recenter"
          onClick={() => {
            scale(1);
            orbit(0);
          }}
        >
          <Crosshair />
        </button>
        {!viewer && (
          <button title="Expand view" onClick={() => expand(!wide)}>
            {wide ? <Minimize2 /> : <Maximize2 />}
          </button>
        )}
      </div>
      {done && (
        <div className="results">
          {s.room === "impact" && <small>Peak force</small>}
          <Times s={s} compare={compare} />
          {report && <button onClick={report}>View report</button>}
        </div>
      )}
      {!viewer && s.room === "impact" && !done && (
        <button
          className="peak-seek"
          onClick={() => {
            run(false);
            // Compare both worlds at one instant, the reference peak.
            const ratio = contact(s).duration / contact(s, true).duration;
            seek(compare ? 2.5 : 1.25 + 1.25 * ratio);
          }}
        >
          {compare ? "Inspect reference peak" : "Inspect peak"}
        </button>
      )}
      <div className="toolbar" inert={!!viewer}>
        <button
          className="play"
          onClick={() => {
            if (done) seek(0);
            run(!running);
          }}
        >
          {running ? (
            <Pause />
          ) : done ? (
            <RotateCcw />
          ) : (
            <Play fill="currentColor" />
          )}
          {running ? "Pause" : done ? "Replay" : time ? "Resume" : lab.action}
        </button>
        <button title="Reset time" onClick={reset}>
          <RotateCcw />
        </button>
        <div className="readout">
          <Timer />
          {s.room === "impact"
            ? (impactSeconds(s, time) * 1000).toFixed(1) + " ms"
            : s.room === "orbit"
              ? (time * minutesPerSecond(s)).toFixed(1) + " min"
              : time.toFixed(2) + " s"}
        </div>
        <input
          type="range"
          aria-label="Timeline"
          min={0}
          step="any"
          max={end}
          value={time}
          style={{ "--fill": (time / end) * 100 + "%" } as React.CSSProperties}
          onChange={(e) => {
            run(false);
            seek(+e.target.value);
          }}
        />
        <select
          aria-label="Playback speed"
          value={speed}
          onChange={(e) => rate(+e.target.value)}
        >
          {[0.25, 0.5, 1, 2].map((v) => (
            <option key={v} value={v}>
              {v}×
            </option>
          ))}
        </select>
      </div>
    </section>
  );
}
