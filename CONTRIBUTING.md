# Contributing

Issues and pull requests are welcome.

## Never post real order data

Exports contain membership numbers, email addresses, partial card numbers and purchase history. Do not include them in issues, pull requests, screenshots or test fixtures. Use invented values, as in `tests/fixtures/sample-orders.json`.

`.gitignore` ignores everything in the repository root by default. If you add a new top-level file, allow it there explicitly.

## Reporting a problem

Include your browser version, the step that failed, and the `[costcoDL]` messages from the Console with any personal details removed.

## Development

There are no dependencies beyond Node.js and Python 3. Before opening a pull request, run:

```bash
node --check costco-orders-downloader.js
python3 -m unittest discover -s tests -v
```

The browser script can only be tested end to end on a signed-in Costco.ca page, so please say whether you did that. Keep the CSV columns in `costco-orders-downloader.js` and `make-csv.py` identical.
