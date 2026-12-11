import { useState, useRef, useCallback, useEffect } from "react";
import { C, font, radius } from "../styles/tokens";
import Navbar from "../components/Navbar";

const VIDEO_EXT = /\.(mp4|mov|avi|mkv|webm|m4v)$/i;
const isVideoFile = (f) =>
  !!f && (f.type.startsWith("video/") || VIDEO_EXT.test(f.name || ""));

const getP = (d) => (d.kind === "video" ? d.p_ai : d.results[d.primary].p_ai);

// Spreadsheet programs run text that starts with = + - @ as a formula, so defuse it.
const csvCell = (v) => {
  let s = String(v ?? "");
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return `"${s.replace(/"/g, '""')}"`;
};

function downloadCsv(items) {
  const head = ["file", "type", "p_ai", "verdict", "close_call", "status", "error"];
  const rows = items.map((it) => {
    const has = typeof it.p === "number";
    return [
      it.name, it.video ? "video" : "image",
      has ? it.p.toFixed(4) : "",
      has ? (it.p > 0.5 ? "likely_ai" : "likely_real") : "",
      has ? (Math.abs(it.p - 0.5) * 2 < 0.3 ? "yes" : "no") : "",
      it.status, it.error || "",
    ];
  });
  const text = "\uFEFF" + [head, ...rows].map((r) => r.map(csvCell).join(",")).join("\r\n");
  const blob = new Blob([text], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "deepsight-batch.csv";
  a.click();
  URL.revokeObjectURL(a.href);
}

// ─── shared bits ──────────────────────────────────────────────────────────────
const MonoLabel = ({ children, style }) => (
  <p style={{
    fontFamily: font.mono, fontSize: 11, color: C.inkLow,
    textTransform: "uppercase", letterSpacing: "0.12em",
    margin: 0, ...style,
  }}>{children}</p>
);

function Panel({ label, status, children, style }) {
  return (
    <div style={{
      background: C.white, border: `1px solid ${C.rule}`,
      borderRadius: radius.sm, ...style,
    }}>
      {label && (
        <div style={{
          display: "flex", justifyContent: "space-between", alignItems: "center",
          padding: "10px 16px", borderBottom: `1px solid ${C.ruleDim}`,
          background: C.bg1,
        }}>
          <MonoLabel>{label}</MonoLabel>
          {status && (
            <span style={{
              fontFamily: font.mono, fontSize: 10, color: C.inkLow,
              letterSpacing: "0.1em", textTransform: "uppercase",
              display: "flex", alignItems: "center", gap: 6,
            }}>
              <span style={{
                width: 5, height: 5, borderRadius: "50%", background: C.red,
                display: "inline-block",
              }} />
              {status}
            </span>
          )}
        </div>
      )}
      <div style={{ padding: "18px 16px" }}>{children}</div>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function AnalyzePage() {
  const [stage, setStage] = useState("idle");
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [backend, setBackend] = useState(null);
  const [batch, setBatch] = useState(null);     // { items, running, skipped } or null
  const [view, setView] = useState("single");   // "single" | "batch"
  const [history, setHistory] = useState([]);   // this visit only, kept in memory
  const stopRef = useRef(false);
  // The faces model is switched off in app.py (it was weak on newer AI images
  // in the author's own test), so the page always asks for automatic routing.
  const route = "auto";

  useEffect(() => {
    fetch("/info").then((r) => r.json()).then(setBackend).catch(() => setBackend(null));
  }, []);

  const addHistory = (entry) =>
    setHistory((h) =>
      [{ id: `${Date.now()}-${Math.random()}`, time: new Date(), ...entry }, ...h].slice(0, 30));

  const handleFile = (f) => {
    if (!f) return;
    if (!f.type.startsWith("image/") && !isVideoFile(f)) return;
    setFile(f);
    setPreview(URL.createObjectURL(f));
    setStage("idle");
    setResult(null);
    setError(null);
  };

  const handleFiles = (list) => {
    const ok = list.filter((f) => f.type.startsWith("image/") || isVideoFile(f));
    if (ok.length === 0) return;
    if (ok.length === 1) { setView("single"); handleFile(ok[0]); return; }
    const MAX = 100;
    const use = ok.slice(0, MAX);
    setBatch({
      items: use.map((f, i) => ({
        id: i, file: f, name: f.name, url: URL.createObjectURL(f),
        video: isVideoFile(f), status: "waiting",
      })),
      running: false,
      skipped: ok.length - use.length,
    });
    setView("batch");
  };

  const friendly = (e) =>
    String(e.message || e).includes("Failed to fetch")
      ? "Cannot reach the detector. Is app.py running on port 5000?"
      : String(e.message || e);

  const postFile = async (f) => {
    const fd = new FormData();
    fd.append("image", f);
    fd.append("route", route);
    const res = await fetch("/predict", { method: "POST", body: fd });
    const data = await res.json();
    if (!res.ok || data.error) throw new Error(data.error || `HTTP ${res.status}`);
    return data;
  };

  const analyze = async () => {
    if (!file) return;
    setStage("analyzing");
    setError(null);
    try {
      const data = await postFile(file);
      setResult(data);
      setStage("result");
      addHistory({ name: file.name, file, url: preview, result: data });
    } catch (e) {
      setError(friendly(e));
      setStage("error");
    }
  };

  const runBatch = async () => {
    if (!batch || batch.running) return;
    const list = batch.items;
    stopRef.current = false;
    const patch = (i, p) =>
      setBatch((b) => b && ({
        ...b, items: b.items.map((it, j) => (j === i ? { ...it, ...p } : it)),
      }));
    setBatch((b) => b && ({ ...b, running: true }));
    // one file at a time: the detector runs on a single local CPU
    for (let i = 0; i < list.length; i++) {
      if (stopRef.current) break;
      if (list[i].status === "done") continue;
      patch(i, { status: "running", error: null });
      try {
        const data = await postFile(list[i].file);
        patch(i, { status: "done", p: getP(data) });
        addHistory({ name: list[i].name, file: list[i].file, url: list[i].url, result: data });
      } catch (e) {
        patch(i, { status: "error", error: friendly(e) });
      }
    }
    setBatch((b) => b && ({ ...b, running: false }));
  };

  const stopBatch = () => { stopRef.current = true; };
  const clearBatch = () => { stopRef.current = true; setBatch(null); setView("single"); };

  const openHistory = (h) => {
    setFile(h.file); setPreview(h.url); setResult(h.result);
    setError(null); setStage("result"); setView("single");
  };

  const reset = () => {
    setStage("idle"); setFile(null); setPreview(null);
    setResult(null); setError(null);
  };

  const wide = stage === "result";
  const inBatch = view === "batch" && batch;
  const busy = stage === "analyzing" || !!(batch && batch.running);

  return (
    <div style={{ background: C.bg0, minHeight: "100vh", fontFamily: font.body }}>
      <Navbar />
      <div style={{ maxWidth: 1120, margin: "0 auto", padding: "96px 24px 72px" }}>

        <div style={{ marginBottom: 40 }}>
          <MonoLabel style={{ color: C.red, marginBottom: 10 }}>
            DeepSight · Analyzer
          </MonoLabel>
          <h1 style={{
            fontFamily: font.heading, fontSize: "clamp(28px,4vw,44px)",
            fontWeight: 800, color: C.ink, margin: 0, letterSpacing: "-0.03em",
            lineHeight: 1.05,
          }}>ANALYZE<span style={{ color: C.red }}>.</span></h1>
          <div style={{ width: 48, height: 1, background: C.rule, margin: "20px 0 0" }} />
        </div>

        {inBatch ? (
          <BatchView batch={batch} onRun={runBatch} onStop={stopBatch} onClear={clearBatch} />
        ) : (
          <>
            {batch && (
              <div style={{ marginBottom: 16 }}>
                <SmallButton onClick={() => setView("batch")}>← Back to batch table</SmallButton>
              </div>
            )}
            <div style={{
              display: "grid",
              gridTemplateColumns: wide ? "minmax(0,1fr) minmax(0,1.05fr)" : "1fr",
              gap: 24, alignItems: "start",
              maxWidth: wide ? "100%" : 640,
            }}>
              <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                <DropZone onFiles={handleFiles} preview={preview} file={file} onReset={reset} />
                <AnalyzeButton disabled={!file} loading={stage === "analyzing"}
                  onClick={analyze} isVideo={isVideoFile(file)} />
                {stage === "analyzing" && <ProgressBar isVideo={isVideoFile(file)} />}
                {stage === "error" && <ErrorPanel message={error} />}
              </div>

              {stage === "result" && result && <ResultPanel result={result} />}
            </div>

            {stage === "idle" && <InfoStrip backend={backend} />}
          </>
        )}

        {history.length > 0 && (
          <HistoryPanel history={history} onOpen={openHistory}
            onClear={() => setHistory([])} disabled={busy} />
        )}
      </div>
    </div>
  );
}

// ─── Drop Zone ────────────────────────────────────────────────────────────────
function DropZone({ onFiles, preview, file, onReset }) {
  const inputRef = useRef();
  const [dragging, setDragging] = useState(false);

  const onDrop = useCallback((e) => {
    e.preventDefault(); setDragging(false);
    const list = Array.from(e.dataTransfer.files);
    if (list.length) onFiles(list);
  }, [onFiles]);

  if (preview && file) {
    const vid = isVideoFile(file);
    return (
      <div style={{
        border: `1px solid ${C.rule}`, borderRadius: radius.sm,
        overflow: "hidden", background: C.white,
      }}>
        <div style={{
          display: "flex", justifyContent: "space-between", alignItems: "center",
          padding: "10px 16px", borderBottom: `1px solid ${C.ruleDim}`, background: C.bg1,
        }}>
          <MonoLabel>Specimen</MonoLabel>
          <button onClick={onReset} style={{
            background: "transparent", border: `1px solid ${C.rule}`,
            color: C.red, borderRadius: radius.sm, padding: "3px 10px",
            fontSize: 11, cursor: "pointer", fontFamily: font.mono,
            letterSpacing: "0.06em", textTransform: "uppercase",
          }}>Remove</button>
        </div>
        <div style={{ background: C.bg2 }}>
          {vid ? (
            <video src={preview} controls muted
              style={{ width: "100%", display: "block", maxHeight: 300, background: "#000" }} />
          ) : (
            <img src={preview} alt="preview"
              style={{ width: "100%", display: "block", maxHeight: 300, objectFit: "contain" }} />
          )}
        </div>
        <div style={{ padding: "10px 16px", borderTop: `1px solid ${C.ruleDim}` }}>
          <p style={{ fontFamily: font.mono, fontSize: 12, color: C.ink, margin: "0 0 2px" }}>
            {file.name}
          </p>
          <p style={{ fontFamily: font.mono, fontSize: 11, color: C.inkLow, margin: 0 }}>
            {(file.size / 1024).toFixed(0)} KB · {file.type || (vid ? "video" : "image")}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      onDrop={onDrop}
      onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
      onDragLeave={() => setDragging(false)}
      onClick={() => inputRef.current?.click()}
      style={{
        border: `1.5px dashed ${dragging ? C.red : C.rule}`,
        borderRadius: radius.sm, padding: "56px 24px", textAlign: "center",
        cursor: "pointer", background: dragging ? C.redDim : C.white,
        transition: "border-color 0.15s, background 0.15s",
      }}
    >
      <input ref={inputRef} type="file" accept="image/*,video/*" multiple
        style={{ display: "none" }}
        onChange={(e) => {
          const list = Array.from(e.target.files);
          e.target.value = "";
          if (list.length) onFiles(list);
        }} />

      <svg width="34" height="34" viewBox="0 0 36 36" fill="none" style={{ marginBottom: 16 }}>
        <rect x="1" y="1" width="34" height="34" rx="3" stroke={C.rule} strokeWidth="1.5" />
        <path d="M18 25V11M12 17l6-6 6 6" stroke={C.red} strokeWidth="1.5"
          strokeLinecap="round" strokeLinejoin="round" />
      </svg>

      <p style={{
        fontFamily: font.mono, fontSize: 14, fontWeight: 700, color: C.ink,
        margin: "0 0 8px", letterSpacing: "0.02em",
      }}>{dragging ? "DROP IT" : "DRAG & DROP IMAGES OR VIDEOS"}</p>
      <p style={{ fontFamily: font.mono, fontSize: 12, color: C.inkLow, margin: "0 0 20px" }}>
        JPG, PNG · MP4, MOV, WEBM · one file for a full result, several for a batch table
      </p>
      <button style={{
        padding: "9px 22px", borderRadius: radius.sm, background: C.ink,
        border: "none", color: C.white, fontSize: 12, cursor: "pointer",
        fontFamily: font.mono, fontWeight: 700, letterSpacing: "0.08em",
        textTransform: "uppercase",
      }}>Browse files</button>
    </div>
  );
}

// ─── Analyze Button ───────────────────────────────────────────────────────────
function AnalyzeButton({ disabled, loading, onClick, isVideo }) {
  const off = disabled || loading;
  return (
    <button onClick={onClick} disabled={off} style={{
      width: "100%", padding: "15px", borderRadius: radius.sm, border: "none",
      background: off ? C.bg2 : C.ink, color: off ? C.inkLow : C.white,
      fontSize: 13, fontWeight: 700, cursor: off ? "not-allowed" : "pointer",
      fontFamily: font.mono, letterSpacing: "0.1em", textTransform: "uppercase",
      transition: "background 0.15s",
      display: "flex", alignItems: "center", justifyContent: "center", gap: 10,
    }}>
      {loading ? (
        <>
          <span style={{
            width: 13, height: 13, border: `2px solid ${C.inkLow}`,
            borderTop: "2px solid transparent", borderRadius: "50%",
            display: "inline-block", animation: "spin 0.7s linear infinite",
          }} />
          {isVideo ? "Sampling frames" : "Analyzing"}
        </>
      ) : "Run Analysis →"}
      <style>{`@keyframes spin { to { transform: rotate(360deg) } }`}</style>
    </button>
  );
}

// ─── Progress ─────────────────────────────────────────────────────────────────
function ProgressBar({ isVideo }) {
  const steps = isVideo
    ? ["Decoding video", "Sampling frames",
       "Extracting CLIP features", "Pooling frame scores"]
    : ["Reading image", "Cutting crops", "Extracting CLIP features",
       "Scoring crops", "Aggregating"];
  const [step, setStep] = useState(0);

  useEffect(() => {
    const id = setInterval(
      () => setStep((s) => Math.min(s + 1, steps.length - 1)),
      isVideo ? 2600 : 700);
    return () => clearInterval(id);
  }, [isVideo, steps.length]);

  return (
    <Panel label="Processing" status="Live">
      <div style={{ display: "flex", gap: 3, marginBottom: 12 }}>
        {steps.map((_, i) => (
          <div key={i} style={{
            flex: 1, height: 3, background: i <= step ? C.red : C.bg2,
            transition: "background 0.3s",
          }} />
        ))}
      </div>
      <p style={{
        fontFamily: font.mono, fontSize: 12, color: C.ink, margin: 0,
        letterSpacing: "0.06em",
      }}>{steps[step]}…</p>
    </Panel>
  );
}

function ErrorPanel({ message }) {
  return (
    <div style={{
      padding: "16px 18px", background: C.redDim,
      border: `1px solid ${C.red}40`, borderRadius: radius.sm,
    }}>
      <MonoLabel style={{ color: C.red, marginBottom: 6 }}>Error</MonoLabel>
      <p style={{ fontFamily: font.mono, fontSize: 13, color: C.ink, margin: 0 }}>
        {message}
      </p>
    </div>
  );
}

// ─── Result ───────────────────────────────────────────────────────────────────
function ResultPanel({ result }) {
  return result.kind === "video"
    ? <VideoResult r={result} />
    : <ImageResult r={result} />;
}

function VerdictCard({ p, subtitle }) {
  const isFake = p > 0.5;
  const col = isFake ? C.red : C.green;
  const wash = isFake ? C.redDim : C.greenDim;
  // signal strength = distance from the decision boundary, not a true probability
  const strength = Math.abs(p - 0.5) * 2;

  return (
    <div style={{
      background: C.white, border: `1px solid ${C.rule}`,
      borderRadius: radius.sm, borderTop: `3px solid ${col}`,
    }}>
      <div style={{
        display: "flex", justifyContent: "space-between", alignItems: "flex-start",
        gap: 16, padding: "20px 20px 16px",
      }}>
        <div>
          <MonoLabel style={{ marginBottom: 8 }}>Estimate</MonoLabel>
          <h2 style={{
            fontFamily: font.heading, fontSize: 26, fontWeight: 800,
            color: col, margin: 0, letterSpacing: "-0.02em", lineHeight: 1.15,
          }}>{isFake ? "LIKELY AI-GENERATED" : "LIKELY REAL"}</h2>
        </div>
        <div style={{ textAlign: "right" }}>
          <MonoLabel style={{ marginBottom: 8 }}>Signal strength</MonoLabel>
          <p style={{
            fontFamily: font.heading, fontSize: 30, fontWeight: 800,
            color: C.ink, margin: 0, letterSpacing: "-0.03em", lineHeight: 1,
          }}>{(strength * 100).toFixed(0)}%</p>
        </div>
      </div>

      <div style={{ padding: "0 20px 18px" }}>
        <div style={{ height: 6, background: C.bg2, overflow: "hidden" }}>
          <div style={{
            width: `${p * 100}%`, height: "100%", background: col,
            transition: "width 0.8s ease",
          }} />
        </div>
        <div style={{
          display: "flex", justifyContent: "space-between", marginTop: 7,
          fontFamily: font.mono, fontSize: 11, color: C.inkLow,
        }}>
          <span>REAL</span>
          <span style={{ color: C.ink }}>P(AI) = {p.toFixed(3)}</span>
          <span>AI-GENERATED</span>
        </div>
      </div>

      {(strength < 0.3 || subtitle) && (
        <div style={{
          borderTop: `1px solid ${C.ruleDim}`, padding: "12px 20px",
          background: strength < 0.3 ? wash : C.bg1,
        }}>
          {strength < 0.3 && (
            <p style={{
              fontFamily: font.mono, fontSize: 12, color: C.amber,
              margin: subtitle ? "0 0 6px" : 0,
            }}>Close to the decision boundary — treat as uncertain.</p>
          )}
          {subtitle && (
            <p style={{ fontFamily: font.mono, fontSize: 12, color: C.inkMid, margin: 0 }}>
              {subtitle}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function Disclaimer({ video }) {
  return (
    <div style={{
      padding: "12px 15px", background: C.bg1,
      border: `1px solid ${C.ruleDim}`, borderRadius: radius.sm,
    }}>
      <p style={{
        fontFamily: font.mono, fontSize: 11.5, color: C.inkMid,
        margin: 0, lineHeight: 1.6,
      }}>
        This is a statistical estimate, not proof. It can be wrong, especially
        for images from AI tools it has not seen. In the author's own small test
        (59 images) it was right on 54.
        {video && " Video scores average sampled frames and were not part of that test."}
      </p>
    </div>
  );
}

function ImageResult({ r }) {
  const primary = r.results[r.primary];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <VerdictCard p={primary.p_ai} subtitle={r.routing} />
      <Panel label="Model used">
        <ModelRow r={primary} />
      </Panel>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        <MetaCard label="Scored on" value={primary.scored_on} />
        <MetaCard label="Score range"
          value={`${primary.p_min.toFixed(3)} – ${primary.p_max.toFixed(3)}`} />
      </div>
      <Disclaimer />
      <DownloadJson data={r} />
    </div>
  );
}

function VideoResult({ r }) {
  const last = r.frames?.length ? r.frames[r.frames.length - 1].t : 0;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <VerdictCard p={r.p_ai} subtitle={r.routing} />
      <Panel label="Per-frame score over time">
        <div style={{
          display: "flex", alignItems: "flex-end", gap: 2,
          height: 76, borderBottom: `1px solid ${C.rule}`,
        }}>
          {r.frames.map((f, i) => (
            <div key={i} title={`t = ${f.t}s   P(AI) = ${f.p.toFixed(3)}`}
              style={{
                flex: "1 1 0", minHeight: 2,
                height: `${Math.max(2, f.p * 100)}%`,
                background: f.p > 0.5 ? C.red : C.green,
              }} />
          ))}
        </div>
        <div style={{
          display: "flex", justifyContent: "space-between", marginTop: 6,
          fontFamily: font.mono, fontSize: 11, color: C.inkLow,
        }}><span>0s</span><span>{last}s</span></div>
        <p style={{
          fontFamily: font.mono, fontSize: 11.5, color: C.inkMid,
          margin: "14px 0 0", lineHeight: 1.6,
        }}>
          {r.n_frames} of {r.n_candidates} candidate frames scored
          {r.stopped_early && " · stopped early once the result was statistically stable"}
          {" · p = "}{Number(r.p_value).toExponential(1)}
        </p>
      </Panel>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        <MetaCard label="Duration" value={`${r.duration}s @ ${r.fps} fps`} />
        <MetaCard label="Score range" value={`${r.p_min.toFixed(3)} – ${r.p_max.toFixed(3)}`} />
        <MetaCard label="Detector used" value={r.heads} />
      </div>
      <Disclaimer video />
      <DownloadJson data={r} />
    </div>
  );
}

function ModelRow({ r }) {
  const pct = (r.p_ai * 100).toFixed(1);
  const col = r.p_ai > 0.5 ? C.red : C.green;
  return (
    <div>
      <div style={{
        display: "flex", justifyContent: "space-between", alignItems: "center",
        marginBottom: 6, gap: 8,
      }}>
        <span style={{ fontFamily: font.mono, fontSize: 12, color: C.ink }}>
          {r.display}
        </span>
        <span style={{ fontFamily: font.mono, fontSize: 12, color: col, fontWeight: 700 }}>
          {pct}% {r.p_ai > 0.5 ? "AI" : "REAL"}
        </span>
      </div>
      <div style={{ height: 3, background: C.bg2, overflow: "hidden" }}>
        <div style={{ width: `${pct}%`, height: "100%", background: col }} />
      </div>
      {r.note && (
        <p style={{
          fontFamily: font.mono, fontSize: 11, color: C.inkLow,
          margin: "8px 0 0", lineHeight: 1.55,
        }}>{r.note}</p>
      )}
    </div>
  );
}

function MetaCard({ label, value }) {
  return (
    <div style={{
      padding: "13px 15px", background: C.white,
      border: `1px solid ${C.rule}`, borderRadius: radius.sm,
    }}>
      <MonoLabel style={{ fontSize: 10, marginBottom: 5 }}>{label}</MonoLabel>
      <p style={{
        fontFamily: font.mono, fontSize: 12.5, color: C.ink,
        margin: 0, fontWeight: 600,
      }}>{value}</p>
    </div>
  );
}

function DownloadJson({ data }) {
  const save = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "deepsight-result.json";
    a.click();
    URL.revokeObjectURL(a.href);
  };
  return (
    <button onClick={save} style={{
      padding: "12px", borderRadius: radius.sm, background: C.white,
      border: `1px solid ${C.rule}`, color: C.ink, fontSize: 11.5,
      cursor: "pointer", fontFamily: font.mono, letterSpacing: "0.1em",
      textTransform: "uppercase", fontWeight: 700, transition: "background 0.15s",
    }}
      onMouseEnter={(e) => (e.currentTarget.style.background = C.bg1)}
      onMouseLeave={(e) => (e.currentTarget.style.background = C.white)}
    >Download JSON</button>
  );
}

function InfoStrip({ backend }) {
  const items = [
    { label: "Runs locally", note: "nothing uploaded anywhere" },
    { label: "1 detector", note: "frozen CLIP ViT-L/14 + trained head" },
    {
      label: backend ? `Device: ${String(backend.device).toUpperCase()}` : "Backend offline",
      note: backend ? "runs on this computer" : "start app.py on port 5000",
    },
  ];
  return (
    <div style={{
      marginTop: 44, display: "flex", border: `1px solid ${C.rule}`,
      borderRadius: radius.sm, overflow: "hidden", maxWidth: 640,
      background: C.white,
    }}>
      {items.map(({ label, note }, i, arr) => (
        <div key={i} style={{
          flex: 1, padding: "14px 18px",
          borderRight: i < arr.length - 1 ? `1px solid ${C.ruleDim}` : "none",
        }}>
          <p style={{
            fontFamily: font.mono, fontSize: 12, color: C.ink,
            margin: "0 0 3px", fontWeight: 700,
          }}>{label}</p>
          <p style={{ fontFamily: font.mono, fontSize: 11, color: C.inkLow, margin: 0 }}>
            {note}
          </p>
        </div>
      ))}
    </div>
  );
}
// ─── Small button ─────────────────────────────────────────────────────────────
function SmallButton({ children, onClick, disabled, primary }) {
  return (
    <button onClick={onClick} disabled={disabled} style={{
      padding: "9px 16px", borderRadius: radius.sm,
      border: `1px solid ${primary && !disabled ? C.ink : C.rule}`,
      background: disabled ? C.bg2 : primary ? C.ink : C.white,
      color: disabled ? C.inkLow : primary ? C.white : C.ink,
      fontFamily: font.mono, fontSize: 11.5, fontWeight: 700,
      letterSpacing: "0.08em", textTransform: "uppercase",
      cursor: disabled ? "not-allowed" : "pointer",
    }}>{children}</button>
  );
}

function Thumb({ url, video }) {
  const box = {
    width: 36, height: 36, borderRadius: 2, flex: "none",
    border: `1px solid ${C.rule}`, background: C.bg2,
  };
  if (video || !url) {
    return (
      <div style={{
        ...box, display: "flex", alignItems: "center", justifyContent: "center",
        fontFamily: font.mono, fontSize: 8, color: C.inkLow, letterSpacing: "0.06em",
      }}>VIDEO</div>
    );
  }
  return <img src={url} alt="" style={{ ...box, objectFit: "cover" }} />;
}

function VerdictText({ p }) {
  const isFake = p > 0.5;
  const col = isFake ? C.red : C.green;
  const close = Math.abs(p - 0.5) * 2 < 0.3;
  return (
    <span style={{
      fontFamily: font.mono, fontSize: 11.5, fontWeight: 700, color: col,
      display: "inline-flex", alignItems: "center", gap: 7,
    }}>
      <span style={{ width: 8, height: 8, borderRadius: "50%", background: col, flex: "none" }} />
      {isFake ? "LIKELY AI" : "LIKELY REAL"}
      {close && (
        <span style={{ color: C.amber, fontWeight: 500 }}>· close call</span>
      )}
    </span>
  );
}

// ─── Batch ────────────────────────────────────────────────────────────────────
function BatchView({ batch, onRun, onStop, onClear }) {
  const { items, running, skipped } = batch;
  const done = items.filter((i) => i.status === "done");
  const errs = items.filter((i) => i.status === "error");
  const ai = done.filter((i) => i.p > 0.5).length;
  const finished = done.length + errs.length;
  const pending = items.length - done.length;
  const hasVideo = items.some((i) => i.video);
  const cols = "28px 44px minmax(0,1fr) 190px 70px";

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <Panel label="Batch" status={running ? "Running" : undefined}>
        <p style={{
          fontFamily: font.mono, fontSize: 12, color: C.inkMid,
          margin: "0 0 12px", lineHeight: 1.6,
        }}>
          {items.length} files · {finished} checked
          {hasVideo && " · videos take about a minute each"}
          {skipped > 0 && ` · only the first 100 files are used (${skipped} skipped)`}
        </p>
        <div style={{ height: 4, background: C.bg2, overflow: "hidden", marginBottom: 16 }}>
          <div style={{
            width: `${(finished / items.length) * 100}%`, height: "100%",
            background: C.red, transition: "width 0.3s",
          }} />
        </div>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <SmallButton primary onClick={onRun} disabled={running || pending === 0}>
            {done.length === 0 && errs.length === 0 ? "Run batch →" : "Run remaining →"}
          </SmallButton>
          {running && <SmallButton onClick={onStop}>Stop</SmallButton>}
          <SmallButton onClick={() => downloadCsv(items)} disabled={finished === 0}>
            Download CSV
          </SmallButton>
          <SmallButton onClick={onClear}>Clear</SmallButton>
        </div>
      </Panel>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 12 }}>
        <MetaCard label="Files" value={items.length} />
        <MetaCard label="Likely AI" value={ai} />
        <MetaCard label="Likely real" value={done.length - ai} />
        <MetaCard label="Errors" value={errs.length} />
      </div>

      <Panel label="Results" style={{ overflow: "hidden" }}>
        <div style={{ overflowX: "auto", margin: "-18px -16px" }}>
          <div style={{ minWidth: 620 }}>
            <div style={{
              display: "grid", gridTemplateColumns: cols, gap: 12,
              padding: "10px 16px", background: C.bg1,
              borderBottom: `1px solid ${C.ruleDim}`,
            }}>
              <MonoLabel style={{ fontSize: 10 }}>#</MonoLabel>
              <span />
              <MonoLabel style={{ fontSize: 10 }}>File</MonoLabel>
              <MonoLabel style={{ fontSize: 10 }}>Estimate</MonoLabel>
              <MonoLabel style={{ fontSize: 10 }}>P(AI)</MonoLabel>
            </div>
            {items.map((it, i) => (
              <div key={it.id} style={{
                display: "grid", gridTemplateColumns: cols, gap: 12,
                alignItems: "center", padding: "10px 16px",
                borderBottom: i < items.length - 1 ? `1px solid ${C.ruleDim}` : "none",
              }}>
                <span style={{ fontFamily: font.mono, fontSize: 11, color: C.inkLow }}>{i + 1}</span>
                <Thumb url={it.url} video={it.video} />
                <span title={it.name} style={{
                  fontFamily: font.mono, fontSize: 12, color: C.ink,
                  overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
                }}>{it.name}</span>
                <span>
                  {it.status === "done" && <VerdictText p={it.p} />}
                  {it.status === "waiting" && (
                    <span style={{ fontFamily: font.mono, fontSize: 11, color: C.inkLow }}>waiting</span>
                  )}
                  {it.status === "running" && (
                    <span style={{ fontFamily: font.mono, fontSize: 11, color: C.inkMid }}>checking…</span>
                  )}
                  {it.status === "error" && (
                    <span title={it.error} style={{ fontFamily: font.mono, fontSize: 11, color: C.red }}>
                      error · hover for details
                    </span>
                  )}
                </span>
                <span style={{ fontFamily: font.mono, fontSize: 12, color: C.ink }}>
                  {it.status === "done" ? it.p.toFixed(3) : "—"}
                </span>
              </div>
            ))}
          </div>
        </div>
      </Panel>

      <Disclaimer />
    </div>
  );
}

// ─── Session history ──────────────────────────────────────────────────────────
function HistoryPanel({ history, onOpen, onClear, disabled }) {
  return (
    <div style={{ marginTop: 40 }}>
      <Panel label="This session">
        <p style={{
          fontFamily: font.mono, fontSize: 11, color: C.inkLow,
          margin: "0 0 14px", lineHeight: 1.6,
        }}>
          Kept only in this browser tab. It is gone when you reload or close the page.
        </p>
        {history.map((h, i) => {
          const p = getP(h.result);
          return (
            <div key={h.id} style={{
              display: "flex", alignItems: "center", gap: 12, padding: "10px 0",
              borderTop: i === 0 ? `1px solid ${C.ruleDim}` : "none",
              borderBottom: `1px solid ${C.ruleDim}`,
            }}>
              <Thumb url={h.url} video={h.result.kind === "video"} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <p title={h.name} style={{
                  fontFamily: font.mono, fontSize: 12, color: C.ink, margin: "0 0 2px",
                  overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
                }}>{h.name}</p>
                <p style={{ fontFamily: font.mono, fontSize: 10.5, color: C.inkLow, margin: 0 }}>
                  {h.time.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                  {" · "}{h.result.kind === "video" ? "video" : "image"}
                </p>
              </div>
              <VerdictText p={p} />
              <span style={{
                fontFamily: font.mono, fontSize: 12, color: C.ink,
                width: 52, textAlign: "right",
              }}>{p.toFixed(3)}</span>
              <SmallButton onClick={() => onOpen(h)} disabled={disabled}>View</SmallButton>
            </div>
          );
        })}
        <div style={{ marginTop: 14 }}>
          <SmallButton onClick={onClear}>Clear history</SmallButton>
        </div>
      </Panel>
    </div>
  );
}