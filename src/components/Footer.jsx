import { Link } from "react-router-dom";
import { C, font } from "../styles/tokens";

const REPO = "https://github.com/abishek-khatri/minor-project-AI-image-detector-";

export default function Footer() {
  const linkStyle = {
    display: "block", fontSize: 13, color: C.inkMid,
    textDecoration: "none", marginBottom: 9,
    fontFamily: font.body, transition: "color 0.15s",
  };
  const hoverIn = (e) => (e.currentTarget.style.color = C.ink);
  const hoverOut = (e) => (e.currentTarget.style.color = C.inkMid);
  const heading = {
    fontFamily: font.mono, fontSize: 11, color: C.inkLow,
    textTransform: "uppercase", letterSpacing: "0.1em",
    margin: "0 0 14px", fontWeight: 600,
  };

  return (
    <footer style={{
      background: C.bg0,
      borderTop: `1px solid ${C.rule}`,
      padding: "48px 0 28px",
    }}>
      <div style={{ maxWidth: 1140, margin: "0 auto", padding: "0 24px" }}>
        <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr 1fr", gap: 40, marginBottom: 40 }}>

          {/* Brand */}
          <div>
            <Link to="/" style={{ textDecoration: "none", display: "inline-flex", marginBottom: 14 }}>
              <span style={{
                fontFamily: font.display, fontSize: 14, fontWeight: 700,
                color: C.ink, letterSpacing: "0.04em", textTransform: "uppercase",
              }}>
                Deep<span style={{ color: C.red }}>Sight</span>
              </span>
            </Link>
            <p style={{
              fontSize: 13, color: C.inkMid, lineHeight: 1.65,
              fontFamily: font.body, maxWidth: 300, margin: "0 0 14px",
            }}>
              Estimates whether an image or video was AI-generated, using a
              frozen CLIP backbone and a small trained head. A student project.
            </p>
            <p style={{
              fontFamily: font.mono, fontSize: 11,
              color: C.inkLow, letterSpacing: "0.04em", lineHeight: 1.7, margin: 0,
            }}>
              BCT Year III Minor Project<br />
              Janakpur Engineering College · TU
            </p>
          </div>

          {/* Product */}
          <div>
            <p style={heading}>Product</p>
            <Link to="/analyze" style={linkStyle} onMouseEnter={hoverIn} onMouseLeave={hoverOut}>Analyze</Link>
            <Link to="/#how-it-works" style={linkStyle} onMouseEnter={hoverIn} onMouseLeave={hoverOut}>How it works</Link>
            <Link to="/#about" style={linkStyle} onMouseEnter={hoverIn} onMouseLeave={hoverOut}>The models</Link>
          </div>

          {/* Project */}
          <div>
            <p style={heading}>Project</p>
            <Link to="/#limits" style={linkStyle} onMouseEnter={hoverIn} onMouseLeave={hoverOut}>Limits</Link>
            <a href={REPO} target="_blank" rel="noopener noreferrer"
              style={linkStyle} onMouseEnter={hoverIn} onMouseLeave={hoverOut}>GitHub</a>
          </div>
        </div>

        <div style={{
          borderTop: `1px solid ${C.rule}`,
          paddingTop: 22, display: "flex",
          justifyContent: "space-between", alignItems: "center", gap: 16,
        }}>
          <p style={{ fontSize: 12, color: C.inkLow, margin: 0, fontFamily: font.mono }}>
            © 2026 DeepSight — ENCT 354 Minor Project
          </p>
          <p style={{ fontSize: 12, color: C.inkLow, margin: 0, fontFamily: font.mono }}>
            Built on CLIP (OpenAI) via open_clip
          </p>
        </div>
      </div>
    </footer>
  );
}