# Bharat Fundamentals

A lightweight, offline, open-source financial research dashboard for Indian listed non-financial companies. Import annual financial statements, compare fundamentals and explore a transparent FCFF discounted cash flow model. No API key, account, subscription or server is required for fundamental analysis. Optional local market quotes require a personal Upstox Analytics Token.

**[Try the live demo](https://chandankumarprajapati.github.io/bharat-fundamentals/)** — no installation required. All calculations and CSV processing happen locally in your browser.

## Quick start

**Windows private dashboard:** download and extract the repository, then double-click `Start-Bharat.cmd` with Python 3.10+ installed. For local setup, other operating systems and troubleshooting, see the [quick-start guide](docs/quick-start.md).

1. Download or clone this repository.
2. Open `index.html` in a modern browser.
3. Explore the explicitly fictional sample or download the CSV template.
4. Populate it using audited annual reports and upload it through **Import CSV**.
5. Adjust DCF assumptions, export the financial analysis as CSV, or print the dashboard to PDF.

The dashboard processes inputs locally in your browser and does not store or transmit them. It has no third-party runtime dependencies. The optional local PDF evidence scanner uses Python and pypdf.

## Optional NSE/BSE market quotes

The free public demo continues to work without a broker account. To obtain market snapshots privately on your computer, follow the [live market data setup](docs/live-market-data.md). Each eligible user supplies their own free read-only Upstox Analytics Token. The local dashboard supports comparing NSE and BSE quotes by ISIN, with a five-second polling option and explicit trade timestamps; no public redistribution or token sharing.

## Company research tools

Optional private financial statements, shareholding, corporate actions, ratios, historical daily closing prices, user-selected stock screening and DCF price comparison. See [company research guide](docs/company-research.md). The official disclosure log works offline with manual entries.

## Technical indicators and private portfolio

Daily closing price analysis (SMA 20/50/100/200, EMA 20/50, RSI14, MACD), watchlists, manually maintained holdings, partial-coverage valuation and financial trend charts. Import daily price CSV offline or use authorized private market snapshots. See [technical and portfolio guide](docs/technical-portfolio.md).

## Input schema

Use annual consolidated financials consistently (or standalone throughout), for comparable fiscal years. Monetary figures are INR crore; shares are crore shares. Leave missing figures blank; never use zero for an unknown figure. Capex is a positive cash outflow. Use actual outstanding share count at year-end, adjusted for corporate actions where appropriate. The EPS proxy is not statutory basic EPS (which uses weighted-average shares).

| Column | Meaning |
| --- | --- |
| year | Fiscal year ending (integer, e.g. 2026) |
| revenue, ebit, net_profit | P&L values; use profit attributable to owners if using equity attributable to owners |
| cfo, capex | Operating cash flow and cash capital expenditure |
| assets, equity, debt, cash | Total assets, equity, interest-bearing debt and cash/cash equivalents |
| current_assets, current_liabilities | Balance sheet current categories |
| shares | Period-end outstanding equity shares, crore |
| fcff | User-calculated free cash flow to firm, crore |
| share_adjustment_factor | Optional cumulative multiplier from prior-year reported shares to current-year share units, for split/bonus/consolidation only. Enter 1 only when no such action is confirmed. |
| share_adjustment_factor_source | Required specific source to calculate adjusted share change. |
| source | Annual report, URL and page references (plain text) |
| revenue_source, ebit_source, net_profit_source, etc. | Optional reference for each reported numeric input (append `_source` to its field name) |


All columns except year may be omitted. See [fictional sample CSV](examples/fictional-company.csv) and [loss/missing values with metric references](examples/fictional-loss-with-sources.csv).

## Annual report PDF → reviewed financial CSV

The optional **local evidence scanner** locates candidate metric lines in text-based PDF reports and preserves their physical one-based PDF page numbers, extracted line numbers and original text. It does **not** automatically select a fiscal-year column, infer units, calculate FCFF or confirm that a figure is correct. Review is mandatory.

1. Install Python 3.10+ and the optional dependency from the repository root:

   ```sh
   python -m pip install -r requirements-pdf.txt
   ```

2. Scan a PDF you are authorized to use (optionally limit to relevant statement pages):

   ```sh
   python -m tools.report_review scan annual-report.pdf candidates.csv --first-page 1 --last-page 20
   ```

   Omit the page flags to scan the entire report.

3. Open `candidates.csv` in your preferred CSV editor. For each confirmed figure, verify the actual PDF and specify **approved=yes, year, basis, value, unit, review_note**. Leave unconfirmed lines unapproved. Do not mix companies, standalone/consolidated statements, or inconsistent fiscal-year columns. Copy only reviewed rows across different PDFs into one review CSV if you need multiple periods. Use plain decimals (no commas, currency symbols or parentheses). Negative profit is allowed; capex must be a positive outflow.
4. Convert the reviewed file:

   ```sh
   python -m tools.report_review build candidates.csv financials.csv
   ```

5. Import `financials.csv` into the dashboard. Each value has an attached page/line, basis, original reviewed value/unit, evidence and review note.

Supported units: monetary `INR_CR`, `INR_LAKH`, `INR_MILLION`, `INR_THOUSAND`, `INR`; shares `SHARES_CR`, `SHARES_LAKH`, `SHARES_MILLION`, `SHARES`. Output uses INR crore and crore shares. Duplicate approved metric/year pairs, missing evidence, mixed accounting bases, and invalid unit/value combinations are rejected. An existing output file is never overwritten.

A fictional demonstration review file is in [examples/fictional-reviewed-candidates.csv](examples/fictional-reviewed-candidates.csv). The scanner works only on locally selectable text, not scanned images; PDF table extraction can jumble columns and the line number is an extraction-order index, not a printed report line. If a candidate is unreliable, leave it unapproved and verify the report manually. Formula-like untrusted text is escaped for safe CSV review.

## Methodology

- YoY revenue growth = (current - previous) / previous. Missing or non-positive base: unavailable. Gaps in fiscal years are not treated as one-year changes.
- EBIT and net profit margin = numerator / revenue.
- ROE and ROA use average current and previous year-end equity/assets respectively.
- Debt/equity and current ratio use period-end balances.
- Cash conversion = operating cash flow / net profit when net profit is positive.
- CFO less capex = operating cash flow minus cash capital expenditure; not necessarily FCFF.
- EPS proxy = net profit / period-end shares, not historical split-adjusted EPS. Raw share-count change = current shares / prior reported shares − 1. Adjusted share count change = current shares / (prior shares × verified corporate-action multiplier) − 1. Use the product of within-year split/bonus/consolidation ratios; e.g. two-for-one split factor 2, 1:1 bonus factor 2, reverse 1-for-2 factor 0.5. Exclude new share issues, buybacks, stock options and mergers from the adjustment factor. Adjustment only runs for consecutive years with a specifically sourced factor. It is a net share-count change, not a measure of individual shareholder dilution. See [fictional corporate action CSV](examples/fictional-corporate-actions.csv).
- Forensic screening: accrual proxy = (profit − CFO) / average assets, flag above 10%; 3-year aggregate CFO / positive aggregate net profit flags below 0.8×, using only complete consecutive years. EBIT margin change flags a decline greater than 5 percentage points; two consecutive negative CFO less capex and rising debt with declining cash are separate signals. Thresholds are illustrative heuristics, not fraud evidence or recommendations.
- Governance review: choose a manual status for each topic. All reviewed/applicable statuses require a source and a note; a not-reviewed row can remain empty. Export a separate CSV. The dashboard does not verify the references or assign automated management scores.
- FCFF is a separate user input, commonly calculated as EBIT × (1 − effective tax rate) + D&A − capex − change in operating net working capital. Verify non-recurring items.
- DCF projects FCFF using constant forecast growth, discounts at WACC, applies a Gordon terminal value, and converts enterprise to equity value by subtracting debt and adding cash. Divide by shares for INR per share. Additional claims/assets (minority interests, non-operating investments, preferreds, leases) may need custom adjustments. The terminal growth rate must be below WACC.
- The sensitivity table varies discount rate and terminal growth around the chosen assumptions. Bear, base and bull scenario comparisons share the FCFF, share count, capital structure and horizon from the DCF form, while allowing independent growth, WACC and terminal growth. Scenario CSV export includes assumptions as decimal rates, outputs and errors. No recommendation or price target is generated.
- The revenue/profit chart uses a common signed scale and a visible zero baseline. Missing input is shown separately from zero.

## Development

For the dashboard, no package installation is needed. With Node.js 20+ installed:

```sh
node --test tests/engine.test.js
```

The calculation engine is in `engine.js`; browser UI in `app.js`, `index.html` and `style.css`. For local PDF tooling tests, install the optional requirements and run:

```sh
python -m unittest discover -s tests -p 'test_*.py'
```

GitHub Actions runs both engine and PDF scanner tests on pushes and pull requests.

## Limitations and roadmap

This is an early-stage research aid, not a production investment service. The public demo has no live market feed. The optional local bridge requests Upstox NSE/BSE equity snapshots, not a tick-by-tick stream; actual access requires a personal token. The local scanner is an evidence-candidate finder, not a reliable automatic financial-statement parser or OCR service. It does not assess management automatically, adjust for all corporate actions, or support financial institutions appropriately. The report is printable through the browser; CSV export is spreadsheet-compatible, not a native XLSX file. The sample is synthetic and does not represent a listed company.

Planned improvements: enhanced statement table recognition, more corporate-action types and expanded browser smoke tests. The share adjustment multiplier requires manual verification; governance judgments are recorded by the user, not generated by the tool. Source references are supplied manually and are not verified by the application.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) and [SECURITY.md](SECURITY.md). Contributions and reproducible bug reports are welcome. Licensed under MIT.

**Disclaimer:** Educational research tool only. Verify financial inputs and model assumptions independently; outputs are not investment advice.

For manual browser validation, see [browser smoke-test checklist](docs/browser-smoke-tests.md).
