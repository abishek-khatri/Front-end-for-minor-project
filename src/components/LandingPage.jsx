import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { C, font, radius, size } from '../styles/tokens';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';

export default function LandingPage() {
  return (
    <div style={{ background: C.bg0, minHeight: '100vh', fontFamily: font.body }}>
      <Navbar />
      <Hero />
      <StatsRail />
      <HowItWorks />
      <Models />
      <Limits />
      <Footer />
    </div>
  );
}

// ─── Hero ─────────────────────────────────────────────────────────────────────
function Hero() {
  return (
    <section style={{
      minHeight: '85vh',
      paddingTop: size.navH,
      display: 'flex', alignItems: 'center',
      borderBottom: `1px solid ${C.rule}`,
    }}>
      <div style={{
        maxWidth: size.maxW, margin: '0 auto',
        padding: '60px 24px',
        display: 'grid', gridTemplateColumns: '1fr 1fr',
        gap: 80, alignItems: 'center',
      }}>
        {/* Left */}
        <div>
          <div style={{
            display: 'inline-flex', alignItems: 'center', gap: 8,
            marginBottom: 32,
          }}>
            <div style={{
              width: 6, height: 6, borderRadius: '50%',
              background: C.red,
              animation: 'blink 1.6s step-end infinite',
            }}/>
            <span style={{
              fontFamily: font.mono, fontSize: 11, color: C.inkMid,
              letterSpacing: '0.1em', textTransform: 'uppercase',
            }}>
              CLIP ViT-L/14 — Live
            </span>
            <style>{`@keyframes blink { 0%,49%{opacity:1} 50%,100%{opacity:0} }`}</style>
          </div>

          <h1 style={{
            fontFamily: font.display,
            fontSize: 'clamp(40px,5.5vw,72px)',
            fontWeight: 700, color: C.ink,
            lineHeight: 1.0, letterSpacing: '-0.04em',
            margin: '0 0 8px',
          }}>
            DETECT.<br />
            <span style={{ color: C.red }}>VERIFY.</span><br />
            TRUST.
          </h1>

          <div style={{
            width: 48, height: 2, background: C.rule, margin: '28px 0',
          }}/>

          <p style={{
            fontSize: 16, color: C.inkMid, lineHeight: 1.7,
            margin: '0 0 40px', maxWidth: 400,
            fontFamily: font.body,
          }}>
            A frozen CLIP ViT-L/14 backbone with a small trained head that
            estimates whether an image or video was AI-generated. It runs on
            your own computer. The result is an estimate, not proof.
          </p>

          <div style={{ display: 'flex', gap: 12 }}>
            <Link to="/analyze" style={{
              display: 'inline-flex', alignItems: 'center', gap: 8,
              padding: '12px 24px', borderRadius: radius.sm,
              background: C.ink, color: C.white,
              fontFamily: font.mono, fontSize: 12,
              fontWeight: 700, textDecoration: 'none',
              letterSpacing: '0.06em', textTransform: 'uppercase',
              border: `1px solid ${C.ink}`,
              transition: 'background 0.15s, border-color 0.15s',
            }}
            onMouseEnter={e => { e.currentTarget.style.background = C.red; e.currentTarget.style.borderColor = C.red; }}
            onMouseLeave={e => { e.currentTarget.style.background = C.ink; e.currentTarget.style.borderColor = C.ink; }}>
              Run Analysis
            </Link>
            <a href="#how-it-works" style={{
              display: 'inline-flex', alignItems: 'center', gap: 8,
              padding: '12px 24px', borderRadius: radius.sm,
              border: `1px solid ${C.rule}`, color: C.inkMid,
              fontFamily: font.mono, fontSize: 12,
              letterSpacing: '0.06em', textTransform: 'uppercase',
              textDecoration: 'none',
              transition: 'border-color 0.15s, color 0.15s',
            }}
            onMouseEnter={e => { e.currentTarget.style.borderColor = C.ink; e.currentTarget.style.color = C.ink; }}
            onMouseLeave={e => { e.currentTarget.style.borderColor = C.rule; e.currentTarget.style.color = C.inkMid; }}>
              See how →
            </a>
          </div>
        </div>

        {/* Right — measured results card */}
        <EvalCard />
      </div>
    </section>
  );
}

// A card showing the real, measured results on the author's own test set.
function EvalCard() {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setTick(t => Math.min(t + 1, 3)), 700);
    return () => clearInterval(id);
  }, []);

  const TOTAL = 59;
  const rows = [
    { label: 'Original app',            correct: 41, auc: 0.722 },
    { label: 'Faces head switched off', correct: 50, auc: 0.893 },
    { label: '+ Fine-tuned head',       correct: 54, auc: 0.964 },
  ];

  return (
    <div style={{
      border: `1px solid ${C.rule}`,
      borderRadius: radius.lg,
      background: C.bg0,
      overflow: 'hidden',
      boxShadow: '0 1px 3px rgba(0,0,0,0.06)',
    }}>
      {/* Header bar */}
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '10px 16px',
        borderBottom: `1px solid ${C.rule}`,
        background: C.bg1,
      }}>
        <span style={{ fontFamily: font.mono, fontSize: 10, color: C.inkLow, letterSpacing: '0.08em' }}>
          EVALUATION · OWN TEST SET
        </span>
        <span style={{ fontFamily: font.mono, fontSize: 10, color: C.red, letterSpacing: '0.08em' }}>
          ● MEASURED
        </span>
      </div>

      <div style={{ padding: '20px 18px 6px' }}>
        <p style={{
          fontFamily: font.mono, fontSize: 11, color: C.inkLow,
          letterSpacing: '0.04em', margin: '0 0 18px', lineHeight: 1.6,
        }}>
          Correct answers out of {TOTAL} images the model had never seen
          (29 real photos, 30 AI-generated).
        </p>

        {rows.map((r, i) => {
          const pct = (r.correct / TOTAL) * 100;
          const on = tick > i;
          const last = i === rows.length - 1;
          return (
            <div key={i} style={{ marginBottom: 18 }}>
              <div style={{
                display: 'flex', justifyContent: 'space-between',
                marginBottom: 6, alignItems: 'baseline',
              }}>
                <span style={{ fontFamily: font.mono, fontSize: 10, color: C.inkMid, letterSpacing: '0.04em' }}>
                  {r.label.toUpperCase()}
                </span>
                <span style={{
                  fontFamily: font.mono, fontSize: 11, fontWeight: 700,
                  color: on ? C.ink : C.inkLow, transition: 'color 0.3s',
                }}>
                  {on ? `${r.correct} / ${TOTAL} · ${pct.toFixed(1)}%` : '—'}
                </span>
              </div>
              <div style={{ height: 4, background: C.ruleDim, borderRadius: 2, overflow: 'hidden' }}>
                <div style={{
                  width: on ? `${pct}%` : '0%',
                  height: '100%', borderRadius: 2,
                  background: last ? C.red : C.inkLow,
                  transition: 'width 0.8s cubic-bezier(0.4,0,0.2,1)',
                }}/>
              </div>
              <div style={{
                fontFamily: font.mono, fontSize: 10, color: C.inkLow,
                letterSpacing: '0.04em', marginTop: 4,
              }}>AUC {r.auc.toFixed(3)}</div>
            </div>
          );
        })}
      </div>

      {/* Summary box */}
      <div style={{
        margin: '6px 18px 18px',
        padding: '10px 14px',
        background: C.bg1,
        border: `1px solid ${C.rule}`,
        borderRadius: radius.sm,
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{
            fontFamily: font.mono, fontSize: 12, fontWeight: 700,
            color: C.ink, letterSpacing: '0.08em',
          }}>54 / 59 CORRECT</span>
          <span style={{
            fontFamily: font.mono, fontSize: 10,
            color: C.inkMid, letterSpacing: '0.06em',
          }}>AUC 0.964</span>
        </div>
        <p style={{
          fontFamily: font.mono, fontSize: 10, color: C.inkLow,
          letterSpacing: '0.02em', margin: '8px 0 0', lineHeight: 1.55,
        }}>
          Small test, one AI generator. An estimate, not proof.
        </p>
      </div>
    </div>
  );
}

// ─── Stats Rail ───────────────────────────────────────────────────────────────
function StatsRail() {
  const stats = [
    { val: '54 / 59', label: 'Correct, own test set' },
    { val: '0.964',   label: 'AUC, own test set' },
    { val: '1',       label: 'Trained head in use' },
    { val: 'Local',   label: 'Nothing uploaded' },
  ];

  return (
    <div style={{
      borderBottom: `1px solid ${C.rule}`,
      background: C.bg0,
    }}>
      <div style={{
        maxWidth: size.maxW, margin: '0 auto', padding: '0 24px',
        display: 'grid', gridTemplateColumns: 'repeat(4,1fr)',
      }}>
        {stats.map(({ val, label }, i) => (
          <div key={i} style={{
            padding: '32px 0',
            borderRight: i < stats.length - 1 ? `1px solid ${C.rule}` : 'none',
            paddingLeft: i > 0 ? 40 : 0,
          }}>
            <div style={{
              fontFamily: font.display, fontSize: 36, fontWeight: 700,
              color: C.ink, letterSpacing: '-0.03em', lineHeight: 1,
              marginBottom: 6,
            }}>{val}</div>
            <div style={{
              fontFamily: font.mono, fontSize: 11, color: C.inkLow,
              letterSpacing: '0.06em', textTransform: 'uppercase',
            }}>{label}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── How It Works ─────────────────────────────────────────────────────────────
function HowItWorks() {
  const steps = [
    {
      n: '01',
      title: 'Upload',
      body: 'Drop a JPG, PNG, or a video. Everything runs on your own computer and nothing is uploaded anywhere. A video is kept in a temporary file while it is read, then deleted.',
    },
    {
      n: '02',
      title: 'Crops',
      body: 'The image is cut into up to five 224-pixel crops. It is not resized, because resizing would wipe out the fine traces that generators leave behind.',
    },
    {
      n: '03',
      title: 'Frozen CLIP features',
      body: 'Each crop is encoded by a frozen CLIP ViT-L/14 into a vector of 768 numbers. The backbone is never trained.',
    },
    {
      n: '04',
      title: 'Pooled estimate',
      body: 'A small trained head scores each crop and the scores are averaged into one probability. For video, frames are sampled over time and sampling stops early once the result is stable.',
    },
  ];

  return (
    <section id="how-it-works" style={{
      borderBottom: `1px solid ${C.rule}`,
      padding: '80px 0',
    }}>
      <div style={{ maxWidth: size.maxW, margin: '0 auto', padding: '0 24px' }}>
        <div style={{ marginBottom: 56 }}>
          <span style={{
            fontFamily: font.mono, fontSize: 11, color: C.inkLow,
            letterSpacing: '0.1em', textTransform: 'uppercase',
          }}>Process</span>
          <h2 style={{
            fontFamily: font.display, fontSize: 'clamp(28px,4vw,44px)',
            fontWeight: 700, color: C.ink, marginTop: 12,
            letterSpacing: '-0.03em',
          }}>How detection works</h2>
        </div>

        <div style={{
          display: 'grid', gridTemplateColumns: 'repeat(4,1fr)',
          gap: 0,
          borderTop: `1px solid ${C.rule}`,
        }}>
          {steps.map((s, i) => (
            <div key={i} style={{
              padding: '32px 32px 32px 0',
              borderRight: i < steps.length - 1 ? `1px solid ${C.rule}` : 'none',
              paddingLeft: i > 0 ? 32 : 0,
            }}>
              <div style={{
                fontFamily: font.mono, fontSize: 11, color: C.red,
                letterSpacing: '0.06em', marginBottom: 20,
              }}>{s.n}</div>
              <h3 style={{
                fontFamily: font.display, fontSize: 16, fontWeight: 700,
                color: C.ink, letterSpacing: '-0.01em', marginBottom: 12,
              }}>{s.title}</h3>
              <p style={{
                fontSize: 13, color: C.inkMid, lineHeight: 1.65,
              }}>{s.body}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

// ─── Models ───────────────────────────────────────────────────────────────────
function Models() {
  const models = [
    {
      name: 'General head',
      tag: 'IN USE',
      off: false,
      stats: [
        { k: 'Backbone',   v: 'CLIP ViT-L/14 (frozen)' },
        { k: 'Head',       v: '768 → 256 → 128 → 1' },
        { k: 'Own test',   v: '54 / 59 · AUC 0.964' },
        { k: 'Trained on', v: 'Diffusion vs real + 600 more' },
      ],
      note: 'Fine-tuned on 300 real and 300 AI images from a public dataset. On the 59-image own test it was right on 54, up from 50 before fine-tuning. Scores every image on up to five crops.',
    },
    {
      name: 'GAN faces head',
      tag: 'SWITCHED OFF',
      off: true,
      stats: [
        { k: 'Backbone',   v: 'CLIP ViT-L/14 (frozen)' },
        { k: 'Head',       v: '768 → 256 → 128 → 1' },
        { k: 'Original test', v: 'AUC 0.986 (GAN faces)' },
        { k: 'Own test',   v: '34 / 59 correct' },
      ],
      note: 'Trained on StyleGAN faces. It was weak on newer AI-generated faces in the own test, so it is no longer used and the general head scores every image.',
    },
  ];

  return (
    <section id="about" style={{
      borderBottom: `1px solid ${C.rule}`,
      padding: '80px 0',
    }}>
      <div style={{ maxWidth: size.maxW, margin: '0 auto', padding: '0 24px' }}>
        <div style={{ marginBottom: 56 }}>
          <span style={{
            fontFamily: font.mono, fontSize: 11, color: C.inkLow,
            letterSpacing: '0.1em', textTransform: 'uppercase',
          }}>Architecture</span>
          <h2 style={{
            fontFamily: font.display, fontSize: 'clamp(28px,4vw,44px)',
            fontWeight: 700, color: C.ink, marginTop: 12,
            letterSpacing: '-0.03em',
          }}>The models</h2>
        </div>

        <div style={{
          display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24,
        }}>
          {models.map((m, i) => (
            <div key={i} style={{
              border: `1px solid ${C.rule}`,
              borderRadius: radius.lg,
              overflow: 'hidden',
            }}>
              <div style={{
                padding: '14px 20px',
                borderBottom: `1px solid ${C.rule}`,
                background: C.bg1,
                display: 'flex', justifyContent: 'space-between', alignItems: 'center',
              }}>
                <span style={{
                  fontFamily: font.display, fontSize: 14, fontWeight: 700,
                  color: C.ink, letterSpacing: '-0.01em',
                }}>{m.name}</span>
                <span style={{
                  fontFamily: font.mono, fontSize: 9, color: m.off ? C.inkLow : C.red,
                  letterSpacing: '0.1em', textTransform: 'uppercase',
                  border: `1px solid ${m.off ? C.rule : C.red + '40'}`, padding: '2px 6px',
                  borderRadius: 2,
                }}>{m.tag}</span>
              </div>

              <div style={{ padding: '20px' }}>
                {m.stats.map(({ k, v }) => (
                  <div key={k} style={{
                    display: 'flex', justifyContent: 'space-between',
                    padding: '8px 0',
                    borderBottom: `1px solid ${C.ruleDim}`,
                  }}>
                    <span style={{ fontFamily: font.mono, fontSize: 11, color: C.inkLow, letterSpacing: '0.04em' }}>
                      {k}
                    </span>
                    <span style={{ fontFamily: font.mono, fontSize: 11, color: C.ink, fontWeight: 700 }}>
                      {v}
                    </span>
                  </div>
                ))}
                <p style={{
                  fontSize: 13, color: C.inkMid, lineHeight: 1.6,
                  marginTop: 16, paddingTop: 16,
                  borderTop: `1px solid ${C.ruleDim}`,
                }}>{m.note}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

// ─── Limits ───────────────────────────────────────────────────────────────────
function Limits() {
  const items = [
    {
      title: 'Small test',
      body: "The 54 of 59 comes from the author's own 59 images. That is too few to be exact, and the same images were used several times while improving the system, so the true accuracy is probably a little lower.",
    },
    {
      title: 'One AI generator',
      body: 'All the AI test images were made with Google Gemini. Images from other tools may be handled worse.',
    },
    {
      title: 'Estimate, not proof',
      body: 'The result is a probability. It cannot prove that an image is real or fake. It was not tested on face-swap deepfakes, and video was not part of the test.',
    },
  ];

  return (
    <section id="limits" style={{
      borderBottom: `1px solid ${C.rule}`,
      padding: '80px 0',
    }}>
      <div style={{ maxWidth: size.maxW, margin: '0 auto', padding: '0 24px' }}>
        <div style={{ marginBottom: 56 }}>
          <span style={{
            fontFamily: font.mono, fontSize: 11, color: C.inkLow,
            letterSpacing: '0.1em', textTransform: 'uppercase',
          }}>Honesty</span>
          <h2 style={{
            fontFamily: font.display, fontSize: 'clamp(28px,4vw,44px)',
            fontWeight: 700, color: C.ink, marginTop: 12,
            letterSpacing: '-0.03em',
          }}>What to keep in mind</h2>
        </div>

        <div style={{
          display: 'grid', gridTemplateColumns: 'repeat(3,1fr)',
          gap: 0, borderTop: `1px solid ${C.rule}`,
        }}>
          {items.map((it, i) => (
            <div key={i} style={{
              padding: '32px 32px 32px 0',
              borderRight: i < items.length - 1 ? `1px solid ${C.rule}` : 'none',
              paddingLeft: i > 0 ? 32 : 0,
            }}>
              <h3 style={{
                fontFamily: font.display, fontSize: 16, fontWeight: 700,
                color: C.ink, letterSpacing: '-0.01em', marginBottom: 12,
              }}>{it.title}</h3>
              <p style={{ fontSize: 13, color: C.inkMid, lineHeight: 1.65 }}>{it.body}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}