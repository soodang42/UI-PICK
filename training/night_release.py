"""Verify a frozen night-training checkpoint before an optional local export.

This does not make a request, change a running service or commit anything.
"""
import argparse
from pathlib import Path

from server import atelier_online as a
from training import night_train as nt


def verify(number,folder=nt.OUT):
    if number not in (1,2,3):
        raise ValueError("Expected one of three stages")
    test=nt.read(folder/f"stage-{number}.json")
    if test.get("eligible") is not True or test.get("stage")!=number:
        raise ValueError("No eligible release")
    frozen=nt.read(folder/f"frozen-{number}.json")
    packet=frozen["packet"]
    baseline=nt.read(folder/"baseline.json")
    if (nt.sha(packet)!=test["model"] or test["epochs"]!=frozen["epochs"]
            or not a.improved(None,baseline) or not a.improved(baseline,packet)
            or not a.improved(None,packet)):
        raise ValueError("Wrong calibration snapshot")
    # Repeat only to check the digest of the already frozen result. This
    # function has no fitting path and cannot select a different candidate.
    train,split=nt.sources()
    evidence,signature,n=nt.exercises([split[number+1]]," / probe-"+str(number))
    scores=nt.compare(baseline,packet,evidence)
    if (n!=12*nt.BATCH or test["test_n"]!=n or signature!=test["digest"]
            or scores["average_gain"]<=1e-5 or min(scores["delta"].values())<-.002
            or any(abs(test["scores"]["delta"][k]-v)>1e-8 for k,v in scores["delta"].items())):
        raise ValueError("Independent holdout check failed")
    return packet


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("stage",type=int,choices=[1,2,3])
    parser.add_argument("--export",action="store_true")
    args=parser.parse_args()
    packet=verify(args.stage)
    output=Path(__file__).resolve().parents[1]/"server/atelier_release.json"
    if output.exists():
        previous=nt.read(output)
        if previous==packet:
            print("Already active",nt.sha(packet))
            return
        if not a.improved(previous,packet):
            raise ValueError("Does not improve the existing release")
    if args.export:
        nt.save(output,packet)
    print("Exported" if args.export else "Verified",nt.sha(packet))


if __name__=="__main__":
    main()
