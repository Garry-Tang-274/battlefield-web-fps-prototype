"""Build one Mandarin reel for Control and the squad from edited dry speech."""
import math
from pathlib import Path
import subprocess

import numpy as np
from scipy import ndimage, signal

HERE = Path(__file__).resolve().parent
OUT = HERE.parents[1] / "assets" / "radio" / "dispatch.ogg"
SR = 48_000

# Duration of each dry take in dispatch.flac, in milliseconds.
TAKES = {
    "drop": 1919, "defend": 1688, "linked": 1627, "cleared": 1066,
    "advance": 1751, "retreat": 2124, "smoke": 1430, "supply": 844,
    "low": 1295, "victory": 1089, "defeat": 1466, "overtime": 1591,
    "secure": 1061, "lost": 1010, "sprint": 2034, "extract": 1890,
}
# Duration in squad.flac. The first three calls come from nearby teammates;
# the rest travel through the squad link.
SQUAD = {
    "grenade": 582, "reviving": 927, "thanks": 584,
    "follow": 733, "hold": 824, "rally": 1247,
    "cover": 940, "lock": 964, "inbound": 1196,
}


def samples(t):
    return round(t * SR)


def band(x, lo, hi, order=3):
    sos = signal.butter(order, [lo, hi], btype="bandpass", fs=SR, output="sos")
    return signal.sosfilt(sos, x)


def level(x, db):
    return x * 10 ** (db / 20) / np.sqrt(np.mean(x * x))


def delay(x, t):
    length = samples(t)
    return np.pad(x[:-length], (length, 0))


def envelope(x, seconds):
    power = ndimage.uniform_filter1d(x * x, samples(seconds))
    return np.sqrt(np.maximum(0, power))


def radio(x, seed):
    # Near mic with automatic gain control. Follow vowels more slowly
    # than consonants and leave the noise floor alone between words.
    x = level(band(x, 133, 5600), -19)
    x = x * .81 + .49 * band(x, 1160, 2900, 1) + .19 * band(x, 375, 850, 1)
    rms = .54 * envelope(x, .080) + .46 * envelope(x, .016)
    x *= np.clip(.114 / np.maximum(.023, rms), .32, 3.9) ** .62
    x = x + .153 * delay(x, .00071) - .091 * delay(x, .00144) + .037 * delay(x, .00326)
    x = np.tanh(x * 5.4)
    x += .14 * band(x, 1850, 3170, 2)

    # Keyed receiver: carrier flutter, two tiny relay contacts at each
    # edge and a short burst of hiss as the squelch closes.
    rng = np.random.default_rng(seed)
    lead = .034 + rng.uniform(0, .013)
    tail = .113 + rng.uniform(-.010, .012)
    x = np.pad(x, (samples(lead), samples(tail)))
    t = np.arange(len(x)) / SR
    release = t[-1] - tail + .007
    noise = rng.normal(0, 1, len(t))
    carrier = level(band(noise, 830, 5090), -33)
    carrier *= 1 + .16 * np.sin(2 * np.pi * t * 31 + .4) + .2 * np.sin(2 * np.pi * t * 69)
    carrier *= 1 + 2.5 * np.exp(-t * 58) + 3 * np.exp(-abs(t - release - .021) * 51)
    switch = np.zeros_like(x)
    for at, gain, hz in [(rng.uniform(.004, .007), .28, 1310), (.018, .08, 2030),
                         (release + .019, .14, 1470), (release + .070, .17, 840)]:
        u = np.maximum(t - at, 0)
        switch += np.sin(2 * np.pi * hz * u) * np.exp(-u * 430) * gain
        switch += noise * np.where(t >= at, np.exp(-u * 570), 0) * gain * .48
    carrier += level(band(switch, 340, 3700, 2), -39)
    x += .065 * band(x, 510, 850, 1)
    x *= 1 - .14 * np.exp(-((t - (t[-1] - .14)) / .025) ** 2)
    x = band(x + carrier, 296, 3520, 4)
    fade = np.sin(np.linspace(0, np.pi / 2, samples(.006))) ** 2
    x[:len(fade)] *= fade
    x[-len(fade):] *= fade[::-1]
    return level(x, -17.7)


def squad(x, name, seed):
    # Keep the attack of a shout or a voice at arm's length. A few
    # early reflections put it in the scene without a radio switch.
    near = name in ("grenade", "reviving", "thanks")
    warning = name == "grenade"
    rng = np.random.default_rng(seed)
    x = level(band(x, 139, 6800), -20)
    x = .83 * x + .32 * band(x, 160, 690, 1) + (.86 if warning else .49) * band(x, 1900, 3530, 1)
    rms = .56 * envelope(x, .068) + .44 * envelope(x, .009)
    x *= np.clip(.086 / np.maximum(.017, rms), .37, 3.4) ** (.54 if near else .60)
    lead, tail = (.002, .215) if warning else (.005, .161) if near else (.018, .093)
    x = np.pad(x, (samples(lead), samples(tail)))
    t = np.arange(len(x)) / SR
    noise = rng.normal(0, 1, len(t))
    if near:
        breath = band(noise, 1460, 5040, 2) * band(x, 240, 3800, 2)
        x = np.tanh((x + (.51 if warning else .12) * breath) * (5.4 if warning else 3.7))
        direct = band(x, 210, 4700)
        for at, gain in [(.0137, .19), (.0217, .128), (.0343, .08), (.066, .058), (.089, .041)]:
            x += gain * delay(direct, at)
        scatter = rng.normal(0, 1, samples(tail))
        scatter *= np.exp(-np.arange(len(scatter)) / samples(.063))
        scatter[:samples(.01)] = 0
        late = signal.fftconvolve(direct, scatter / np.linalg.norm(scatter))[:len(x)]
        x += (.40 if warning else .138) * late
        x += level(band(noise, 510, 4290), -34) * np.exp(-abs(t - .044) * 44)
        x = band(x, 151, 6120)
    else:
        # A cleaner, wider link than Control, with a much shorter release.
        x += .146 * delay(x, .0018) - .079 * delay(x, .00397)
        carrier = level(band(noise, 490, 5300), -34)
        carrier *= 1 + 2.6 * np.exp(-abs(t - .015) * 71) + 3.7 * np.exp(-abs(t - t[-1] + .065) * 78)
        if name == "inbound":
            x = band(np.tanh(x * 5.9) + 1.5 * carrier, 390, 3290)
        elif name == "lock":
            # A dry in-cab warning, distinct from the two-tone lock alarm.
            x = band(np.tanh(x * 3.6) + carrier * .23, 201, 5200)
        else:
            x = band(np.tanh(x * 4.84) + carrier, 230, 4530)
    fade = np.sin(np.linspace(0, np.pi / 2, samples(.008))) ** 2
    x[:len(fade)] *= fade
    x[-len(fade):] *= fade[::-1]
    return level(x, -17.8 if warning else -19.4 if near else -18.8)


def takes(filename, lengths):
    data = subprocess.run([
        "ffmpeg", "-v", "error", "-i", str(HERE / filename),
        "-ar", "16000", "-ac", "1", "-f", "f32le", "-",
    ], check=True, stdout=subprocess.PIPE).stdout
    dry = np.frombuffer(data, dtype="<f4").astype(float)
    if len(dry) != sum(lengths.values()) * 16:
        raise ValueError(f"{filename} does not match take lengths")
    head = 0
    for name, ms in lengths.items():
        raw = dry[head:head + ms * 16]
        head += len(raw)
        yield name, signal.resample_poly(raw, 3, 1)


def render():
    clips = []
    offset = 0
    control = takes("dispatch.flac", TAKES)
    unit = takes("squad.flac", SQUAD)
    mixed = [(name, radio(raw, i + 37)) for i, (name, raw) in enumerate(control)]
    mixed.extend((name, squad(raw, name, i + 52)) for i, (name, raw) in enumerate(unit))
    for name, clip in mixed:
        # 20 ms Opus frames, 100 ms of silence between radio calls.
        ms = TAKES[name] + 164 if name in TAKES else len(clip) / 48
        length = math.ceil(ms / 20) * 20
        print(name, offset, length)
        assert len(clip) <= length * 48 and np.max(abs(clip)) < 1
        clips.append(np.pad(clip, (0, (length + 100) * 48 - len(clip))))
        offset += length + 100
    OUT.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run([
        "ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR),
        "-ac", "1", "-i", "-", "-c:a", "libopus", "-b:a", "32k",
        "-application", "audio", "-frame_duration", "20", str(OUT),
    ], input=np.concatenate(clips).astype("<f4").tobytes(), check=True)


if __name__ == "__main__":
    render()
