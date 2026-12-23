"""Builds documentation/demo-video.mp4 from script.json: speech (Kokoro, offline), frames (headless Chromium), then ffmpeg.

Usage: python3 build.py MODEL_DIR WORK_DIR OUT.mp4
MODEL_DIR holds kokoro-v1.0.onnx and voices-v1.0.bin from github.com/thewh1teagle/kokoro-onnx releases.
Needs: pip install kokoro-onnx soundfile, npm playwright, ffmpeg.
"""
import json, os, subprocess, sys
import numpy as np, soundfile as sf
from kokoro_onnx import Kokoro
here = os.path.dirname(os.path.abspath(__file__)); models, work, out = sys.argv[1:4]; os.makedirs(work, exist_ok=True)
script = json.load(open(f'{here}/script.json')); k = Kokoro(f'{models}/kokoro-v1.0.onnx', f'{models}/voices-v1.0.bin')
FPS, RATE, audio, times, t = 15, 24000, [], [], 0.0
for scene in script:
    for j, beat in enumerate(scene['beats']):
        said, _ = k.create(beat['say'], voice='af_heart', speed=0.95, lang='en-us')
        lead, tail = (0.7 if j == 0 else 0.25), 0.45
        n = round((lead + len(said) / RATE + tail) * FPS) * RATE // FPS  # whole frames, so sound and picture stay together
        clip = np.zeros(n, np.float32); a = int(lead * RATE); clip[a:a + len(said)] = said[:n - a]
        audio.append(clip); times.append(n / RATE); t += n / RATE
sf.write(f'{work}/voice.wav', np.concatenate(audio), RATE); json.dump(times, open(f'{work}/times.json', 'w')); print('seconds', round(t, 1))
def stamp(s): return '%02d:%02d:%06.3f' % (s // 3600, s % 3600 // 60, s % 60)
with open(out.replace('.mp4', '.vtt'), 'w') as f:
    f.write('WEBVTT\n\n'); s = 0
    for beat, d in zip([b for c in script for b in c['beats']], times): f.write(f"{stamp(s)} --> {stamp(s + d)}\n{beat.get('cap', beat['say'])}\n\n"); s += d
subprocess.run(['node', f'{here}/frames.cjs', f'{work}/times.json', f'{work}/frames', str(FPS)], check=True)
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', str(FPS), '-i', f'{work}/frames/%05d.jpg', '-i', f'{work}/voice.wav', '-af', 'loudnorm=I=-16:TP=-1.5', '-c:v', 'libx264', '-crf', '22', '-preset', 'medium',
                '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
                '-tune', 'animation', '-refs', '4', '-level', '4.0', '-r', '30', '-c:a', 'aac', '-ar', '48000', '-b:a', '128k', '-movflags', '+faststart', '-shortest', out], check=True)
