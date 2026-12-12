import type { RxNormIngredient } from "./rxnav";

export interface ActiveNormalizedMed {
  id: string;
  name: string;
  rxcui: string;
  ingredients: RxNormIngredient[];
}

export interface IngredientGroup {
  ingredientRxcui: string;
  ingredientName: string;
  tty: "IN" | "MIN";
  medications: { id: string; name: string; rxcui: string }[];
}

/**
 * Unfinished on purpose. `buildReview` treats `null` as "not finished" and
 * does not describe that as an empty result. See LEARNING.md.
 */
export function sameIngredientGroups(meds: readonly ActiveNormalizedMed[]): IngredientGroup[] | null {
  // TODO(Tim): Group active medications that share an RxNorm ingredient.
  //
  // Input: medications already limited to normalized rows with status active
  // or on-hold. Do not filter status again. Each item has:
  //   - id: the row id
  //   - name: the name to show
  //   - rxcui: the medication's RxCUI
  //   - ingredients: { rxcui, name, tty } where tty is "IN" or "MIN"
  //
  // Output: one group for each ingredient RxCUI that appears on more than one
  // distinct row, or [] when nothing is shared. Do not return null.
  //
  // Hints:
  //   - Key the group by ingredient rxcui. IN and MIN are already different RxCUIs.
  //   - A row that lists the same ingredient twice still counts once.
  //   - A group needs two different row ids. One combo that contains lisinopril
  //     and a separate lisinopril row is a group. Two different ingredients are not.
  //   - Copy tty and ingredient name from the first time you see that RxCUI.
  //   - Sort groups by ingredient name, then ingredient RxCUI.
  //   - Sort medications inside a group by name, then row id.
  //   - The skipped tests in src/ingredient-groups.test.ts are the spec.
  //     Remove `.skip`, run `npm test`, and stop when those tests pass.
  //
  // Delete the next line once `meds` is read. It only keeps this stub type-checking.
  void meds;
  return null;
}
