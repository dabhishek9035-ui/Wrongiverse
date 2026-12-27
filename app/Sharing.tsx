"use client";
import { useEffect, useRef, useState } from "react";
import { Radio, Copy, X } from "lucide-react";
import { api } from "./notebook";
import type { Settings } from "./labs";
export type Snapshot = {
  setup: Settings;
  seed: number;
  time: number;
  running: boolean;
  compare: boolean;
  speed: number;
};
type Keys = { view: string; host: string };
export function useLive() {
  const current = useRef<Snapshot | null>(null);
  const [keys, set] = useState<Keys | null>(null),
    [error, fail] = useState(""),
    [busy, wait] = useState(false);
  async function start() {
    if (!current.current) return;
    wait(true);
    fail("");
    try {
      set(await api("v3/live/start", current.current));
    } catch (e) {
      fail(e.message);
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    if (!keys) return;
    let inactive = false,
      timer: number;
    async function send() {
      try {
        await api("v3/live/update", { ...keys, state: current.current });
      } catch {
        if (!inactive) {
          fail("Sharing stopped. Start a new link.");
          set(null);
        }
        return;
      }
      if (!inactive)
        timer = window.setTimeout(send, current.current?.running ? 130 : 380);
    }
    send();
    return () => {
      inactive = true;
      window.clearTimeout(timer);
      api("v3/live/update", keys).catch(() => {});
    };
  }, [keys]);
  return {
    current,
    keys,
    start,
    error,
    busy,
    stop: () => {
      set(null);
      fail("");
    },
  };
}
export type Host = ReturnType<typeof useLive>;
export function Broadcast({ host }: { host: Host }) {
  const [copy, label] = useState("Copy link");
  const link = host.keys ? location.origin + "/watch#" + host.keys.view : "";
  return (
    <div className="broadcast">
      {host.keys ? (
        <>
          <span>● Host</span>
          <a href={link} target="_blank" rel="noreferrer">
            Viewer
          </a>
          <button
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(link);
                label("Copied");
              } catch {
                label("Copy viewer URL");
              }
            }}
          >
            <Copy />
            {copy}
          </button>
          <button
            aria-label="End sharing"
            onClick={() => {
              host.stop();
              label("Copy link");
            }}
          >
            <X />
          </button>
        </>
      ) : (
        <>
          <button
            aria-label="Share playback"
            title="Start a read-only viewer link for this local server"
            disabled={host.busy}
            onClick={host.start}
          >
            <Radio />
            <span>Share</span>
          </button>
          {host.error && <small onClick={host.stop}>{host.error}</small>}
        </>
      )}
    </div>
  );
}
