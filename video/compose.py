"""Builds the intro video: recorded site footage + title cards + narration subtitles + mixed audio.

Inputs (all made by the other scripts in video/):
  build/demo, build/describe   recordings (video/rec.cjs)
  build/cards/*.png            title cards (video/cards.cjs)
  build/voice/nNN.wav          narration (video/narrate.ts)
Output: build/out/intro.mp4 (+ timeline.json for review)
Run from the repo root: python video/compose.py [--atempo 1.0] [--preview SECONDS]
"""
import argparse
import bisect
import json
import math
import re
import subprocess
import wave
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent
B = ROOT / 'build'
W, H, FPS = 1920, 1080, 30
DEMO_AUDIO = ROOT.parent / 'public'
GROUND = (244, 247, 251)

# ---------- sources ----------

class Rec:
    def __init__(self, name):
        self.dir = B / name
        m = json.loads((self.dir / 'meta.json').read_text(encoding='utf-8'))
        t0 = m['frames'][0]['t']
        self.files = [f['f'] for f in m['frames']]
        self.ts = [f['t'] - t0 for f in m['frames']]
        self.marks = {k['name']: k['t'] - t0 for k in m['marks']}
        self.audio = [(a['src'].split('/demo/')[-1], a['t'] - t0) for a in m['audio']]
        self._cache = (None, None)

    def frame(self, t):
        i = max(0, bisect.bisect_right(self.ts, t) - 1)
        if self._cache[0] != i:
            self._cache = (i, Image.open(self.dir / 'frames' / self.files[i]).convert('RGB'))
        return self._cache[1]


def dur_of(path):
    out = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', str(path)], capture_output=True, text=True)
    return float(out.stdout.strip())


# ---------- narration + subtitles ----------

def pauses(path):
    """Midpoints of the pauses inside a clip (silencedetect)."""
    err = subprocess.run(['ffmpeg', '-i', str(path), '-af', 'silencedetect=n=-35dB:d=0.15', '-f', 'null', '-'], capture_output=True, text=True).stderr
    st = [float(x) for x in re.findall(r'silence_start: ([\d.]+)', err)]
    en = [float(x) for x in re.findall(r'silence_end: ([\d.]+)', err)]
    return [(s + e) / 2 for s, e in zip(st, en)]


def split_text(text, limit=19):
    """Subtitle chunks: break at sentence marks, then at commas when a chunk runs long."""
    out = []
    for sent in [s for s in re.split(r'(?<=[。；：！])|(?<=？)(?!」)', text) if s]:
        if len(sent) <= limit:
            out.append(sent)
            continue
        cur = ''
        for piece in [p for p in re.split(r'(?<=，)', sent) if p]:
            if cur and len(cur) + len(piece) > limit:
                out.append(cur)
                cur = ''
            cur += piece
        if cur:
            out.append(cur)
    return [re.sub(r'[。，；：]$', '', c) for c in out]


def chunk_times(path, chunks, length):
    """Start of each chunk inside the clip: character-proportional, snapped to the nearest pause."""
    ps = [p for p in pauses(path) if 0.3 < p < length - 0.3]
    total = sum(len(c) for c in chunks)
    starts, acc = [0.0], 0
    for c in chunks[:-1]:
        acc += len(c)
        est = length * acc / total
        near = min(ps, key=lambda p: abs(p - est), default=None)
        starts.append(near if near is not None and abs(near - est) < 1.0 and near > starts[-1] + 0.5 else est)
    return starts


def prepare_voice(atempo):
    script = json.loads((ROOT / 'narration.json').read_text(encoding='utf-8'))
    out = B / 'voice_t'
    out.mkdir(exist_ok=True)
    lines = {}
    for l in script['lines']:
        src, dst = B / 'voice' / f"{l['id']}.wav", out / f"{l['id']}.wav"
        af = 'silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse'
        if abs(atempo - 1) > 1e-3:
            af += f',atempo={atempo}'
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(src), '-af', af, '-ar', '48000', str(dst)], check=True)
        length = dur_of(dst)
        chunks = split_text(l['text'])
        lines[l['id']] = {'file': dst, 'len': length, 'chunks': chunks, 'starts': chunk_times(dst, chunks, length)}
    return lines


# ---------- timeline ----------

def build_timeline(V, demo, desc):
    segs, narr, clips = [], [], []
    state = {'t': 0.0, 'voice_end': 0.0}
    D = demo.marks

    def say(nid, at):
        start = max(at, state['voice_end'] + 0.2)
        narr.append({'id': nid, 'start': start})
        state['voice_end'] = start + V[nid]['len']
        return start

    def card(img, dur=None, until=None, pad=0.6, xfade=0.5, zoom=None):
        start = state['t']
        if until is not None:
            dur = max(dur or 0, state['voice_end'] + pad - start) if until == 'voice' else until - start
        segs.append({'kind': 'card', 'img': img, 'start': start, 'dur': dur, 'xfade': xfade, 'zoom': zoom})
        state['t'] = start + dur
        return start

    def rec(r, a, b, speed=1.0, xfade=0.0, mute=(), zoom=None, audio=True):
        start = state['t']
        dur = (b - a) / speed
        segs.append({'kind': 'rec', 'rec': r, 'a': a, 'b': b, 'speed': speed, 'start': start, 'dur': dur, 'xfade': xfade, 'zoom': zoom})
        if audio and speed == 1.0:
            for f, t in r.audio:
                if a <= t < b and f not in mute:
                    clips.append({'file': f, 'start': start + t - a, 'max': b - t})
        state['t'] = start + dur
        return start

    def hold(r, at, dur=None, pad=0.5, zoom=None, xfade=0.0):
        start = state['t']
        if dur is None:
            dur = max(0.3, state['voice_end'] + pad - start)
        segs.append({'kind': 'rec', 'rec': r, 'a': at, 'b': at, 'speed': 1.0, 'start': start, 'dur': dur, 'xfade': xfade, 'zoom': zoom})
        state['t'] = start + dur
        return start

    def src_time(seg_start, a, speed, src):
        return seg_start + (src - a) / speed

    # 1. Hook: what you said vs. what the child heard
    say('n01', 0.6)
    card('hook-a', dur=2.4, xfade=0)
    card('hook-b', until='voice', pad=0.7, xfade=0.6)
    # 2. Tapping experiment: 2.5% appears with 「結果……」
    s = state['t']
    say('n02', s + 0.4)
    reveal = narr[-1]['start'] + V['n02']['starts'][-2]
    card('tap-a', until=reveal, xfade=0.5)
    say('n03', 0)
    card('tap-b', until='voice', pad=0.6, xfade=0.4)
    # 3. Brand
    say('n04', state['t'] + 0.3)
    card('brand', until='voice', pad=0.3, xfade=0.5)
    # 4. Home → own topic → prompt + guess (sped up)
    s = rec(demo, 0.8, 19.6, speed=2.0, xfade=0.5)
    say('n05', src_time(s, 0.8, 2.0, D['own'] - 0.3))
    say('n06', src_time(s, 0.8, 2.0, D['guess'] - 0.6))
    # 5. First try: lines 1–3 with their voice; line 4 rolls in silently under the explanation
    hold(demo, 19.9, dur=0.2)
    say('n07', state['t'])
    hold(demo, 19.9, pad=0.3)
    s = rec(demo, 19.9, 44.6, mute=('09e4961a6961.ogg',))
    say('n08', src_time(s, 19.9, 1.0, 37.7))
    hold(demo, 44.6, pad=0.5, zoom=((0, 0, 1920), (700, 180, 1180)))
    # 6. Report: clearest sentence first, then what the child heard (the app's own TTS)
    s = rec(demo, D['s2'], 55.0, xfade=0.3)
    say('n09', s + 0.5)
    say('n10', state['voice_end'] + 0.3)
    hold(demo, 55.0, pad=0.2)
    rec(demo, 55.0, 66.9, zoom=((0, 0, 1920), (0, 120, 1280)))
    # 7. Second try → compare → word card
    rec(demo, 66.9, 71.2, speed=2.0)
    say('n11', state['t'] + 0.1)
    hold(demo, 71.2, pad=0.2)
    rec(demo, 71.2, 78.6)
    s = rec(demo, D['s4'], 94.0, xfade=0.4)
    say('n12', s + 0.4)
    hold(demo, 94.0, pad=0.2)
    s = rec(demo, 94.0, 100.5)
    say('n13', src_time(s, 94.0, 1.0, D['card'] + 0.2))
    hold(demo, 100.5, pad=0.6)
    # 8. Mode 2 (a real run: synthetic voice into a fake mic, live AI)
    Dd = desc.marks
    s = rec(desc, Dd['prompt'] + 0.3, Dd['live'] - 0.2, xfade=0.5)
    say('n14', s + 0.3)
    rec(desc, 12.3, 29.5, speed=2.0)
    rec(desc, Dd['report'] + 2.0, Dd['report'] + 6.5, xfade=0.3)
    # 9. Two models
    say('n15', state['t'] + 0.5)
    card('ai-a', until='voice', pad=0.1, xfade=0.5)
    say('n16', state['t'] + 0.1)
    card('ai-b', until='voice', pad=0.6, xfade=0.4)
    # 10. 三好四給
    say('n17', state['t'] + 0.4)
    card('sanhao', until='voice', pad=0.6, xfade=0.5)
    # 11. End
    say('n18', state['t'] + 0.5)
    card('end', until='voice', pad=2.0, xfade=0.5)
    return segs, narr, clips, state['t']


# ---------- video ----------

def ease(x):
    return 0.5 - 0.5 * math.cos(math.pi * min(1, max(0, x)))


def zoomed(img, zoom, p):
    if not zoom:
        return img
    (x0, y0, w0), (x1, y1, w1) = zoom
    k = ease(p)
    x, y, w = x0 + (x1 - x0) * k, y0 + (y1 - y0) * k, w0 + (w1 - w0) * k
    if w >= W - 0.5:
        return img
    h = w * H / W
    return img.resize((W, H), Image.BICUBIC, box=(x, y, x + w, y + h))


def subtitle_img(text, font):
    pad_x, pad_y = 34, 14
    l, t, r, b = font.getbbox(text)
    im = Image.new('RGBA', (r - l + pad_x * 2, 40 + pad_y * 2 + 8), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle((0, 0, im.width - 1, im.height - 1), radius=18, fill=(15, 30, 58, 225))
    d.text((pad_x - l, pad_y + 2), text, font=font, fill=(255, 255, 255, 255))
    return im


def render(segs, subs, total, out, preview=None):
    cards = {}
    font = ImageFont.truetype('C:/Windows/Fonts/msjhbd.ttc', 42)
    sub_imgs = [(s['start'], s['end'], subtitle_img(s['text'], font)) for s in subs]
    n = int(round((preview or total) * FPS))
    ff = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
                           '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-pix_fmt', 'yuv420p', str(out)], stdin=subprocess.PIPE)

    def seg_frame(sg, t):
        lt = t - sg['start']
        if sg['kind'] == 'card':
            if sg['img'] not in cards:
                cards[sg['img']] = Image.open(B / 'cards' / f"{sg['img']}.png").convert('RGB')
            img = cards[sg['img']]
        else:
            img = sg['rec'].frame(min(sg['b'], sg['a'] + lt * sg['speed']))
        return zoomed(img, sg['zoom'], lt / sg['dur'] if sg['dur'] else 1)

    si = 0
    for i in range(n):
        t = i / FPS
        while si + 1 < len(segs) and t >= segs[si + 1]['start']:
            si += 1
        sg = segs[si]
        img = seg_frame(sg, t)
        if sg['xfade'] and si > 0 and t - sg['start'] < sg['xfade']:
            prev = seg_frame(segs[si - 1], sg['start'] - 1e-3)
            img = Image.blend(prev, img, ease((t - sg['start']) / sg['xfade']))
        cur = [s for s in sub_imgs if s[0] <= t < s[1]]
        if cur:
            img = img.copy()
            im = cur[-1][2]
            img.paste(im, ((W - im.width) // 2, H - 58 - im.height), im)
        ff.stdin.write(img.tobytes())
    ff.stdin.close()
    ff.wait()


# ---------- audio ----------

def music(total, path, sr=48000):
    """Soft original pad + sparse plucks (I–vi–IV–V in C), synthesized here; ducked under voices in the mix."""
    t = np.arange(int(total * sr)) / sr
    out = np.zeros((len(t), 2))
    bar = 4.0
    chords = [[48, 55, 64, 71], [45, 52, 60, 67], [41, 48, 57, 64], [43, 50, 59, 62]]
    hz = lambda m: 440 * 2 ** ((m - 69) / 12)
    for k in range(int(total / bar) + 1):
        notes = chords[k % 4]
        s0, s1 = int(k * bar * sr), min(len(t), int((k + 1) * bar * sr + sr))
        if s0 >= len(t):
            break
        tt = t[s0:s1] - k * bar
        env = np.minimum(1, tt / 1.2) * np.exp(-np.maximum(0, tt - bar) / 0.4)
        for j, m in enumerate(notes):
            tone = np.sin(2 * np.pi * hz(m) * tt) + 0.25 * np.sin(4 * np.pi * hz(m) * tt)
            pan = 0.35 + 0.1 * j
            out[s0:s1, 0] += 0.05 * env * tone * (1 - pan)
            out[s0:s1, 1] += 0.05 * env * tone * pan
        for q in range(4):  # one pluck per beat, up the chord
            p0 = int((k * bar + q) * sr)
            if p0 >= len(t):
                break
            pt = np.arange(min(int(1.5 * sr), len(t) - p0)) / sr
            f = hz(notes[q % 4] + 12)
            pl = np.sin(2 * np.pi * f * pt) * np.exp(-pt / 0.35) * np.minimum(1, pt / 0.005)
            out[p0:p0 + len(pt), q % 2] += 0.045 * pl
            out[p0:p0 + len(pt), 1 - q % 2] += 0.025 * pl
    fade = np.minimum(1, np.minimum(t / 1.5, (total - t) / 2.5))[:, None]
    out = np.clip(out * fade, -1, 1)
    with wave.open(str(path), 'wb') as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(sr)
        w.writeframes((out * 32767).astype('<i2').tobytes())


def mix(V, narr, clips, total, video, out):
    mpath = B / 'out' / 'music.wav'
    music(total, mpath)
    inputs, filters, labels = ['-i', str(video), '-i', str(mpath)], [], []
    k = 2
    for n in narr:
        inputs += ['-i', str(V[n['id']]['file'])]
        ms = int(n['start'] * 1000)
        filters.append(f'[{k}:a]aresample=48000,pan=stereo|c0=c0|c1=c0,adelay={ms}|{ms}[v{k}]')
        labels.append(f'[v{k}]')
        k += 1
    for c in clips:
        inputs += ['-i', str(DEMO_AUDIO / 'demo' / c['file'])]
        ms = int(c['start'] * 1000)
        filters.append(f"[{k}:a]atrim=0:{c['max']:.3f},aresample=48000,pan=stereo|c0=c0|c1=c0,volume=1.0,adelay={ms}|{ms}[v{k}]")
        labels.append(f'[v{k}]')
        k += 1
    filters.append(f"{''.join(labels)}amix=inputs={len(labels)}:normalize=0:duration=longest,apad=whole_dur={total:.3f},atrim=0:{total:.3f},asplit=2[voice][key]")
    filters.append('[1:a]volume=0.9[mus]')
    filters.append('[mus][key]sidechaincompress=threshold=0.015:ratio=10:attack=30:release=600[duck]')
    filters.append('[voice][duck]amix=inputs=2:normalize=0,loudnorm=I=-16:TP=-1.5:LRA=11[aout]')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', *inputs, '-filter_complex', ';'.join(filters), '-map', '0:v', '-map', '[aout]',
                    '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-shortest', '-movflags', '+faststart', str(out)], check=True)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--atempo', type=float, default=1.0)
    ap.add_argument('--preview', type=float, default=None, help='render only the first N seconds of picture')
    ap.add_argument('--plan', action='store_true', help='print the timeline only')
    args = ap.parse_args()
    (B / 'out').mkdir(exist_ok=True)
    V = prepare_voice(args.atempo)
    demo, desc = Rec('demo'), Rec('describe')
    segs, narr, clips, total = build_timeline(V, demo, desc)
    subs = []
    for n in narr:
        v = V[n['id']]
        st = [n['start'] + s for s in v['starts']] + [n['start'] + v['len'] + 0.25]
        subs += [{'text': c, 'start': st[i], 'end': st[i + 1]} for i, c in enumerate(v['chunks'])]
    plan = {'total': total, 'segments': [{k: (v if k != 'rec' else str(v.dir.name)) for k, v in s.items()} for s in segs], 'narration': narr, 'clips': clips, 'subtitles': subs}
    (B / 'out' / 'timeline.json').write_text(json.dumps(plan, ensure_ascii=False, indent=1), encoding='utf-8')
    print(f'total {total:.1f}s  segments {len(segs)}  narration {len(narr)}  clips {len(clips)}  subtitles {len(subs)}')
    if args.plan:
        return
    vid = B / 'out' / 'video.mp4'
    render(segs, subs, total, vid, args.preview)
    if not args.preview:
        mix(V, narr, clips, total, vid, B / 'out' / 'intro.mp4')
        print('done', B / 'out' / 'intro.mp4')


if __name__ == '__main__':
    main()
