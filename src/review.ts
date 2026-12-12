import { countsAsActive } from "./active-status";
import { classDuplicateGroups, type ClassGroup } from "./class-duplicates";
import { sameIngredientGroups, type IngredientGroup } from "./ingredient-groups";
import type { ReviewedRow } from "./rxnav";

export interface IngredientReview {
  status: "not-finished" | "none" | "groups";
  groups: IngredientGroup[];
}

export interface ReviewModel {
  notNormalized: number;
  activeCount: number;
  classGroups: ClassGroup[];
  ingredientReview: IngredientReview;
}

export function buildReview(rows: readonly ReviewedRow[]): ReviewModel {
  const notNormalized = rows.filter((row) => row.normalization.status !== "normalized").length;
  const active = rows.filter(
    (row) => row.normalization.status === "normalized" && countsAsActive(row.status),
  );
  const classGroups = classDuplicateGroups(
    active.map((row) => ({
      id: row.id,
      name: row.name,
      rxcui: row.normalization.rxcui ?? "",
      classes: row.normalization.classes,
    })),
  );
  const ingredientResult = sameIngredientGroups(
    active.map((row) => ({
      id: row.id,
      name: row.name,
      rxcui: row.normalization.rxcui ?? "",
      ingredients: row.normalization.ingredients,
    })),
  );
  const ingredientReview: IngredientReview =
    ingredientResult === null
      ? { status: "not-finished", groups: [] }
      : ingredientResult.length === 0
        ? { status: "none", groups: [] }
        : { status: "groups", groups: ingredientResult };
  return {
    notNormalized,
    activeCount: active.length,
    classGroups,
    ingredientReview,
  };
}
