# Technical indicators, watchlists and portfolio

The tools are session-only and work with manually entered data. The private local server can optionally fetch daily exchange history and batch equity snapshots using your own eligible Upstox Analytics Token. Do not redistribute provider data or upload personal workspace files to public issues.

## Daily indicators

Retrieve Daily price history in Company research or import a simple CSV with columns date,close, dates formatted YYYY-MM-DD and positive INR closing prices. One close per trading day; no duplicate dates, missing days are not fabricated. The app sorts oldest to newest. Maximum 5,000 records and 500 KB. Chart periods count observations, not calendar days.

- SMA 20/50/100/200: trailing arithmetic mean, first value after N closes.
- EMA 20/50: initial SMA over N closes, subsequent smoothing factor 2/(N+1).
- RSI 14: average up/down changes from first 14 changes, subsequently Wilder smoothing. Flat series RSI 50; gains without losses RSI 100; losses without gains RSI 0. This is a calculation convention, not a signal.
- MACD: EMA12 minus EMA26, signal EMA9 of available MACD values, histogram difference. Insufficient history is unavailable, not zero.
- Historical prices retain provider/input adjustment basis. Stock splits or incorrect/missing candles may distort indicators. No trade instructions, forecasts or automated signals.

## Tracking

Add NSE/BSE equity ISINs, with up to ten distinct exchange/ISIN combinations across watchlist and holdings. Adding the same instrument replaces its entry; remove it explicitly to delete. The user enters total whole shares and average purchase cost, not transaction histories. Optional manual price supports offline marking. An explicitly requested quote snapshot replaces manual prices for marking during that session; missing quotes stay missing. Use Manual Prices to switch back.

Cost = quantity × average cost. Marked value = quantity × available price. Unrealized P/L = marked value − cost; return % = P/L / cost × 100 when cost is positive. Total cost covers all holdings; marked value, P/L and allocation cover priced holdings only, with coverage displayed. Old trade timestamps are shown; no price freshness or completeness is assumed. Fees, tax, dividends, realized gains and corporate actions are excluded. Do not duplicate one economic holding across exchange identifiers unless the position really is distinct.

The JSON workspace file contains only manually entered holdings and watch entries, not market-provider snapshots, credentials or research results. Export/import it privately to save progress. No browser persistent storage or broker account access. Import replaces the workspace after schema validation; invalid imports leave existing entries untouched. No order endpoints.

Financial trend charts use the same imported financial series and existing ratio calculations; missing observations produce gaps. Consult the financial history table for precise figures.

## Testing

Automated tests verify indicator warm-up/math, invalid prices, position validation, partial pricing and duplicate identity. Actual provider market access requires credentials and is not established by mock tests.
