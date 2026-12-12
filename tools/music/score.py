"""Northbound / 北行. Original interactive score for Archipelago Frontline.
Three sample-aligned stems; 24 bars in D minor, 4/4, 96 bpm. Render offline.
"""
import math
import subprocess
from functools import cache

import numpy as np

from samples import CACHE, HERE, LIB

OUT = HERE.parents[1] / "assets" / "music"
SR = 48000
BEAT = 60 / 96
BAR = 4 * BEAT
N = int(24 * BAR * SR)
STEREO = np.array([-1., 1.], dtype=np.float32)
# Centre of each section in the live room; negative is stage right.
PAN = dict(violin=-.42, viola=-.18, cello=.33, bass=.11, harp=-.27,
           horn=-.08, forte=-.12, bones=.15, short=.26, spicc=-.27)
SUSTAIN = {"violin", "viola", "cello", "bass", "horn", "forte", "bones"}


def samples(seconds):
    return round(SR * seconds)


def time(seconds):
    return np.arange(samples(seconds)) / SR


def hz(note):
    return 440 * 2 ** ((note - 69) / 12)


def curve(t):
    return .5 - .5 * np.cos(np.pi * np.clip(t, 0, 1))


@cache
def take(name, root):
    path = CACHE / LIB[name][str(root)]
    wave = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", str(path), "-t", "7", "-ar", str(SR),
         "-ac", "2", "-f", "f32le", "-"], check=True, stdout=subprocess.PIPE
    ).stdout
    v = np.frombuffer(wave, dtype="<f4").reshape(-1, 2)
    onset = np.argmax(np.max(abs(v), axis=1) > .028 * np.max(abs(v)))
    v = v[max(0, onset - samples(.005)):]
    # Peak short-window power evens out dynamics across microphones and notes.
    frame = samples(.085)
    a = v[:len(v) // frame * frame].reshape(-1, frame * 2)
    return v / np.sqrt((a * a).mean(axis=1).max())


def hall(seed):
    """Early side-wall reflections and a dark, dense, decorrelated late field."""
    rand = np.random.default_rng(seed)
    t = time(3.8)
    tail = rand.standard_normal(len(t)) * curve((t - .041) / .09) * np.exp(-2.31 * t)
    taps = np.fft.rfftfreq(len(t), 1 / SR)
    tail = np.fft.irfft(np.fft.rfft(tail) / (1 + (taps / 3420) ** 1.7))
    tail *= .89 / np.linalg.norm(tail)
    for loc, gain in [(.033, .29), (.061, -.219), (.099, .168), (.155, .12)]:
        tail[samples(loc * rand.uniform(.84, 1.14))] += gain
    return tail


class Section:
    def __init__(self, seed):
        self.dry = np.zeros((N, 2), dtype=np.float32)
        self.aux = np.zeros(N, dtype=np.float32)
        self.r = np.random.default_rng(seed)

    def insert(self, wave, start, gain, pan, send):
        """Circular placement also carries pickups and reverb across bar 24."""
        pos = samples(start) % N
        v = wave * gain
        if v.ndim == 1:
            v = v[:, None]
        stereo = v * np.sqrt(1 + STEREO * pan)
        mono = v.mean(axis=1) * send
        split = min(N - pos, len(wave))
        self.dry[pos:pos+split] += stereo[:split]
        self.aux[pos:pos+split] += mono[:split]
        if split < len(wave):
            self.dry[:len(wave)-split] += stereo[split:]
            self.aux[:len(wave)-split] += mono[split:]

    def note(self, name, beat, key, beats, gain, send=.39, *, pan=None, swell=.3, delay=0.):
        root = min(map(int, LIB[name]), key=lambda n: abs(n-key))
        sample = take(name, root)
        cents = self.r.uniform(-.036, .036)
        rate = 2 ** ((key + cents - root) / 12)
        length = beats * BEAT
        legato = name in SUSTAIN
        fade = min(.3, length * .28) if legato else min(.135, length * .38)
        attack = min(length * .37, .086 + swell * .19) if legato else .005
        t = time(min((len(sample) - 2) / rate / SR, length + fade))
        x = np.minimum(len(sample) - 2, t * rate * SR)
        k = x.astype(int)
        v = sample[k] + (sample[k+1] - sample[k]) * (x-k)[:, None]
        end = len(t) / SR
        envelope = curve(t / attack) * curve((end-t) / (fade * (1.37 if legato else 1.)))
        if legato:
            envelope *= (1. - swell * np.cos(np.pi * np.minimum(1., t / length)))
        lag = self.r.uniform(-.011, .011) + delay
        if legato:
            lag -= attack * .45
        self.insert(v * envelope[:, None], BEAT * beat + lag, gain,
                    PAN.get(name, 0) if pan is None else pan, send)

    def hit(self, name, beat, gain, transpose=0, pan=0, send=.31, span=4):
        self.note(name, beat, 60 + transpose, span, gain, send, pan=pan, delay=-.012)

    def pad(self, beat, key, gain):
        t = time(3.925)
        envelope = curve(t/.87) * curve((3.925-t)/1.22)
        phase = t * hz(key) * math.tau
        for s in [-1, 1]:
            osc = phase * (1 + .002 * s) + .19 * np.sin(t * 2.3)
            v = np.sin(osc) + .37 * np.sin(2 * osc) + .163 * np.sin(3 * osc + .8)
            v += .067 * np.sin(5 * osc) + .035 * np.sin(7 * osc + np.sin(t * 1.17) * 2)
            self.insert(v * envelope, beat * BEAT - .55, gain, .63*s, .19)

    def pulse(self, beat, key, gain, length=.46):
        t = time(length)
        phase = math.tau * hz(key) * t + .26 * (1 - np.exp(-t * 91))
        body = np.sin(phase) + .66*np.sin(phase*2) + .284*np.sin(phase*3)
        v = np.tanh(body * 1.46) * np.exp(-t * 5.4)
        self.insert(v * curve(t/.009) * curve((length-t)/.11), beat*BEAT, gain, 0., .09)

    def impact(self, beat, strength):
        t = time(2.275)
        phase = math.tau * (36.72*t + 1.93*(1.-np.exp(-19.*t)))
        sound = (np.sin(phase) + .32*np.sin(2*phase)) * np.exp(-t * 3) * curve(t/.008)
        self.insert(sound * curve((2.275 - t)/.42), beat*BEAT, strength, 0., .22)
        self.hit("large", beat, .56*strength, -3., send=.52)
        self.hit("metal", beat, .057*strength, -17., .22, .97, 3)

    def write(self, name, power, ending=False):
        taps = np.fft.rfftfreq(N, 1/SR)
        tone = 1 / (1 + (27 / np.maximum(.5, taps))**4)
        tone *= 1 - .25 * np.exp(-((taps - 307) / 149) ** 2)
        # Reserve some space for game UI, voices and foley.
        tone *= 1 - .19 * np.exp(-((taps - 3400) / 1310) ** 2)
        for side in (0, 1):
            reverb = np.fft.rfft(self.aux) * np.fft.rfft(hall(213 + side), N)
            spectrum = reverb + np.fft.rfft(self.dry[:, side])
            self.dry[:, side] = np.fft.irfft(spectrum * tone)
        if ending:
            v = self.dry[samples(1):samples(8)]
            v *= curve((7-time(7))/.97)[:, None]
        else:
            v = self.dry
        v *= power / np.sqrt((v*v).mean())
        v = .931 * np.tanh(v/.931)
        OUT.mkdir(exist_ok=True, parents=True)
        subprocess.run(
            ["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR),
             "-ac", "2", "-i", "-", "-metadata", "title=Northbound / " + name,
             "-c:a", "libopus", "-b:a", "112k", "-application", "audio",
             str(OUT / (name + ".ogg"))],
            input=v.astype("<f4").tobytes(), check=True
        )
        print(f"{name}: {len(v)/SR:.1f}s  peak {abs(v).max():.3f}")


# Roots / lower strings / inner voice / upper strings / descant.
Dm = (38, 45, 53, 57, 64)
Bb = (34, 41, 50, 57, 62)
F = (33, 41, 48, 57, 65)
C = (36, 43, 52, 55, 62)
Gm = (31, 38, 46, 53, 62)
As = (33, 40, 50, 57, 64)
Eb = (39, 46, 55, 58, 65)
Am = (33, 40, 48, 57, 64)
CHORDS = [
    Dm, Bb, F, C, Gm, Bb, Dm, As,
    Dm, C, Bb, F, Gm, Dm, Bb, C,
    Eb, Bb, F, C, Gm, Bb, C, As,
]


def soundings():
    """The continuous bed: submerged synthesizer, basses, bowed lines and harp."""
    s = Section(711)
    for bar, (root, low, mid, high, peak) in enumerate(CHORDS):
        t = bar * 4
        swell = .78 + .2 * math.sin(bar*.84)
        s.pad(t, root, .176)
        s.pad(t, low+12, .073)
        s.note("bass", t, root, 4, .193, .23, swell=.28)
        s.note("cello", t, low, 4, .19, .34)
        s.note("viola", t, mid, 3.94, .169, .51, swell=.387)
        s.note("violin", t+.11, high, 3.92, .116*swell, .61, swell=.53)
        s.note("violin", t+1., peak+12, 3.12, .062*swell, .91, swell=.62)
        figures = [
            [(0, low+12), (.78, peak), (1.51, high+12), (3.50, peak)],
            [(.46, peak), (1.98, mid+12), (2.71, high), (3.5, high+12)],
            [(0, mid+12), (.74, high+12), (1.53, peak), (2.5, high)],
            [(.04, high), (1.5, peak), (3, mid+12)],
        ]
        for j, (u, key) in enumerate(figures[bar % 4]):
            s.note("harp", t+u, key, 2.93, (.171-j*.015) * (1.2 if bar>=16 else 1), .856)
            s.note("harp", t+u+.75, key, 2.1, .041, .86, pan=.44)
        if bar in (0, 8, 16):
            s.impact(t, .46)
        elif bar % 4 == 0:
            s.hit("thud", t, .178, -4, send=.83)
    s.write("soundings", .132)


# Pickup, note number and length in beats. A descending fourth answered by a
# rising sixth returns at the end of the bridge, now in the upper strings.
THEME = [
    [(0, 62, 1.32), (1.5, 57, .53), (2.25, 65, 1.44)],
    [(0, 64, .81), (1, 62, 2.5)],
    [(.49, 60, .89), (1.5, 57, 2.21)],
    [(0, 55, 1.08), (1.5, 60, .45), (2, 64, 1.4)],
    [(0, 62, 2.37), (2.5, 58, .41), (3, 57, .47), (3.5, 55, .45)],
    [(0, 53, 1.32), (1.5, 57, .46), (2.25, 58, 1.35)],
    [(0, 57, .82), (1, 53, .61), (2, 50, 2.11)],
    [(.45, 52, 1.05), (2, 57, 1.13)],
    [(0, 62, 1.3), (1.5, 57, .64), (2.25, 65, 1.56)],
    [(0, 67, 2.36), (2.5, 64, .8), (3.5, 60, .48)],
    [(0, 62, 1.2), (1.5, 58, .69), (2.5, 57, 1.1)],
    [(0, 60, 1.56), (2, 65, 1.77)],
    [(0, 67, .74), (1, 65, .73), (2, 62, 1.73)],
    [(0, 64, .49), (.74, 65, .56), (1.5, 69, 2.27)],
    [(0, 65, 1.85), (2, 62, 1.74)],
    [(0, 60, .74), (1, 55, .85), (2.02, 52, 1.73)],
    [(0, 55, 1.47), (2, 58, 1.78)],
    [(.02, 57, 1.31), (1.5, 53, 2.03)],
    [(.49, 60, 1.56), (2.5, 57, .98)],
    [(0, 55, 1.12), (1.5, 52, 2)],
    [(0, 55, 1.32), (1.5, 50, .45), (2.25, 58, 1.5)],
    [(0, 57, 1.14), (1.5, 53, .62), (2.5, 62, 1.39)],
    [(0, 64, .72), (1, 60, .82), (2, 67, 1.77)],
    [(0, 64, 1.46), (1.5, 62, .68), (2.5, 61, .96)],
]


def beacon():
    """The title melody, its quieter foil, and an answering brass choir."""
    s = Section(977)
    for bar, notes in enumerate(THEME):
        t = 4 * bar
        open_water = 16 <= bar < 20
        full = 8 <= bar < 16 or bar >= 20
        root, low, mid, high, peak = CHORDS[bar]
        for j, (u, key, length) in enumerate(notes):
            at = t + u
            strength = 1 - j*.094 + s.r.uniform(-.05, .05)
            if not open_water:
                s.note("forte" if full else "horn", at, key if key<=65 else key-12,
                       length, .238*strength, .524, swell=.17)
                s.note("cello", at+.038, key-12, length, .113, .59)
            else:
                s.note("cello", at, key, length, .27, .64)
                s.note("harp", at, key+12, length+.73, .21, .97)
            if full or bar in (2, 3, 4, 5):
                s.note("violin", at+.021, key+12, length, .16*strength, .7)
                s.note("viola", at, key, length, .09, .6)
            if not full and not open_water:
                s.note("harp", at+.01, key+12, length+.85, .15, .82)
        if full:
            s.note("bones", t, root+12, 2.57, .125, .565)
            s.note("horn", t+.13, mid, 3.59, .117, .65)
            s.note("violin", t+.12, high+12, 3.81, .128, .71)
        elif not open_water:
            s.note("viola", t+.36, peak, 3.59, .122, .63, swell=.51)
        if bar % 8 == 0:
            s.hit("gong", t, .092, -4, send=.77, span=7)
        if bar in [7, 11, 19, 23]:
            s.hit("brush", t-1, .082, 0, -.36, .62, span=6)
    s.write("beacon", .121)


def wake():
    """Drumline, electronic low end and the staccato string engine."""
    s = Section(318)
    for bar, (root, low, mid, high, peak) in enumerate(CHORDS):
        t = bar*4
        pull = .55 if 16 <= bar < 19 else 1
        if bar % 4 == 0 or bar == 20:
            s.impact(t, .98)
            s.hit("crash", t, .122, -6, .42, .67, 6)
        else:
            s.hit("large", t, .617, -2, send=.39)
        if bar % 4 == 2:
            s.hit("timp", t+1.5, .28, .7, -.35, .46, 4)
        for u, intensity in [(0, 1), (1.5, .79), (2.5, .91), (3.5, .54)]:
            s.pulse(t+u, root, .39 * intensity)
            s.hit("taiko", t+u, .43*intensity*pull, -7 if u<2 else -4, -.28)
            s.hit("tenor", t+u+.025, .252*intensity, 1 if u<2 else -3, .22)
        if bar in [7, 15, 19, 23]:
            for j, u in enumerate([2, 2.25, 2.5, 2.75, 3., 3.125, 3.25, 3.5]):
                s.hit("snare" if j % 2 else "snare2", t+u, .063+j*.016, -5+j*.24, -.08)
            s.hit("large", t+3.5, .46, -3)
        else:
            s.hit("snare", t+2, .222*pull, -4, -.23, .52)
            s.hit("snare2", t+2.04, .158*pull, -6, .19, .64)
            s.hit("rim", t+.75, .072*pull, -10, -.42)
            s.hit("hand", t+3.25, .178*pull, -4, .38)
            if bar % 2:
                s.hit("snare2", t+3.77, .094, 1, .28)
        if pull < 1:
            continue
        for j, key in enumerate([root, low, mid, low, root, low, mid, low]):
            u = t+j*.5
            accent = 1.12 if j in (0, 3, 5) else .63
            s.note("short", u, key, .57, .252*accent, .38, delay=-.027)
            s.note("spicc", u+.24, high if j%3 else mid+12, .45, .147*accent, .37)
            if bar % 4 == 3:
                s.note("short", u+.25, mid, .394, .142*accent, .47)
    s.write("wake", .144)


def coda(win):
    s = Section(450)
    t = 1.2/BEAT
    s.impact(t, .71)
    s.hit("gong", t, .084, -3, send=.75, span=6)
    if win:
        s.hit("crash", t+2.25, .086, -3, send=.8, span=6)
    for part, key in [("bass", 38), ("cello", 45), ("viola", 54 if win else 53), ("violin", 64)]:
        s.note(part, t, key, 6, .19, .64)
    melody = [62, 57, 66, 69] if win else [57, 53, 52, 50]
    for j, key in enumerate(melody):
        at = t + [0, 1.5, 2.25, 3.5][j]
        length = [1.31, .62, 1.12, 2.25][j]
        s.note("forte" if win else "cello", at, key-12 if win else key, length, .29, .53)
        s.note("harp", at, key+12, 3.72, .175, .81)
        s.note("violin" if win else "viola", at+.02, key, length, .164, .61)
    s.write("arrival" if win else "adrift", .104, ending=True)


if __name__ == "__main__":
    soundings()
    beacon()
    wake()
    coda(True)
    coda(False)
