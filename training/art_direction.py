"""Export aggregate visual directions for highly rated web screens, train split only."""
import json
from web_appeal import ROOT, DATA, features, np
from sklearn.cluster import KMeans
from sklearn.preprocessing import StandardScaler


def train():
    with np.load(DATA/"pixels.npz") as batch:
        tr=batch["train"]
        images=batch["images"][tr]
        scores=batch["y"][tr]
    # Descriptors summarize luminance, contrast, color mass and detail. No
    # individual training colors, coordinate lists or content enter prompts.
    x=np.stack([features(img) for img in images])
    grid=x[:,41:].reshape(-1,3,3,3)
    def summarize(i):
        block=grid[:,i]
        return np.stack([block.mean(axis=2)[:,0]-block.mean(axis=2)[:,2],
                         block.mean(axis=1)[:,0]-block.mean(axis=1)[:,2],
                         block.std(axis=(1,2))],axis=1)
    vectors=np.column_stack([x[:,[0,1,2,8,10,25]],summarize(0),summarize(1),summarize(2)])
    scaler=StandardScaler().fit(vectors)
    z=scaler.transform(vectors).clip(-3,3)
    selected=scores>=np.quantile(scores,.75)
    km=KMeans(n_clusters=8,random_state=82,n_init=30).fit(z[selected])
    results=[]
    for i in range(km.n_clusters):
        chosen=km.labels_==i
        results.append(dict(n=int(chosen.sum()),score=round(float(scores[selected][chosen].mean()),3),
                            center=km.cluster_centers_[i].round(3).tolist()))
    data=dict(train=len(tr),selected=int(selected.sum()),groups=results)
    (ROOT/"server/art_direction.json").write_text(json.dumps(data,indent=1)+"\n",encoding="utf8")
    print(data["train"],data["selected"],[s["n"] for s in results])


if __name__=="__main__":
    train()
