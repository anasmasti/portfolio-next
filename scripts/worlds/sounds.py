"""Cuts what mmaudio.py drew into the files of public/audio.

blender --factory-startup -b -P scripts/worlds/sounds.py -- <raw> <public/audio>
Loops close on themselves and carry half a second more on both sides. steps.mp3 holds one step every half second,
six each on sand, wet stone, stone and wood. meows.mp3 holds a meow every 1.2 seconds. cues.mp3 holds the rest, see
`cuts` in components/worlds/core/ambience.ts.
"""
import aud, sys
import numpy as np

raw, out = sys.argv[sys.argv.index('--') + 1:]
RATE = 44100
PAD = RATE // 2


def load(name):
    d = np.array(aud.Sound(f'{raw}/{name}.flac').data(), dtype=np.float64).mean(1); return d - d.mean()


def band(d, low, high, soft=.35):
    """Keeps what lies between two frequencies, with gentle slopes."""
    f = np.fft.rfftfreq(len(d), 1 / RATE) + 1e-3; k = 1 / (1 + (low / f) ** (2 / soft)) / (1 + (f / high) ** (2 / soft))
    return np.fft.irfft(np.fft.rfft(d, axis=0) * (k if d.ndim == 1 else k[:, None]), len(d), axis=0)


level = lambda d: np.sqrt((d ** 2).mean())


def ring(parts, long):
    """Clips laid around a circle, each one fading into the next with equal power."""
    n = int(long * RATE); fade = (sum(map(len, parts)) - n) // len(parts); assert fade > RATE // 2, fade / RATE
    d = np.zeros(n); at = 0; up = np.sin(np.linspace(0, np.pi / 2, fade))
    for p in parts:
        p = p / level(p); p[:fade] *= up; p[-fade:] *= up[::-1]; np.add.at(d, (at + np.arange(len(p))) % n, p); at += len(p) - fade
    return d


def wide(d, by=.6):
    """One clip has one channel. The same circle half a turn later stands on the other side."""
    far = np.roll(d, len(d) // 2); return np.stack([d + by * far, by * d + far], 1)


def write(name, d, bits, loud=.89):
    d = d / np.abs(d).max() * loud; d = d if d.ndim == 2 else d[:, None]; print('Saved', name, round(len(d) / RATE, 2))
    aud.Sound.buffer(d.astype(np.float32), RATE).write(f'{out}/{name}.mp3', RATE, d.shape[1], aud.FORMAT_S16, aud.CONTAINER_MP3, aud.CODEC_MP3, bits, 1024)


def loop(name, d, bits, press=.35):
    d = np.tanh(d / level(d) * press); write(name, np.concatenate([d[-PAD:], d, d[:PAD]]), bits)


def breeze(long=24):
    """Wind for both ears. A gust is louder and brighter at once, reaches one ear before the other and never keeps time."""
    takes = [load('gust-4'), load('dune-4'), load('gust-1'), load('gust-3')[int(1.7 * RATE):]]; n = int(long * RATE); t = np.arange(n) / n * 2 * np.pi; dice = np.random.default_rng(11)
    swell = sum(np.sin(k * t + dice.uniform(0, 6.28)) / k ** .55 for k in range(1, 15)); swell = (swell - swell.min()) / np.ptp(swell)
    flutter = sum(np.sin(k * t + dice.uniform(0, 6.28)) for k in range(30, 80, 3)) / 12
    ears = []
    for ear in (0, 1):
        d = ring(takes[ear * 2:] + takes[:ear * 2], long); g = np.roll(swell, int(ear * .7 * RATE)) ** 1.5; near = np.maximum(0, 1 + .22 * flutter * g)
        low, mid, air = [band(d, *q) for q in ((110, 420), (420, 1500), (1500, 5000))]; low, mid, air = [q / level(q) for q in (low, mid, air)]
        ears.append((low * (.34 + .50 * g) + mid * (.10 + .95 * g) + air * (.035 + .34 * g ** 1.6)) * near)
    return np.stack([ears[0] + .3 * ears[1], .3 * ears[0] + ears[1]], 1)


# ---------- places ----------
loop('gate', wide(band(.75 * ring([load('gate-1')], 6.5) + ring([load('throat-2')], 6.5), 40, 2600)), 64000)
loop('wormhole', wide(band(ring([load('throat-1'), load('throat-2')], 12), 34, 7000)), 96000)
loop('desert', breeze(), 80000, .2)
loop('sea', wide(band(ring([load('sea-1'), load('sea-2')], 12), 60, 9000)), 80000)
loop('rain', wide(band(ring([load('rain-0'), load('rain-1')], 12), 150, 9500)), 80000)
loop('fountain', band(ring([load('fountain-1')], 6.5), 120, 9000), 48000)
loop('kitchen', band(ring([load('kitchen-1')], 6.5), 90, 6500), 48000)
loop('purr', band(ring([load('cat-0')], 6.5), 45, 3200), 40000)

# ---------- footsteps ----------
# take, highest frequency, how softly it lands, seconds between two steps
FEET = (('sandy-5', 3800, .016, .5), ('puddle-1', 6500, .006, .6), ('tile-0', 4200, .003, .6), ('plank-0', 4200, .003, .6))
SLOT = RATE // 2


def strikes(d, count, apart):
    """The loudest moments that keep their distance, in the order they happen."""
    e = np.convolve(np.abs(band(d, 80, 5000)), np.hanning(1400), 'same'); found = []
    for i in np.argsort(-e[::50]) * 50:
        if SLOT * .2 < i < len(d) - SLOT and all(abs(i - k) > apart * RATE for k in found): found.append(int(i))
        if len(found) == count: break
    return sorted(found)


def step(d, at, low, high, soft=.004, long=.40):
    """One foot, from just before it lands, as it was drawn: its own attack, its own weight, its own end."""
    e = np.convolve(np.abs(band(d, 80, 5000)), np.ones(220) / 220, 'same'); near = e[at - int(.09 * RATE):at + 1]; at -= len(near) - 1 - int(np.argmax(near > .2 * near.max()))
    a = at - int(.012 * RATE); s = band(d[a:a + SLOT].copy(), low, high); t = np.arange(SLOT) / RATE
    s *= np.clip(t / (.008 + soft), 0, 1) ** 1.5 * np.clip((long - t) / .14, 0, 1) ** 1.5
    return s / np.sqrt(np.convolve(s ** 2, np.ones(2205) / 2205, 'same').max())


def grain(d, at):
    """Loose sand sliding under a sole."""
    t = np.arange(SLOT) / RATE; s = band(d[at - SLOT // 2:at - SLOT // 2 + SLOT].copy(), 900, 5200) * np.clip(t / .05, 0, 1) * np.exp(-np.maximum(t - .05, 0) * 11) * np.clip((.42 - t) / .1, 0, 1)
    return s / np.sqrt(np.convolve(s ** 2, np.ones(2205) / 2205, 'same').max())


feet = []
for name, high, soft, apart in FEET:
    d = load(name); at = strikes(d, 6, apart); print('steps', name, [round(a / RATE, 2) for a in at]); assert len(at) == 6
    each = [step(d, a, 70, high, soft) for a in at]
    if name.startswith('sandy'): slides = load('sand-1'); each = [.8 * s + .42 * grain(slides, a) for s, a in zip(each, strikes(slides, 6, .6))]
    # One sharp click must not decide how loud all the others are.
    feet += [np.tanh(s / 4.4) * 4.4 for s in each]
write('steps', np.concatenate(feet), 80000)

# ---------- cats ----------
whole = []
for name, start, long in (('meow-2', 3.22, .98), ('meow-3', 1.52, .72), ('meow-2', 4.84, .86), ('meow-3', 5.34, .80), ('meow-2', 6.22, .98)):
    d = band(load(name)[int(start * RATE):int((start + long) * RATE)], 260, 9000); n = int(.02 * RATE); m = int(.12 * RATE); d[:n] *= np.linspace(0, 1, n); d[-m:] *= np.linspace(1, 0, m) ** 2; whole.append(np.pad(d / np.abs(d).max(), (0, int(1.2 * RATE) - len(d))))
write('meows', np.concatenate(whole), 64000)

# ---------- answers ----------


def cut(name, start, long, low=60, high=12000, rise=.01, fall=.2):
    d = band(load(name)[int(start * RATE):int((start + long) * RATE)], low, high); n, m = int(rise * RATE), int(fall * RATE); d[:n] *= np.linspace(0, 1, n); d[-m:] *= np.linspace(1, 0, m) ** 2
    return d / np.abs(d).max()


def put(long, *parts):
    d = np.zeros(int(long * RATE))
    for at, level_, p in parts: a = int(at * RATE); n = min(len(p), len(d) - a); d[a:a + n] += p[:n] * level_
    return d / np.abs(d).max()


# name: (seconds, [(at, level, take, start, long, lowest, highest), ...])
CUTS = {
    'door': (1.9, [(0, 1, 'door-1', .3, 1.8, 60, 9000)]),
    'knock': (.9, [(.01, .9, 'knock-2', 3.74, .34), (.2, 1, 'knock-2', 3.74, .34), (.37, .8, 'knock-2', 3.74, .34)]),
    'cut': (2.8, [(.05, .6, 'cut-2', 3.26, .9, 400), (.7, 1, 'knock-0', 6.42, .8, 30, 4000), (.76, .8, 'cut-0', 4.94, 1.2, 40, 3200), (1.25, .4, 'knock-0', 1.6, 1.2, 40, 3000)]),
    'sent': (1.6, [(0, 1, 'sent-0', 1.7, 1.5, 200, 10000, .2, .5)]),
    'found': (2., [(0, 1, 'found-2', .1, 1.9, 500, 11000, .05, 1.)]),
}
whole, at = [], 0
for name, (long, parts) in CUTS.items():
    d = put(long, *[(a, v, cut(*c)) for a, v, *c in parts]); print('cue', name, round(at / RATE, 2), long); whole += [d, np.zeros(int(.1 * RATE))]; at += len(d) + int(.1 * RATE)
write('cues', np.concatenate(whole), 80000)
