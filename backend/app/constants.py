from __future__ import annotations

from datetime import date

APP_NAME = "Defense Risk Premium Intelligence"
APP_SHORT_NAME = "DRPI"
APP_VERSION = "0.1.0"
SCHEMA_VERSION = "1.0"
FORMULA_VERSION = "priced-in-v1.0"
TRADING_DAYS = 252

BASELINE_START = date(2017, 1, 1)
BASELINE_END = date(2019, 12, 31)
COVID_START = date(2020, 1, 1)
COVID_END = date(2021, 12, 31)
STRUCTURAL_BREAK = date(2022, 2, 24)

CORE_CONTRACTORS: dict[str, str] = {
    "LMT": "Lockheed Martin",
    "RTX": "RTX / Raytheon",
    "NOC": "Northrop Grumman",
    "GD": "General Dynamics",
    "BA.L": "BAE Systems",
    "RHM.DE": "Rheinmetall",
}

BENCHMARKS: dict[str, str] = {
    "SPY": "SPDR S&P 500 ETF Trust",
    "ITA": "iShares U.S. Aerospace & Defense ETF",
    "XAR": "SPDR S&P Aerospace & Defense ETF",
}

DISCLAIMER = "For research and educational purposes only. Not investment advice."
