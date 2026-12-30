# Security

Only the latest revision is currently supported.

If a security issue is found, avoid posting exploit payloads or private inputs publicly. Use GitHub private vulnerability reporting if enabled; otherwise open an issue requesting a private reporting channel without sensitive details.

The fundamental-analysis application is offline and does not require accounts or API keys. Treat imported CSV data as untrusted; financial fields are validated, textual content is rendered using textContent, and exported text beginning with spreadsheet formula markers is escaped. Do not upload private financial data to public issues.

The optional Python PDF scanner reads local files using pypdf. Keep Python and pypdf up to date, scan only trusted PDFs and avoid opening untrusted CSV attachments in a spreadsheet with formulas enabled. Review exports protect formula-like source strings. The tool never approves candidates automatically.

No guarantee of security or suitability for production is made.

The optional market bridge binds to loopback only, validates Host and same-origin requests, serves allowlisted files, has no CORS, rejects upstream redirects, and uses a read-only private token from the process environment or hidden prompt. Never paste a token into the dashboard, chat, GitHub, issue reports, or source code. Do not expose the local server to a network or redistribute quotes. Revoke any leaked token through the provider.

The research API adds fixed allowlisted provider routes and validates ISIN, statement basis, history interval and exchange. Provider data is private and not redistributed; the public demo only includes user-supplied or fictional data. Announcement links and notes are stored in session and exported on request.

The optional workspace JSON contains only manually entered watchlist and portfolio information. It is session-only; exporting writes a private user-controlled file. Never upload this file to public issues. Market-data snapshots are not included. Imports are schema validated, limited in size and rendered as text.
