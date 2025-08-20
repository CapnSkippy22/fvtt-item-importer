// 5e.tools item parser → Foundry dnd5e item data (v13)
// - Normalizes pipe-suffixed codes (e.g., "MA|XPHB" → "MA")
// - Strips 5etools inline tags from description (e.g., {@action Hide} → "Hide")
// - Produces minimally valid Foundry items for common types

const MODULE_ID = "item-importer-5e";

export function isLikely5eToolsItem(input) {
  if (!input || typeof input !== "object") return false;
  if (input.system) return false; // Already Foundry-like
  const hasEntries = Array.isArray(input.entries) || Array.isArray(input.text);
  const hasSource = typeof input.source === "string";
  const hasTypeHint = typeof input.type === "string" || typeof input.weaponCategory === "string" || typeof input.armor === "string" || typeof input.dmg1 === "string";
  return hasSource && (hasEntries || hasTypeHint);
}

export function parse5eToolsItem(rawInput) {
  const raw = normalizeRaw5eTools(rawInput);

  const base = createBase(raw);
  const foundryType = inferFoundryType(raw);
  base.type = foundryType;

  try {
    switch (foundryType) {
      case "weapon":
        applyWeaponMapping(base, raw);
        break;
      case "equipment":
        applyArmorEquipmentMapping(base, raw);
        break;
      case "consumable":
        applyConsumableMapping(base, raw);
        break;
      case "tool":
        applyToolMapping(base, raw);
        break;
      case "loot":
      default:
        break;
    }
  } catch (err) {
    console.warn(`${MODULE_ID}: parse5eToolsItem type mapping failed, falling back to minimal`, err);
  }

  return base;
}

// --- Normalization helpers ---

function normalizeRaw5eTools(raw) {
  // Shallow clone and strip pipe-suffixes on known code-like fields
  const out = { ...raw };
  const strip = stripPipeSuffix;
  if (typeof out.type === "string") out.type = strip(out.type);
  if (typeof out.baseItem === "string") out.baseItem = strip(out.baseItem);
  if (typeof out.weaponCategory === "string") out.weaponCategory = strip(out.weaponCategory);
  if (typeof out.dmgType === "string") out.dmgType = strip(out.dmgType);
  if (typeof out.bonusAc === "string") out.bonusAc = strip(out.bonusAc);
  if (Array.isArray(out.resist)) out.resist = out.resist.map(v => typeof v === "string" ? strip(v) : v);
  // The description entries/text are handled by the renderer via tag stripping
  return out;
}

function stripPipeSuffix(value) {
  if (typeof value !== "string") return value;
  const idx = value.indexOf("|");
  return idx >= 0 ? value.slice(0, idx) : value;
}

// --- Construction ---

function createBase(raw) {
  const name = raw.name || "Unnamed Item";
  const source = buildSource(raw);
  const descriptionHtml = convertEntriesToHtml(raw.entries ?? raw.text ?? []);
  const rarity = normalizeRarity(raw.rarity);
  const attunement = normalizeAttunement(raw.reqAttune);

  const base = {
    name,
    type: "loot",
    system: {
      description: { value: descriptionHtml || "" },
      source,
      rarity,
      attunement,
      quantity: 1
    }
  };

  const weight = normalizeWeight(raw.weight);
  if (typeof weight === "number") base.system.weight = weight;

  return base;
}

function inferFoundryType(raw) {
  const t = (raw.type || "").toString();
  if (raw.dmg1 || t === "M" || t === "R" || raw.weaponCategory) return "weapon";
  if (t === "LA" || t === "MA" || t === "HA" || typeof raw.ac === "number") return "equipment";
  if (t === "P" || t === "SC") return "consumable";
  if (t === "T") return "tool";
  return "loot";
}

function applyWeaponMapping(target, raw) {
  const isMelee = (raw.range === "M") || (raw.dmg1 && !raw.range) || raw.type === "M";
  const actionType = isMelee ? "mwak" : "rwak";
  const damageRoll = raw.dmg1 || "1d4";
  const damageType = mapDamageType(raw.dmgType) || "slashing";
  const properties = mapWeaponProperties(raw.property);
  const weaponType = mapWeaponCategory(raw.weaponCategory, isMelee);

  target.system.actionType = actionType;
  target.system.damage = { parts: [[damageRoll, damageType]] };
  if (properties.length) target.system.properties = properties;
  if (weaponType) target.system.type = { value: weaponType };
}

function applyArmorEquipmentMapping(target, raw) {
  const armorType = mapArmorType(raw.type);
  const baseAc = typeof raw.ac === "number" ? raw.ac : undefined;
  const bonus = parseBonus(raw.bonusAc);
  const acValue = typeof baseAc === "number" ? baseAc + (bonus || 0) : undefined;
  target.system.armor = { type: armorType || "", value: acValue };
  if (raw.stealth === true) target.system.stealth = true;
}

function applyConsumableMapping(target, raw) {
  const subType = raw.type === "SC" ? "scroll" : "potion";
  target.system.consumableType = subType;
}

function applyToolMapping(target, raw) {
  // Minimal. Could map proficiency later if desired
}

// --- Mappers ---

function mapDamageType(code) {
  switch ((code || "").toUpperCase()) {
    case "S": return "slashing";
    case "P": return "piercing";
    case "B": return "bludgeoning";
    default: return undefined;
  }
}

function mapWeaponProperties(props) {
  if (!Array.isArray(props)) return [];
  const mapping = {
    F: "fin",
    L: "lgt",
    H: "hvy",
    T: "thr",
    R: "rch",
    V: "ver",
    A: "amm",
    LD: "lod",
    2: "two"
  };
  return props.map(p => mapping[p] || null).filter(Boolean);
}

function mapWeaponCategory(cat, isMelee) {
  const c = (cat || "").toLowerCase();
  if (c.includes("martial")) return isMelee ? "martialM" : "martialR";
  if (c.includes("simple")) return isMelee ? "simpleM" : "simpleR";
  return undefined;
}

function mapArmorType(code) {
  switch ((code || "").toUpperCase()) {
    case "LA": return "light";
    case "MA": return "medium";
    case "HA": return "heavy";
    default: return undefined;
  }
}

function normalizeRarity(rarity) {
  if (!rarity) return "common";
  const r = stripPipeSuffix(rarity.toString().toLowerCase());
  const known = ["common","uncommon","rare","very rare","legendary","artifact"]; 
  if (known.includes(r)) return r;
  if (r === "none") return "common";
  return r;
}

function normalizeAttunement(req) {
  if (!req) return 0; // 0: none, 1: required
  return 1;
}

function normalizeWeight(w) {
  if (typeof w === "number") return w;
  if (typeof w === "string") {
    const n = parseFloat(stripPipeSuffix(w));
    return Number.isFinite(n) ? n : undefined;
  }
  return undefined;
}

function parseBonus(b) {
  if (!b) return 0;
  const s = stripPipeSuffix(String(b));
  const m = s.match(/[+−-]?\d+/);
  const n = m ? parseInt(m[0].replace("−", "-"), 10) : 0;
  return Number.isFinite(n) ? n : 0;
}

function buildSource(raw) {
  const src = raw.source ? stripPipeSuffix(raw.source.toString()) : "";
  const page = raw.page ? ` p.${raw.page}` : "";
  return (src + page).trim();
}

// --- Entries rendering with tag stripping ---

function convertEntriesToHtml(entries) {
  try {
    if (!Array.isArray(entries)) return typeof entries === "string" ? wrapP(strip5eToolsTags(entries)) : "";
    return entries.map(renderEntry).join("\n");
  } catch (err) {
    console.warn(`${MODULE_ID}: Failed to render entries`, err);
    return "";
  }
}

function renderEntry(entry) {
  if (entry == null) return "";
  if (typeof entry === "string") return wrapP(strip5eToolsTags(entry));
  if (Array.isArray(entry)) return entry.map(renderEntry).join("\n");
  if (typeof entry === "object") {
    const type = entry.type || "entries";
    switch (type) {
      case "list": {
        const items = (entry.items || []).map(i => `<li>${escapeHtml(strip5eToolsTags(renderInline(i)))}</li>`).join("");
        return `<ul>${items}</ul>`;
      }
      case "entries": {
        const inner = (entry.entries || []).map(renderEntry).join("\n");
        return inner;
      }
      case "table": {
        const rows = (entry.rows || []).map(r => `<tr>${(r.cells || r).map(c => `<td>${escapeHtml(strip5eToolsTags(renderInline(c)))}</td>`).join("")}</tr>`).join("");
        const caption = entry.caption ? `<caption>${escapeHtml(strip5eToolsTags(entry.caption))}</caption>` : "";
        return `<table>${caption}${rows}</table>`;
      }
      default: {
        const content = entry.entries ? entry.entries.map(renderEntry).join("\n") : "";
        return content || wrapP(escapeHtml(strip5eToolsTags(JSON.stringify(entry))));
      }
    }
  }
  return "";
}

function renderInline(value) {
  if (typeof value === "string") return value;
  if (value && typeof value === "object" && Array.isArray(value.entries)) return value.entries.join(" ");
  return String(value ?? "");
}

function wrapP(text) {
  return `<p>${escapeHtml(text)}</p>`;
}

function escapeHtml(text) {
  return String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

// Replace 5etools inline tags with just their display text (first segment before "|")
// Examples:
//  {@variantrule Armor Class|XPHB} → "Armor Class"
//  {@action Hide} → "Hide"
//  {@condition prone|xphb} → "prone"
function strip5eToolsTags(text) {
  return String(text).replace(/\{@([a-zA-Z0-9_]+)\s+([^}]+)\}/g, (_m, _tag, inner) => {
    // inner may be like: "Armor Class|XPHB" or "Hide" or "prone|xphb|extra"
    const first = inner.split("|")[0].trim();
    return first;
  });
}


