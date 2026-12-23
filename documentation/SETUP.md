# How to set up

You need a Google account and a computer. Allow about 10 minutes.

- **Someone gave you a ready-made Sheet:** follow Part A.
- **You are preparing the Sheet yourself:** do Part B first, once.

## Part A: set up your own copy

1. **Make your copy.** Open the fake-data Sheet you were given and choose **File > Make a copy**. The copy is yours and sits in your own Google Drive.
2. **Set your time zone.** In your copy, choose **File > Settings**. Pick your time zone and save. Leave the locale as it is, so dates stay day first.
3. **Allow the script.** Reload the page and wait a few seconds for the **Tracker** menu. Choose **Tracker > Run tests**. Google asks for your permission the first time. Allow it, then choose **Run tests** again. You should see "All 8 phase 1 tests passed".
   - The script asks for this one Sheet only, plus showing its menu.
   - If Google says the app is not verified, check that you trust the person who gave you the Sheet. Then choose **Advanced** and continue.
   - A work or school account may block this. Use a personal account instead.
4. **Look around, then clear the fake data.** Choose **Tracker > Clear sample data**.
5. **Type your portfolio names.** Open the `Settings` tab. In cell **B2**, type your names with commas between them, such as `Me, Partner`.
6. **List what you own.** In the `Instruments` tab, add one row for each stock or fund. [How to fill it in](#filling-in-instruments).
7. **Bring in your trades.** Use the steps below.

## Import a broker file

1. Download your trade history from your broker as a CSV and open it in a spreadsheet.
2. Open the `Import_Staging` tab. Choose the portfolio in **B1** and the market in **B2**. Type the broker's name in **B3**. Leave **B4** as `AUTO`.
3. Copy the whole file, including its heading row, and paste it at cell **A6**.
4. Choose **Tracker > Import pasted trades**.
5. Open `Dashboard` to see the result, and `Errors` to see anything that needs a look.

The file needs a date, symbol, quantity and price column. Extra columns are fine.

## Type a trade by hand

Fill in one row of `Txn_India` or `Txn_US`, then choose **Tracker > Rebuild holdings**. Fill in these columns: `id`, `portfolio`, `trade_date`, `symbol`, `instrument_id`, `trade_type`, `quantity`, `price`, `currency`, `fx_on_date`.

- For a sale, use a minus sign in `quantity`.
- For rupee trades, `fx_on_date` is 1. For US trades, it is the USD/INR rate that day.

## Filling in Instruments

| Column | What to type | Example |
|---|---|---|
| `instrument_id` | `IN:` + symbol for India, `US:` + symbol for the US, `MF:` + code for funds whose code contains `_` | `IN:TCS` |
| `symbol` | The symbol in your broker file | `TCS` |
| `name` | Any name you like | `Tata Consultancy` |
| `asset_class` | Pick from the dropdown | `Indian stocks` |
| `currency` | `INR` or `USD` | `INR` |

The other columns can stay empty for now.

## If something goes wrong

| What you see | What to do |
|---|---|
| No **Tracker** menu | Reload and wait 10 seconds. If it is still missing, the scripts are not in this copy: do Part B |
| "Pick a portfolio in B1" | The name in `Import_Staging` B1 is not in `Settings` B2 |
| "not in Instruments" in `Errors` | Add that stock to `Instruments`, then choose **Tracker > Rebuild holdings** |
| "sold more than the ledger holds" | An earlier buy is missing. Add it, then rebuild |
| "no USD/INR rate" | Type the rate in `fx_on_date` for that row, then rebuild |
| Wrong day and month | Set `Import_Staging` B4 to `DMY` or `MDY`, delete the wrong rows from the ledger, and import again |

## Part B: put the scripts into a Sheet (once, by the person who shares it)

1. Open the fake-data Sheet and choose **Extensions > Apps Script**.
2. Open **Project Settings** (the gear) and tick **Show "appsscript.json" manifest file in editor**.
3. Back in the editor, replace everything in `appsscript.json` with the text of [src/appsscript.json](../src/appsscript.json).
4. Delete `Code.gs`. Then add a script file for each of these and paste in the matching file from [src](../src): `Config`, `Core`, `Sheets`, `Import`, `Holdings`, `Tests`, `Menu`.
5. Save, then reload the Sheet. The **Tracker** menu appears.

Copies made after this include the scripts. No triggers are needed yet.
