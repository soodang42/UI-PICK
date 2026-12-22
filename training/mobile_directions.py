"""Fit mobile design retrieval from team-authored screens, never from user prompts or test votes.
Run python -m training.mobile_directions at repository root. Standard library only.
"""
import json
import math
import re
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "experiments/ui-d/screens"
MODEL = ROOT / "server/mobile_directions.json"


def grams(line):
    for run in re.findall("[가-힣a-z0-9]+", line.lower()):
        for n in (2, 3, 4):
            for i in range(len(run) - n + 1):
                yield run[i:i+n]


def family(text):
    for key, cue in [
        ("spatial", "좌표|위치|지도|항로|경로|공간|코스|경사|노선"),
        ("control", "다이얼|원형|타이머|조절|온도|녹음|계기|계측|파형"),
        ("compare", "비교|나란히|짝지|두 개|분할|대조"),
        ("schedule", "시간표|달력|일정|캘린더|타임라인|주간"),
        ("index", "모아|목록|리스트|색인|도감|격자|그리드|서랍"),
        ("progress", "상태|진행|현황|누적|목표|잔여|남은|그래프|수치|통계"),
        ("collection", "필름|사진|표지|작품|썸네일|풍경|장면|카메라"),
        ("action", "선택|입력|등록|추가|예약|찾기|조회|검색|기록"),
    ]:
        if re.search(cue, text):
            return key
    return "editorial"


def fit():
    content = json.loads((SOURCE / "manifest.json").read_text(encoding="utf8"))
    styles = json.loads((SOURCE / "visual/style-labels.json").read_text(encoding="utf8"))
    intents = json.loads(Path(__file__).with_name("mobile_intents.json").read_text(encoding="utf8"))
    visual = json.loads((ROOT / "training/visual_homes/profiles.json").read_text(encoding="utf8"))
    balance = json.loads((ROOT / "training/visual_homes/balance.json").read_text(encoding="utf8"))["profiles"]
    structure = json.loads((ROOT / "training/mobile_structure/profiles.json").read_text(encoding="utf8"))
    assert set(balance) == set(visual) == set(structure)
    assert all(len(v)==8 and all(isinstance(n,int) for n in v) for v in structure.values())
    for key, profile in visual.items():
        profile["balance"] = balance[key]
    assert set(intents) == {a["key"] for a in content["apps"]}
    assert set(visual) == {s["id"] for s in content["screens"]}
    screens = {s["id"]: s for s in content["screens"]}
    browse = dict(re.findall(r"^([a-z0-9]+):'([^']+)'", (SOURCE / "browse-data.ts").read_text(encoding="utf8"), re.M))
    groups, examples, class_df = [], [], Counter()
    for idx, app in enumerate(content["apps"]):
        refs = []
        terms = Counter()
        for slot, key in enumerate(app["variants"]):
            s = screens[key]
            assert s["appId"] == app["key"]
            # A title and features are shared by sibling screens. Count them once per class.
            for line in [s["action"], s["layout"], s["nav"], *s["steps"]]:
                terms.update(set(grams(line)))
            theme = s["theme"]
            ref = dict(form=visual[key], structure=structure[key], style=styles[app["key"]][slot], family=family(s["layout"]+" "+s["action"]),
                       bg=theme["bg"], accent=theme["accent"], ink=theme["ink"], round=int(theme["radius"][:-2]))
            assert ref["style"] in "csedb" and all(re.fullmatch("#[a-fA-F0-9]{6}",ref[k]) for k in ("bg","accent","ink"))
            refs.append(ref)
        for feature in app["features"]:
            for token in set(grams(feature)):
                terms[token] += 3
        # Hand-authored domain descriptions. These are not clicks or human preference labels.
        for token in set(grams(intents[app["key"]])):
            terms[token] += 6
        for token in set(grams(app["title"])):
            terms[token] += 8
        # Index in-app Korean copy at low weight. Ignore paths, prose comments, demo briefs and URLs.
        ui = (SOURCE / "apps" / app["key"] / "index.tsx").read_text(encoding="utf8")
        copy = " ".join(re.findall("[가-힣]{2,}", "\\n".join(line for line in ui.splitlines()
                          if "prompt" not in line and app["prompt"] not in line and not line.strip().startswith("//"))))
        extra = Counter(grams(copy))
        for token,count in extra.items():
            if count >= 2 and token not in terms:
                terms[token] = 1
        for token in set(grams(browse.get(app["key"], ""))):
            terms[token] += 1
        groups.append(dict(key=app["key"], refs=refs))
        examples.append(terms)
        class_df.update(terms.keys())
    # Class-based TF-IDF centroids, with document frequency by app rather than by sibling.
    weights = defaultdict(list)
    for idx, terms in enumerate(examples):
        vector = {k:(1+math.log(v)) * math.log((1+len(groups))/(class_df[k]+0.5)) for k,v in terms.items()}
        norm = math.sqrt(sum(v*v for v in vector.values()))
        for token,value in vector.items():
            c = round(10000 * value/norm * (len(token)/2)**0.65)
            if c:
                weights[token].extend([idx,c])
    result = dict(version=2, groups=groups, weights=dict(sorted(weights.items())))
    MODEL.write_text(json.dumps(result,ensure_ascii=False,separators=(",",":"))+"\n",encoding="utf-8",newline="\n")
    from server.mobile_directions import rank
    # Descriptions are excluded from fitting but come from the same authors and app identities.
    ranks = []
    for i, app in enumerate(content["apps"]):
        ordered = rank(app["prompt"], result)
        ranks.append(ordered.index(i) + 1 if ordered and i in ordered else len(groups) + 1)
    print(f"{len(groups)} apps, {len(screens)} directions, {len(weights)} learned terms")
    print("Internal description retrieval only (not an aesthetic or unseen-domain test):",
          f"first {ranks.count(1)}/{len(ranks)}, top3 {sum(r <= 3 for r in ranks)}/{len(ranks)}")


if __name__ == "__main__":
    fit()
