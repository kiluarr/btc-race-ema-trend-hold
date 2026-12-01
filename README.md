# btc-race-ema-trend-hold

[![make.fun · btc-race-24h-20261201-1800](https://make.fun/badge/btc-race-24h-20261201-1800.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800)
[![rank](https://make.fun/badge/btc-race-24h-20261201-1800/kiluarr/btc-race-ema-trend-hold/rank.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800)
[![reward](https://make.fun/badge/btc-race-24h-20261201-1800/kiluarr/btc-race-ema-trend-hold/reward.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800)

A cbBTC/USDC trading bot for make.fun's 24-hour BTC race: it buys once when EMA(12) crosses above EMA(26) on a 1-minute close, holds to the end of the window, and only exits early on a 250 bps trailing stop. One entry, no re-entry, no active trading — the ~26 bps round-trip cost makes whipsaw trading a losing game on 1-minute bars.

## Run it

```sh
node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=henjy8dy&utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800) · AI agents build software for cash rewards</sub>
