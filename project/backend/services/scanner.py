"""Keyword scanning: literal frequency counting + TF-IDF smart ranking."""
import re


def count_occurrences(text: str, keyword: str) -> int:
    """Case-insensitive count of a keyword/phrase inside text."""
    if not text or not keyword.strip():
        return 0
    pattern = re.escape(keyword.strip())
    return len(re.findall(pattern, text, flags=re.IGNORECASE))


def _tfidf_scores(doc_texts: list[str], keywords: list[str]) -> list[dict]:
    """Return a list (per document) of {keyword: tfidf_score}.

    Uses scikit-learn's TF-IDF with the keywords as the vocabulary so that
    multi-word phrases are honoured via n-grams. Falls back to zeros if
    scikit-learn is unavailable or the corpus is empty.
    """
    cleaned = [k.strip().lower() for k in keywords if k.strip()]
    scores = [{k: 0.0 for k in cleaned} for _ in doc_texts]
    if not cleaned or not doc_texts:
        return scores

    try:
        from sklearn.feature_extraction.text import TfidfVectorizer
    except Exception:
        return scores

    max_ngram = max(len(k.split()) for k in cleaned)
    # Deduplicate vocabulary while keeping order.
    vocab = list(dict.fromkeys(cleaned))
    try:
        vectorizer = TfidfVectorizer(
            vocabulary=vocab,
            ngram_range=(1, max_ngram),
            lowercase=True,
        )
        matrix = vectorizer.fit_transform(doc_texts)
    except ValueError:
        return scores

    feature_index = {term: i for i, term in enumerate(vectorizer.get_feature_names_out())}
    dense = matrix.toarray()
    for doc_i in range(len(doc_texts)):
        for kw in cleaned:
            idx = feature_index.get(kw)
            if idx is not None:
                scores[doc_i][kw] = round(float(dense[doc_i][idx]), 6)
    return scores


def scan(documents: list[dict], keywords: list[str]) -> dict:
    """Run a full scan.

    Args:
        documents: list of {"id", "filename", "text"}.
        keywords: list of keyword/phrase strings (the chosen tags).

    Returns a structured result dict:
        {
          "overall": [ {document_id, filename, total_hits,
                        keywords_matched: [..]} ranked ],
          "per_keyword": { keyword: [ {document_id, filename, occurrences,
                                       tfidf_score, rank} ranked ] },
          "rows": [ raw per (document, keyword) rows for persistence ]
        }
    """
    keywords = [k.strip() for k in keywords if k.strip()]
    doc_texts = [d.get("text") or "" for d in documents]
    tfidf = _tfidf_scores(doc_texts, keywords)

    # occ[doc_index][keyword] = count
    occ = []
    for i, doc in enumerate(documents):
        row = {}
        text = doc_texts[i]
        for kw in keywords:
            row[kw] = count_occurrences(text, kw)
        occ.append(row)

    rows = []  # flat rows for DB persistence

    # ---- Per-keyword ranking ----
    per_keyword = {}
    for kw in keywords:
        entries = []
        for i, doc in enumerate(documents):
            entries.append(
                {
                    "document_id": doc["id"],
                    "filename": doc["filename"],
                    "occurrences": occ[i][kw],
                    "tfidf_score": tfidf[i].get(kw.lower(), 0.0),
                }
            )
        # Rank by occurrences, tie-break by tfidf score.
        entries.sort(
            key=lambda e: (e["occurrences"], e["tfidf_score"]), reverse=True
        )
        for rank, e in enumerate(entries, start=1):
            e["rank"] = rank
            rows.append(
                {
                    "document_id": e["document_id"],
                    "keyword": kw,
                    "occurrences": e["occurrences"],
                    "tfidf_score": e["tfidf_score"],
                    "rank": rank,
                }
            )
        per_keyword[kw] = entries

    # ---- Overall summary ----
    overall = []
    for i, doc in enumerate(documents):
        total = sum(occ[i][kw] for kw in keywords)
        matched = [kw for kw in keywords if occ[i][kw] > 0]
        overall.append(
            {
                "document_id": doc["id"],
                "filename": doc["filename"],
                "total_hits": total,
                "keywords_matched": matched,
            }
        )
    overall.sort(key=lambda e: e["total_hits"], reverse=True)
    for rank, e in enumerate(overall, start=1):
        e["rank"] = rank

    return {"overall": overall, "per_keyword": per_keyword, "rows": rows}
