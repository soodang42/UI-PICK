"""Re-encode the browser's sparse MP4 for ordinary players. Only local files are used."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import subprocess

parser = argparse.ArgumentParser()
parser.add_argument('--ffmpeg', default='ffmpeg')
parser.add_argument('--vlc', help='optional Windows path to vlc.exe')
parser.add_argument('--full-hd', action='store_true')
options = parser.parse_args()
resolution = '1920x1080' if options.full_hd else '1600x900'
folder = Path(__file__).resolve().parents[4] / '.local' / ('day12-fhd' if options.full_hd else 'day12')
src = folder / 'UI-PICK-mobile.mp4'
dest = folder / 'UI-PICK-demo.mp4'
run = json.loads((folder / 'run.json').read_text('utf-8'))
assert not run['errors'] and run['actions']
def call(args):
    result = subprocess.run(args, check=True, capture_output=True, timeout=320,
                            cwd=folder, creationflags=getattr(subprocess, 'CREATE_NO_WINDOW', 0))
    return result.stderr.decode('utf-8', errors='replace')

cmd = [options.ffmpeg, '-hide_banner', '-nostdin', '-loglevel', 'error', '-xerror']
call(cmd + ['-i', src.name, '-an', '-vf', 'fps=15,format=yuv420p',
            '-threads', '3', '-c:v', 'libx264', '-crf', '16', '-preset', 'veryfast',
            '-g', '30', '-movflags', '+faststart', '-map_metadata', '-1', '-y', dest.name])
detail = call([options.ffmpeg, '-hide_banner', '-nostdin', '-i', dest.name, '-xerror',
               '-threads', '3', '-f', 'null', '-'])
assert resolution in detail and '15 fps' in detail and 'Audio:' not in detail
h, m, s = re.search(r'Duration: (\d+):(\d+):([\d.]+)', detail).groups()
length = int(h) * 3600 + int(m) * 60 + float(s)
assert 20 < length <= 300 and abs(length-run['durationMs']/1000) < 3
info = dict(resolution=resolution, durationSeconds=length, source=run['source'], framesPerSecond=15,
            file=dest.name, bytes=dest.stat().st_size,
            sha256=hashlib.sha256(dest.read_bytes()).hexdigest(), audio=False)
if options.vlc:
    log = folder / ('vlc-'+info['sha256'][:10]+'.log')
    call([options.vlc, '--ignore-config', '--no-one-instance', '--intf=dummy',
          '--no-media-library', '--no-audio', '--no-osd', '--avcodec-hw=none',
          '--no-video-title-show', '--vout=dummy', '--verbose=2', '--file-logging',
          '--logfile='+log.name, '--play-and-exit', dest.name])
    lines = log.read_text('utf-8',errors='ignore')
    assert 'EOF reached' in lines and resolution in lines and 'dropping frame' not in lines
    info['vlcPlayback'] = 'EOF'
(folder/'playback.json').write_text(json.dumps(info,indent=2)+'\n', encoding='utf8')
print(info)
