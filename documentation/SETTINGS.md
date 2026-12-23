# Settings

Everything you may want to change is in the Sheet. You never need to edit the code.

## Working now

| Where | Setting | What it does | Example |
|---|---|---|---|
| `Settings`, cell B2 | `portfolios` | Your portfolio names, up to 8, with commas between them. The dropdowns and Dashboard follow this cell | `Me, Partner, Mum` |
| `Settings`, cell B3 | `is_sample` | Leave this alone. TRUE allows **Clear sample data**. It turns FALSE after you clear, which protects your own data | `FALSE` |
| **File > Settings** | Time zone | Used for dates and "today" | `(GMT+05:30) India Standard Time` |
| `Import_Staging`, B1 to B4 | Portfolio, market, broker, date order | How to read the file you paste. `AUTO` works out the date order and warns you if it cannot tell | `Me`, `INDIA`, `Zerodha`, `AUTO` |
| `Instruments` | `asset_class` | Which group each stock or fund belongs to | `Gold and SGB` |

**Renaming a portfolio:** change the name in `Settings`, change it in your ledger rows too (**Edit > Find and replace**), then choose **Tracker > Rebuild holdings**. Rows that still use the old name are listed in `Errors`.

## Saved now, used in later versions

You can fill these in today. Nothing reads them yet.

| Setting | Meaning |
|---|---|
| `base_currency` | Show totals in `INR` or `USD` |
| `monthly_target_inr` | How much you plan to invest each month |
| `idle_cash_limit_inr` | Bank cash above this counts as idle |
| `target_pct: ...` | Your target share for each asset class. They should add up to 100 |
| `drift_band_points` | How far a share may move from its target before you are warned |
| `limit_single_stock_pct` | Warn when one stock is a bigger share than this |
| `limit_employer_pct` | Warn when your employer's stock is a bigger share than this |
| `limit_theme_pct` | Warn when one sector or theme is a bigger share than this |
| `rsu_employer` | The instrument id of the company that gives you RSUs, such as `US:ABCD` |

## Fixed for now

- Markets: India and the US. Currencies: INR and USD.
- Tax rules will cover people who are tax resident in India.
- The eight asset classes: Indian stocks, US stocks, RSUs, Mutual funds, Gold and SGB, Debt/liquid/arbitrage, PF and FD, Cash.
