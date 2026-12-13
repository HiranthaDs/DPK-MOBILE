import { useState } from "react";
import { ArrowUpRight } from "lucide-react";
import reviews from "../data/reviews.json";
import { CONFIG } from "../config";
export default function GoogleReviews() {
  const [expanded, setExpanded] = useState(false);
  const [query, setQuery] = useState("");
  const filtered = reviews.filter((r) =>
    `${r.name} ${r.text}`.toLowerCase().includes(query.toLowerCase()),
  );
  return (
    <section className="lp-reviews shell" id="reviews">
      <div className="lp-section-heading">
        <div>
          <span className="lp-kicker">THE WORD AROUND GAMPAHA</span>
          <h2>Good phones. Happy people.</h2>
        </div>
        <a
          className="lp-text-link"
          href={CONFIG.reviewsUrl}
          target="_blank"
          rel="noreferrer"
        >
          See us on Google <ArrowUpRight size={17} />
        </a>
      </div>
      <div className="google-summary">
        <div>
          <span className="google-word">
            <b>G</b>
            <b>o</b>
            <b>o</b>
            <b>g</b>
            <b>l</b>
            <b>e</b>
          </span>
          <h3>Reviews</h3>
        </div>
        <strong>5.0</strong>
        <div>
          <span className="google-stars" aria-label="5 out of 5 stars">
            ★★★★★
          </span>
          <p>42 reviews · Google rating snapshot</p>
        </div>
        <label>
          <span className="sr-only">Search reviews</span>
          <input
            type="search"
            placeholder="Search customer reviews"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setExpanded(true);
            }}
          />
        </label>
      </div>
      <div className="google-review-grid">
        {(expanded ? filtered : filtered.slice(0, 6)).map((r, i) => (
          <article className="google-review" key={`${r.name}-${i}`}>
            <div className="google-review-person">
              <span
                className="review-avatar"
                style={{
                  background: ["#346b57", "#7d5296", "#b66a43", "#36708d"][
                    i % 4
                  ],
                }}
              >
                {r.name.replace(/\*/g, "").trim().slice(0, 1).toUpperCase()}
              </span>
              <div>
                <strong>{r.name}</strong>
                <small>{r.meta}</small>
              </div>
              <span className="google-g">G</span>
            </div>
            <div className="google-review-rating">
              <span className="google-stars" aria-label="5 out of 5 stars">
                ★★★★★
              </span>
              <small>{r.date} · at capture</small>
            </div>
            <p>{r.text.replace(/… More$/, "…")}</p>
            {r.excerpt && (
              <a href={CONFIG.reviewsUrl} target="_blank" rel="noreferrer">
                Read full review on Google ↗
              </a>
            )}
          </article>
        ))}
      </div>
      {!filtered.length && <p>No reviews match your search.</p>}
      <div className="lp-review-end">
        <p>
          Reviews reproduced from Google. Dates reflect the original capture;
          some reviews are excerpts.
        </p>
        {filtered.length > 6 && (
          <button
            className="lp-button outline"
            onClick={() => setExpanded(!expanded)}
          >
            {expanded
              ? "Show fewer reviews"
              : `Read all customer reviews (${reviews.length})`}{" "}
            <ArrowUpRight size={17} />
          </button>
        )}
      </div>
    </section>
  );
}
