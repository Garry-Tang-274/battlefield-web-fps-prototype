"""Northbound / 北行. Original interactive score for Archipelago Frontline.
Seven one-shot cues and a final-line stem at 128 bpm. Render from local CC0 notes.
"""
import math
import subprocess
from functools import cache

import numpy as np

from samples import CACHE, HERE, LIB

OUT = HERE.parents[1] / "assets" / "music"
SR = 48000
BEAT = 60 / 128
N = 16 * SR  # Headroom for the longest phrase and its late reflections.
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
        self.dips = []
        self.breaks = []
        self.r = np.random.default_rng(seed)
        # The rhythm section gets its own humanisation. Revoicing a chord
        # must not move the violins or change the percussion transients.
        self.picks = np.random.default_rng(seed + 27)

    def insert(self, wave, start, gain, pan, send):
        # Neither a pickup nor the release of a long note wraps to the far end.
        pos = samples(start + .075)
        v = wave[max(-pos, 0):N - pos] * gain
        if v.ndim == 1:
            v = v[:, None]
        n = max(0, pos)
        self.dry[n:n+len(v)] += v * np.sqrt(1 + STEREO * pan)
        self.aux[n:n+len(v)] += v.mean(axis=1) * send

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

    def sparks(self, beat, key, gain, pan):
        """Short, muted electric pluck for the offbeat accents."""
        t = time(.232)
        phase = math.tau * hz(key) * t
        tone = np.sin(phase + 2.6*np.sin(phase*2.01)*np.exp(-t*23))
        tone += .47*np.sin(2*phase + .6*np.sin(phase*1.99))
        v = np.tanh(tone*1.53) * np.exp(-t*14.7) * curve(t/.003) * curve((.232-t)/.038)
        self.insert(v, beat*BEAT, gain, pan, .42)
        self.insert(v, (beat+.75)*BEAT, gain*.29, -pan, .29)

    def impact(self, beat, strength):
        t = time(2.275)
        phase = math.tau * (36.72*t + 1.93*(1.-np.exp(-19.*t)))
        sound = (np.sin(phase) + .32*np.sin(2*phase)) * np.exp(-t * 3) * curve(t/.008)
        self.insert(sound * curve((2.275 - t)/.42), beat*BEAT, strength, 0., .22)
        self.hit("large", beat, .56*strength, -3., send=.52)
        self.hit("metal", beat, .057*strength, -17., .22, .97, 3)

    def cable(self, beat, key, beats, gain, *, mute=False, bend=0., echo=False):
        """A plucked steel cable, recorded twice through a driven cabinet.

        The bridge position notches the partials. Stiffness sharpens the
        upper ones and the fretting hand can arrest a note almost at once.
        """
        r = self.picks
        duration = BEAT*beats + (.043 if mute else .168)
        t = time(duration)
        f = hz(key)
        for side in (-1, 1):
            pick = r.uniform(.103, .154)
            detune = r.uniform(.0009, .0033) * side
            # Integral of the pitch bend, with a short overshoot on strike.
            dip = (2**(bend / 12) - 1.) * .056 * (1 - np.exp(-t/.056))
            phase = math.tau * f * (1 + detune) * (t + dip + .00076*(1 - np.exp(-t*48)))
            phase += .063*np.sin(t*30.7 + side)
            v = np.zeros_like(t)
            for n in range(1, min(26, int(8200/f))):
                harmonic = n * (1 + .000087*n*n)
                level = math.sin(n*math.pi*pick) / n**.89
                v += level*np.sin(phase*harmonic)*np.exp(-t*(n*.581 + (11 if mute else 0)))
            v += r.standard_normal(len(t)) * .13 * np.exp(-t*91)
            v += .28*np.sin(phase)*np.exp(-t*(14 if mute else 2.45))
            v = np.tanh(v*4.47) - .37*np.tanh(v*.96)
            # A short, band-limited cabinet with a presence peak and a
            # soft low-mid notch so the cello can sit between the takes.
            bins = np.fft.rfftfreq(len(t), 1/SR)
            cab = (bins/(bins+84)) / (1+(bins/3410)**5)
            cab *= 1 - .56*np.exp(-((bins-574)/259)**2)
            cab *= 1 + .83*np.exp(-((bins-1980)/782)**2)
            env = curve(t/.003) * curve((duration-t)/(.041 if mute else min(.236, duration*.47)))
            v = np.fft.irfft(np.fft.rfft(v) * cab, n=len(t))*env
            v *= 1.04 if mute else .573
            at = beat*BEAT + r.uniform(-.009, .009)
            self.insert(v, at, gain, .812*side, .172 if mute else .382)
            if echo:
                self.insert(v, at+.75*BEAT, gain*.337, -.721*side, .43)

    def undertow(self, beat, key, beats, gain, *, fall=0, gate=0):
        """A slow beating bass reed under a close pair of brass voices."""
        t = time(beats*BEAT+.239)
        tail = curve((t-beats*BEAT*.47)/(beats*BEAT*.49))
        freq = hz(key) * 2**((fall*tail + .31*np.exp(-t*25))/12)
        phase = np.cumsum(freq)*math.tau/SR
        swell = curve(t/.049)*curve(((beats*BEAT+.239)-t)/.336)
        if gate:
            swell *= .61 + .39*curve(.5+.5*np.cos(math.tau*gate*t/BEAT))
        for side in (-1,1):
            w = phase*(1+.0031*side) + .122*np.sin(13.6*t+side)
            grit = (np.sin(w*4) + .521*np.sin(w*7)) * (.26+.103*np.sin(19*t))
            brass = np.tanh(1.88*np.sin(w*2)+grit) + .29*np.sin(w*3)
            v = np.sin(phase)*.637 + brass*.52
            self.insert(v*swell, beat*BEAT, gain, .41*side, .142)

    def breaker(self, beat, gain=1., *, snare=False):
        """Kick moving the room or a tight, wide steel-plate backbeat."""
        r = self.picks
        t = time(.584 if snare else .474)
        freq = 181 if snare else 46.25
        phase = math.tau*(t*freq + (1.61 if snare else 2.09)*(1-np.exp(-t*68)))
        hit = np.sin(phase) + .33*np.sin(phase*2.05) + .156*np.sin(phase*3)
        v = np.tanh(1.77*hit) * np.exp(-t*(18 if snare else 10))
        env = curve(t/.002)*curve((len(t)/SR-t)/.084)
        self.insert(v*env, beat*BEAT, gain*(.743 if snare else 1.19), 0, .073)
        for side in (-1,1):
            noise = r.standard_normal(len(t))
            bins = np.fft.rfftfreq(len(t), 1/SR)
            filt = (bins/(bins+968))/(1+(bins/(8360 if snare else 5610))**3)
            air = np.fft.irfft(np.fft.rfft(noise)*filt)
            air *= np.exp(-t*(17 if snare else 91))
            self.insert(air*env, beat*BEAT, gain*(.658 if snare else .59),
                        side*.71, .42 if snare else .15)
        self.dips.append((beat, .23 if snare else .31))

    def break_at(self, beat, length):
        """Make room for a downbeat. Do not gate its natural reverb."""
        self.breaks.append((beat, length))

    def glass(self, beat, key, gain, pan):
        """Two upper partials drift apart after a struck buoy bell."""
        t = time(2.17)
        phase = math.tau*hz(key)*t
        tone = (np.sin(phase)+.43*np.sin(2.017*phase)+.229*np.sin(2.996*phase))
        tone += np.sin(5.384*phase)*.141*np.exp(-t*9)
        v = tone*curve(t/.013)*np.exp(-t*2.16)*curve((2.17-t)/.61)
        self.insert(v, beat*BEAT, gain, pan, .819)
        self.insert(v, (beat+.746)*BEAT, gain*.35, -pan, .718)

    def write(self, name, seconds, power, fade=.88):
        # Linear convolution: the first hit always comes out of silence.
        length = N + samples(4)
        taps = np.fft.rfftfreq(length, 1/SR)
        tone = 1 / (1 + (28 / np.maximum(.5, taps))**5)
        tone *= 1 - .31 * np.exp(-((taps - 303) / 151) ** 2)
        tone *= 1 + .73 * taps**2/(taps**2+2780**2)
        # Leave room for foreground effects and UI confirmations.
        tone *= 1 - .2 * np.exp(-((taps - 3310) / 1370) ** 2)
        t = time(seconds)
        # The source grid is offset by 75 ms for natural note pickups.
        for at, count in self.breaks:
            right = BEAT*at+.075
            k = curve((t-right+BEAT*count)/.047)*curve((right-t)/.025)
            self.dry[:len(t)] *= (1-.912*k)[:, None]
            self.aux[:len(t)] *= 1-.92*k
        mono = np.fft.rfft(self.aux, length)
        v = self.dry[:samples(seconds)]
        for side in (0, 1):
            reverb = mono * np.fft.rfft(hall(213 + side), length)*.808
            spectrum = reverb + np.fft.rfft(self.dry[:, side], length)
            v[:, side] = np.fft.irfft(spectrum * tone)[:len(v)]
        for at, depth in self.dips:
            start = samples(at*BEAT+.075)
            span = min(len(t)-start, samples(.211))
            x = np.arange(span)/SR
            # Tuck the body after the initial contact, releasing into the
            # offbeat. Never compress or clip the beginnings of the phrases.
            v[start:start+span] *= (1-depth*curve(x/.042)*curve((.211-x)/.151))[:,None]
        v *= (curve(t/.009) * curve((seconds - t)/fade))[:, None]
        v *= power / np.sqrt((v*v).mean())
        v = .896 * np.tanh(v/.896)
        OUT.mkdir(exist_ok=True, parents=True)
        subprocess.run(
            ["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR),
             "-ac", "2", "-i", "-", "-metadata", "title=Northbound / " + name,
             "-c:a", "libopus", "-b:a", "144k", "-application", "audio",
             str(OUT / (name + ".ogg"))],
            input=v.astype("<f4").tobytes(), check=True
        )
        print(f"{name}: {len(v)/SR:.2f}s  peak {abs(v).max():.3f}")

    def surge(self, end, beats, gain=1):
        """Bowed cymbal, stereo ghost strokes and a rising harmonic."""
        t = time(beats*BEAT)
        k = t / (beats*BEAT)
        envelope = curve(k**1.6) * curve((1-k)/.047)
        for side in [-1., 1.]:
            whistling = (np.sin(2*np.pi*hz(62)*(t+t*k*.5)*(1+side*.003))
                         + .45*np.sin(2*np.pi*hz(69)*(t+t*k*.5)))
            self.insert(envelope * whistling, (end-beats)*BEAT, gain*.054, side*.77, .62)
        self.hit("brush", end-beats, gain*.147, 4, -.34, .51, beats)
        for i in range(8):
            at = end - min(2., beats) * (1-i/8.)
            self.hit("snare" if i%2 else "snare2", at,
                     gain*(.037+.017*i), -6+i*.54, .21*(-1)**i, .44, .69)

    def floor(self, beat, length, chord, gain=1.):
        bass, cello, viola, high = chord
        self.note("bass", beat, bass, length, .221*gain, .21, swell=.08)
        self.note("cello", beat, cello, length, .139*gain, .33)
        self.note("viola", beat+.015, viola, length, .131*gain, .44, swell=.39)
        self.note("violin", beat+.066, high, length*.97, .112*gain, .68, swell=.52)

    def horn(self, beat, pitch, length, gain=1., *, high=False):
        """Two horns and a warm, off-axis response; upper octave for the crest."""
        self.note("forte", beat, pitch, length, gain*.268, .41, swell=.124)
        self.note("horn", beat+.03, pitch-12, length, gain*.161, .45, pan=.07, swell=.207)
        self.note("cello", beat+.035, pitch-12, length, gain*.115, .41, swell=.17)
        if high:
            self.note("violin", beat+.012, pitch+12, length, gain*.229, .51, swell=.312)
            self.note("viola", beat, pitch, length, gain*.131, .41, swell=.23)
        self.note("harp", beat, pitch+12, length+.55, gain*.108, .671, pan=.36)

    def slam(self, beat, gain=1., pan=0, pitch=-2):
        self.hit("large", beat, gain*.49, pitch-2, 0, .29, 2.1)
        self.hit("taiko", beat+.012, gain*.407, pitch-4, -.318 + pan, .31, 2)
        self.hit("tenor", beat-.015, gain*.305, pitch, .31 + pan, .36, 1.31)
        self.hit("rim", beat, gain*.113, pitch-5, .5 + pan, .51, 2)

    def accent(self, beat, gain=1., pitch=-2):
        self.hit("snare", beat, gain*.23, pitch-1, -.33, .49, 1.72)
        self.hit("snare2", beat+.046, gain*.197, pitch-3, .32, .49, 1.72)
        self.hit("hand", beat+.018, gain*.243, pitch, .12, .45, 1.82)

    def chase(self, start, chord, gain, *, double=False, steps=8):
        """3+3+2 string accents, with the low end ducking on the backbeat."""
        bass, cello, viola, high = chord
        for j in range(steps):
            t = start + j*.5
            primary = j in (0, 3, 6)
            accent = gain * (1.1 if primary else .6)
            key = [bass, cello, viola, cello, bass, cello, viola, cello][j]
            self.note("short", t, key, .49, .374*accent, .29, delay=-.031)
            self.note("spicc", t+.24, high if j%2 else viola+12, .42,
                      .22*accent, .28, delay=-.017)
            self.sparks(t+.25, viola if j%2 else high, .211*accent, .52*(-1)**j)
            if double and not primary:
                self.note("short", t+.25, viola, .32, .143*accent, .34, pan=-.29)
            if primary:
                self.pulse(t, bass, .5*accent, .41)
                self.slam(t, accent*(1-j*.05), -.12 if j<3 else .14, -4 if j<3 else -1)
            if j == 4:
                self.accent(t, gain*1.33)
            elif j == 7:
                self.hit("rim", t+.25, .098*gain, -3, -.31, .44)


# Bass, cello, viola and violin. A descending fourth answered by a rising
# sixth is the Northbound call. The victory cadence raises the third.
Dm = (38, 45, 53, 64)
D = (38, 45, 54, 66)
Bb = (34, 41, 50, 62)
C = (36, 43, 52, 64)
Gm = (31, 38, 46, 62)
As = (33, 40, 50, 64)
Eb = (39, 46, 55, 65)
A = (33, 40, 49, 64)


def beacon():
    """The call rings twice. The second answer opens the strings out."""
    s = Section(977)
    s.impact(0, .83)
    s.hit("crash", 0, .108, -4, -.31, .53, 5)
    for bar, chord in enumerate([Dm, Bb, C, As]):
        t = bar * 4
        gain = [.91, .75, 1., 1.23][bar]
        s.floor(t, 3.93, chord, gain*.776)
        s.chase(t, chord, gain*.73, double=bar>=2, steps=6 if bar==1 else 8)
        s.note("bones", t, chord[0]+12, 1.73, .138*gain, .47, swell=.19)
        s.undertow(t, chord[0]-12, 3.29, .197*gain, gate=2)
        for j in [0, 1.5, 2.75, 3.5]:
            if bar in (1,3) and j>3:
                continue
            s.breaker(t+j, gain*(1.02 if j==0 else .763))
            s.cable(t+j, chord[0], .59 if j==0 else .34, .682*gain,
                    mute=j!=0, bend=-1 if j==0 else 0)
        s.breaker(t+2, 1.18*gain, snare=True)
        if bar>1:
            s.breaker(t+1.75, .372, snare=True)
            s.cable(t+.744, chord[1]+12, .47, .329*gain, echo=True)
            for j in [.498,1.249,2.25,3.25]:
                s.cable(t+j, chord[0]+7, .164, .432*gain, mute=True)
                s.hit("rim", t+j, .077*gain, 2, .411, .39, .72)
    s.surge(8, 2.82, .68)
    s.hit("timp", 7.52, .284, -1, .37, .44, 2)
    s.impact(8, .9)
    s.hit("crash", 8, .17, -3, .38, .61, 6)
    s.note("violin", 8, 79, 3.78, .143, .72, pan=-.58, swell=.69)
    for t, key, length in [
        (0, 62, 1.31), (1.5, 57, .56), (2.25, 65, 1.54),
        (4, 64, .83), (5, 62, 1.3), (6.5, 58, .69), (7.5, 60, .44),
        (8, 64, 1.27), (9.51, 60, .45), (10.03, 67, 1.76),
        (12, 64, .81), (13, 62, 1.15), (14.5, 61, 1.12),
    ]:
        s.horn(t, key, length, .951 if t<8 else 1.105, high=t<4 or t>=7.5)
        s.cable(t, key-12, length*.891, .464 if t<8 else .598,
                bend=-1.54 if t in [2.25,10.03] else 0, echo=t in [2.25,10.03])
    s.surge(16, 3.89, 1.23)
    s.slam(15.5, .94, -.31)
    s.impact(16, 1.16)
    s.break_at(8, .394)
    s.break_at(16, .537)
    s.breaker(16, 1.39)
    s.cable(16, 38, 1.65, .739, bend=-1.47)
    s.cable(16, 57, 1.31, .434, echo=True)
    s.hit("crash", 16, .186, 0, .29, .61, 5)
    s.horn(16, 62, 1.07, 1.41, high=True)
    s.note("bones", 16, 50, 1.09, .31, .57, swell=.075)
    s.write("beacon", 9.15, .189)


def soundings():
    """A tightening D pedal. The last bar withholds its resolution."""
    s = Section(711)
    for bar, bass in enumerate([38, 38, 39, 33]):
        t = 4*bar
        gain = .67 + .16*bar
        s.pad(t, bass, .134)
        s.undertow(t, bass-12, 3.93, .279*gain, gate=1 if bar<2 else 2)
        s.note("bass", t, bass, 3.94, .207, .24)
        s.note("bones", t, [45, 46, 43, 40][bar], 2.66,
               .208*gain, .5, swell=.46)
        s.note("violin", t, [64, 65, 67, 69][bar], 3.96, .147*gain, .68, swell=.69)
        s.note("viola", t+.24, [57, 58, 58, 61][bar], 3.8, .119, .52, swell=.51)
        for j in range(8):
            at = t+j*.5
            strength = gain * (1 if j%4==0 else .73 if j%2==0 else .59)
            s.pulse(at, bass, .47*strength, .225)
            s.note("short", at, bass + (7 if j%2 else 0), .43,
                   strength*.278, .41, delay=-.031)
            if bar or j%2:
                s.note("spicc", at+.244, 62 if bar<3 else 61, .34,
                       strength*.156, .42, delay=-.02)
            if j%2 == 0 or bar >= 2:
                s.hit("rim", at+.25, .073*strength, 2*(j%3), (-1)**j*.49, .62, .52)
            if bar >= 2:
                s.sparks(at+.25, 51 if bar==2 else 49, .212*strength, .39*(-1)**j)
        for u in ([0, 1.5, 3] if bar<2 else [0, 1, 1.75, 2.5, 3.5]):
            s.slam(t+u, gain*(.892 if u==0 else .556), .11 if u>2 else -.11)
            s.breaker(t+u, (.923 if u==0 else .659)*gain)
            s.cable(t+u, bass, .29, gain*.81, mute=True)
            if bar>=2:
                s.cable(t+u+.25, bass+7, .21, gain*.576, mute=True)
        if bar:
            s.accent(t+2, gain*.79, -7)
            s.breaker(t+2, .861*gain, snare=True)
    for t, k in [(0, 62), (3, 61), (4, 58), (6, 57)]:
        s.cable(t+.25, k, .51, .29, echo=True, bend=-.29)
    s.impact(0, .96)
    s.hit("gong", 0, .087, -5, .15, .71, 5.72)
    s.hit("timp", 3.5, .231, -2, -.46, .51, 3)
    s.hit("thud", 7, .244, -5, .32, .55, 3)
    s.surge(8, 2.63, .61)
    s.impact(8, .89)
    s.hit("crash", 8, .106, -4, -.32, .6, 4)
    for t, key, beats in [(8, 58, 1.34), (9.5, 55, .74), (10.5, 63, 1.3),
                          (12, 62, 1.84), (14, 61, 1.7)]:
        s.horn(t, key, beats, .95)
    s.surge(16, 5.34, 1.05)
    s.break_at(8, .319)
    s.break_at(16, .286)
    s.breaker(16, 1.56)
    s.undertow(16, 26, 1.14, .48, fall=-5.8)
    s.cable(16, 38, 1.09, .721, bend=3.49)
    s.slam(16, 1.07)
    s.impact(16, .84)
    s.write("soundings", 8.85, .175)


def crosscurrent():
    """A three-bar second-line variation: low calls and offbeat answers."""
    s = Section(1181)
    s.impact(0, 1.)
    s.hit("metal", 0, .126, -6, -.26, .64, 1.84)
    s.hit("gong", 0, .098, -8, .13, .75, 6.21)
    for t, chord, key in [(0, Dm, 50), (4, Bb, 53), (8, As, 52)]:
        s.floor(t, 3.73, chord, .87)
        s.note("bones", t, key, 1.31, .241, .48, swell=.11)
        s.note("bones", t+1.51, key-5, .68, .223, .45, swell=.16)
        s.slam(t, 1.06, -.18, -6)
        s.slam(t+1.5, .94, .18, -2)
        s.accent(t+2.25, 1.09, -4)
        s.hit("hand", t+2.754, .214, -2, .52, .41)
        s.hit("rim", t+3.249, .135, -4, -.39, .51)
        s.undertow(t, chord[0]-12, 3.64, .239, gate=1.5)
        for j in [0, 1.5, 2.75]:
            s.breaker(t+j, 1.03 if j == 0 else .813)
            s.cable(t+j, key-12, .31, .87, mute=True)
            s.cable(t+j+.324, key, .21, .563, mute=True)
        s.breaker(t+2.25, 1.02, snare=True)
        s.glass(t+2.25, key+24, .291, -.49)
        s.glass(t+3.046, key+19, .234, .33)
        for j, note in enumerate([chord[0], key-5, key, chord[0], key-5, key, key-5, key]):
            at = t+j*.5
            gain = 1.14 if j in [0, 3, 5] else .77
            s.note("short", at, note, .41, gain*.267, .33, delay=-.03)
            s.sparks(at+.25, note+12, gain*.26, .55*(-1)**j)
            if j in (0, 3, 5):
                s.pulse(at, chord[0], gain*.452, .37)
            if t>=4:
                s.note("spicc", at+.253, key+12, .372, .157*gain, .43)
    for t, key, length in [
        (2.19, 57, .67), (3.06, 62, .78), (4, 65, 1.37),
        (5.51, 62, .55), (6.22, 58, 1.11), (7.54, 57, .42),
        (8, 64, 1.91), (10.08, 61, 1.07), (11.26, 57, .57),
    ]:
        s.horn(t, key, length, 1.04, high=t>=6)
        if t >= 4:
            s.cable(t, key-12, length*.81, .467, bend=-.77, echo=t>8)
    s.surge(8, 2.54, .61)
    s.hit("crash", 8, .119, -3, -.43, .56, 4.81)
    s.surge(12, 3.56, 1.11)
    s.impact(12, 1.17)
    s.break_at(12, .445)
    s.breaker(12, 1.22)
    s.cable(12, 38, 1.11, .67, bend=.78)
    s.slam(12, 1.26)
    s.note("bones", 12, 50, .94, .32, .59, swell=.07)
    s.note("violin", 12, 69, .84, .176, .63, swell=.12)
    s.write("crosscurrent", 7.15, .183)


def crest():
    """Final-line counterpoint, shared by opposite sides of the same push.

    Keep D, F, G and E in common with BOTH sets of changes. The original
    four-bar impact is followed by a three-beat answer on an open fifth.
    The match decides whether the third will turn major or minor.
    """
    s = Section(1257)
    for bar, (root, key, high) in enumerate([
            (38, 57, 62), (38, 53, 62), (43, 55, 67), (33, 52, 64)]):
        t = bar * 4
        level = [.47, .59, .88, 1.04][bar]
        # An offbeat pulse passes from hand drum to bowed strings, then
        # to the far side of the stereo field. Leave the downbeats alone.
        for i, j in enumerate([.5, .75, 1.25, 2.25, 2.5, 3.25, 3.5]):
            if bar % 2 and j >= 3.5:
                continue
            strength = level * (1. if i in (0, 2, 4, 5) else .52)
            side = (-1) ** (bar+i)
            s.hit("hand", t+j, .246*strength, i%3-4, .52*side, .29, .83)
            s.note("spicc", t+j, key+12 if i%2 else high, .372,
                   .235*strength, .42, pan=.59*side, delay=-.019)
            if i in (0, 2, 4, 5):
                s.cable(t+j, root, .171, .641*strength, mute=True)
                s.note("short", t+j, root, .351, .217*strength, .27, delay=-.023)
        for j in ([1, 3] if bar<2 else [1, 1.75, 3, 3.25]):
            strong = j == 3 or (bar == 3 and j == 1)
            gain = level * (1.04 if strong else .66)
            s.hit("taiko", t+j, gain*.423, -4, .34 if j<2 else -.34, .42, 1.18)
            s.hit("tenor", t+j+.028, gain*.373, 2, -.42 if j<2 else .42, .49, 1.08)
            if strong:
                s.breaker(t+j, gain*.69, snare=True)
        if bar>=1:
            s.note("violin", t+.5, high+12, 2.86, .157*level, .61, pan=.35, swell=.57)
            s.note("viola", t+1, key+12, 2.35, .133*level, .59, pan=-.46, swell=.51)
    # A distant answer to the original two-bar horn call.
    for t, note, length in [(4.75, 62, .67), (5.5, 57, .41),
                             (6., 65, 1.28), (8, 67, 1.62), (10, 62, 1.54),
                             (12, 64, .82), (13, 69, 1.12), (14.5, 64, .85)]:
        s.note("forte", t, note-12, length, .222, .42, pan=.28, swell=.13)
        s.cable(t, note, length*.88, .403, bend=-1.27 if t in [6, 13] else 0)
    s.break_at(8, .391)
    s.break_at(16, .537)
    s.undertow(16, 26, 2.97, .239, gate=2)
    s.note("violin", 16, 81, 2.92, .131, .69, pan=-.42, swell=.62)
    for t, key, beats, gain in [(16, 62, .679, .738), (16.75, 57, .67, .786),
                                (17.5, 64, .468, .947), (18, 69, .949, .94)]:
        s.horn(t, key, beats, gain, high=True)
        s.cable(t, key-12, beats*.942, gain*.658, bend=-1.82 if t==18 else -.74)
        s.slam(t, gain*1.079, pitch=0)
        s.breaker(t, gain*1.134, snare=t==16.75 or t==18)
        s.note("short", t+.25, 45, .28, gain*.291, .35)
        s.pulse(t, 38, gain*.51, .276)
    s.note("bones", 17.5, 45, 1.344, .213, .62, swell=.17)
    s.hit("tenor", 18.51, .326, -2, -.32, .67, 1.11)
    s.hit("taiko", 18.75, .365, -6, .31, .42, .83)
    s.surge(19, 2.78, 1.61)
    s.break_at(19, .152)
    s.write("crest", 9.89, .154, .574)


def undertow():
    """Broadside: the relay winds up, the salvo arcs, the ship answers.

    The deck crew's 5+5+3+3 strokes accelerate inside a steady bar. A glass
    buoy goes first; lower strings and horns take its intervals across the
    launch at beat eight. Leave the final impact to the world, not the band.
    """
    s = Section(1419)
    s.glass(0, 81, .273, .467)
    s.glass(1.25, 74, .211, -.38)
    s.glass(2.5, 77, .216, .214)
    s.hit("gong", 0, .094, -12, .39, .85, 6.84)
    s.hit("metal", .022, .179, -8, -.43, .64, 2.59)
    s.impact(0, .654)
    s.note("bones", .01, 45, 2.38, .24, .48, swell=.34)
    s.note("bones", 2.5, 50, 1.03, .208, .47, swell=.09)
    s.note("bones", 4, 43, 2.9, .219, .61, swell=.46)
    # Bare fifths take on colour under the climbing, staggered offbeats.
    for i, chord in enumerate([Dm, Gm, Bb, C]):
        start = i*4
        root, low, mid, high = chord
        level = [.51, .754, 1.09, 1.21][i]
        s.floor(start, 3.84, chord, level*.893)
        s.undertow(start, root-12, 3.67, .29*level, gate=1 if not i else 2)
        for j, at in enumerate([0, 1.25, 2.5, 3.25]):
            if i==1 and j==3:
                continue
            t = start+at
            strength = level*[1., .71, .87, .629][j]
            side = (-1)**(i+j)
            s.hit("taiko", t, .54*strength, -5+j*1.53, .45*side, .48, 1.56)
            s.hit("tenor", t+.023, .36*strength, j-3, -.31*side, .31, .92)
            s.breaker(t, strength*1.04)
            s.cable(t, root, .41, strength*.84, mute=j!=0, bend=-1.53 if j==0 else 0)
            s.note("short", t, low, .479, .297*strength, .29, delay=-.027)
            s.hit("rim", t+.248, .132*strength, 2*j-3, -.53*side, .42, .57)
            if i:
                s.cable(t+.251, low, .173, .457*strength, mute=True)
                s.note("spicc", t+.249, mid+12, .312, .233*strength, .34,
                       pan=.47*side, delay=-.019)
        for j, key in enumerate([mid, low, mid, high, mid, high, low]):
            t = start+.493+.5*j
            s.sparks(t, key, level*.231, .391*(-1)**j)
            if i>=1:
                s.note("short", t, key-12, .38, level*.18, .26, delay=-.029)
            if i>=2:
                s.hit("hand", t, level*.159, j%4-4, .48*(-1)**j, .42, .674)
        if i:
            s.accent(start+2, level*1.24, -5+i)
            s.breaker(start+2, level*.962, snare=True)
            s.breaker(start+1.754, level*.354, snare=True)
    for t, key, beats in [
            (3.25, 57, .619), (4., 62, 1.21), (5.25, 58, .81), (6.51, 55, .802),
            (8., 65, 1.132), (9.25, 62, .542), (10., 69, 1.123), (11.25, 67, .57),
            (12., 64, 1.16), (13.25, 67, .821), (14.5, 69, 1.152)]:
        s.horn(t, key, beats, .867 if t<8 else 1.246, high=t>=8)
        s.cable(t, key-12, beats*.93, .48 if t<8 else .687,
                bend=-1.43 if t in (4., 10., 14.5) else -.29, echo=t>=8)
    s.surge(8, 3.735, .97)
    s.hit("timp", 6.75, .264, -3, .49, .49, 2.51)
    s.hit("timp", 7.245, .321, 1, -.38, .43, 2.19)
    s.break_at(8, .491)
    s.impact(8, 1.37)
    s.slam(8, .792)
    s.hit("crash", 8, .184, -4, -.27, .672, 4.35)
    s.glass(8, 89, .273, .31)
    s.note("violin", 8.043, 81, 3.46, .143, .618, pan=.441, swell=.546)
    s.note("bones", 8, 46, 1.82, .277, .462, swell=.147)
    s.note("bones", 12, 48, 2.87, .244, .49, swell=.51)
    s.surge(16, 3.046, 1.148)
    s.hit("tenor", 15.022, .332, 1., -.44, .54, .762)
    s.hit("taiko", 15.266, .393, -4, .46, .61, .78)
    s.break_at(16.93, 1.431)
    s.write("undertow", 9.1, .167, 1.286)


def wake():
    """A hard cutoff, then the truncated call falling a semitone at a time."""
    s = Section(318)
    s.impact(0, 1.07)
    s.undertow(0, 27, 1.63, .438, fall=-3)
    s.undertow(2, 26, 3.83, .369, fall=-7)
    s.breaker(0, 1.281)
    s.cable(0, 39, .75, .62, bend=-3.51)
    s.cable(1.5, 39, .29, .82, mute=True)
    s.break_at(2, .226)
    s.breaker(2, 1.418, snare=True)
    s.cable(2, 38, 1.49, .83, bend=1.61)
    s.slam(0, 1.16)
    s.hit("gong", 0, .113, -6, .19, .69, 7)
    s.hit("crash", 0, .138, -9, -.41, .58, 5.34)
    s.floor(0, 2.03, Eb)
    s.floor(2.12, 4.06, Dm)
    s.pad(2.1, 38, .243)
    s.note("bones", 0, 51, 1.77, .243, .49, swell=.28)
    s.note("bones", 2.04, 50, 2.66, .274, .47, swell=.14)
    s.horn(.02, 58, 1.37, 1.12)
    s.horn(1.51, 55, .43, .84)
    s.horn(2.06, 57, 1.68, 1.05)
    s.slam(1.5, .51, .25)
    s.slam(1.75, .72, -.3)
    s.impact(2, 1.)
    s.accent(2, .88, -6)
    for i, key in enumerate([65, 64, 63, 62]):
        s.note("cello", 2+i*.62, key-12, .71 if i<3 else 2.47, .211, .61)
        s.note("harp", 2+i*.62, key+12, 2.83, .092, .82)
        s.glass(2+i*.62, key+12, .197+i*.026, .45*(-1)**i)
    s.write("wake", 4.65, .159, 1.19)


def arrival():
    """The phrase resolves to D major, rising into a broad final octave."""
    s = Section(450)
    s.impact(0, .927)
    s.hit("gong", 0, .114, -2, .12, .72, 7)
    s.hit("crash", 0, .128, -3, -.38, .64, 6)
    for t, length, chord in [(0, 3.92, D), (4, 2, Gm), (6, 2, A), (8, 4, D)]:
        s.floor(t, length, chord, 1.17)
        s.note("bones", t, chord[0]+12, length*.91, .218, .43)
        s.undertow(t, chord[0]-12, length, .179 if t<8 else .251)
        s.cable(t, chord[0], .762 if t<8 else 2.97, .672, bend=-1.65)
        s.breaker(t, 1.116)
    for t, key, duration in [
        (0, 62, 1.35), (1.5, 57, .6), (2.23, 66, 1.58),
        (4, 67, 1.41), (5.53, 62, .38), (6, 64, 1.15), (7.5, 61, .41), (8, 62, 3.24)
    ]:
        s.horn(t, key, duration, 1.42 if t>=8 else 1.036, high=True)
        s.cable(t, key-12, duration, .631 if t<8 else .714, echo=t>=8)
        if t>=4:
            s.glass(t, key+12, .197, .47)
    for t in [0, 1.5, 2.25, 4, 5.51, 6, 7.5, 8]:
        s.slam(t, .56 if t%2 else .9, -.23 if t%2 else .21)
    for t in [1.5, 2.25, 4, 6, 7.76]:
        s.accent(t, .74 if t!=6 else 1.07, 0)
    for t in [1.5, 2.25, 5.51, 7.76]:
        s.breaker(t, .719 if t<6 else 1.07, snare=True)
    for t, key in [(.75,45), (1.25,50), (2.76,45), (3.25,50), (4.75,43),
                    (5.25,50), (6.75,45), (7.25,52)]:
        s.cable(t, key, .217, .741, mute=True)
        s.hit("taiko", t, .249, -1, (-1)**int(t*4)*.42, .31, .93)
    for j, key in enumerate([38, 45, 50, 54, 45, 50, 54, 57]):
        s.note("short", j*.5, key, .51, .241, .37, delay=-.028)
        s.sparks(j*.5+.25, key+12, .175, .48*(-1)**j)
    s.surge(8, 3.71, .87)
    s.break_at(8, .292)
    s.impact(8, 1.21)
    s.hit("crash", 8, .174, 1, .42, .66, 6)
    s.note("violin", 8.023, 81, 2.85, .175, .77, pan=.38)
    for j, key in enumerate([62, 66, 69, 74, 78, 81, 86]):
        s.note("harp", 7.93+j*.13, key, 3.61, .163, .82)
        if j % 2 == 0:
            s.glass(8+j*.177, key, .297, (-1)**(j//2)*.52)
    s.glass(10.25, 90, .136, -.37)
    s.glass(11, 86, .196, .28)
    s.write("arrival", 7., .184, 1.23)


def adrift():
    """A low brass answer recedes; the last word goes to the cello."""
    s = Section(827)
    s.impact(0, .93)
    s.hit("metal", 0, .069, -16, -.31, .77, 5)
    s.hit("gong", 0, .123, -4, .12, .7, 7)
    s.floor(0, 3.96, Gm, .81)
    s.floor(4, 4.08, Dm, .91)
    s.note("bones", 0, 43, 3.3, .219, .62, swell=.18)
    s.pad(0, 43, .208)
    s.pad(4, 38, .214)
    s.undertow(0, 31, 3.92, .191, fall=-.44)
    s.undertow(4, 26, 3.63, .168)
    s.cable(0, 43, 1.27, .347, echo=True, bend=2.43)
    s.cable(4, 38, 1.86, .342, echo=True)
    for t, key in [(0, 74), (.74, 81), (2.25, 82), (4., 81), (4.75, 77),
                   (6, 76), (8, 74)]:
        s.glass(t, key, .275 if t<6 else .171, -.28)
    s.hit("brush", 2.189, .191, -5, .31, .591, 4)
    s.breaker(4, .631)
    s.hit("thud", 3.5, .197, -6, -.15, .74)
    s.hit("large", 4, .439, -4, 0, .65)
    for j, (t, pitch, beats) in enumerate([
        (0, 58, 1.33), (1.5, 55, .7), (2.25, 62, 1.61),
        (4.02, 57, 1.98), (6, 53, .77), (7, 52, .74), (8, 50, 2.46)
    ]):
        s.note("cello", t, pitch, beats, .251, .58, swell=.32)
        s.note("harp", t, pitch+12, 2.78, .124, .81)
        s.glass(t+.046, pitch+12, .239 if j<4 else .197, .47*(-1)**j)
        if j<4:
            s.note("horn", t, pitch, beats, .196, .47, swell=.22)
            s.note("violin", t+.11, pitch+12, beats, .089, .78)
    s.write("adrift", 6.15, .149, 1.04)


if __name__ == "__main__":
    beacon()
    soundings()
    crosscurrent()
    crest()
    undertow()
    wake()
    arrival()
    adrift()
