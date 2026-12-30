# Security

Only the latest revision is currently supported.

If a security issue is found, avoid posting exploit payloads or private inputs publicly. Use GitHub private vulnerability reporting if enabled; otherwise open an issue requesting a private reporting channel without sensitive details.

The current application is offline and does not require accounts or API keys. Treat imported CSV data as untrusted; financial fields are validated, textual content is rendered using textContent, and exported text beginning with spreadsheet formula markers is escaped. Do not upload private financial data to public issues.

The optional Python PDF scanner reads local files using pypdf. Keep Python and pypdf up to date, scan only trusted PDFs and avoid opening untrusted CSV attachments in a spreadsheet with formulas enabled. Review exports protect formula-like source strings. The tool never approves candidates automatically.

No guarantee of security or suitability for production is made.
