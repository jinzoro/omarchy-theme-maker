"use client";

import type { FontList, Project } from "@/lib/types";
import { Slider, Toggle } from "./ui";

type ChangeProject = (updater: (project: Project) => Project, label: string, coalesce?: string) => void;

export function StylePanel({
  project,
  fonts,
  onChange,
}: {
  project: Project;
  fonts: FontList | null;
  onChange: ChangeProject;
}) {
  const terminal = project.style.terminal;
  const shell = project.style.shell;
  const hypr = project.style.hyprland;

  const patchTerminal = (patch: Partial<typeof terminal>, label: string, coalesce?: string) =>
    onChange((current) => ({ ...current, style: { ...current.style, terminal: { ...current.style.terminal, ...patch } } }), label, coalesce);
  const patchShell = (patch: Partial<typeof shell>, label: string, coalesce?: string) =>
    onChange((current) => ({ ...current, style: { ...current.style, shell: { ...current.style.shell, ...patch } } }), label, coalesce);
  const patchHypr = (patch: Partial<typeof hypr>, label: string, coalesce?: string) =>
    onChange((current) => ({ ...current, style: { ...current.style, hyprland: { ...current.style.hyprland, ...patch } } }), label, coalesce);

  return (
    <>
      <div className="card">
        <div className="card-head">
          <div>
            <div className="card-title">Terminal</div>
            <div className="card-sub">
              Written into the terminal files you enable in Apps. Leave the font blank to inherit
              Omarchy&apos;s monospace choice.
            </div>
          </div>
        </div>
        <div className="grid two">
          <div className="field">
            <span className="field-label">Font family</span>
            <input
              className="input"
              list="otm-mono-fonts"
              value={terminal.fontFamily}
              placeholder="Omarchy's monospace"
              spellCheck={false}
              onChange={(event) => patchTerminal({ fontFamily: event.target.value }, "change the terminal font", "terminal-font")}
            />
            <datalist id="otm-mono-fonts">
              {(fonts?.mono ?? []).map((family) => (
                <option key={family} value={family} />
              ))}
            </datalist>
            <span className="tiny">{(fonts?.mono ?? []).length} monospace families found on this machine.</span>
          </div>
          <Slider
            label="Font size"
            value={terminal.fontSize}
            min={6}
            max={28}
            step={0.5}
            format={(value) => `${value} pt`}
            onChange={(value) => patchTerminal({ fontSize: value }, "change the terminal font size", "terminal-size")}
          />
          <Slider
            label="Window opacity"
            value={terminal.opacity}
            min={0.5}
            max={1}
            step={0.01}
            format={(value) => `${Math.round(value * 100)}%`}
            onChange={(value) => patchTerminal({ opacity: value }, "change terminal opacity", "terminal-opacity")}
          />
        </div>
      </div>

      <div className="card">
        <div className="card-head">
          <div>
            <div className="card-title">Shell</div>
            <div className="card-sub">
              The bar, launcher, notifications, menus and lock screen all read these values. Only
              shipped when you enable <span className="mono">shell.toml</span>.
            </div>
          </div>
          <div className="card-actions">
            <span className={`badge ${project.files.shell ? "ok" : ""}`}>{project.files.shell ? "shipping" : "not shipped"}</span>
          </div>
        </div>
        <div className="grid two">
          <Slider
            label="Bar height"
            value={shell.barHeight}
            min={18}
            max={64}
            format={(value) => `${value} px`}
            onChange={(value) => patchShell({ barHeight: value }, "change the bar height", "bar-height")}
          />
          <Slider
            label="Base font size"
            value={shell.fontBaseSize}
            min={8}
            max={24}
            format={(value) => `${value} px`}
            onChange={(value) => patchShell({ fontBaseSize: value }, "change the shell font size", "shell-font")}
          />
          <Slider
            label="Spacing scale"
            value={shell.spacingScale}
            min={0.7}
            max={1.6}
            step={0.05}
            format={(value) => `${value.toFixed(2)}×`}
            onChange={(value) => patchShell({ spacingScale: value }, "change shell spacing", "spacing")}
          />
          <Slider
            label="Control border"
            value={shell.borderWidth}
            min={0}
            max={4}
            format={(value) => `${value} px`}
            onChange={(value) => patchShell({ borderWidth: value }, "change the control border", "control-border")}
          />
        </div>
      </div>

      <div className="card">
        <div className="card-head">
          <div>
            <div className="card-title">Hyprland</div>
            <div className="card-sub">
              Window chrome: borders, gaps, rounding, blur, shadow and opacity. Only shipped when you
              enable <span className="mono">hyprland.lua</span>.
            </div>
          </div>
          <div className="card-actions">
            <span className={`badge ${project.files.hyprland ? "ok" : ""}`}>{project.files.hyprland ? "shipping" : "not shipped"}</span>
          </div>
        </div>
        <div className="grid two">
          <Slider
            label="Border size"
            value={hypr.borderSize}
            min={0}
            max={8}
            format={(value) => `${value} px`}
            onChange={(value) => patchHypr({ borderSize: value }, "change the border size", "hypr-border")}
          />
          <Slider
            label="Rounding"
            value={hypr.rounding}
            min={0}
            max={30}
            format={(value) => `${value} px`}
            onChange={(value) => patchHypr({ rounding: value }, "change window rounding", "hypr-rounding")}
          />
          <Slider
            label="Gaps in"
            value={hypr.gapsIn}
            min={0}
            max={40}
            format={(value) => `${value} px`}
            onChange={(value) => patchHypr({ gapsIn: value }, "change inner gaps", "hypr-gaps-in")}
          />
          <Slider
            label="Gaps out"
            value={hypr.gapsOut}
            min={0}
            max={60}
            format={(value) => `${value} px`}
            onChange={(value) => patchHypr({ gapsOut: value }, "change outer gaps", "hypr-gaps-out")}
          />
          <Slider
            label="Active border angle"
            value={hypr.activeGradientAngle}
            min={-180}
            max={180}
            format={(value) => `${value}°`}
            onChange={(value) => patchHypr({ activeGradientAngle: value }, "rotate the focus gradient", "hypr-angle")}
          />
          <Slider
            label="Inactive border angle"
            value={hypr.inactiveGradientAngle}
            min={-180}
            max={180}
            format={(value) => `${value}°`}
            onChange={(value) => patchHypr({ inactiveGradientAngle: value }, "rotate the inactive gradient", "hypr-angle-inactive")}
          />
          <Slider
            label="Active opacity"
            value={hypr.activeOpacity}
            min={0.5}
            max={1}
            step={0.01}
            format={(value) => `${Math.round(value * 100)}%`}
            onChange={(value) => patchHypr({ activeOpacity: value }, "change active window opacity", "hypr-active-opacity")}
          />
          <Slider
            label="Inactive opacity"
            value={hypr.inactiveOpacity}
            min={0.5}
            max={1}
            step={0.01}
            format={(value) => `${Math.round(value * 100)}%`}
            onChange={(value) => patchHypr({ inactiveOpacity: value }, "change inactive window opacity", "hypr-inactive-opacity")}
          />
        </div>
        <div className="grid three" style={{ marginTop: 12 }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <Toggle
              checked={hypr.blur}
              onChange={(blur) => patchHypr({ blur }, "toggle blur")}
              title="Blur"
              description="Blur behind translucent windows."
            />
            {hypr.blur ? (
              <>
                <Slider
                  label="Blur size"
                  value={hypr.blurSize}
                  min={1}
                  max={20}
                  onChange={(value) => patchHypr({ blurSize: value }, "change blur size", "blur-size")}
                />
                <Slider
                  label="Blur passes"
                  value={hypr.blurPasses}
                  min={1}
                  max={6}
                  onChange={(value) => patchHypr({ blurPasses: value }, "change blur passes", "blur-passes")}
                />
              </>
            ) : null}
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <Toggle
              checked={hypr.shadow}
              onChange={(shadow) => patchHypr({ shadow }, "toggle shadows")}
              title="Shadow"
              description="A soft drop shadow under every window."
            />
            {hypr.shadow ? (
              <Slider
                label="Shadow range"
                value={hypr.shadowRange}
                min={0}
                max={60}
                onChange={(value) => patchHypr({ shadowRange: value }, "change shadow range", "shadow-range")}
              />
            ) : null}
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <Toggle
              checked={hypr.dimInactive}
              onChange={(dimInactive) => patchHypr({ dimInactive }, "toggle dimming inactive windows")}
              title="Dim inactive"
              description="Darken windows that do not have focus."
            />
            {hypr.dimInactive ? (
              <Slider
                label="Dim strength"
                value={hypr.dimStrength}
                min={0}
                max={1}
                step={0.01}
                format={(value) => `${Math.round(value * 100)}%`}
                onChange={(value) => patchHypr({ dimStrength: value }, "change dim strength", "dim-strength")}
              />
            ) : null}
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-head">
          <div>
            <div className="card-title">Editors</div>
            <div className="card-sub">
              VS Code gets Omarchy&apos;s generated theme by default. Neovim loads aether.nvim from
              the palette.
            </div>
          </div>
        </div>
        <div className="grid two">
          <div className="field">
            <span className="field-label">
              VS Code extension <span className="tiny">publisher.name</span>
            </span>
            <input
              className="input mono"
              value={project.style.vscodeExtension}
              placeholder="arcticicestudio.nord-visual-studio-code"
              spellCheck={false}
              onChange={(event) =>
                onChange(
                  (current) => ({
                    ...current,
                    style: { ...current.style, vscodeExtension: event.target.value },
                  }),
                  "change the VS Code extension",
                  "vscode-ext",
                )
              }
            />
            <span className="tiny">
              Optional. When set, Omarchy installs this extension and selects its theme on apply;
              leave blank to use the generated one.
            </span>
          </div>
          <Toggle
            checked={project.style.neovim}
            onChange={(neovim) =>
              onChange((current) => ({ ...current, style: { ...current.style, neovim } }), "toggle Neovim")
            }
            title="Build a Neovim palette"
            description="Adds aether.nvim colors to the theme when neovim.lua is enabled."
          />
        </div>
      </div>
    </>
  );
}
