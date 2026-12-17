"""Build a sparse offline app classifier and a separate exact-reference index."""
import argparse
from collections import Counter, defaultdict
from datetime import datetime, timezone
import hashlib
import html
import json
from pathlib import Path
import re
import unicodedata

import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer, ENGLISH_STOP_WORDS
from sklearn.model_selection import GroupShuffleSplit
from sklearn.svm import LinearSVC

ROOT = Path(__file__).resolve().parents[2]
HERE = Path(__file__).resolve().parent
EXCLUSIONS = set(ENGLISH_STOP_WORDS) | set("app apps android application applications phone open free simple manager tool use easy mobile using device support small client new best experience features beautiful source light lightweight modern make lets easily online offline fast foss manage".split())


def topics():
    labels, index = [], {}
    for line in (HERE / 'flows.tsv').read_text('utf8').splitlines():
        if not line.strip() or line.startswith('#'):
            continue
        tags, ko, actions, *intent = line.split('\t')
        for key in tags.split(','):
            assert key not in index
            index[key] = len(labels)
        labels.append([ko, actions.split(), *intent])
    return labels, index


def clean(value):
    return unicodedata.normalize("NFKC", value).lower()


def compact(value):
    return re.sub('[^가-힣a-z0-9]', '', clean(value))


def fingerprint(value):
    # FNV-1a on lowercase ASCII words or normalized ASCII/Hangul name keys.
    h = 2166136261
    for c in value:
        h = ((h ^ ord(c)) * 16777619) & 0xffffffff
    return format(h, 'x')


def aliases(row):
    keys = []
    for name in row['names']:
        for prefix in [name, re.split(r'\s[-–—]|[:・·|(\[]', name)[0]]:
            value = compact(prefix)
            if 3 <= len(value) <= 64 and not value.isdecimal():
                keys.append(value)
    return set(keys)


def words(text):
    terms = re.findall('[a-z]{3,}', clean(text))
    return sorted({w for w in terms if w not in EXCLUSIONS and len(w) <= 30})


def load(directory, index):
    packages, sources = {}, []
    for scope, filename in [('repo', 'fdroid.json'), ('archive', 'archive.json')]:
        raw = (directory / filename).read_bytes()
        data = json.loads(raw)
        before = len(packages)
        for pkg, obj in sorted(data['packages'].items()):
            if pkg in packages:
                continue
            m = obj['metadata']
            categories = sorted(set(index[c] for c in m['categories'] if c in index))
            if not categories or not m.get('name', {}).get('en-US'):
                continue
            name = m['name']['en-US']
            overview = m.get('summary', {})
            summary = overview.get('en-US') or overview.get('en') or overview.get('en-GB') or ''
            # Many archived packages lack summaries. Never ship original strings.
            if not summary:
                detail = m.get('description', {}).get('en-US', '')
                summary = re.sub(r'\s+', ' ', html.unescape(re.sub('<[^<>]+>', ' ', detail))).strip()[:200]
            names = [m['name'].get(lang, '') for lang in ['en-US', 'ko', 'ko-KR']]
            pkgs = {'name': name, 'names': names, 'summary': summary,
                    'source': m.get('sourceCode', '').rstrip('/').removesuffix('.git').lower(),
                    'categories': categories, 'label': categories[0]}
            packages[pkg] = pkgs
        sources.append({'url': 'https://f-droid.org/' + scope + '/index-v2.json',
                        'sha256': hashlib.sha256(raw).hexdigest(),
                        'utc': datetime.fromtimestamp(data['repo']['timestamp']/1000, timezone.utc).isoformat(),
                        'packages': len(data['packages']), 'added': len(packages) - before})
        del raw, data
    return list(packages.values()), sources


def grouped(rows):
    # Transitive closure of repeated upstream URLs, titles and summaries.
    parent = list(range(len(rows)))
    seen = {}

    def root(i):
        while parent[i] != i:
            parent[i] = parent[parent[i]]
            i = parent[i]
        return i

    for i, row in enumerate(rows):
        for key, token in [('source', row['source']), ('name', compact(row['name'])), ('summary', compact(row['summary']))]:
            if token:
                peer = seen.setdefault((key, token), i)
                parent[root(i)] = root(peer)
    return [root(i) for i in range(len(rows))]


def reference_index(rows):
    destinations = defaultdict(set)
    for r in rows:
        for name in aliases(r):
            destinations[fingerprint(name)].add((name, r['label']))
    refs = {k: next(iter(d))[1] for k, d in destinations.items() if len(d) == 1}
    covered = sum(any(fingerprint(name) in refs for name in aliases(r)) for r in rows)
    return dict(sorted(refs.items())), covered


def fit(rows, n_categories):
    encoder = TfidfVectorizer(analyzer=words, min_df=3, binary=True, norm='l2')
    X = encoder.fit_transform([r['name'] + ' ' + r['summary'] for r in rows])
    svc = LinearSVC(C=1.5, dual=True, max_iter=3000, random_state=89)
    svc.fit(X, [r['label'] for r in rows])
    # One row per feature, retaining strong positive and negative coefficients.
    bias = [-5000] * n_categories
    for idx, b in zip(svc.classes_, svc.intercept_):
        bias[int(idx)] = round(1000*b)
    vocab = {}
    for term, i in sorted(encoder.vocabulary_.items()):
        h = fingerprint(term)
        assert h not in vocab
        coefs = svc.coef_[:, i]
        pairs = [round(1000 * encoder.idf_[i])]
        for j in np.argsort(-np.abs(coefs), kind='stable')[:12]:
            score = round(1000*coefs[j])
            if abs(score) >= 70:
                pairs.extend((int(svc.classes_[j]), score))
        vocab[h] = pairs
    return {'bias': bias, 'terms': vocab}


def infer(model, text):
    scores = np.zeros(len(model['bias']))
    length = 0.0
    vocab = model['terms']
    for word in words(text):
        x = vocab.get(fingerprint(word))
        if x is None:
            continue
        length += x[0] * x[0]
        for i in range(1, len(x), 2):
            scores[x[i]] += x[0] * x[i+1]
    if length:
        scores /= length ** .5
    scores += model['bias']
    best, runner_up = np.argsort(-scores, kind='stable')[:2]
    margin = float(scores[best] - scores[runner_up]) if length and scores[best] >= -350 else 0.0
    return (int(best) if length else -1), margin


def choose_margin(rows, labels):
    # Fit the abstention threshold inside the training groups only.
    split = GroupShuffleSplit(n_splits=1, test_size=.20, random_state=729)
    tr, va = next(split.split(rows, groups=grouped(rows)))
    model = fit([rows[i] for i in tr], len(labels))
    validation = [(rows[i]['label'], *infer(model, rows[i]['summary'])) for i in va]
    for threshold in range(100, 1601, 100):
        checks = [true == guess for true, guess, margin in validation if margin >= threshold]
        if len(checks) >= 50 and sum(checks) / len(checks) >= .72:
            return {'validation': len(va), 'threshold': threshold, 'accepted': len(checks), 'correct': sum(checks)}
    raise ValueError('No suitable threshold for this snapshot. Review the source and validation scores.')


def evaluate(rows, labels):
    groups = grouped(rows)
    split = GroupShuffleSplit(n_splits=1, test_size=.20, random_state=831)
    tr, te = next(split.split(rows, groups=groups))
    assert not set(groups[i] for i in tr).intersection(groups[i] for i in te)
    train = [rows[i] for i in tr]
    test = [rows[i] for i in te]
    calibration = choose_margin(train, labels)
    model = fit(train, len(labels))
    prior = Counter(row['label'] for row in train).most_common(1)[0][0]
    scores = Counter({'correct': 0, 'accepted': 0, 'acceptedCorrect': 0, 'majority': 0,
                      'acceptedAnyLabel': 0, 'noFeatures': 0})
    for r in test:
        # Never use the title, exact match table, or repository tags to predict at evaluation.
        predicted, margin = infer(model, r['summary'])
        accepted = margin >= calibration['threshold']
        hit = predicted == r['label']
        scores['correct'] += int(hit)
        scores['accepted'] += int(accepted)
        scores['acceptedCorrect'] += int(accepted and hit)
        scores['majority'] += int(prior == r['label'])
        scores['acceptedAnyLabel'] += int(accepted and predicted in r['categories'])
        scores['noFeatures'] += int(predicted == -1)
    return {'groups': len(set(groups)), 'train': len(train), 'test': len(test), 'calibration': calibration,
            'noEnglishText': sum(not r['summary'] for r in test), **scores}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--directory', type=Path, default=ROOT / '.local/catalog')
    args = parser.parse_args()
    labels, index = topics()
    rows, sources = load(args.directory, index)
    report = evaluate(rows, labels)
    model = fit(rows, len(labels))
    refs, covered = reference_index(rows)
    bundle = {'topics': labels, 'references': refs, 'margin': report['calibration']['threshold'], **model}
    output = ROOT / 'src/learned/catalog-weights.json'
    output.write_text(json.dumps(bundle, ensure_ascii=False, separators=(',', ':')), encoding='utf8')
    metrics = {'sources': sources, 'evaluation': report, 'production': {
        'rows': len(rows), 'uniqueEnglishTitles': len({r['name'] for r in rows}),
        'distinctLabels': len({r['label'] for r in rows}),
        'totalTopics': len(labels), 'referenceHashes': len(refs), 'rowsWithAlias': covered,
        'terms': len(model['terms']), 'bytes': output.stat().st_size,
        'sha256': hashlib.sha256(output.read_bytes()).hexdigest()}}
    serialized = json.dumps(metrics, indent=2)
    (HERE / 'metrics.json').write_text(serialized + '\n', encoding='utf8', newline='\n')
    print(serialized)


if __name__ == '__main__':
    main()
