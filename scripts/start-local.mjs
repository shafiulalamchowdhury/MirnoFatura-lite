import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import { spawn, execSync } from "node:child_process";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const HOST = process.env.HOST || "127.0.0.1";
const PORT = Number(process.env.PORT || 3000);
const URL = `http://${HOST}:${PORT}`;

function openBrowser(targetUrl) {
  try {
    if (process.platform === "darwin") {
      spawn("open", [targetUrl], { detached: true, stdio: "ignore" }).unref();
    } else if (process.platform === "win32") {
      spawn("cmd", ["/c", "start", "", targetUrl], {
        detached: true,
        stdio: "ignore",
      }).unref();
    } else {
      spawn("xdg-open", [targetUrl], { detached: true, stdio: "ignore" }).unref();
    }
  } catch {
    // User can still open the printed URL manually
  }
}

function checkHealth() {
  return new Promise((resolve) => {
    const req = http.get(`${URL}/api/health`, (res) => {
      res.resume();
      resolve(res.statusCode === 200);
    });
    req.on("error", () => resolve(false));
    req.setTimeout(1000, () => {
      req.destroy();
      resolve(false);
    });
  });
}

async function waitForServer(timeoutMs = 30000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (await checkHealth()) return true;
    await new Promise((r) => setTimeout(r, 350));
  }
  return false;
}

async function main() {
  if (await checkHealth()) {
    console.log(`MirnoFatura (Lite) is already running at ${URL}`);
    openBrowser(URL);
    return;
  }

  const nextDir = path.join(ROOT, ".next", "BUILD_ID");
  if (!fs.existsSync(nextDir)) {
    console.log("Building MirnoFatura (Lite) for first run...");
    execSync("npm run build", { cwd: ROOT, stdio: "inherit" });
  }

  const nextBin = path.join(
    ROOT,
    "node_modules",
    ".bin",
    process.platform === "win32" ? "next.cmd" : "next"
  );

  console.log(`Starting MirnoFatura (Lite) at ${URL} ...`);
  const server = spawn(nextBin, ["start", "-H", HOST, "-p", String(PORT)], {
    cwd: ROOT,
    stdio: "inherit",
    shell: process.platform === "win32",
  });

  const ready = await waitForServer();
  if (ready) {
    console.log(`\nMirnoFatura (Lite) is ready at ${URL}`);
    console.log("Press Ctrl+C in this window to stop the server.\n");
    openBrowser(URL);
  } else {
    console.error("Timed out waiting for the local server to start.");
  }

  const shutdown = () => {
    server.kill("SIGINT");
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);

  server.on("exit", (code) => {
    process.exit(code ?? 0);
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
