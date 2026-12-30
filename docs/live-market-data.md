# Optional private NSE / BSE market data

Bharat Fundamentals is free and open source. The public GitHub Pages demo is offline for financial research; it does not distribute live exchange data. No universally free anonymous real-time API for both exchanges has been verified.

## Setup (Windows, macOS, Linux)

See the [quick-start guide](quick-start.md) for the Windows double-click launcher, optional browser opening and explicit offline mode.

1. Download or clone the repository and install Python 3.10+. No third-party Python packages are needed for market quotes.
2. If eligible, sign into your own Upstox account and use Developer Apps → Analytics to generate a read-only Analytics Token. Upstox documents that this token is free, valid for one year and supports Market Quote APIs without a static IP. See [official instructions](https://upstox.com/developer/api-documentation/analytics-token/). Account availability and provider terms apply.
3. From the repository directory, run:

   ```sh
   python -m tools.market_server
   ```

4. Paste the token into the hidden **local terminal prompt**, not into a website or this repository. Alternatively set the UPSTOX_ANALYTICS_TOKEN environment variable privately before starting. Press Enter without a token for offline use.
5. Open http://127.0.0.1:8770/ in your browser. Enter a company's 12-character Indian ISIN, choose both exchanges or one, then Refresh quotes. Use the official exchange listing to verify the ISIN.
6. Optional: enable auto-refresh for snapshots every five seconds. Disable it, hide the tab or stop the server with Ctrl+C to stop polling.

## Interpretation

Quotes come from the [Upstox Full Market Quotes V3 API](https://upstox.com/developer/api-documentation/get-full-market-quote-v3/). Each request returns a snapshot, not every trade or a guaranteed latency. Both exchanges are queried by the same ISIN; if only one is listed, select that exchange. Exchange prices, OHLC, volume, previous close and last trade date/time are independent. Percentage change is calculated from LTP and the previous close (missing if either unavailable). A recent trade is at most 60 seconds old at retrieval; an older trade does not necessarily mean delayed data. The provider response timestamp is not the last trade timestamp. No market-open status is inferred. The local machine clock must be accurate. After hours, holidays or inactivity, the last traded price may be old. Data is never substituted with fictional values. The quote panel does not alter a financial model.

## Privacy and limitations

Use only a personal Analytics Token and comply with provider and exchange terms. Do not host this local bridge publicly or redistribute the data. The bridge is read-only, binds to 127.0.0.1, does not persist credentials or quotes, does not permit cross-origin API access, and imposes a minimum three-second gap between requests. Polling stops on an API error or when the tab is hidden. No trading endpoint is implemented. Genuine market access requires an eligible account, network access and valid token. Automated tests use mocked data; live access and exact feed latency are not verified without user credentials.
