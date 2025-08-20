// Item Importer (v13)
// Provides an ApplicationV2 UI to paste raw item JSON and create the item

// Prefer imports in v13, but fall back to global in case of path differences
import { ApplicationV2, HandlebarsApplicationMixin, FormApplication } from "foundry/applications/api.mjs";
import { isLikely5eToolsItem, parse5eToolsItem } from "./5eParser.js";

const MODULE_ID = "item-importer-5e";
console.log(`${MODULE_ID}: script evaluated, preparing application classes`);

class ItemImporterApp extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    id: `${MODULE_ID}-app`,
    window: {
      title: "Item Importer",
      icon: "fa-solid fa-file-import",
      resizable: true
    },
    position: {
      width: 600,
      height: 420
    },
    classes: [MODULE_ID, "item-importer"],
    actions: {
      importToWorld: ItemImporterApp.onImportToWorld,
      importToActor: ItemImporterApp.onImportToActor,
      loadExample: ItemImporterApp.onLoadExample
    }
  };

  static PARTS = {
    form: {
      template: `modules/${MODULE_ID}/templates/item-importer.hbs`
    }
  };

  activateListeners(html) {
    if (typeof super.activateListeners === "function") {
      super.activateListeners(html);
    }
    console.log(`${MODULE_ID}: activateListeners called, element contains:`, this.element?.outerHTML?.slice(0, 200) + "...");
  }

  static onLoadExample(event, target) {
    console.log(`${MODULE_ID}: onLoadExample invoked`);
    const example = JSON.stringify(
      {
        name: "Imported Item",
        type: "loot",
        system: {
          description: { value: "Created by Item Importer" }
        }
      },
      null,
      2
    );
    const textarea = this.element.querySelector("textarea[name=raw]");
    if (textarea) textarea.value = example;
  }

  static parseRaw(text) {
    console.log(`${MODULE_ID}: parseRaw invoked, length=${text?.length ?? 0}`);
    if (!text || !text.trim()) throw new Error("No JSON provided");
    try {
      const parsed = JSON.parse(text);
      const converted = isLikely5eToolsItem(parsed) ? parse5eToolsItem(parsed) : parsed;
      console.log(`${MODULE_ID}: parseRaw success`, { parsed, converted });
      return converted;
    } catch (err) {
      console.error(`${MODULE_ID}: parseRaw error`, err);
      throw new Error(`Invalid JSON: ${err.message}`);
    }
  }

  static normalizeItemData(raw) {
    // Accept either a full Item-like object or just minimal fields
    const data = { ...raw };
    if (!data.name) data.name = "Unnamed Item";
    if (!data.type) data.type = "loot";
    // Ensure v13 deletions are explicit via null when caller intends cleanup (not used here)
    return data;
  }

  static async createWorldItem(itemData) {
    console.log(`${MODULE_ID}: createWorldItem called with`, itemData);
    const normalized = ItemImporterApp.normalizeItemData(itemData);
    const created = await Item.create(normalized, { temporary: false });
    console.log(`${MODULE_ID}: createWorldItem created`, created);
    return created;
  }

  static async createActorItem(itemData) {
    const actor = canvas?.tokens?.controlled?.[0]?.actor ?? game.actors?.get(game.user?.character);
    console.log(`${MODULE_ID}: createActorItem target actor`, actor);
    if (!actor) throw new Error("No actor selected and no assigned character");
    const normalized = ItemImporterApp.normalizeItemData(itemData);
    const created = await actor.createEmbeddedDocuments("Item", [normalized]);
    console.log(`${MODULE_ID}: createActorItem created`, created);
    return created;
  }

  static async onSubmit(event, form, formData) {
    // Not used for now; explicit buttons handle actions
  }

  static async onImportToWorld(event, target) {
    console.log(`${MODULE_ID}: onImportToWorld clicked`);
    event.preventDefault();
    const text = this.element.querySelector("textarea[name=raw]")?.value ?? "";
    try {
      const data = ItemImporterApp.parseRaw(text);
      const created = await ItemImporterApp.createWorldItem(data);
      ui.notifications.info(`Created world item: ${created?.name ?? "(unknown)"}`);
      console.log(`${MODULE_ID}: onImportToWorld success`, created);
    } catch (err) {
      console.error(err);
      ui.notifications.error(err.message ?? String(err));
    }
  }

  static async onImportToActor(event, target) {
    console.log(`${MODULE_ID}: onImportToActor clicked`);
    event.preventDefault();
    const text = this.element.querySelector("textarea[name=raw]")?.value ?? "";
    try {
      const data = ItemImporterApp.parseRaw(text);
      const [created] = await ItemImporterApp.createActorItem(data);
      ui.notifications.info(`Created item on actor: ${created?.name ?? "(unknown)"}`);
      console.log(`${MODULE_ID}: onImportToActor success`, created);
    } catch (err) {
      console.error(err);
      ui.notifications.error(err.message ?? String(err));
    }
  }

  _onRender(context, options) {
    if (typeof super._onRender === "function") super._onRender(context, options);
    console.log(`${MODULE_ID}: _onRender fired`, { context, options });
  }
}

function registerSettings() {
  console.log(`${MODULE_ID}: registerSettings called`);
  try {
    game.settings.register(MODULE_ID, "showButton", {
      name: "Show Importer Button in Settings",
      scope: "client",
      config: true,
      type: Boolean,
      default: true
    });
    console.log(`${MODULE_ID}: game.settings.register OK`);
  } catch (err) {
    console.error(`${MODULE_ID}: game.settings.register failed`, err);
  }
}

function addControls() {
  console.log(`${MODULE_ID}: addControls called`);
  try {
    const show = game.settings.get(MODULE_ID, "showButton");
    console.log(`${MODULE_ID}: showButton setting =`, show);
    if (!show) return;
    // In v13, registerMenu is a method on game.settings (not game.settings.menu.register)
    if (typeof game.settings.registerMenu !== "function") {
      console.warn(`${MODULE_ID}: game.settings.registerMenu is not available`);
      return;
    }
    game.settings.registerMenu(MODULE_ID, MODULE_ID, {
      name: "Item Importer",
      label: "Open Item Importer",
      icon: "fa-solid fa-file-import",
      type: class extends FormApplication {
        async render(...args) {
          new ItemImporterApp().render(true);
        }
      },
      restricted: false
    });
    console.log(`${MODULE_ID}: registerMenu added`);
  } catch (err) {
    console.error(`${MODULE_ID}: addControls failed`, err);
  }
}

function addDirectoryHeaderButton(html) {
  try {
    const headerActions = html?.querySelector?.(".directory-header .header-actions") || html?.querySelector?.("header .header-actions");
    if (!headerActions) return;
    if (headerActions.querySelector?.(`button[data-module="${MODULE_ID}"]`)) return;
    const btn = document.createElement("button");
    btn.setAttribute("type", "button");
    btn.dataset.module = MODULE_ID;
    btn.title = "Open Item Importer";
    btn.innerHTML = `Open Item Importer <i class="fa-solid fa-file-import"></i>`;
    btn.addEventListener("click", () => new ItemImporterApp().render(true));
    headerActions.prepend(btn);
    console.log(`${MODULE_ID}: directory header button added`);
  } catch (err) {
    console.warn(`${MODULE_ID}: Failed to add header button`, err);
  }
}

Hooks.once("init", () => {
  console.log(`${MODULE_ID}: init hook`);
  registerSettings();
});

Hooks.once("ready", () => {
  console.log(`${MODULE_ID}: ready hook`);
  addControls();
  // Try to add a header button to the Item Directory
  const dir = ui.items?.element ?? document.querySelector?.("#item-directory, .items-sidebar, #sidebar .directory.items");
  if (dir) {
    addDirectoryHeaderButton(dir);
  } else {
    console.log(`${MODULE_ID}: item directory element not found yet`);
  }
  // Optionally auto-open on first install
  // new ItemImporterApp().render(true);
});

// Expose for console debugging
window["ItemImporterApp"] = ItemImporterApp;
console.log(`${MODULE_ID}: ItemImporterApp exposed to window for debugging`);



