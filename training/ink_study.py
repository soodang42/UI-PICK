"""python -m training.ink_study (Pillow needed only for local training).

Learn how shadow, light and highlight relate to the accent and ink coverage.
No pixels, text or source membership are in the shipped model.
"""
import json
import math
from pathlib import Path
from statistics import mean

from server.open_palette import to_lab
from training.visual_brief import fit

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "server" / "ink_study.json"


def average(pixels):
    return [mean(channel) for channel in zip(*pixels)]


def sample(crop):
    # Oklab in 100-unit scale. Robust percentile bands of the whole picture
    # retain colour casts, while discarding extreme white borders and specks.
    thumb = crop.resize((72,72))
    pixels = thumb.get_flattened_data() if hasattr(thumb,"get_flattened_data") else thumb.getdata()
    labs = sorted(tuple(100*c for c in to_lab(pixel)) for pixel in pixels)
    def band(lo,hi):
        return average(labs[int(lo*len(labs)):int(hi*len(labs))])
    shadow, light, glint = band(.025,.12), band(.60,.76), band(.91,.985)
    density = 100*mean(p[0] < (shadow[0]+glint[0])/2 for p in labs)
    # Avoid averaging a blue subject with its complementary orange detail.
    vivid = sorted(labs,key=lambda p:math.hypot(*p[1:]))[-len(labs)//8:]
    wheel = [[] for _ in range(12)]
    for p in vivid:
        wheel[round(math.atan2(p[2],p[1])*6/math.pi)%12].append(p)
    k = max(range(12),key=lambda i:sum(len(wheel[j%12]) for j in (i-1,i,i+1)))
    accent = average(wheel[k-1]+wheel[k]+wheel[(k+1)%12])
    hue = math.atan2(accent[2],accent[1])
    return ([100*math.cos(hue),100*math.sin(hue),accent[0],math.hypot(*accent[1:]),
             density] + shadow + light + glint)


def rows():
    from PIL import Image
    for name,n in [("daily",4),("sea",3),("sport",3)]:
        with Image.open(ROOT/"src"/"media"/(name+".webp")) as image:
            sheet = image.convert("RGB")
            for j in range(n):
                for i in range(n):
                    inset = .025
                    bounds = (round((i+inset)*sheet.width/n),round((j+inset)*sheet.height/n),
                              round((i+1-inset)*sheet.width/n),round((j+1-inset)*sheet.height/n))
                    yield sample(sheet.crop(bounds))


def learn(examples):
    examples = list(examples)
    model = fit(examples)
    # Learn a smoothed circular hue distribution rather than a uniform wheel.
    model["mass"] = [round(mean(math.exp(5*((row[0]*math.cos(i*math.pi/18)+
                        row[1]*math.sin(i*math.pi/18))/100-1)) for row in examples),6)
                     for i in range(36)]
    return model


if __name__ == "__main__":
    model = learn(rows())
    OUT.write_text(json.dumps(model,indent=1)+"\n",encoding="utf8")
    print(model["n"], "tiles, mean Oklab statistics", [round(x,2) for x in model["mean"]])
