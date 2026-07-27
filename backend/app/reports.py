from __future__ import annotations

import csv
import io
import json
from collections.abc import Iterable
from typing import Any

from .constants import DISCLAIMER

DANGEROUS_SPREADSHEET_PREFIXES = ("=", "+", "-", "@", "\t", "\r")


def safe_spreadsheet_value(value: Any) -> Any:
    if isinstance(value, str) and value.startswith(DANGEROUS_SPREADSHEET_PREFIXES):
        return f"'{value}"
    return value


def rows_to_csv(rows: Iterable[dict[str, Any]]) -> str:
    normalized = list(rows)
    if not normalized:
        return ""
    fieldnames = list(dict.fromkeys(key for row in normalized for key in row))
    buffer = io.StringIO(newline="")
    writer = csv.DictWriter(buffer, fieldnames=fieldnames, extrasaction="ignore")
    writer.writeheader()
    for row in normalized:
        writer.writerow(
            {
                key: safe_spreadsheet_value(
                    json.dumps(value, sort_keys=True, default=str)
                    if isinstance(value, (dict, list))
                    else value
                )
                for key, value in row.items()
            }
        )
    return buffer.getvalue()


def custom_report_markdown(report: dict[str, Any]) -> str:
    ticker = report["ticker"]
    generated = report["metadata"]["generated_at"]
    positives = report.get("positives") or ["No defensible positive factor available."]
    risks = report.get("risks") or ["No defensible risk factor available."]
    caveats = report.get("caveats") or []
    lines = [
        f"# {ticker} — DRPI Custom Research",
        "",
        f"**Research output:** {report['recommendation']}",
        f"**Benchmark:** {report['benchmark']}",
        f"**Coverage:** {report.get('coverage', 0):.0%}",
        f"**Generated:** {generated}",
        "",
        "## Evidence",
        "",
        f"- Priced-In Score: {_format(report.get('score'))}",
        f"- Post-2022 annualized return: {_percent(report.get('post_2022_return'))}",
        f"- Post-2022 excess return: {_percent(report.get('post_2022_excess_return'))}",
        f"- Event sensitivity (mean absolute terminal CAR): {_percent(report.get('event_sensitivity'))}",
        f"- Backlog / revenue: {_format(report.get('backlog_to_revenue'))}",
        f"- Momentum state: {report.get('momentum_state') or 'Unavailable'}",
        "",
        "## Positives",
        "",
        *[f"- {item}" for item in positives],
        "",
        "## Risks",
        "",
        *[f"- {item}" for item in risks],
        "",
        "## Caveats",
        "",
        *[f"- {item}" for item in caveats],
        "- Derivative diagnostics are discrete log-price diagnostics, not standalone trading signals.",
        "- Historical valuation values are statement-derived proxies, not institutional point-in-time values.",
        "",
        f"> {DISCLAIMER}",
    ]
    return "\n".join(lines)


def investment_memo_markdown(payload: dict[str, Any]) -> str:
    score = payload["score"]
    scenario = payload["scenario"]
    filters = payload["filters"]
    rows = score.get("rows", [])
    lines = [
        "# Defense Risk Premium Intelligence — Investment Memo",
        "",
        f"**Aggregate research verdict:** {score.get('aggregate_verdict', 'Insufficient Data')}",
        f"**Median Priced-In Score:** {_format(score.get('median_score'))}",
        f"**Benchmark:** {filters['benchmark']}",
        f"**Analysis window:** {filters['start_date']} to {filters['end_date']}",
        f"**Generated:** {payload['generated_at']}",
        "",
        "## Thesis",
        "",
        payload["narrative"],
        "",
        "## Explainable scorecard",
        "",
        "| Ticker | Score | Research action | Coverage | Post-2022 excess | Backlog / revenue |",
        "|---|---:|---|---:|---:|---:|",
    ]
    for row in rows:
        lines.append(
            f"| {row['ticker']} | {row['score']:.1f} | {row['action']} | {row['coverage']:.0%} | "
            f"{_percent(row.get('post_2022_excess_return'))} | {_format(row.get('backlog_to_revenue'))} |"
        )
    lines.extend(
        [
            "",
            "## Scenario sensitivity",
            "",
            f"Selected scenario: **{scenario['selected_scenario']}**, horizon: **{scenario['years']} years**. "
            "Scenario outputs are sensitivity analysis rather than forecasts.",
            "",
            "## Methodology and limitations",
            "",
            "- The normal-cycle baseline is 2017-01-01 through 2019-12-31; 2020-2021 is excluded.",
            "- The conflict-premium regime begins 2022-02-24.",
            "- Abnormal event returns subtract the selected benchmark on aligned trading sessions.",
            "- Missing score inputs receive a neutral percentile of 50 and reduce visible coverage.",
            "- Free-provider data can be delayed, revised, incomplete, or unavailable.",
            "- Derivatives are diagnostics of log prices, not standalone trading signals.",
            "",
            "## Sources",
            "",
            "See the attached analysis bundle and in-product source drawer for direct filing and official-report links.",
            "",
            f"> {DISCLAIMER}",
        ]
    )
    return "\n".join(lines)


def _format(value: Any) -> str:
    return "Unavailable" if value is None else f"{float(value):.2f}"


def _percent(value: Any) -> str:
    return "Unavailable" if value is None else f"{float(value):.1%}"
