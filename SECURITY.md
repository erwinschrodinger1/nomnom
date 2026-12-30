# Security

nomnom stores health information on people's phones, so security bugs matter even though there's no server.

## Reporting a vulnerability

Please **don't open a public issue**. Report it privately through [GitHub's private vulnerability reporting](https://github.com/erwinschrodinger1/nomnom/security/advisories/new), with steps to reproduce and the impact you see. You'll get an answer within a week.

## What's in scope

- Anything that could expose a person's logged meals, reactions or dishes off the device.
- A crafted `foods.json`, backup file or Open Food Facts response that crashes the app, corrupts history, or runs code.
- Exports that could harm the person opening them (for example, spreadsheet formula injection in the CSV).
- The website (`website/`).

## Design notes

- History lives only in the app's local SQLite database. The app makes two kinds of network request: downloading `foods.json` from the website, and looking up scanned barcodes on Open Food Facts.
- Downloaded databases and imported backups are validated before use; anything malformed is rejected or skipped.
- CSV exports neutralise cells that start with `=`, `+`, `-` or `@`.
