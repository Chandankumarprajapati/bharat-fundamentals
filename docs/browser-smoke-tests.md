# Browser smoke-test checklist

Use only fictional inputs. Record browser/version, date, deployment revision, viewport, observed result and errors. Do not claim a case passed without running it.

| Case | Steps | Expected |
| --- | --- | --- |
| Sample | Open dashboard; click Load sample | Fictional status, four periods, metrics and scenarios shown |
| Signed chart | Import examples/fictional-loss-with-sources.csv | Loss below zero; zero marker and missing dash; source fields retained |
| Corporate actions | Import examples/fictional-corporate-actions.csv | FY24 raw +100%, adjusted 0%; FY25 adjusted +20%; financing and cash-flow screening flags |
| Invalid data | Import CSV with duplicate year or negative shares | Visible error and prior dataset retained |
| DCF | Enter WACC equal to terminal growth; calculate | Valuation unavailable; sensitivity cleared |
| Scenario isolation | Make one scenario terminal growth >= WACC | Only that scenario reports error; other values remain |
| Governance validation | Select concern without source/note; export | Source/note error; no download |
| Governance export | Enter fictional source and note, export | CSV with company, period, topic, status, source and note |
| Analysis export | Export analysis | CSV with values, sources, screening signals and raw/adjusted shares |
| Reset | Load sample after governance entry | New data shown and governance cleared |
| Print | Open print preview | Data, source and scenario tables fit or can be printed landscape |
| Responsive | Use narrow viewport (360–400 px) | Inputs stack; tables scroll horizontally; no page-level clipping |

| Local offline launch | Start with --offline --open-browser | Dashboard opens; no token prompt or provider requests; market controls unavailable |
| Private quotes | With own authorized token, query verified NSE/BSE ISIN | Provider snapshot, exchange, last trade and retrieval times shown or explicit error |
| Research | Retrieve each supported dataset privately | Statement basis/units, ownership period, corporate actions, ratios, historical date range displayed |
| Disclosure log | Enter fictional title and official exchange link; export | Session-only log and source CSV; invalid domains rejected |
| Screener | Enter two verified ISINs with chosen thresholds | Distinct results, missing data explicit |
| DCF comparison | Attempt comparison with fictional sample | Blocked; real data and explicit identity confirmation required |

| Technical CSV | Import 20+ distinct daily close rows, toggle averages | SMA20 available at 20 closes; longer averages unavailable until sufficient history |
| Portfolio offline | Add two fictional holdings, one with manual price | Total cost covers both; marked value and P/L cover only priced holding |
| Workspace restore | Export JSON, clear, then import | Manual holdings and watchlist restored without saved provider quotes |
| Financial trends | Load fictional sample and import missing-data example | Profitability and financing charts render gaps for missing inputs |

Desktop and mobile browser runs remain to be documented separately. Private provider tests require your own valid token; never publish actual data in test evidence. Report defects in GitHub issues with fictional reproductions.
