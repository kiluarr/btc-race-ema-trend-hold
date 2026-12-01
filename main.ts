// EMA trend-hold bot for btc-race-24h-20261201-1800.
//
// Strategy, in one line: buy the confirmed uptrend once, then hold it with a
// trailing stop as crash insurance; never trade actively.
//
// Why this shape: on 1-minute bars the round trip costs ~26 bps (4 bps fee +
// 2 bps modelled slippage + ~7 bps of own price impact each way), while
// 1-minute noise is only ~7 bps of standard deviation. Every design that
// trades in and out gets whipsawed to death by that noise. The designs that
// survive are the ones that enter once on a confirmed trend and then sit
// still. So this bot does exactly one entry, holds to the end of the window,
// and only leaves early if the market falls hard against it.
//
// Entry: EMA(12) crosses above EMA(26) on a bar's close -> buy with 100% of
// cash at the next bar's open. Both EMAs are seeded from the first close and
// updated with the standard 2/(n+1) factor per bar, in float64. A cross is
// the previous gap at or below zero and the new gap above zero.
//
// Exit: while holding, track the highest close seen. If a close prints more
// than 250 bps below that peak, sell everything at the next bar's open.
// There is no re-entry after a stop-out: one bad entry plus one stop-out
// bounds the loss, while re-entering on a choppy window bleeds a little on
// every whipsaw.
//
// Fallback (guardrail insurance, never fired on the dev window): if no entry
// has happened by batch 1200 and the trailing 60-bar return is non-negative,
// buy once. An entry with zero trades ranks below every entry that made a
// trade, whatever its PnL, so this guarantees the bot at least trades.
//
// Every order names max_slippage_bps 150: wide enough that a normal fill is
// never refused, tight enough to refuse a fill into a liquidity gap.
//
// Determinism: the only state is EMAs, closes and flags derived from the
// bars themselves. No clock, no randomness, no environment, no files. Two
// runs on the same data produce byte-identical replies.

import { runBars } from './vendor/makefun-bars.ts';
import type { BarsState, Batch, OrderInput } from './vendor/makefun-bars.ts';

const SYMBOL = 'CBBTC';
const FAST_PERIOD = 12;
const SLOW_PERIOD = 26;
const TRAILING_STOP_BPS = 250n;
const FALLBACK_SEQ = 1200;
const FALLBACK_LOOKBACK = 60;
const MAX_SLIPPAGE_BPS = 150;

// EMA state, seeded from the first close we see.
let emaFast: number | null = null;
let emaSlow: number | null = null;
let prevGap = 0;
// Recent closes, newest last, capped at FALLBACK_LOOKBACK + 1 entries.
const closes: number[] = [];
// Highest close seen while holding (0n until the first holding batch).
let peakClose = 0n;
// The bot enters at most once per run, stop-out or not.
let entered = false;

function onBatch(state: BarsState, batch: Batch): OrderInput[] {
  const bar = batch.bars.find((b) => b.symbol === SYMBOL);
  if (bar === undefined || state.warmingUp) return [];

  const close = BigInt(bar.c);
  const closeNum = Number(close);

  if (emaFast === null || emaSlow === null) {
    emaFast = closeNum;
    emaSlow = closeNum;
    prevGap = 0;
  } else {
    const kFast = 2 / (FAST_PERIOD + 1);
    const kSlow = 2 / (SLOW_PERIOD + 1);
    emaFast = closeNum * kFast + emaFast * (1 - kFast);
    emaSlow = closeNum * kSlow + emaSlow * (1 - kSlow);
  }
  const gap = (emaFast as number) - (emaSlow as number);

  closes.push(closeNum);
  if (closes.length > FALLBACK_LOOKBACK + 1) closes.shift();

  const held = state.positions.get(SYMBOL)?.qty ?? 0n;

  if (held > 0n) {
    // Holding: maintain the running peak and stop out 250 bps under it.
    // Cross-multiplied in integers so no rounding can move the trigger.
    if (close > peakClose) peakClose = close;
    const fellBelowStop = close * 10000n < peakClose * (10000n - TRAILING_STOP_BPS);
    prevGap = gap;
    if (fellBelowStop) {
      return [{ side: 'sell', symbol: SYMBOL, qty: held, max_slippage_bps: MAX_SLIPPAGE_BPS }];
    }
    return [];
  }

  // Flat: the one entry, either on the EMA cross-up or on the fallback.
  let enter = false;
  if (!entered) {
    if (prevGap <= 0 && gap > 0) {
      enter = true;
    } else if (state.seq >= FALLBACK_SEQ && closes.length > FALLBACK_LOOKBACK) {
      const then = closes[closes.length - 1 - FALLBACK_LOOKBACK];
      const now = closes[closes.length - 1];
      if (now >= then) enter = true;
    }
  }
  prevGap = gap;
  if (enter && state.cash > 0n) {
    entered = true;
    peakClose = 0n;
    return [{ side: 'buy', symbol: SYMBOL, notional_quote_units: state.cash, max_slippage_bps: MAX_SLIPPAGE_BPS }];
  }
  return [];
}

await runBars({ onBatch });
