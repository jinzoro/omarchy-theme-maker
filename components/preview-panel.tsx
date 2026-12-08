"use client";

import { alpha, adjustOklch, mixSrgb } from "@/lib/color";
import type { Project } from "@/lib/types";

export type PreviewView = "desktop" | "lock" | "png";

const MONO = "JetBrainsMono Nerd Font, JetBrains Mono, DejaVu Sans Mono, monospace";
const SANS = "Inter, Cantarell, Noto Sans, system-ui, sans-serif";

export function PreviewPanel({
  project,
  view,
  onView,
  wallpaperUrl,
  pngUrl,
  onRenderPng,
  rendering,
}: {
  project: Project;
  view: PreviewView;
  onView: (view: PreviewView) => void;
  wallpaperUrl?: string | null;
  pngUrl?: string | null;
  onRenderPng: () => void;
  rendering: boolean;
}) {
  return (
    <div className="card flush">
      <div className="tabs-line" style={{ margin: 0, padding: "0 10px", background: "rgba(255,255,255,0.02)" }}>
        {(
          [
            { value: "desktop", label: "Desktop" },
            { value: "lock", label: "Lock screen" },
            { value: "png", label: "preview.png" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.value}
            type="button"
            className={view === tab.value ? "active" : ""}
            onClick={() => onView(tab.value)}
          >
            {tab.label}
          </button>
        ))}
        <span className="spacer" style={{ flex: 1 }} />
        <button
          type="button"
          className="btn small ghost"
          style={{ alignSelf: "center", marginLeft: "auto" }}
          onClick={onRenderPng}
          disabled={rendering}
        >
          {rendering ? "Rendering…" : pngUrl ? "Re-render PNG" : "Render PNG"}
        </button>
      </div>
      <div style={{ padding: 12 }}>
        {view === "png" ? (
          pngUrl ? (
            <img
              src={`data:image/png;base64,${pngUrl}`}
              alt={`Generated preview.png for ${project.displayName}`}
              style={{ width: "100%", display: "block", borderRadius: 10 }}
            />
          ) : (
            <div className="empty">
              Render the PNG to see exactly what Omarchy&apos;s theme picker will show. It is written
              into the theme as <span className="mono">preview.png</span> when you save with the
              preview toggle on.
            </div>
          )
        ) : view === "lock" ? (
          <LockMock project={project} wallpaperUrl={wallpaperUrl} />
        ) : (
          <DesktopMock project={project} wallpaperUrl={wallpaperUrl} />
        )}
        <div className="preview-caption">
          <span className={`badge ${project.palette.mode}`}>{project.palette.mode}</span>
          <span>
            {project.palette.foreground} on {project.palette.background} · accent {project.palette.accent}
          </span>
          <span style={{ marginLeft: "auto" }}>
            Live mock, drawn from the same palette the files are written from.
          </span>
        </div>
      </div>
    </div>
  );
}

function Wallpaper({ url, base }: { url?: string | null; base: string }) {
  return (
    <>
      <div style={{ position: "absolute", inset: 0, background: base }} />
      {url ? (
        <div
          style={{
            position: "absolute",
            inset: 0,
            backgroundImage: `url("${url}")`,
            backgroundSize: "cover",
            backgroundPosition: "center",
            opacity: 0.9,
          }}
        />
      ) : null}
    </>
  );
}

function DesktopMock({ project, wallpaperUrl }: { project: Project; wallpaperUrl?: string | null }) {
  const p = project.palette;
  const h = project.style.hyprland;
  const s = project.style.shell;
  const bar = s.barHeight * 0.12;
  const gap = Math.max(0.3, h.gapsOut * 0.07);
  const border = Math.max(0.12, h.borderSize * 0.1);
  const radius = Math.max(0.35, h.rounding * 0.12);
  const shadow = h.shadow
    ? `0 ${h.shadowRange * 0.08}cqw ${h.shadowRange * 0.26}cqw rgba(0,0,0,0.55)`
    : "none";
  const second = adjustOklch(p.accent, { h: 42, l: 0.02 });
  const barText = p.foreground;
  const ansi = [
    p.background,
    p.red,
    p.green,
    p.yellow,
    p.blue,
    p.magenta,
    p.cyan,
    p.foreground,
    p.muted,
    p.bright_red,
    p.bright_green,
    p.bright_yellow,
    p.bright_blue,
    p.bright_magenta,
    p.bright_cyan,
    p.bright_foreground,
  ];

  return (
    <div
      className="mock"
      style={{
        position: "relative",
        aspectRatio: "16 / 9",
        borderRadius: 12,
        overflow: "hidden",
        containerType: "inline-size",
        background: p.background,
        color: p.foreground,
        fontFamily: SANS,
        userSelect: "none",
      }}
    >
      <Wallpaper url={wallpaperUrl} base={p.background} />
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: `radial-gradient(60% 70% at 12% 0%, ${alpha(p.accent, 0.34)}, transparent 70%), radial-gradient(55% 65% at 92% 96%, ${alpha(second, 0.3)}, transparent 70%)`,
        }}
      />

      {/* bar */}
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: 0,
          height: `${bar}cqw`,
          background: alpha(p.background, 0.92),
          borderBottom: `1px solid ${alpha(p.accent, 0.7)}`,
          display: "flex",
          alignItems: "center",
          padding: `0 ${gap * 1.4}cqw`,
          gap: `${gap}cqw`,
          fontSize: "0.92cqw",
          color: barText,
        }}
      >
        <span
          style={{
            width: "1.1cqw",
            height: "1.1cqw",
            borderRadius: "0.22cqw",
            background: `linear-gradient(135deg, ${p.accent}, ${second})`,
          }}
        />
        <strong style={{ fontWeight: 700 }}>{project.displayName}</strong>
        <span style={{ display: "flex", gap: "0.35cqw", marginLeft: "1.4cqw" }}>
          {[1, 2, 3, 4, 5].map((n) => (
            <span
              key={n}
              style={{
                width: "1.9cqw",
                height: "1.5cqw",
                display: "grid",
                placeItems: "center",
                borderRadius: "0.35cqw",
                fontFamily: MONO,
                fontSize: "0.72cqw",
                background: n === 1 ? alpha(p.accent, 0.2) : alpha(p.foreground, 0.05),
                color: n === 1 ? p.accent : p.muted,
              }}
            >
              {n}
            </span>
          ))}
        </span>
        <span style={{ marginLeft: "auto", color: p.light_foreground, fontSize: "0.86cqw" }}>
          Tue 8 Dec · 11:43
        </span>
        <span style={{ display: "flex", gap: "0.5cqw", marginLeft: "0.8cqw" }}>
          {[p.muted, p.cyan, p.green, p.accent].map((color, index) => (
            <span
              key={index}
              style={{
                width: "1.9cqw",
                height: "1cqw",
                borderRadius: "0.3cqw",
                background: alpha(p.foreground, 0.08),
                display: "flex",
                alignItems: "center",
                padding: "0 0.18cqw",
              }}
            >
              <span
                style={{
                  width: `${0.5 + index * 0.2}cqw`,
                  height: "0.5cqw",
                  borderRadius: "0.15cqw",
                  background: color,
                }}
              />
            </span>
          ))}
        </span>
      </div>

      {/* focused terminal */}
      <div
        style={{
          position: "absolute",
          left: `${gap * 1.5}cqw`,
          top: `${bar + gap * 1.2}cqw`,
          width: "45%",
          height: "57%",
          borderRadius: `${radius}cqw`,
          background: alpha(p.background, Math.max(0.6, project.style.terminal.opacity)),
          border: `${border}cqw solid ${p.accent}`,
          boxShadow: shadow,
          overflow: "hidden",
          fontSize: "0.86cqw",
          fontFamily: project.style.terminal.fontFamily
            ? `"${project.style.terminal.fontFamily}", ${MONO}`
            : MONO,
          display: "flex",
          flexDirection: "column",
        }}
      >
        <div
          style={{
            height: "2.6cqw",
            flexShrink: 0,
            display: "flex",
            alignItems: "center",
            gap: "0.4cqw",
            padding: "0 0.9cqw",
            borderBottom: `1px solid ${alpha(p.foreground, 0.1)}`,
            background: alpha(p.dark_background, 0.5),
          }}
        >
          {[p.red, p.yellow, p.green].map((color) => (
            <span key={color} style={{ width: "0.6cqw", height: "0.6cqw", borderRadius: "50%", background: color }} />
          ))}
          <span style={{ flex: 1, textAlign: "center", color: p.muted, fontSize: "0.72cqw" }}>
            ~/Work — zsh
          </span>
        </div>
        <div style={{ padding: "1cqw 1.2cqw", display: "flex", flexDirection: "column", gap: "0.7cqw", lineHeight: 1.5 }}>
          <div>
            <span style={{ color: p.accent }}>❯ </span>
            <span>omarchy theme set </span>
            <span style={{ color: p.yellow }}>&quot;{project.displayName}&quot;</span>
          </div>
          <div style={{ color: p.muted, fontSize: "0.78cqw" }}>applying palette · terminals · shell · wallpapers</div>
          <div style={{ color: p.dark_foreground, marginTop: "0.6cqw" }}># colors.toml</div>
          <div>
            <span style={{ color: p.magenta }}>const </span>
            <span style={{ color: p.cyan }}>palette </span>
            <span>= {"{"}</span>
          </div>
          <div style={{ paddingLeft: "1.2cqw" }}>
            background: <span style={{ color: p.green }}>&quot;{p.background}&quot;</span>,
          </div>
          <div style={{ paddingLeft: "1.2cqw" }}>
            foreground: <span style={{ color: p.green }}>&quot;{p.foreground}&quot;</span>,
          </div>
          <div style={{ paddingLeft: "1.2cqw" }}>
            accent: <span style={{ color: p.yellow }}>&quot;{p.accent}&quot;</span>{" "}
            <span style={{ color: p.green }}>✓</span>
          </div>
          <div>{"};"}</div>
          <div style={{ display: "flex", gap: "0.28cqw", marginTop: "auto", paddingTop: "0.6cqw" }}>
            {ansi.map((color, index) => (
              <span
                key={index}
                style={{
                  width: "1.2cqw",
                  height: "1.2cqw",
                  borderRadius: "0.22cqw",
                  background: color,
                  border: `1px solid ${alpha(p.foreground, 0.12)}`,
                }}
              />
            ))}
          </div>
        </div>
      </div>

      {/* launcher */}
      <div
        style={{
          position: "absolute",
          right: `${gap * 1.5}cqw`,
          top: `${bar + gap * 2}cqw`,
          width: "34%",
          height: "49%",
          borderRadius: `${Math.max(radius, 0.7)}cqw`,
          background: alpha(p.background, 0.96),
          border: `${Math.max(0.14, border * 1.3)}cqw solid ${p.accent}`,
          boxShadow: shadow,
          padding: "1.2cqw",
          display: "flex",
          flexDirection: "column",
          gap: "0.5cqw",
          fontSize: "0.9cqw",
        }}
      >
        <div style={{ color: p.light_foreground, fontSize: "1.25cqw", marginBottom: "0.7cqw" }}>
          Search apps…
          <span style={{ display: "inline-block", width: "0.12cqw", height: "1.2cqw", background: p.accent, marginLeft: "0.2cqw", verticalAlign: "text-bottom" }} />
        </div>
        <div style={{ height: 1, background: alpha(p.foreground, 0.1), margin: "0 0 0.5cqw" }} />
        {["Terminal", "Files", "Browser", "Theme Maker"].map((label, index) => (
          <div
            key={label}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "0.6cqw",
              padding: "0.55cqw 0.7cqw",
              borderRadius: "0.45cqw",
              background: index === 0 ? alpha(p.accent, 0.18) : "transparent",
              border: `1px solid ${index === 0 ? alpha(p.accent, 0.65) : "transparent"}`,
              color: index === 0 ? p.accent : p.foreground,
            }}
          >
            <span
              style={{
                width: "1.1cqw",
                height: "1.1cqw",
                borderRadius: "0.3cqw",
                background: alpha(index === 0 ? p.accent : p.foreground, 0.2),
                display: "grid",
                placeItems: "center",
              }}
            >
              <span style={{ width: "0.4cqw", height: "0.4cqw", borderRadius: "50%", background: index === 0 ? p.accent : p.foreground }} />
            </span>
            <span>{label}</span>
            <span style={{ marginLeft: "auto", color: alpha(index === 0 ? p.accent : p.foreground, 0.55), fontFamily: MONO, fontSize: "0.72cqw" }}>
              ↵
            </span>
          </div>
        ))}
        <div style={{ marginTop: "auto", color: p.muted, fontSize: "0.7cqw" }}>↑↓ navigate · ↵ open · esc close</div>
      </div>

      {/* notification */}
      <div
        style={{
          position: "absolute",
          right: `${gap * 1.5}cqw`,
          top: `${bar + gap * 2 + 51}cqw`,
          width: "30%",
          borderRadius: `${Math.max(radius, 0.55)}cqw`,
          background: alpha(p.background, 0.97),
          border: `${Math.max(0.12, border * 1.2)}cqw solid ${p.accent}`,
          boxShadow: shadow,
          padding: "0.8cqw 1cqw",
          fontSize: "0.8cqw",
        }}
      >
        <div style={{ display: "flex", gap: "0.7cqw", alignItems: "center" }}>
          <span style={{ width: "1.6cqw", height: "1.6cqw", borderRadius: "50%", background: alpha(p.accent, 0.2), display: "grid", placeItems: "center" }}>
            <span style={{ width: "0.7cqw", height: "0.7cqw", borderRadius: "50%", background: p.accent }} />
          </span>
          <span style={{ minWidth: 0 }}>
            <strong style={{ fontSize: "0.9cqw" }}>Theme applied</strong>
            <span style={{ display: "block", color: p.muted, fontSize: "0.74cqw" }}>
              {project.displayName} is on every app.
            </span>
          </span>
          <span style={{ marginLeft: "auto", color: p.muted, alignSelf: "flex-start" }}>×</span>
        </div>
        <div style={{ height: "0.16cqw", borderRadius: 999, background: alpha(p.foreground, 0.1), marginTop: "0.7cqw" }}>
          <div style={{ width: "62%", height: "100%", borderRadius: 999, background: p.accent }} />
        </div>
      </div>

      {/* OSD */}
      <div
        style={{
          position: "absolute",
          left: "50%",
          transform: "translateX(-50%)",
          bottom: "7%",
          width: "18%",
          borderRadius: 999,
          background: alpha(p.background, 0.9),
          border: `${Math.max(0.1, border * 0.8)}cqw solid ${alpha(p.accent, 0.6)}`,
          padding: "0.6cqw 1cqw",
          display: "flex",
          alignItems: "center",
          gap: "0.6cqw",
          fontSize: "0.75cqw",
          boxShadow: shadow,
        }}
      >
        <span style={{ color: p.accent }}>volume</span>
        <span style={{ flex: 1, height: "0.55cqw", borderRadius: 999, background: alpha(p.foreground, 0.12) }}>
          <span style={{ display: "block", width: "64%", height: "100%", borderRadius: 999, background: p.accent }} />
        </span>
        <span style={{ color: p.muted }}>64</span>
      </div>

      {/* unfocused window */}
      <div
        style={{
          position: "absolute",
          left: `${gap * 1.5}cqw`,
          top: `${bar + gap * 1.2 + 60}cqw`,
          width: "33%",
          height: "24%",
          borderRadius: `${radius}cqw`,
          background: alpha(p.dark_background, Math.max(0.55, project.style.hyprland.inactiveOpacity)),
          border: `${border}cqw solid ${alpha(mixSrgb(p.muted, p.background, 0.2), 0.8)}`,
          padding: "0.8cqw",
          fontSize: "0.72cqw",
          color: p.muted,
          overflow: "hidden",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "0.4cqw", marginBottom: "0.8cqw" }}>
          <span style={{ width: "0.5cqw", height: "0.5cqw", borderRadius: "50%", background: p.muted }} />
          background window
        </div>
        {[92, 70, 80].map((width, index) => (
          <div
            key={index}
            style={{
              height: "0.55cqw",
              width: `${width}%`,
              borderRadius: 999,
              background: alpha(p.foreground, 0.08),
              marginBottom: "0.55cqw",
            }}
          />
        ))}
        <span
          style={{
            display: "inline-block",
            marginTop: "0.4cqw",
            padding: "0.3cqw 0.7cqw",
            borderRadius: "0.35cqw",
            background: alpha(p.accent, 0.16),
            border: `1px solid ${alpha(p.accent, 0.5)}`,
            color: p.accent,
          }}
        >
          accent
        </span>
      </div>
    </div>
  );
}

function LockMock({ project, wallpaperUrl }: { project: Project; wallpaperUrl?: string | null }) {
  const p = project.palette;
  const second = adjustOklch(p.accent, { h: 42, l: 0.02 });
  return (
    <div
      style={{
        position: "relative",
        aspectRatio: "16 / 9",
        borderRadius: 12,
        overflow: "hidden",
        containerType: "inline-size",
        background: p.background,
        color: p.foreground,
        fontFamily: SANS,
        userSelect: "none",
      }}
    >
      <Wallpaper url={wallpaperUrl} base={p.background} />
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: `radial-gradient(70% 80% at 50% 20%, ${alpha(p.accent, 0.25)}, transparent 65%), ${alpha(p.darker_background, 0.55)}`,
          backdropFilter: project.style.hyprland.blur ? "blur(8px)" : undefined,
        }}
      />
      <div style={{ position: "absolute", top: "13%", width: "100%", textAlign: "center" }}>
        <div style={{ fontSize: "4.4cqw", fontWeight: 300, letterSpacing: "-0.02em" }}>11:43</div>
        <div style={{ color: p.light_foreground, fontSize: "1cqw", marginTop: "0.3cqw" }}>Tuesday, 8 December</div>
      </div>
      <div
        style={{
          position: "absolute",
          top: "43%",
          left: "50%",
          transform: "translateX(-50%)",
          width: "30%",
          borderRadius: "1cqw",
          padding: "1.2cqw",
          background: alpha(p.background, 0.8),
          border: `0.18cqw solid ${p.accent}`,
          boxShadow: `0 2cqw 6cqw ${alpha(p.darker_background, 0.7)}`,
          display: "flex",
          alignItems: "center",
          gap: "0.8cqw",
        }}
      >
        <span
          style={{
            width: "2.4cqw",
            height: "2.4cqw",
            borderRadius: "50%",
            background: `linear-gradient(135deg, ${p.accent}, ${second})`,
            display: "grid",
            placeItems: "center",
            color: p.background,
            fontSize: "1cqw",
            fontWeight: 700,
          }}
        >
          J
        </span>
        <span style={{ flex: 1 }}>
          <span style={{ display: "block", color: p.muted, fontSize: "0.7cqw" }}>Enter password</span>
          <span style={{ display: "block", letterSpacing: "0.3cqw", fontSize: "1.1cqw", marginTop: "0.15cqw" }}>••••••</span>
        </span>
        <span style={{ width: "0.12cqw", height: "1.5cqw", background: p.accent }} />
      </div>
      <div style={{ position: "absolute", top: "60%", width: "100%", textAlign: "center", color: p.muted, fontSize: "0.75cqw" }}>
        Press Enter to unlock
      </div>
      <div
        style={{
          position: "absolute",
          bottom: "8%",
          width: "100%",
          display: "flex",
          justifyContent: "center",
          gap: "0.8cqw",
        }}
      >
        {["suspend", "restart", "power off"].map((label) => (
          <span
            key={label}
            style={{
              padding: "0.45cqw 1cqw",
              borderRadius: 999,
              border: `1px solid ${alpha(p.foreground, 0.16)}`,
              background: alpha(p.foreground, 0.05),
              color: p.light_foreground,
              fontSize: "0.72cqw",
            }}
          >
            {label}
          </span>
        ))}
      </div>
    </div>
  );
}
