import type { ReviewModel } from "./review";

export function FlagsPanel({ review }: { review: ReviewModel }) {
  return (
    <section className="review" aria-labelledby="review-heading">
      <h3 id="review-heading">Review prompts</h3>
      <p>
        These prompts look at normalized medications whose status is active or on-hold. On-hold is
        included because that order is paused, not ended. Stopped, completed, cancelled, draft,
        intended, not-taken, and a missing status are left out. A prompt is not a conclusion that a
        medication should be stopped. No prompt is not a finding that the list is free of overlap.
      </p>
      {review.notNormalized > 0 ? (
        <p className="note" role="status">
          {review.notNormalized}{" "}
          {review.notNormalized === 1 ? "medication was" : "medications were"} not normalized.{" "}
          {review.notNormalized === 1 ? "It is" : "They are"} left out of the checks below. A failed
          lookup is not marked safe.
        </p>
      ) : null}
      <h4>Same VA class</h4>
      {review.classGroups.length === 0 ? (
        <p>
          No shared VA class among the normalized active medications. That is not a finding that the
          list is free of overlap.
        </p>
      ) : (
        review.classGroups.map((group) => (
          <article key={group.classId} className="review-flag">
            <h5>
              Review: shared VA class {group.classId}, {group.className}
            </h5>
            <p>
              These active medications share that class. This is a prompt to look at the list, not a
              conclusion that one of them should be stopped, and not an interaction check.
            </p>
            <ul>
              {group.medications.map((med) => (
                <li key={med.id}>
                  {med.name} <span className="code">(RxNorm {med.rxcui})</span>
                </li>
              ))}
            </ul>
          </article>
        ))
      )}
      <h4>Same ingredient</h4>
      {review.ingredientReview.status === "not-finished" ? (
        <p className="pending">
          Same-ingredient review is not finished. An empty result here is not a finding that no
          ingredient is repeated.
        </p>
      ) : null}
      {review.ingredientReview.status === "none" ? (
        <p>
          No ingredient RxCUI was found on more than one normalized active medication. That is not a
          finding that the list is free of overlap.
        </p>
      ) : null}
      {review.ingredientReview.status === "groups"
        ? review.ingredientReview.groups.map((group) => (
            <article key={`${group.tty}:${group.ingredientRxcui}`} className="review-flag">
              <h5>
                Review: shared ingredient {group.ingredientName} ({group.tty} {group.ingredientRxcui})
              </h5>
              <p>
                These active medications list that RxNorm ingredient. This is a prompt to look, not a
                conclusion that one of them is redundant.
              </p>
              <ul>
                {group.medications.map((med) => (
                  <li key={med.id}>
                    {med.name} <span className="code">(RxNorm {med.rxcui})</span>
                  </li>
                ))}
              </ul>
            </article>
          ))
        : null}
    </section>
  );
}
