"use client";

import { useState, useSyncExternalStore, type FormEvent } from "react";
import {
  daysBetween,
  diveForDate,
  formatDepth,
  formatDiveDate,
  KRILLION_MAX_POINTS,
  krillionToday,
  parseKrillion,
  roundEmoji,
} from "@/lib/now/krillion";

const KEY_STORAGE = "now:owner-key";
const KEY_EVENT = "now:owner-key-change";

// Stands in when the browser blocks localStorage (some private modes).
let keyInMemory = "";

function readKey(): string {
  try {
    return window.localStorage.getItem(KEY_STORAGE) ?? keyInMemory;
  } catch {
    return keyInMemory;
  }
}

function writeKey(value: string): void {
  keyInMemory = value;
  try {
    if (value) window.localStorage.setItem(KEY_STORAGE, value);
    else window.localStorage.removeItem(KEY_STORAGE);
  } catch {
    // Kept in memory for this visit only.
  }
  window.dispatchEvent(new Event(KEY_EVENT));
}

function subscribeKey(onChange: () => void): () => void {
  window.addEventListener("storage", onChange);
  window.addEventListener(KEY_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(KEY_EVENT, onChange);
  };
}

/** Rechecks the date now and then, so a page left open past midnight moves to the new dive. */
function subscribeClock(onChange: () => void): () => void {
  const timer = window.setInterval(onChange, 30_000);
  return () => window.clearInterval(timer);
}

const onServer = () => "";

function hasMessage(value: unknown): value is { ok?: unknown; message: string } {
  return typeof value === "object" && value !== null && typeof (value as { message?: unknown }).message === "string";
}

function dayLabel(date: string, today: string): string {
  const age = daysBetween(date, today);
  return age === 0 ? " (today)" : age === 1 ? " (yesterday)" : "";
}

type Outcome = { tone: "saved" | "error"; message: string };

export function LogForm() {
  // Both live in the browser: empty during the server render, filled in right after hydration.
  const today = useSyncExternalStore(subscribeClock, krillionToday, onServer);
  const key = useSyncExternalStore(subscribeKey, readKey, onServer);
  const [text, setText] = useState("");
  const [saving, setSaving] = useState(false);
  const [outcome, setOutcome] = useState<Outcome | null>(null);

  const preview = today && text.trim() ? parseKrillion(text, { today }) : null;

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!preview?.ok || saving) return;
    if (!key.trim()) {
      setOutcome({ tone: "error", message: "Enter your key first." });
      return;
    }
    setSaving(true);
    setOutcome(null);
    try {
      const response = await fetch("/api/krillion", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key, text }),
      });
      const data: unknown = await response.json().catch(() => null);
      const message = hasMessage(data) ? data.message : `The site answered ${response.status}.`;
      if (response.ok && hasMessage(data) && data.ok === true) {
        setOutcome({ tone: "saved", message });
        setText("");
      } else {
        setOutcome({ tone: "error", message });
      }
    } catch {
      setOutcome({ tone: "error", message: "Couldn’t reach the site. Check the connection and try again." });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="klog-form" onSubmit={save} noValidate>
      <label className="klog-label" htmlFor="klog-text">
        Paste your Krillion result, or just your points
      </label>
      <textarea
        id="klog-text"
        className="klog-text"
        rows={6}
        value={text}
        onChange={(event) => {
          setText(event.target.value);
          setOutcome(null);
        }}
        autoCapitalize="off"
        autoComplete="off"
        spellCheck={false}
      />

      <section className="klog-preview" aria-live="polite" aria-label="What will be saved">
        {preview === null ? (
          <p className="klog-hint">
            {today ? `Today is Dive #${diveForDate(today)}, ${formatDiveDate(today)}.` : "\u00a0"}
          </p>
        ) : preview.ok ? (
          <>
            <dl className="klog-facts">
              <div>
                <dt>Dive</dt>
                <dd>#{preview.dive}</dd>
              </div>
              <div>
                <dt>Points</dt>
                <dd>
                  {preview.points}
                  <small> / {KRILLION_MAX_POINTS}</small>
                </dd>
              </div>
              <div>
                <dt>Depth</dt>
                <dd>{formatDepth(preview.depth)}</dd>
              </div>
              <div className="klog-fact-date">
                <dt>Date</dt>
                <dd>
                  {formatDiveDate(preview.date)}
                  {dayLabel(preview.date, today)}
                </dd>
              </div>
            </dl>
            {preview.rounds ? (
              <p className="klog-rounds" aria-label="Rounds">
                {preview.rounds.map(roundEmoji).join(" ")}
              </p>
            ) : null}
            {preview.warnings.map((warning) => (
              <p key={warning} className="klog-warning">
                {warning}
              </p>
            ))}
          </>
        ) : (
          <p className="klog-error">{preview.error}</p>
        )}
      </section>

      <label className="klog-label" htmlFor="klog-key">
        Key
      </label>
      <div className="klog-keyrow">
        <input
          id="klog-key"
          className="klog-key"
          type="password"
          autoComplete="current-password"
          spellCheck={false}
          value={key}
          onChange={(event) => writeKey(event.target.value)}
        />
        {key ? (
          <button type="button" className="klog-forget" onClick={() => writeKey("")}>
            Forget
          </button>
        ) : null}
      </div>
      <p className="klog-note">Kept in this browser, so you type it once.</p>

      <div className="klog-actions">
        <button type="submit" className="dk-btn dk-btn--primary" disabled={!preview?.ok || saving}>
          {saving ? "Saving\u2026" : "Save dive"}
        </button>
        {outcome ? (
          <p role="status" className={`klog-outcome klog-outcome--${outcome.tone}`}>
            {outcome.message}
          </p>
        ) : null}
      </div>
    </form>
  );
}
