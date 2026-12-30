# Quick start

## Public, offline research

Open [the demo](https://chandankumarprajapati.github.io/bharat-fundamentals/) or download the repository and open index.html. Use the fictional sample, import your own CSV, and model FCFF. No Python, account or token needed.

## Private market and fundamental data

Download the repository ZIP from the GitHub repository, extract it, and install Python 3.10+ from https://www.python.org/downloads/ if needed. Do not run code directly inside a ZIP.

- **Windows:** Double-click Start-Bharat.cmd. When prompted, enter your own eligible Upstox Analytics Token privately in the terminal. Press Enter without a token to use offline mode. The launcher opens the local browser. Close the terminal or press Ctrl+C to stop the server.
- **macOS/Linux/Windows terminal:** From the extracted repository root, run `python -m tools.market_server --open-browser` (use python3 where necessary).
- **Explicit offline mode:** `python -m tools.market_server --offline --open-browser`. This ignores even an existing token in the environment.
- **Port already in use:** Close the previous server or run `python -m tools.market_server --port 8771 --open-browser`.
- If automatic browser opening fails, copy the loopback address printed in the terminal to a browser. Do not use a public IP or expose the server.

Token setup: [official Upstox instructions](https://upstox.com/developer/api-documentation/analytics-token/). The application does not persist the secret, and the local dashboard has no trading endpoints. Provider market data is private, and may not be redistributed.

## First research workflow

1. Enter the company's ISIN (verify it on the official exchange listing) and select NSE or BSE.
2. Fetch quotes, check the last trade and retrieval times, then retrieve annual financial statements and shareholding.
3. Export the partial financial review CSV. Check original audited filings and complete any missing fields; do not assume FCFF or share count.
4. Import the reviewed CSV, set DCF assumptions and confirm that the DCF and market ISIN identify the same company before comparing value with LTP.
5. Record official announcements and governance findings with original filing links. Export before closing the tab.

## Troubleshooting

| Symptom | What to check |
|---|---|
| Python not found | Install a supported Python version; reopen terminal. |
| Token rejected | Generate or renew the token in your own account; do not share it in issues. |
| 429 / rate limit | Turn off polling and wait before retrying. |
| No prices | Verify listing and exchange; days without trading may have old last-trade data. |
| No statements | Verify account access and ISIN; manually use original annual reports. |
| Chart unavailable | Check historical exchange, listing and network. |
| Public demo has no live controls | Expected: live features run exclusively through the private local bridge. |

See [company research](company-research.md) and [market data](live-market-data.md) for details. Automated provider tests use mocks; a valid token and actual network access are required for a live test.
