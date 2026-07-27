# Methodology and limitations

## Research question

Are listed defense contractors still attractive long-term holdings, or is the geopolitical conflict premium already reflected in equity prices?

DRPI answers with a cross-sectional **pricing-heat diagnostic**, not a valuation target or trading instruction. A high score means more observed evidence of expectations embedded in price; it does not mean a company is low quality. A low score means less modeled pricing heat; it does not guarantee future outperformance.

> For research and educational purposes only. Not investment advice.

## Universe and benchmark

The fixed seeded contractor universe is LMT, RTX, NOC, GD, BA.L, and RHM.DE. Supported benchmarks are SPY, ITA, and XAR. Every benchmark-relative calculation uses the actively selected benchmark; SPY is never silently substituted.

## Price normalization

Daily adjusted closes are converted to a date-by-ticker matrix. Non-positive values become missing. Duplicate ticker/date rows retain the latest normalized record. Values are forward-filled only after a symbol’s first observation; backfill is prohibited.

Each selected-window index series starts at exactly 100 at its own first valid observation:

$$I_{t}=100\frac{P_t}{P_0}$$

Daily arithmetic return is:

$$r_t=\frac{P_t}{P_{t-1}}-1$$

## Fixed regimes

- Normal-cycle baseline: 1 January 2017 through 31 December 2019
- COVID interval: 1 January 2020 through 31 December 2021; visible on request but always excluded from baseline calculations
- Conflict-premium regime: 24 February 2022 onward

For $N$ daily returns and 252 sessions per year:

$$R_{total}=\prod_{t=1}^{N}(1+r_t)-1$$

$$R_{ann}=(1+R_{total})^{252/N}-1$$

$$\sigma_{ann}=\operatorname{sd}(r_t)\sqrt{252}$$

The Sharpe proxy is $R_{ann}/\sigma_{ann}$ with a zero risk-free rate. Maximum drawdown is the minimum of cumulative wealth divided by its running maximum minus one.

Return regime shift is post-2022 annualized return minus baseline annualized return. Post-2022 excess return is contractor annualized return minus selected-benchmark annualized return. These are arithmetic differences between annualized estimates, not a factor-model alpha.

## Event study

Event dates are sourced calendar dates. Each maps to the first available aligned contractor/benchmark return session on or after that date. For a configurable symmetric window $w$:

$$AR_{i,t}=r_{i,t}-r_{b,t}$$

$$CAR_{i,[a,b]}=\sum_{t=a}^{b}AR_{i,t}$$

The terminal CAR is emitted only when all $2w+1$ aligned trading sessions exist. Partial windows remain visible but have no terminal value. Mean event sensitivity is the mean absolute complete terminal CAR. The method intentionally uses direct arithmetic benchmark subtraction—not CAPM or a fitted market model.

## Price derivatives

Diagnostics operate on log adjusted price $p_t=\log(P_t)$:

- velocity: $v_t=p_t-p_{t-1}$
- acceleration: $a_t=v_t-v_{t-1}$
- jerk: $j_t=a_t-a_{t-1}$

Velocity and acceleration are rolling means annualized by 252, then smoothed over a second configurable window. Volatility is the rolling standard deviation of velocity times $\sqrt{252}$. The acceleration z-score uses the latest raw acceleration divided by full-series acceleration standard deviation. Labels use the signs of smoothed velocity and acceleration.

These are descriptive diagnostics, not standalone signals.

## Historical valuation proxies

Annual statements are preferred. When unavailable, four complete quarterly periods are annualized: flows are summed, stock variables use the latest quarter, and diluted average shares are averaged. The closing price on or before fiscal year-end is selected within a 14-calendar-day tolerance.

$$MarketCap^{proxy}=Price\times Shares$$

$$EV^{proxy}=MarketCap^{proxy}+Debt-Cash$$

$$P/E=MarketCap^{proxy}/NetIncome$$

$$P/S=MarketCap^{proxy}/Revenue$$

$$EV/EBITDA=EV^{proxy}/EBITDA$$

Diluted shares are preferred; ordinary shares are an explicit fallback. London quotes reported in pence are divided by 100 for GBP statement arithmetic. No cross-currency conversion is attempted. Non-positive denominators remain unavailable.

## Fundamental support

Backlog-to-revenue is calculated only within the same company, fiscal period, native currency, and unit scale:

$$BacklogSupportInput=Backlog/Revenue$$

Operating margin and revenue growth use provider data when available and reviewed manual filing fields as documented fallbacks. Manual and provider observations remain separately sourced.

## Priced-In Score

Inputs are converted to average-rank percentiles from 0 to 100 across the documented contractor peer universe. One available observation receives 50 because a one-row cross-section has no ranking information. Missing components also receive a neutral 50 **for arithmetic only** and reduce coverage.

| Component | Weight | Input |
|---|---:|---|
| Return heat $R$ | +0.22 | Post-2022 annualized excess return |
| Regime-shift heat $G$ | +0.14 | Post-2022 minus 2017–2019 annualized return |
| Valuation richness $V$ | +0.20 | Mean available percentile of historical premium/fallback forward P/E and EV/EBITDA |
| Event sensitivity $E$ | +0.14 | Mean absolute complete terminal CAR |
| Derivative heat $D$ | +0.12 | 55% velocity percentile + 45% absolute-acceleration percentile |
| Backlog support $B$ | −0.10 | Backlog/revenue percentile |
| Quality support $Q$ | −0.08 | Mean available operating-margin and revenue-growth percentile |

$$Score=\operatorname{clip}(10+0.22R+0.14G+0.20V+0.14E+0.12D-0.10B-0.08Q,0,100)$$

Coverage is available components divided by seven. Bands:

- Below 42: Selective Buy Watchlist
- 42 to below 68: Hold / Fairly Priced
- 68 and above: Avoid Chasing

Aggregate bands apply the same thresholds to the median score and use different portfolio-level wording. These labels are model taxonomies, not recommendations.

## Scenario sensitivity

The base input is each company’s post-2022 annualized return. Default annual adjustments are −4 percentage points for de-escalation, 0 for base, and +4 for escalation. A manual adjustment is limited to ±10 percentage points and horizon to 1–10 years.

$$Outcome=100(1+\max(-0.95,R_{base}+Adjustment))^{Years}$$

Optional Monte Carlo results use deterministic ticker-specific seeds, independent lognormal daily returns, post-2022 annualized volatility, and 2,000 simulations by default. Reported percentiles are sensitivity ranges, not probabilistic forecasts.

## Data-quality grade

Overall quality weights price coverage 45%, profile completeness 30%, statement coverage 15%, and reviewed fundamental availability 10%. ETFs do not require statements or contractor backlog. Grades are A ≥ 90%, B ≥ 75%, C ≥ 55%, D ≥ 35%, else F. Missing-session count is an estimate based on 252 annual sessions—not an exchange calendar assertion.

## Missingness and reproducibility

- JSON uses `null`; UI uses “Unavailable.”
- Unsupported terminal CAR, valuation denominator, currency conversion, or source field is never replaced by zero.
- Every analytical response contains source statuses and calculation metadata.
- Memo prose is assembled from deterministic templates and current results.
- CSV exports prefix formula-leading cells to prevent spreadsheet execution.

## Material limitations

1. Yahoo Finance/yfinance is a free convenience provider without guaranteed completeness, corrections, or institutional point-in-time fidelity.
2. The contractor sample is small and selected; percentile scores are peer-relative and unstable to universe changes.
3. Two event windows cannot identify causality and may overlap unrelated company or macro news.
4. SPY, ITA, and XAR answer different benchmark questions; sector ETFs can mechanically absorb defense-specific effects.
5. Historical valuation is a statement/price proxy, not a vendor-consensus multiple history.
6. Backlog definitions differ materially across issuers; Rheinmetall and BAE disclosures are not equivalent to US funded backlog.
7. Native-currency preservation avoids false precision but prevents raw cross-company aggregation.
8. Returns omit taxes, fees, liquidity, withholding, and investor-specific constraints.
9. The structural-break date is a research convention, not proof that one event caused all subsequent repricing.
10. Past returns and scenario compounding do not predict future performance.
