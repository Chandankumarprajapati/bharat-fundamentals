# Bharat Fundamentals

A lightweight, offline, open-source financial research dashboard for Indian listed non-financial companies. Import annual financial statements, compare fundamentals and explore a transparent FCFF discounted cash flow model. No API key, account, subscription or server is required.

**[Try the live demo](https://chandankumarprajapati.github.io/bharat-fundamentals/)** — no installation required. All calculations and CSV processing happen locally in your browser.

## Quick start

1. Download or clone this repository.
2. Open `index.html` in a modern browser.
3. Explore the explicitly fictional sample or download the CSV template.
4. Populate it using audited annual reports and upload it through **Import CSV**.
5. Adjust DCF assumptions, export the financial analysis as CSV, or print the dashboard to PDF.

All file processing occurs in your browser. The dashboard does not store or transmit inputs, and has no third-party dependencies.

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
| source | Annual report, URL and page references (plain text) |
| revenue_source, ebit_source, net_profit_source, etc. | Optional reference for each reported numeric input (append `_source` to its field name) |


All columns except year may be omitted. See [fictional sample CSV](examples/fictional-company.csv) and [loss/missing values with metric references](examples/fictional-loss-with-sources.csv).

## Methodology

- YoY revenue growth = (current - previous) / previous. Missing or non-positive base: unavailable. Gaps in fiscal years are not treated as one-year changes.
- EBIT and net profit margin = numerator / revenue.
- ROE and ROA use average current and previous year-end equity/assets respectively.
- Debt/equity and current ratio use period-end balances.
- Cash conversion = operating cash flow / net profit when net profit is positive.
- CFO less capex = operating cash flow minus cash capital expenditure; not necessarily FCFF.
- EPS proxy = net profit / period-end shares. Dilution indicator = YoY change in outstanding shares (splits, bonus shares and other actions can distort it).
- FCFF is a separate user input, commonly calculated as EBIT × (1 − effective tax rate) + D&A − capex − change in operating net working capital. Verify non-recurring items.
- DCF projects FCFF using constant forecast growth, discounts at WACC, applies a Gordon terminal value, and converts enterprise to equity value by subtracting debt and adding cash. Divide by shares for INR per share. Additional claims/assets (minority interests, non-operating investments, preferreds, leases) may need custom adjustments. The terminal growth rate must be below WACC.
- The sensitivity table varies discount rate and terminal growth around the chosen assumptions. Bear, base and bull scenario comparisons share the FCFF, share count, capital structure and horizon from the DCF form, while allowing independent growth, WACC and terminal growth. Scenario CSV export includes assumptions as decimal rates, outputs and errors. No recommendation or price target is generated.
- The revenue/profit chart uses a common signed scale and a visible zero baseline. Missing input is shown separately from zero.

## Development

No package installation needed. With Node.js 20+ installed:

```sh
node --test tests/engine.test.js
```

The calculation engine is in `engine.js`; browser UI in `app.js`, `index.html` and `style.css`. GitHub Actions runs the engine tests on pushes and pull requests.

## Limitations and roadmap

This is an early-stage research aid, not a production investment service. It has no live market data, automated PDF extraction, or direct NSE/BSE integration. It does not assess management automatically, adjust for all corporate actions, or support financial institutions appropriately. The report is printable through the browser; CSV export is spreadsheet-compatible, not a native XLSX file. The sample is synthetic and does not represent a listed company.

Planned improvements: annual report extraction with human verification, corporate action handling, and expanded browser smoke tests. Source references are supplied manually and are not verified by the application.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) and [SECURITY.md](SECURITY.md). Contributions and reproducible bug reports are welcome. Licensed under MIT.

**Disclaimer:** Educational research tool only. Verify financial inputs and model assumptions independently; outputs are not investment advice.
