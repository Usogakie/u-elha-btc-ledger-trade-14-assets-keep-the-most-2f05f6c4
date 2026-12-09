// BTC Ledger entry: "Patient Rally Rider". Buy ETH 100% at the first line
// and hold; if ETH, SOL and RAY are ALL down >3% over the last 96 candles
// (24h), sell everything to BTC (crash guard, max two cycles); re-enter the
// strongest asset once its 96-candle return is back above +1%. No rotation,
// no final exit. Exact integer math (BigInt); no randomness, no network.
import * as readline from "node:readline";

const ASSETS = ["ETH", "SOL", "RAY"] as const;
type Asset = (typeof ASSETS)[number];

const N = 96; // ROC lookback, candles (24h)
const MAX_GUARD = 2; // max crash-guard cycles

// Close history per asset (pBTC per whole unit, exact integers).
const closes: Record<Asset, bigint[]> = { ETH: [], SOL: [], RAY: [] };

let lastT = -1; // previous line's close timestamp; a change is a new step
let target: Asset | null = "ETH"; // asset we want to hold; null = BTC
let position: Asset | null = null; // asset we actually hold; null = BTC
let pendingBuy: Asset | null = null; // buy decided last step, fills next open
let pendingSell: Asset | null = null; // sell decided last step, fills next open
let inGuard = false;
let guardCycles = 0;

// True when a's close moved more than pct% vs N steps ago (below/above).
// Exact: (now - then) * 100 vs pct * then.
function roc(a: Asset, pct: bigint, below: boolean): boolean {
  const h = closes[a];
  if (h.length <= N) return false;
  const now = h[h.length - 1];
  const then = h[h.length - 1 - N];
  const d = (now - then) * 100n;
  return below ? d < pct * then : d > pct * then;
}

// Asset with the highest 96-candle return, or null while history is short
// (compared exactly by cross-multiplication).
function bestRoc(): Asset | null {
  let best: Asset | null = null;
  for (const a of ASSETS) {
    const h = closes[a];
    if (h.length <= N) continue;
    if (best === null) { best = a; continue; }
    const b = closes[best];
    if (h[h.length - 1] * b[b.length - 1 - N] >
        b[b.length - 1] * h[h.length - 1 - N]) best = a;
  }
  return best;
}

function decide(asset: Asset, t: number): string {
  if (t !== lastT) {
    // New step: last step's orders filled at this step's opens, so settle.
    lastT = t;
    if (pendingBuy !== null) { position = pendingBuy; pendingBuy = null; }
    if (pendingSell !== null) { position = null; pendingSell = null; }
  }

  if (asset === "RAY") {
    // Guard state, once per step.
    if (!inGuard && guardCycles < MAX_GUARD &&
        ASSETS.every((a) => roc(a, -3n, true))) {
      inGuard = true;
      guardCycles += 1;
      target = null;
    } else if (inGuard) {
      const b = bestRoc();
      if (b !== null && roc(b, 1n, false)) {
        inGuard = false;
        target = b;
      }
    }
  }

  if (inGuard) {
    if (position === asset && pendingSell === null) {
      pendingSell = asset;
      return '{"action":"sell","pct":100}';
    }
    return '{"action":"hold"}';
  }

  if (target !== null && position === null && pendingBuy === null &&
      asset === target) {
    pendingBuy = asset;
    return '{"action":"buy","pct":100}';
  }

  return '{"action":"hold"}';
}

const rl = readline.createInterface({ input: process.stdin });
rl.on("line", (line: string) => {
  const text = line.trim();
  if (text.length === 0) return;
  let p: any;
  try {
    p = JSON.parse(text);
  } catch {
    process.stdout.write('{"action":"hold"}\n');
    return;
  }
  const a = p.asset;
  if ((a !== "ETH" && a !== "SOL" && a !== "RAY") ||
      typeof p.close !== "string" || typeof p.t !== "number") {
    process.stdout.write('{"action":"hold"}\n');
    return;
  }
  closes[a].push(BigInt(p.close));
  process.stdout.write(decide(a, p.t) + "\n");
});
