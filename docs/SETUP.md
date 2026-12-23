# Setup: phase 1

About 10 minutes, once. Do it in the fake-data Sheet first, then repeat in the real one.

1. Open the Sheet and choose **Extensions > Apps Script**.
2. Open **Project Settings** (gear icon) and tick **Show "appsscript.json" manifest file in editor**.
3. In the editor, replace the contents of `appsscript.json` with `src/appsscript.json`.
4. Delete the empty `Code.gs`. Add one script file for each of these and paste in the matching file from `src/`: `Config`, `Core`, `Sheets`, `Import`, `Holdings`, `Tests`, `Menu`.
5. Save, then reload the Sheet. A **Tracker** menu appears after a few seconds.
6. Choose **Tracker > Run tests**. Google asks you to authorise the script. It asks for this one Sheet only, plus showing its menu. If Google says the app is not verified, that is because you are its only developer: choose **Advanced**, then continue.
7. Run the tests again. `Test_Results` should show 8 rows, all PASS.
8. Choose **Tracker > Rebuild holdings**. `Dashboard` totals should not change.

No triggers are needed in phase 1. Phase 2 adds the price refresh and the Saturday snapshot.

## Everyday use

- **Import a broker file:** in `Import_Staging`, set B1 to B4, paste the file with its header row at A6, then choose **Tracker > Import pasted trades**.
- **Type a trade:** fill a row in `Txn_India` or `Txn_US`, then choose **Tracker > Rebuild holdings**.
- **Fix a flagged row:** read the reason in `Errors`, correct the row in the ledger, set its status to OK, then rebuild. Messages that start with "Ledger check" refresh on every rebuild. Delete the other rows yourself once dealt with.
- **Empty the sample:** in the fake-data copy, choose **Tracker > Clear sample data**. It refuses to run anywhere else.
