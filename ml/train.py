"""Train the PhishLens text classifier.

Usage:  python ml/train.py && python ml/export.py

Data: UCI SMS Spam Collection (downloaded on first run, de-duplicated) plus two small
hand-written synthetic sets in ml/data (Ukrainian, modern English).
The exported model is exactly the model evaluated here: it never sees the test split.
"""
import csv
import io
import json
import urllib.request
import zipfile
from pathlib import Path

import joblib
import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import classification_report, confusion_matrix
from sklearn.model_selection import StratifiedKFold, train_test_split

ROOT = Path(__file__).parent
UCI_URL = "https://archive.ics.uci.edu/static/public/228/sms+spam+collection.zip"
UCI_FILE = ROOT / "data" / "uci" / "SMSSpamCollection"
SEED = 42
KEEP_FEATURES = 12_000
SYNTHETIC_WEIGHT = 5  # chosen by 4-fold CV on the train split; the synthetic sets are ~4% of all rows


def load_uci():
    if not UCI_FILE.exists():
        UCI_FILE.parent.mkdir(parents=True, exist_ok=True)
        with urllib.request.urlopen(UCI_URL, timeout=60) as response:
            zipfile.ZipFile(io.BytesIO(response.read())).extractall(UCI_FILE.parent)
    rows = {}
    for line in UCI_FILE.read_text(encoding="utf-8").splitlines():
        label, _, text = line.partition("\t")
        if text.strip():
            rows[text.strip()] = int(label == "spam")  # dict drops exact duplicates
    return [(text, label, "uci_sms") for text, label in rows.items()]


def load_csv(name, source):
    with open(ROOT / "data" / name, encoding="utf-8", newline="") as f:
        return [(r["text"], int(r["label"] == "scam"), source) for r in csv.DictReader(f)]


def vectorizer(**kwargs):
    return TfidfVectorizer(analyzer="char_wb", ngram_range=(2, 5), sublinear_tf=True, **kwargs)


def classifier():
    return LogisticRegression(class_weight="balanced", C=10, max_iter=2000)


def score(y_true, y_pred):
    r = classification_report(y_true, y_pred, output_dict=True, zero_division=0)
    return {
        "n": len(y_true),
        "accuracy": round(r["accuracy"], 4),
        "macro_precision": round(r["macro avg"]["precision"], 4),
        "macro_recall": round(r["macro avg"]["recall"], 4),
        "macro_f1": round(r["macro avg"]["f1-score"], 4),
        "scam_precision": round(r["1"]["precision"], 4),
        "scam_recall": round(r["1"]["recall"], 4),
        "confusion_matrix": confusion_matrix(y_true, y_pred, labels=[0, 1]).tolist(),
    }


def weights(source):
    return np.where(source == "uci_sms", 1, SYNTHETIC_WEIGHT)


def fit(texts, y, source):
    """Pass 1 picks the most influential n-grams, pass 2 refits on just those, so pruning
    cannot change the L2 norm between Python and TypeScript."""
    first = vectorizer(max_features=20_000)
    clf = classifier().fit(first.fit_transform(texts), y, sample_weight=weights(source))
    top = np.argsort(-np.abs(clf.coef_[0]))[:KEEP_FEATURES]
    vec = vectorizer(vocabulary=sorted(first.get_feature_names_out()[top]))
    return vec, classifier().fit(vec.fit_transform(texts), y, sample_weight=weights(source))


def cross_validate(texts, y, source, strata):
    """The synthetic test slices are tiny, so out-of-fold scores are the fairer estimate."""
    pred = np.zeros(len(y), dtype=int)
    for a, b in StratifiedKFold(4, shuffle=True, random_state=0).split(texts, strata):
        vec, clf = fit(texts[a], y[a], source[a])
        pred[b] = clf.predict(vec.transform(texts[b]))
    return {str(s): score(y[source == s], pred[source == s]) for s in np.unique(source)}


def main():
    rows = load_uci() + load_csv("ua_messages.csv", "ua_synthetic") + load_csv("en_messages.csv", "en_synthetic")
    texts = np.array([r[0] for r in rows], dtype=object)
    y = np.array([r[1] for r in rows])
    source = np.array([r[2] for r in rows])
    strata = np.array([f"{s}:{l}" for s, l in zip(source, y)])
    train, test = train_test_split(np.arange(len(rows)), test_size=0.2, random_state=SEED, stratify=strata)
    vec, clf = fit(texts[train], y[train], source[train])

    pred = clf.predict(vec.transform(texts[test]))
    metrics = {
        "model": "TF-IDF char_wb(2,5) sublinear + LogisticRegression(class_weight=balanced, C=10)",
        "features": len(vec.vocabulary_),
        "train_size": len(train),
        "test_size": len(test),
        "confusion_matrix_layout": "[[legit->legit, legit->scam], [scam->legit, scam->scam]]",
        "overall": score(y[test], pred),
        "by_source": {s: score(y[test][source[test] == s], pred[source[test] == s]) for s in np.unique(source)},
        "cross_validation_4fold_train_split": cross_validate(texts[train], y[train], source[train], strata[train]),
    }
    (ROOT / "metrics.json").write_text(json.dumps(metrics, indent=2) + "\n", encoding="utf-8")
    (ROOT / "artifacts").mkdir(exist_ok=True)
    joblib.dump({"vec": vec, "clf": clf}, ROOT / "artifacts" / "model.joblib")
    print(json.dumps(metrics, indent=2))


if __name__ == "__main__":
    main()
