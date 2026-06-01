"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type Activity = { id: string; text: string; description: string };

const SIZE = 760; // internal canvas resolution (drawn at 2x for crispness)
const SPIN_MS = 4800;

function colorFor(i: number, n: number) {
  return `hsl(${Math.round((i * 360) / Math.max(n, 1))}, 70%, 55%)`;
}

export default function Home() {
  const [activities, setActivities] = useState<Activity[]>([]);
  const [text, setText] = useState("");
  const [description, setDescription] = useState("");
  const [result, setResult] = useState<string>("");
  const [spinning, setSpinning] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rotationRef = useRef(0); // current wheel rotation in radians
  const activitiesRef = useRef<Activity[]>([]);
  const spinningRef = useRef(false);

  activitiesRef.current = activities;
  spinningRef.current = spinning;

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/activities", { cache: "no-store" });
      const data = await res.json();
      if (Array.isArray(data.activities)) setActivities(data.activities);
    } catch {
      // ignore transient network errors; next poll retries
    }
  }, []);

  // Initial load + live polling so friends' additions appear automatically.
  useEffect(() => {
    refresh();
    const id = setInterval(() => {
      if (!spinningRef.current) refresh();
    }, 4000);
    return () => clearInterval(id);
  }, [refresh]);

  const draw = useCallback((rot: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const list = activitiesRef.current;
    const n = list.length;
    const cx = SIZE / 2;
    const cy = SIZE / 2;
    const r = SIZE / 2 - 6;

    ctx.clearRect(0, 0, SIZE, SIZE);

    if (n === 0) {
      ctx.fillStyle = "rgba(255,255,255,0.08)";
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#cbd5e1";
      ctx.font = "28px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("Add activities", cx, cy - 18);
      ctx.fillText("to fill the wheel", cx, cy + 18);
      return;
    }

    const seg = (Math.PI * 2) / n;

    for (let i = 0; i < n; i++) {
      const start = i * seg + rot;
      const end = start + seg;

      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, r, start, end);
      ctx.closePath();
      ctx.fillStyle = colorFor(i, n);
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "rgba(15,23,42,0.35)";
      ctx.stroke();

      // label
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(start + seg / 2);
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#0f172a";
      const fontSize = Math.max(14, Math.min(30, 360 / n));
      ctx.font = `600 ${fontSize}px sans-serif`;
      let label = list[i].text;
      const maxLen = n > 12 ? 14 : 20;
      if (label.length > maxLen) label = label.slice(0, maxLen - 1) + "…";
      ctx.fillText(label, r - 18, 0);
      ctx.restore();
    }

    // hub
    ctx.beginPath();
    ctx.arc(cx, cy, 34, 0, Math.PI * 2);
    ctx.fillStyle = "#0f172a";
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = "#f8fafc";
    ctx.stroke();
  }, []);

  // Redraw when the list changes (and we're not mid-spin).
  useEffect(() => {
    if (!spinningRef.current) draw(rotationRef.current);
  }, [activities, draw]);

  const spin = () => {
    const list = activitiesRef.current;
    if (spinning || list.length < 2) return;

    setResult("");
    setSpinning(true);

    const n = list.length;
    const seg = (Math.PI * 2) / n;
    const targetIndex = Math.floor(Math.random() * n);
    const chosen = list[targetIndex];

    // Pointer sits at the top (-PI/2). Solve for rotation that centers the
    // chosen segment under it, then add several full turns for the spin.
    const desired = -Math.PI / 2 - (targetIndex * seg + seg / 2);
    const start = rotationRef.current;
    const fullSpins = 6;
    let end = desired;
    while (end < start + fullSpins * Math.PI * 2) end += Math.PI * 2;

    const startTime = performance.now();
    const delta = end - start;

    const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

    const frame = (now: number) => {
      const t = Math.min(1, (now - startTime) / SPIN_MS);
      const rot = start + delta * easeOut(t);
      rotationRef.current = rot;
      draw(rot);
      if (t < 1) {
        requestAnimationFrame(frame);
      } else {
        rotationRef.current = end % (Math.PI * 2);
        setSpinning(false);
        setResult(chosen.text);
        // Remove the landed activity from the shared wheel.
        fetch("/api/activities", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: chosen.id }),
        })
          .then(() => refresh())
          .catch(() => {});
      }
    };
    requestAnimationFrame(frame);
  };

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = text.trim();
    if (!clean) return;
    const cleanDescription = description.trim();
    setText("");
    setDescription("");
    await fetch("/api/activities", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: clean, description: cleanDescription }),
    }).catch(() => {});
    refresh();
  };

  const remove = async (id: string) => {
    setActivities((cur) => cur.filter((a) => a.id !== id));
    await fetch("/api/activities", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    }).catch(() => {});
    refresh();
  };

  return (
    <main className="container">
      <h1>Last Week Wheel 🎡</h1>
      <p className="subtitle">
        Add activities for our last week of school, then spin to pick what we do!
      </p>

      <div className="layout">
        <div className="wheel-col">
          <div className="wheel-wrap">
            <div className="pointer" />
            <canvas ref={canvasRef} width={SIZE} height={SIZE} />
          </div>
          <button
            className="spin-btn"
            onClick={spin}
            disabled={spinning || activities.length < 2}
          >
            {spinning ? "Spinning…" : "SPIN"}
          </button>
          <div className="result">
            {result ? `🎉 ${result}` : activities.length < 2 ? "Need at least 2 activities" : ""}
          </div>
        </div>

        <div className="panel">
          <h2>Activities</h2>
          <form className="add-form" onSubmit={add}>
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Activity name — e.g. Beach day"
              maxLength={80}
            />
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Description (optional) — e.g. Bring sunscreen, meet at 10am"
              maxLength={200}
              rows={2}
            />
            <button type="submit">Add</button>
          </form>

          {activities.length === 0 ? (
            <p className="empty">No activities yet — be the first to add one!</p>
          ) : (
            <ul className="list">
              {activities.map((a) => (
                <li key={a.id}>
                  <div className="item-text">
                    <span className="item-name">{a.text}</span>
                    {a.description && (
                      <span className="item-desc">{a.description}</span>
                    )}
                  </div>
                  <button onClick={() => remove(a.id)} title="Remove">
                    ✕
                  </button>
                </li>
              ))}
            </ul>
          )}
          <span className="count">
            {activities.length} on the wheel · spinning removes the winner
          </span>
        </div>
      </div>
    </main>
  );
}
