# Home Ledger — Offline Household Expense Tracker

A private, mobile-friendly **Progressive Web App** that runs on Android from a home-screen icon. You can also open it in a browser. **No login, no Supabase, no cloud sync, no remote libraries, no ads or analytics.**

## Features

- **Weekly / monthly / half-yearly / yearly / all-time dashboards**, selectable on both Dashboard and Insights. Navigate to previous and next periods or choose a reporting date.
- **Overall running balance:** all entered money received minus all recorded expenditures (not your verified bank balance). Also shows the selected period's receipts, spending and net movement.
- **Compare spending with the previous period**; category chart, top category and category ranking; period-based bar chart (daily for week, weekly for month, monthly for longer periods).
- **Fast entry** with today's date filled automatically, Receipt / Income vs Expenditure, categories and amount.
- Detailed entries: editable date, merchant/person, UPI/Cash/Card/Bank, notes, receipt/bill **image or PDF attachment** (up to 8 MB).
- Default categories include Household, DMart, Junk Food, Non Veg, Beers, Groceries, Fuel, Medical, Shopping and more. Add your own expense or income categories.
- **Monthly category budgets** and an on-save warning when a category reaches its limit.
- Search, edit, delete, income/expense filters and month filters for transactions.
- **Full backup to JSON, including attached bill images**, restore JSON, or export CSV for spreadsheets. Import merges entries by ID, keeping newer local entries.
- Installable and cached for offline operation after first successful online visit.

## Install on Android via GitHub Pages

1. Download the ZIP and **extract** it. Do not upload the ZIP as the website.
2. On github.com create a new public repository, such as `home-ledger`, then upload all extracted files (`index.html`, `app.js`, `styles.css`, `manifest.webmanifest`, `sw.js`, icons, and `README.md`) to the repository **root**. No database setup or API credentials are required.
3. In the repository, go to **Settings → Pages → Build and deployment → Deploy from a branch**; choose `main` and `/(root)` and save.
4. Visit `https://YOUR-USERNAME.github.io/home-ledger/` in **Android Chrome**. Open browser menu (⋮) → **Install app** / **Add to Home screen**.
5. Open the Home Ledger icon and enter your first transaction. Choose **Settings → Full backup (JSON)** periodically and save that file outside the app (for example in an encrypted local folder you control).
6. For upgrades, upload the replacement files to the **same repository**. Refresh the app after the GitHub Pages update is deployed. The service worker changes version so the new app shell replaces the old one. User entries remain in on-device IndexedDB unless site storage has been cleared.

## Important: data persistence and safety

Everything (including attached photos/PDFs) is stored **only on the installing phone, in that app/browser origin's IndexedDB**. **No second device or second browser will automatically share transactions.** Clearing site data, uninstalling, phone loss/reset, or a browser cleanup may delete the ledger. Back up frequently, and verify a restore using a spare test device/browser if possible. JSON backups include receipts and private financial details; protect backup files.

The app does not connect to bank accounts, automatically import UPI transactions, or pull transaction SMS. The balance is *received minus spent recorded in the app*; add an **Opening Balance** receipt once if you want to represent cash on hand at the start. Credit card purchases count when entered; avoid counting the later credit card settlement again unless you intentionally want double-counting.

A GitHub Pages website is hosted online, but **entries and attached bills are not uploaded to GitHub**. The website code is public; your ledger is private to the device so long as the device and browser profile are secured.

## Daily habit

Record spending in the moment using the quick form; attach bills worth keeping; check the **Week** view on Sundays and **Month** view at month-end; review top 3 expense categories and set only a few high-priority category budgets. Export a JSON backup after major purchases or at least once a week.

**This is an installable PWA, not a native Android APK.** An APK requires Android build and signing tools and is not needed for normal home-screen installation.

Home Ledger - deployment update
