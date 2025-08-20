# Item Importer (Foundry VTT v13)

Paste raw JSON for an Item, parse it, and create it as a world item or on the selected actor.

## Install

1. Copy this module folder to your Foundry `Data/modules/item-importer-5e` directory.
2. Enable the module in a v13 world.

The `module.json` is configured for v13 (`compatibility.minimum/verified/maximum`).

## Usage

- Open from: Settings → Open Item Importer; or use the button in the Item Directory header.
- Paste raw item JSON into the textarea.
- Click "Create World Item" to add to the World Items directory.
- Click "Create on Selected Actor" to add to the currently selected token's actor (or your assigned character if available).

Notes:
- The importer accepts either full Item data or minimal fields. Missing fields default to `name: "Unnamed Item"`, `type: "loot"`.
- v13 uses ES Modules and `ApplicationV2` with actions; this module follows that pattern.

## Development

- Main entry: `scripts/main.js` (ESM). Styles in `styles/main.css`. Template at `templates/item-importer.hbs`.
- UI built with `ApplicationV2` + `HandlebarsApplicationMixin`. Buttons use `data-action` handlers.

