// The card's own strings and the languages it ships.

import { afterEach, describe, expect, it } from "vitest";
import { assertConfig } from "../src/editor";
import { LANGUAGES, localize, lookup, pageLanguage, type Strings } from "../src/localize";
import de from "../src/translations/de.json";
import en from "../src/translations/en.json";

afterEach(() => {
  document.documentElement.lang = "";
  document.querySelector("home-assistant")?.remove();
});

describe("languages", () => {
  it("are found from the files in src/translations", () => {
    expect(Object.keys(LANGUAGES).sort()).toEqual(["de", "en"]);
    expect(LANGUAGES.de).toEqual(de);
  });

  it("have every key of the English file, and no other", () => {
    for (const [language, strings] of Object.entries(LANGUAGES)) {
      expect(Object.keys(strings ?? {}).sort(), language).toEqual(Object.keys(en).sort());
    }
  });

  it("keep the placeholders", () => {
    const placeholders = (text: string) => (text.match(/\{[a-z_]+\}/g) ?? []).sort();
    for (const [key, text] of Object.entries(en)) {
      expect(placeholders(de[key as keyof typeof de]), key).toEqual(placeholders(text));
    }
  });
});

describe("localize", () => {
  it("uses the user's language, with or without its region", () => {
    expect(localize("popup.close", "de")).toBe("Schließen");
    expect(localize("popup.close", "de-CH")).toBe("Schließen");
    expect(localize("popup.close", "de_AT")).toBe("Schließen");
    expect(localize("popup.close", "en-GB")).toBe("Close");
  });

  it("uses English for a language it lacks, and when none is known", () => {
    expect(localize("popup.close", "fr")).toBe("Close");
    expect(localize("popup.close", undefined)).toBe("Close");
  });

  it("fills in the placeholders", () => {
    expect(localize("popup.brightness", "en", { name: "Sofa" })).toBe("Brightness of Sofa");
    expect(localize("warning.missing", "de", { entity: "light.x" })).toBe(
      "Entität nicht gefunden: light.x",
    );
  });
});

describe("lookup", () => {
  const languages: Record<string, Strings> = {
    pt: { "popup.close": "Fechar", "debug.copy": "Copiar" },
    "pt-br": { "popup.close": "Fechar (BR)" },
  };

  it("prefers the region, then the language, then English, key by key", () => {
    expect(lookup(languages, "popup.close", "pt-BR")).toBe("Fechar (BR)");
    expect(lookup(languages, "debug.copy", "pt-BR")).toBe("Copiar");
    expect(lookup(languages, "popup.close", "pt-PT")).toBe("Fechar");
    // A community language that is behind: the missing string is English.
    expect(lookup(languages, "debug.copied", "pt-BR")).toBe("Copied");
  });
});

describe("the language of the page", () => {
  it("is Home Assistant's, else the document's, else English", () => {
    expect(pageLanguage()).toBe("en");
    document.documentElement.lang = "de";
    expect(pageLanguage()).toBe("de");
    const root = document.createElement("home-assistant") as HTMLElement & {
      hass?: { language?: string };
    };
    root.hass = { language: "pt-BR" };
    document.body.append(root);
    expect(pageLanguage()).toBe("pt-BR");
    root.hass = {};
    expect(pageLanguage()).toBe("de");
  });

  it("is the language of the editor's errors", () => {
    document.documentElement.lang = "de";
    expect(() => {
      assertConfig({ variant: "loud" });
    }).toThrow("„variant“ muss einer dieser Werte sein");
  });
});
