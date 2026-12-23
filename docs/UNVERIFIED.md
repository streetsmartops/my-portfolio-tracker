# Unverified and provisional items

| Item | State | Where to check |
|---|---|---|
| Every rate and holding period in `Tax_Rules` | UNVERIFIED | incometax.gov.in and the Finance Act in force; phase 5 |
| `tax_rate` column in `FX` (the rate tax rules require) | Empty | Rule 115 of the Income-tax Rules and its replacement; SBI TT buying rate |
| `market_rate` in `FX` | ECB reference rates, not a bank rate | frankfurter.dev, ecb.europa.eu |
| Mutual fund ISINs in `Instruments` | Empty | AMFI `NAVAll.txt`; phase 2 |
| Sector and theme in `Instruments` | Editable judgement, not an official classification | NSE industry classification |
| `Calendar` | Empty until phase 2 | nseindia.com and nyse.com holiday lists |
| Scripts running inside Google Sheets | Tested in Node only | Run steps 6 to 8 of the setup guide |
