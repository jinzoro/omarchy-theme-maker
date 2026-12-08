"use client";

import type { FontList, Project } from "@/lib/types";
import { Slider, Toggle, Textarea } from "./ui";

type ChangeProject = (updater: (project: Project) => Project, label: string, coalesce?: string) => void;

export function StylePanel({
  project,
  fonts,
  onChange,
  zshInstalled,
  starshipInstalled,
  onInstallZsh,
  onInstallStarship,
  onSetupZsh,
  onSetupStarship,
  onInstallTemplates,
  checkingTools,
}: {
  project: Project;
  fonts: FontList | null;
  onChange: ChangeProject;
  zshInstalled: boolean;
  starshipInstalled: boolean;
  onInstallZsh: () => void;
  onInstallStarship: () => void;
  onSetupZsh: () => void;
  onSetupStarship: () => void;
  onInstallTemplates: () => void;
  checkingTools: boolean;
}) {
  const terminal = project.style.terminal;
  const shell = project.style.shell;
  const hypr = project.style.hyprland;
  const zsh = project.style.zsh;
  const starship = project.style.starship;

  const patchTerminal = (patch: Partial<typeof terminal>, label: string, coalesce?: string) =>
    onChange((current) => ({ ...current, style: { ...current.style, terminal: { ...current.style.terminal, ...patch } } }), label, coalesce);
  const patchShell = (patch: Partial<typeof shell>, label: string, coalesce?: string) =>
    onChange((current) => ({ ...current, style: { ...current.style, shell: { ...current.style.shell, ...patch } } }), label, coalesce);
  const patchHypr = (patch: Partial<typeof hypr>, label: string, coalesce?: string) =>
    onChange((current) => ({ ...current, style: { ...current.style, hyprland: { ...current.style.hyprland, ...patch } } }), label, coalesce);
  const patchZsh = (patch: Partial<typeof zsh>, label: string, coalesce?: string) =>
    onChange((current) => ({ ...current, style: { ...current.style, zsh: { ...current.style.zsh, ...patch } } }), label, coalesce);
  const patchStarship = (patch: Partial<typeof starship>, label: string, coalesce?: string) =>
    onChange((current) => ({ ...current, style: { ...current.style, starship: { ...current.style.starship, ...patch } } }), label, coalesce);
  const patchStarshipChar = (patch: Partial<typeof starship.character>, label: string, coalesce?: string) =>
    onChange((current) => ({ ...current, style: { ...current.style, starship: { ...current.style.starship, character: { ...current.style.starship.character, ...patch } } } }), label, coalesce);
  const patchStarshipDir = (patch: Partial<typeof starship.directory>, label: string, coalesce?: string) =>
    onChange((current) => ({ ...current, style: { ...current.style, starship: { ...current.style.starship, directory: { ...current.style.starship.directory, ...patch } } } }), label, coalesce);
  const patchStarshipBranch = (patch: Partial<typeof starship.gitBranch>, label: string, coalesce?: string) =>
    onChange((current) => ({ ...current, style: { ...current.style, starship: { ...current.style.starship, gitBranch: { ...current.style.starship.gitBranch, ...patch } } } }), label, coalesce);
  const patchStarshipStatus = (patch: Partial<typeof starship.gitStatus>, label: string, coalesce?: string) =>
    onChange((current) => ({ ...current, style: { ...current.style, starship: { ...current.style.starship, gitStatus: { ...current.style.starship.gitStatus, ...patch } } } }), label, coalesce);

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

      <div className="card">
        <div className="card-head">
          <div>
            <div className="card-title">Zsh</div>
            <div className="card-sub">
              Oh My Zsh, plugins, aliases, and history. Only shipped when you enable <span className="mono">zsh.toml</span>.
            </div>
          </div>
          <div className="card-actions">
            <span className={`badge ${project.files.zsh ? "ok" : ""}`}>{project.files.zsh ? "shipping" : "not shipped"}</span>
            {!zshInstalled && !checkingTools && (
              <button
                type="button"
                className="btn small"
                onClick={onInstallZsh}
                title="Install zsh and plugins (zsh-autosuggestions, zsh-syntax-highlighting, fzf, zoxide, zsh-completions)"
              >
                Install Zsh
              </button>
            )}
            {zshInstalled && !checkingTools && (
              <>
                <button
                  type="button"
                  className="btn small"
                  onClick={onSetupZsh}
                  title="Configure ~/.zshrc to source theme colors on every shell start"
                >
                  Setup Integration
                </button>
                <button
                  type="button"
                  className="btn small"
                  onClick={onInstallTemplates}
                  title="Install theme templates for zsh and starship in ~/.config/omarchy/themed/"
                >
                  Install Templates
                </button>
              </>
            )}
            {checkingTools && <span className="badge">Checking…</span>}
          </div>
        </div>
        <div className="grid two">
          <Toggle
            checked={zsh.ohMyZsh}
            onChange={(ohMyZsh) => patchZsh({ ohMyZsh }, "toggle Oh My Zsh")}
            title="Oh My Zsh"
            description="Enables Oh My Zsh framework with git, sudo, history, and web-search plugins."
          />
          <Toggle
            checked={zsh.autosuggestions}
            onChange={(autosuggestions) => patchZsh({ autosuggestions }, "toggle zsh-autosuggestions")}
            title="Autosuggestions"
            description="Fish-like autosuggestions for zsh."
          />
          <Toggle
            checked={zsh.syntaxHighlighting}
            onChange={(syntaxHighlighting) => patchZsh({ syntaxHighlighting }, "toggle zsh-syntax-highlighting")}
            title="Syntax highlighting"
            description="Fish-like syntax highlighting for zsh."
          />
          <Toggle
            checked={zsh.completions}
            onChange={(completions) => patchZsh({ completions }, "toggle zsh-completions")}
            title="Completions"
            description="Additional completion definitions for zsh."
          />
          <Toggle
            checked={zsh.fzf}
            onChange={(fzf) => patchZsh({ fzf }, "toggle fzf")}
            title="fzf"
            description="Fuzzy finder key bindings and completion (Ctrl-R, Ctrl-T, Alt-C)."
          />
          <Toggle
            checked={zsh.zoxide}
            onChange={(zoxide) => patchZsh({ zoxide }, "toggle zoxide")}
            title="zoxide"
            description="Smarter cd command that learns your habits."
          />
        </div>
        <div className="grid two" style={{ marginTop: 12 }}>
          <div className="field">
            <span className="field-label">History file</span>
            <input
              className="input"
              value={zsh.histfile}
              placeholder="$HOME/.zsh_history"
              spellCheck={false}
              onChange={(event) => patchZsh({ histfile: event.target.value }, "change history file", "zsh-histfile")}
            />
            <span className="tiny">Leave blank for default.</span>
          </div>
          <div className="field">
            <span className="field-label">History size</span>
            <input
              className="input"
              type="number"
              value={zsh.histsize}
              min={1000}
              max={1000000}
              step={1000}
              onChange={(event) => patchZsh({ histsize: Number(event.target.value) }, "change history size", "zsh-histsize")}
            />
          </div>
          <div className="field">
            <span className="field-label">Save history</span>
            <input
              className="input"
              type="number"
              value={zsh.savehist}
              min={1000}
              max={1000000}
              step={1000}
              onChange={(event) => patchZsh({ savehist: Number(event.target.value) }, "change save history", "zsh-savehist")}
            />
          </div>
        </div>
        <div className="field" style={{ marginTop: 12 }}>
          <span className="field-label">Custom aliases</span>
          <Textarea
            value={zsh.customAliases}
            placeholder="# alias ll='ls -la'\n# alias gs='git status'"
            rows={4}
            onChange={(event) => patchZsh({ customAliases: event.target.value }, "change custom aliases", "zsh-aliases")}
          />
          <span className="tiny">One alias per line. These are appended to the generated zsh.toml.</span>
        </div>
      </div>

      <div className="card">
        <div className="card-head">
          <div>
            <div className="card-title">Starship Prompt</div>
            <div className="card-sub">
              Prompt format, character, directory, git branch, and status styling. Uses theme colors. Only shipped when you enable <span className="mono">starship.toml</span>.
            </div>
          </div>
          <div className="card-actions">
            <span className={`badge ${project.files.starship ? "ok" : ""}`}>{project.files.starship ? "shipping" : "not shipped"}</span>
            {!starshipInstalled && !checkingTools && (
              <button
                type="button"
                className="btn small"
                onClick={onInstallStarship}
                title="Install starship prompt"
              >
                Install Starship
              </button>
            )}
            {starshipInstalled && !checkingTools && (
              <>
                <button
                  type="button"
                  className="btn small"
                  onClick={onSetupStarship}
                  title="Symlink theme's starship.toml to ~/.config/starship.toml"
                >
                  Setup Integration
                </button>
                <button
                  type="button"
                  className="btn small"
                  onClick={onInstallTemplates}
                  title="Install theme templates for zsh and starship in ~/.config/omarchy/themed/"
                >
                  Install Templates
                </button>
              </>
            )}
            {checkingTools && <span className="badge">Checking…</span>}
          </div>
        </div>
        <div className="grid two">
          <div className="field">
            <span className="field-label">Format</span>
            <input
              className="input mono"
              value={starship.format}
              spellCheck={false}
              onChange={(event) => patchStarship({ format: event.target.value }, "change starship format", "starship-format")}
            />
            <span className="tiny">Starship format string. Available: $directory, $git_branch, $git_status, $character, $cmd_duration, etc.</span>
          </div>
          <div className="field">
            <span className="field-label">Command timeout (ms)</span>
            <input
              className="input"
              type="number"
              value={starship.commandTimeout}
              min={10}
              max={10000}
              step={10}
              onChange={(event) => patchStarship({ commandTimeout: Number(event.target.value) }, "change command timeout", "starship-timeout")}
            />
          </div>
          <Toggle
            checked={starship.addNewline}
            onChange={(addNewline) => patchStarship({ addNewline }, "toggle add newline")}
            title="Add newline"
            description="Add a blank line before the prompt."
          />
        </div>
        <div className="grid three" style={{ marginTop: 12 }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <div className="card-title" style={{ fontSize: 13, fontWeight: 600 }}>Character</div>
            <div className="field">
              <span className="field-label">Success</span>
              <input
                className="input mono"
                value={starship.character.successSymbol}
                onChange={(event) => patchStarshipChar({ successSymbol: event.target.value }, "change success symbol", "starship-char-success")}
              />
            </div>
            <div className="field">
              <span className="field-label">Error</span>
              <input
                className="input mono"
                value={starship.character.errorSymbol}
                onChange={(event) => patchStarshipChar({ errorSymbol: event.target.value }, "change error symbol", "starship-char-error")}
              />
            </div>
            <div className="field">
              <span className="field-label">Vicmd</span>
              <input
                className="input mono"
                value={starship.character.vicmdSymbol}
                onChange={(event) => patchStarshipChar({ vicmdSymbol: event.target.value }, "change vicmd symbol", "starship-char-vicmd")}
              />
            </div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <div className="card-title" style={{ fontSize: 13, fontWeight: 600 }}>Directory</div>
            <Slider
              label="Truncation length"
              value={starship.directory.truncationLength}
              min={0}
              max={20}
              onChange={(value) => patchStarshipDir({ truncationLength: value }, "change truncation length", "starship-dir-trunc")}
            />
            <div className="field">
              <span className="field-label">Truncation symbol</span>
              <input
                className="input mono"
                value={starship.directory.truncationSymbol}
                onChange={(event) => patchStarshipDir({ truncationSymbol: event.target.value }, "change truncation symbol", "starship-dir-sym")}
              />
            </div>
            <div className="field">
              <span className="field-label">Repo root style</span>
              <input
                className="input mono"
                value={starship.directory.repoRootStyle}
                onChange={(event) => patchStarshipDir({ repoRootStyle: event.target.value }, "change repo root style", "starship-dir-repo-style")}
              />
            </div>
            <div className="field">
              <span className="field-label">Repo root format</span>
              <input
                className="input mono"
                value={starship.directory.repoRootFormat}
                onChange={(event) => patchStarshipDir({ repoRootFormat: event.target.value }, "change repo root format", "starship-dir-repo-fmt")}
              />
            </div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <div className="card-title" style={{ fontSize: 13, fontWeight: 600 }}>Git Branch</div>
            <div className="field">
              <span className="field-label">Format</span>
              <input
                className="input mono"
                value={starship.gitBranch.format}
                onChange={(event) => patchStarshipBranch({ format: event.target.value }, "change git branch format", "starship-branch-fmt")}
              />
            </div>
            <div className="field">
              <span className="field-label">Style</span>
              <input
                className="input mono"
                value={starship.gitBranch.style}
                onChange={(event) => patchStarshipBranch({ style: event.target.value }, "change git branch style", "starship-branch-style")}
              />
            </div>
          </div>
        </div>
        <div className="grid three" style={{ marginTop: 12 }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <div className="card-title" style={{ fontSize: 13, fontWeight: 600 }}>Git Status</div>
            <div className="field">
              <span className="field-label">Format</span>
              <input
                className="input mono"
                value={starship.gitStatus.format}
                onChange={(event) => patchStarshipStatus({ format: event.target.value }, "change git status format", "starship-status-fmt")}
              />
            </div>
            <div className="field">
              <span className="field-label">Style</span>
              <input
                className="input mono"
                value={starship.gitStatus.style}
                onChange={(event) => patchStarshipStatus({ style: event.target.value }, "change git status style", "starship-status-style")}
              />
            </div>
            <div className="field">
              <span className="field-label">Ahead</span>
              <input
                className="input mono"
                value={starship.gitStatus.ahead}
                onChange={(event) => patchStarshipStatus({ ahead: event.target.value }, "change ahead symbol", "starship-status-ahead")}
              />
            </div>
            <div className="field">
              <span className="field-label">Diverged</span>
              <input
                className="input mono"
                value={starship.gitStatus.diverged}
                onChange={(event) => patchStarshipStatus({ diverged: event.target.value }, "change diverged symbol", "starship-status-diverged")}
              />
            </div>
            <div className="field">
              <span className="field-label">Behind</span>
              <input
                className="input mono"
                value={starship.gitStatus.behind}
                onChange={(event) => patchStarshipStatus({ behind: event.target.value }, "change behind symbol", "starship-status-behind")}
              />
            </div>
            <div className="field">
              <span className="field-label">Conflicted</span>
              <input
                className="input mono"
                value={starship.gitStatus.conflicted}
                onChange={(event) => patchStarshipStatus({ conflicted: event.target.value }, "change conflicted symbol", "starship-status-conflicted")}
              />
            </div>
            <div className="field">
              <span className="field-label">Up to date</span>
              <input
                className="input mono"
                value={starship.gitStatus.upToDate}
                onChange={(event) => patchStarshipStatus({ upToDate: event.target.value }, "change up to date symbol", "starship-status-uptodate")}
              />
            </div>
            <div className="field">
              <span className="field-label">Untracked</span>
              <input
                className="input mono"
                value={starship.gitStatus.untracked}
                onChange={(event) => patchStarshipStatus({ untracked: event.target.value }, "change untracked symbol", "starship-status-untracked")}
              />
            </div>
            <div className="field">
              <span className="field-label">Modified</span>
              <input
                className="input mono"
                value={starship.gitStatus.modified}
                onChange={(event) => patchStarshipStatus({ modified: event.target.value }, "change modified symbol", "starship-status-modified")}
              />
            </div>
            <div className="field">
              <span className="field-label">Staged</span>
              <input
                className="input mono"
                value={starship.gitStatus.staged}
                onChange={(event) => patchStarshipStatus({ staged: event.target.value }, "change staged symbol", "starship-status-staged")}
              />
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
