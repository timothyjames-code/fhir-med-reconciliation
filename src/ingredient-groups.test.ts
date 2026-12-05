import { describe, expect, it } from "vitest";
import { sameIngredientGroups, type ActiveNormalizedMed } from "./ingredient-groups";

const lisinopril: ActiveNormalizedMed = {
  id: "row-1",
  name: "Lisinopril 10 MG Oral Tablet",
  rxcui: "314076",
  ingredients: [{ rxcui: "29046", name: "lisinopril", tty: "IN" }],
};

const prinivil: ActiveNormalizedMed = {
  id: "row-2",
  name: "Prinivil 10 MG Oral Tablet",
  rxcui: "104377",
  ingredients: [{ rxcui: "29046", name: "lisinopril", tty: "IN" }],
};

const combo: ActiveNormalizedMed = {
  id: "row-c",
  name: "Lisinopril / HCTZ",
  rxcui: "197885",
  ingredients: [
    { rxcui: "29046", name: "lisinopril", tty: "IN" },
    { rxcui: "5487", name: "hydrochlorothiazide", tty: "IN" },
    { rxcui: "214618", name: "hydrochlorothiazide / lisinopril", tty: "MIN" },
  ],
};

const hctz: ActiveNormalizedMed = {
  id: "row-h",
  name: "Hydrochlorothiazide 25 MG Oral Tablet",
  rxcui: "310798",
  ingredients: [{ rxcui: "5487", name: "hydrochlorothiazide", tty: "IN" }],
};

describe("sameIngredientGroups", () => {
  it.skip("groups a brand and a generic that share an ingredient", () => {
    expect(sameIngredientGroups([prinivil, lisinopril])).toEqual([
      {
        ingredientRxcui: "29046",
        ingredientName: "lisinopril",
        tty: "IN",
        medications: [
          { id: "row-1", name: "Lisinopril 10 MG Oral Tablet", rxcui: "314076" },
          { id: "row-2", name: "Prinivil 10 MG Oral Tablet", rxcui: "104377" },
        ],
      },
    ]);
  });

  it.skip("groups a combo with the single ingredient it contains, and not the ingredient it does not share", () => {
    expect(sameIngredientGroups([combo, lisinopril])).toEqual([
      {
        ingredientRxcui: "29046",
        ingredientName: "lisinopril",
        tty: "IN",
        medications: [
          { id: "row-c", name: "Lisinopril / HCTZ", rxcui: "197885" },
          { id: "row-1", name: "Lisinopril 10 MG Oral Tablet", rxcui: "314076" },
        ],
      },
    ]);
  });

  it.skip("makes a group for each shared IN and for a shared MIN", () => {
    const secondCombo: ActiveNormalizedMed = {
      ...combo,
      id: "row-c2",
      name: "Lisinopril / HCTZ tablet",
      rxcui: "197886",
    };
    expect(sameIngredientGroups([secondCombo, combo])).toEqual([
      {
        ingredientRxcui: "5487",
        ingredientName: "hydrochlorothiazide",
        tty: "IN",
        medications: [
          { id: "row-c", name: "Lisinopril / HCTZ", rxcui: "197885" },
          { id: "row-c2", name: "Lisinopril / HCTZ tablet", rxcui: "197886" },
        ],
      },
      {
        ingredientRxcui: "214618",
        ingredientName: "hydrochlorothiazide / lisinopril",
        tty: "MIN",
        medications: [
          { id: "row-c", name: "Lisinopril / HCTZ", rxcui: "197885" },
          { id: "row-c2", name: "Lisinopril / HCTZ tablet", rxcui: "197886" },
        ],
      },
      {
        ingredientRxcui: "29046",
        ingredientName: "lisinopril",
        tty: "IN",
        medications: [
          { id: "row-c", name: "Lisinopril / HCTZ", rxcui: "197885" },
          { id: "row-c2", name: "Lisinopril / HCTZ tablet", rxcui: "197886" },
        ],
      },
    ]);
  });

  it.skip("counts a repeated ingredient on one row only once", () => {
    const duplicated: ActiveNormalizedMed = {
      ...lisinopril,
      ingredients: [...lisinopril.ingredients, ...lisinopril.ingredients],
    };
    const groups = sameIngredientGroups([duplicated, hctz, prinivil]);
    expect(groups?.[0]?.medications.map((med) => med.id)).toEqual(["row-1", "row-2"]);
  });

  it.skip("returns an empty array when no ingredient is shared", () => {
    expect(sameIngredientGroups([])).toEqual([]);
    expect(sameIngredientGroups([lisinopril])).toEqual([]);
    expect(sameIngredientGroups([lisinopril, hctz])).toEqual([]);
    expect(sameIngredientGroups([lisinopril, lisinopril])).toEqual([]);
  });
});
