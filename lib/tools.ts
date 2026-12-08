import { ThemeMakerError } from "./omarchy";
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";

const ZSH_PLUGINS = [
  "zsh-autosuggestions",
  "zsh-syntax-highlighting",
  "zsh-completions",
  "fzf",
  "zoxide",
];

const STARSHIP_PKG = "starship";

function runCommand(command: string, args: string[], timeoutMs = 300_000): Promise<{ code: number; stdout: string; stderr: string }> {
  return new Promise((resolvePromise) => {
    const child = spawn(command, args, {
      env: { ...process.env, PATH: process.env.PATH },
      stdio: ["ignore", "pipe", "pipe"],
    });
    let stdout = "";
    let stderr = "";
    const timer = setTimeout(() => child.kill("SIGTERM"), timeoutMs);
    child.stdout.on("data", (chunk) => {
      stdout += String(chunk);
      if (stdout.length > 200_000) stdout = stdout.slice(-200_000);
    });
    child.stderr.on("data", (chunk) => {
      stderr += String(chunk);
      if (stderr.length > 200_000) stderr = stderr.slice(-200_000);
    });
    child.on("error", (error) => {
      clearTimeout(timer);
      resolvePromise({ code: -1, stdout, stderr: `${stderr}\n${error.message}` });
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      resolvePromise({ code: code ?? -1, stdout, stderr });
    });
  });
}

export async function checkTools(): Promise<{ zsh: boolean; starship: boolean }> {
  const [zsh, starship] = await Promise.all([
    hasCommand("zsh"),
    hasCommand("starship"),
  ]);
  return { zsh, starship };
}

function hasCommand(cmd: string): Promise<boolean> {
  return new Promise((resolve) => {
    const child = spawn("command", ["-v", cmd], { stdio: ["ignore", "ignore", "ignore"] });
    child.on("close", (code) => resolve(code === 0));
    child.on("error", () => resolve(false));
  });
}

export async function installTool(tool: "zsh" | "starship"): Promise<{ ok: boolean; error?: string }> {
  if (tool === "zsh") {
    return installZsh();
  }
  if (tool === "starship") {
    return installStarship();
  }
  throw new ThemeMakerError(`Unknown tool: ${tool}`);
}

async function installZsh(): Promise<{ ok: boolean; error?: string }> {
  // Check if already installed
  const zshInstalled = await hasCommand("zsh");
  if (zshInstalled) {
    return { ok: true };
  }

  // Install zsh and plugins via pacman
  const pkgs = ["zsh", ...ZSH_PLUGINS];
  const result = await runCommand("sudo", ["pacman", "-S", "--needed", "--noconfirm", ...pkgs]);
  
  if (result.code !== 0) {
    return { ok: false, error: `Failed to install zsh: ${result.stderr}` };
  }

  // Set zsh as default shell
  const chshResult = await runCommand("chsh", ["-s", "/bin/zsh"]);
  if (chshResult.code !== 0) {
    return { ok: false, error: `Failed to set zsh as default shell: ${chshResult.stderr}` };
  }

  return { ok: true };
}

async function installStarship(): Promise<{ ok: boolean; error?: string }> {
  const starshipInstalled = await hasCommand("starship");
  if (starshipInstalled) {
    return { ok: true };
  }

  // Install starship via pacman
  const result = await runCommand("sudo", ["pacman", "-S", "--needed", "--noconfirm", STARSHIP_PKG]);
  
  if (result.code !== 0) {
    return { ok: false, error: `Failed to install starship: ${result.stderr}` };
  }

  return { ok: true };
}

export async function setupIntegration(tool: "zsh" | "starship"): Promise<{ ok: boolean; error?: string }> {
  if (tool === "zsh") {
    return setupZshIntegration();
  }
  if (tool === "starship") {
    return setupStarshipIntegration();
  }
  throw new ThemeMakerError(`Unknown tool: ${tool}`);
}

async function setupZshIntegration(): Promise<{ ok: boolean; error?: string }> {
  const home = process.env.HOME || "";
  const zshrcPath = join(home, ".zshrc");
  const themeZshPath = join(home, ".local/state/omarchy/current/theme/zsh.zshrc");
  
  // Create the snippet that sources theme colors
  const snippet = `# Omarchy theme colors for zsh (auto-generated, do not edit manually)
# This section is managed by omarchy-theme-maker. Changes will be overwritten on theme change.

# Source theme colors if available
THEME_ZSH_COLORS="${themeZshPath}"
if [[ -f "$THEME_ZSH_COLORS" ]]; then
  source "$THEME_ZSH_COLORS"
fi
`;

  try {
    let zshrc = "";
    if (existsSync(zshrcPath)) {
      const fs = await import("node:fs/promises");
      zshrc = await fs.readFile(zshrcPath, "utf-8");
    }

    // Remove any existing omarchy theme section
    const lines = zshrc.split("\n");
    const filtered = lines.filter((line) => !line.includes("Omarchy theme colors for zsh") && 
                                            !line.includes("THEME_ZSH_COLORS") && 
                                            !line.includes("omarchy-theme-maker"));
    
    // Add the new snippet at the end
    const newZshrc = filtered.join("\n").trimEnd() + "\n\n" + snippet + "\n";
    
    const fs = await import("node:fs/promises");
    await fs.writeFile(zshrcPath, newZshrc);
    
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Failed to update .zshrc" };
  }
}

async function setupStarshipIntegration(): Promise<{ ok: boolean; error?: string }> {
  const home = process.env.HOME || "";
  const starshipConfigPath = join(home, ".config/starship.toml");
  const themeStarshipPath = join(home, ".local/state/omarchy/current/theme/starship.toml");
  
  try {
    const fs = await import("node:fs/promises");
    
    // Backup existing config if it exists and isn't already a symlink
    if (existsSync(starshipConfigPath)) {
      const stats = await fs.lstat(starshipConfigPath);
      if (!stats.isSymbolicLink()) {
        const backupPath = `${starshipConfigPath}.omarchy-backup.${Date.now()}`;
        await fs.copyFile(starshipConfigPath, backupPath);
      }
    }
    
    // Ensure config directory exists
    await fs.mkdir(join(home, ".config"), { recursive: true });
    
    // Symlink the theme's starship config
    await fs.symlink(themeStarshipPath, starshipConfigPath);
    
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Failed to setup starship integration" };
  }
}

export async function installTemplates(): Promise<{ ok: boolean; error?: string }> {
  const home = process.env.HOME || "";
  const themedDir = join(home, ".config/omarchy/themed");
  
  try {
    const fs = await import("node:fs/promises");
    await fs.mkdir(themedDir, { recursive: true });
    
    // Import templates
    const { ZSH_TEMPLATE } = await import("./zsh-template");
    const { getStarshipTemplate } = await import("./starship-template");
    
    await fs.writeFile(join(themedDir, "zsh.zshrc.tpl"), ZSH_TEMPLATE);
    await fs.writeFile(join(themedDir, "starship.toml.tpl"), getStarshipTemplate());
    
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Failed to install templates" };
  }
}