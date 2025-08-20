# Foundry VTT v13: Developer Migration & Development Guide

This guide provides a comprehensive overview of the essential changes, new features, and updated best practices for developing modules and game systems in Foundry Virtual Tabletop version 13. It is intended for developers migrating from v12 or starting a new project from scratch.

**The Two Pillars of Version 13:**
1.  **ApplicationV2 & UI Overhaul:** A complete rewrite of the user interface framework. This is the most significant change and affects all UI elements.
2.  **Token Drag Measurement:** A new, powerful system for handling token movement and distance calculation, replacing the old drag-and-drop behavior.

---

## Part 1: Prerequisites & Initial Setup

Before writing any code, ensure your environment and module manifest are v13-ready.

### 1.1. Environment Requirements
- **Node.js 20+:** Version 13 requires a Node.js version of 20 or higher. You can check your version with `node -v`.
- **Full Reinstallation:** You cannot update from v12 using the in-app updater. You must perform a full, clean installation of Foundry VTT v13.
- **Backup Your Data:** Always create a full backup of your `User Data` folder before launching a world in v13 for the first time, as it performs a non-reversible data migration.

### 1.2. The `module.json` Manifest

Your `module.json` file must be updated to reflect v13 compatibility and standards.

```json
{
  "id": "my-awesome-module",
  "title": "My Awesome Module",
  "description": "A module built for Foundry VTT v13.",
  "version": "1.0.0",
  "compatibility": {
    "minimum": "13",
    "verified": "13.347",
    "maximum": "13"
  },
  "authors": [
    {
      "name": "Your Name"
    }
  ],
  "esmodules": [
    "scripts/main.js"
  ],
  "styles": [
    "styles/main.css"
  ],
  "license": "MIT"
}
```

**Key Changes:**
- **`compatibility`:** The `minimumCoreVersion` and `compatibleCoreVersion` fields are replaced by the `compatibility` object. This is mandatory.
- **`esmodules`:** The `scripts` array is deprecated. Use `esmodules` to load your JavaScript files, which are now treated as native ES Modules.

---

## Part 2: The Great UI Migration (ApplicationV2)

This is the most critical and impactful change in v13. All core UI windows have been migrated to the new `ApplicationV2` framework. You should build all new UI with it.

### 2.1. Key Concepts of ApplicationV2

- **No More jQuery by Default:** `ApplicationV2` uses vanilla JavaScript for DOM manipulation. While jQuery is still available (`$(this.element)`), the framework itself does not rely on it.
- **Reactive Rendering:** The new framework is designed for more efficient and partial re-rendering.
- **ES Module Imports:** You must import `ApplicationV2` and its subclasses. You can no longer rely on global variables.
- **Built-in Form Handling:** The base `ApplicationV2` class handles form submission natively.

### 2.2. Migrating a Simple App from v12 to v13

**Before: v12 `Application` (jQuery-based)**
```javascript
// v12 style
class MyLegacyApp extends Application {
  static get defaultOptions() {
    return mergeObject(super.defaultOptions, {
      template: "modules/my-module/templates/my-app.hbs",
      width: 400
    });
  }

  activateListeners(html) {
    super.activateListeners(html);
    html.find('button.my-button').on('click', this._onClickButton.bind(this));
  }

  _onClickButton(event) {
    event.preventDefault();
    console.log("Button clicked!");
  }
}
```

**After: v13 `ApplicationV2` (Vanilla JS, Actions)**
```javascript
// v13 style
import { ApplicationV2, HandlebarsApplicationMixin } from "foundry-vtt-community/dist/module/api/applications/api.mjs"; // Example import path

class MyModernApp extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    template: "modules/my-module/templates/my-app.hbs",
    width: 400,
    actions: {
      myAction: this.onMyAction
    }
  };

  static onMyAction(event, target) {
    console.log("Button clicked!", this); // `this` is the application instance
  }
}

// In your template:
// <button data-action="myAction">Click Me</button>
```

### 2.3. Styling with CSS Layers

v13 introduces CSS Layers to manage styling. This makes it much easier and safer to override core styles without resorting to overly specific selectors or `!important`.

Wrap all your module's CSS in a named layer.

**`styles/main.css`**
```css
@layer my-awesome-module {
  .my-window .my-button {
    background-color: blue;
    color: white;
  }

  /* Your styles go here */
}
```

### 2.4. Light & Dark Themes

The UI now supports light and dark themes automatically. Ensure your styling works well in both. You can use CSS variables provided by the core software to adapt.

---

## Part 3: Core API & Breaking Changes

### 3.1. Full ES Module (ESM) Migration

All of Foundry's client-side code is now served from a single `foundry.mjs` entry point.
- **Action Required:** Use `import` statements to access core classes. Do not use globals like `CONFIG.Actor.documentClass`.

**Before (v12):**
```javascript
const actor = game.actors.get("someId");
```

**After (v13):**
```javascript
import { Actor } from "@foundry/core"; // Example import path
const actor = game.actors.get("someId");
// Note: game.actors still works, but direct class access needs imports.
```

### 3.2. Data Model & Document Changes

- **Stricter Updates:** `DataModel#updateSource` and `mergeObject` are stricter. To delete a key, you **must** pass `null` as its value (e.g., `{'system.value': null}`).
- **Journal `data-no-toc`:** You can exclude headers from the Table of Contents in a Journal Entry by adding the `data-no-toc` attribute to the HTML header element.

### 3.3. New and Moved Hooks

- **`renderChatInput`:** A new hook that fires when the chat input is re-parented. Useful for modules that modify the chat area.
- **`ApplicationV2` Hooks:** The new framework has a different lifecycle with hooks like `_preRender`, `_onRender`, and `_postRender`.

---

## Part 4: Leveraging New v13 Features

### 4.1. Token Movement & Measurement

This is the flagship feature of v13. The old movement system is gone.
- **`TokenMovementOperation`:** A new data object that encapsulates a complex movement path, including waypoints, elevation changes, and the method of movement (e.g., `"dragging"`, `"keyboard"`).
- **Movement Cost:** The API now supports difficult terrain via Scene Regions and can apply movement cost multipliers.
- **New Hooks:** Listen for movement events to create powerful automation.

### 4.2. Lighting and Darkness

- **Darkness Sources:** You can now create sources of darkness in addition to light.
- **Priority System:** A priority field on light/darkness sources determines which one "wins" when they overlap, allowing for more complex lighting scenarios.

### 4.3. Audio Analysis API

- **`AudioHelper`:** A new API that provides real-time frequency data (`bass`, `mid`, `treble`) from playing audio. This can be used to create audio-reactive effects for lights, UI elements, and more.

---

## Developer Checklist for v13

- [ ] **Update `module.json`:** Set the `compatibility` field for v13 and use the `esmodules` array.
- [ ] **Switch to ES Modules:** Replace all global class references with `import` statements.
- [ ] **Migrate UI to `ApplicationV2`:** Rebuild all applications and sheets using the new framework.
- [ ] **Use `data-action`:** Replace `activateListeners` for simple click events with the `actions` object in `DEFAULT_OPTIONS`.
- [ ] **Use CSS Layers:** Wrap all your module's styles in a `@layer`.
- [ ] **Test Light/Dark Themes:** Ensure your UI is usable in both modes.
- [ ] **Update Data Operations:** If you perform direct data manipulation, ensure you use `null` for deletions.
- [ ] **Review Deprecations:** Check the official release notes for a full list of deprecated methods and properties removed in v13.

---

## Further Resources

- **[Official v13 Release Notes](https://foundryvtt.com/releases/13.341)**
- **[Official v13 API Documentation](https://foundryvtt.com/api/)**
- **[ApplicationV2 API Docs](https://foundryvtt.com/api/classes/foundry.applications.api.ApplicationV2.html)**
- **[Community Wiki on ApplicationV2](https://foundryvtt.wiki/en/development/api/applicationv2)**