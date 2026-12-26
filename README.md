# Costco.ca Orders Downloader

[![CI](https://github.com/paxaq/costco-orders-downloader/actions/workflows/ci.yml/badge.svg)](https://github.com/paxaq/costco-orders-downloader/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

Save your Costco.ca purchase history to your computer as JSON and CSV: warehouse receipts (including gas station receipts and returns) and online orders.

It is a single script that you paste into the Chrome DevTools Console. There is nothing to install.

> This is an unofficial project, not affiliated with or endorsed by Costco. Use it only with your own account, and check that your use complies with Costco's terms.

## What you get

| File | Contents |
|---|---|
| `costco-orders.json` | All raw data; the most complete export |
| `costco-receipts.csv` | One row per warehouse receipt: date, warehouse, taxes, total, payment method |
| `costco-receipt-items.csv` | One row per receipt item: description, quantity, amount, unit price as reported by Costco |
| `costco-online-orders.csv` | One row per online order item: order number, date, order total, status, shipping |

The CSV files open directly in Excel or Numbers. Amounts on return receipts are negative.

Limitations:

- Costco.ca only offers roughly the last 3 years of history.
- Costco does not provide per-item prices for online orders, only order totals.
- Only Costco.ca in English is supported. Other Costco sites are untested.

## Usage

1. Sign in to [costco.ca](https://www.costco.ca) in Chrome and go to **Account → Orders & Purchases**. If the page is in French, switch it to English.
2. Click the **Warehouse** tab. If **Verify Membership** appears, complete it until you can see your receipts.
3. **Do not reload the page after verifying**, or you may have to verify again.
4. Open the Console: `Cmd + Option + J` on macOS, `Ctrl + Shift + J` on Windows/Linux.
5. Copy the entire contents of [`costco-orders-downloader.js`](costco-orders-downloader.js), paste it into the Console and press Enter. If Chrome blocks pasting, type `allow pasting`, press Enter, and paste again.
6. Wait without touching the tab. The script switches periods, turns pages and opens each receipt, printing progress as it goes. It takes about 2–3 seconds per receipt, or about 10 minutes for 200.
7. The browser downloads the four files. If Chrome asks whether to allow multiple downloads, choose **Allow**.

Pasting code into the Console gives it access to your signed-in session. Read any script before you run it, including this one.

### Stop and resume

- **Stop:** run `costcoDL.stop = true` in the Console.
- **Resume:** paste the script again without reloading the page. Receipts already read are skipped.
- Reloading the page clears all progress.

### Regenerate the CSV files

If you only have `costco-orders.json` (for example, because Chrome blocked the other downloads), run this with Python 3. It writes the CSV files to the current folder, replacing any with the same names:

```bash
python3 make-csv.py costco-orders.json
```

## Troubleshooting

**"Complete Verify Membership on the Warehouse tab first"**
Your membership is not verified, or the verification expired. Repeat step 2 and run the script again.

**"failed to read the receipt list" or "failed to read receipt details"**
Usually the verification expired or Costco had a temporary error. If the page shows Verify Membership, verify again. If it shows "Something went wrong", wait a few minutes. Then run the script again.

**"missing details for N receipt(s)"**
Run the script again without reloading the page to fetch the missing ones.

**No online orders, but you have placed some**
Costco does not return online orders until your membership is verified.

**"Tab not found", or nothing happens**
Check that the page is in English. Costco may also have changed the page, in which case please open an issue.

## How it works and privacy

- The script makes no requests of its own. It clicks the page's own controls and records the order data the page receives.
- Your data is saved only to your computer and is not sent anywhere else.
- The script does not read or store your password or sign-in credentials.
- **The exported files contain personal information**, including your membership number, email address, partial payment card numbers and purchase history. Do not share them or attach them to issues.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE)
