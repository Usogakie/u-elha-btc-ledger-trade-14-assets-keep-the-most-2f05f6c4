# STRATEGY.md — Patient Rally Rider

## Idea
On 15-minute candles there is no reliable causal edge beyond the market's
own drift, and every trade costs 0.3% plus drawdown. So the bot stays
invested and trades only when it must. The practice window's offline optimum
(1.43) needs perfect hindsight; every causal timing rule tested — momentum,
dip-buying, rotation, trend gating — scored below buy-and-hold (0.81–1.03).
B&H ETH scored 1.069.

## Rules
1. **First line: buy ETH 100% and hold.** ETH had the lowest drawdown on
   practice (1.81% vs SOL 3.60%, RAY 4.73%) — and the required filled trade.
2. **Crash guard.** Once per step, if ETH, SOL and RAY are ALL down more than
   3% over the last 96 candles (24h), sell everything to BTC. Re-enter only
   when the strongest asset's 96-candle return is back above +1%, buying
   that asset. At most two guard cycles, so chop cannot bleed fees. On
   practice the guard never fires; in stress tests it saved 0.02–0.15 of
   score in a falling market and cost nothing in a rising one.
3. **No rotation, no final exit.** Rotating on 96-candle signals fired on
   chop noise and cost ~0.05 in testing. The engine closes positions at the
   last close, so selling at the end would only pay a fee.

## Notes
- Exact integer math (BigInt) on the pBTC closes, so the grader's two runs
  agree on every line. No randomness, no network, no clock.
- Step boundaries come from the lines' close timestamps, so a missing candle
  cannot confuse the fill bookkeeping; orders settle when a new step starts,
  matching the engine.
- Thresholds (96 candles, −3%, +1%, two cycles) are round numbers, not
  fitted to the practice window. Purely causal.
