"""Draws the raw sounds of the worlds with MMAudio, from words alone. sounds.py cuts them afterwards.

docker run --rm -v <weights>:/cache:ro -v <repo>/scripts/worlds:/s:ro -v <raw>:/raw -w /cache <mmaudio image> python /s/mmaudio.py /raw [cpu|cuda] [names...]
The weights are CC-BY-NC 4.0 (noncommercial), the code is MIT: https://github.com/hkchengrex/MMAudio
"""
import shutil, sys, time
from pathlib import Path
sys.path = [p for p in sys.path if not p.startswith('/s')]  # this file has the name of the package
import soundfile as sf
import torch
from mmaudio.eval_utils import all_model_cfg, generate
from mmaudio.model.flow_matching import FlowMatching
from mmaudio.model.networks import get_my_mmaudio
from mmaudio.model.utils.features_utils import FeaturesUtils

NEVER = 'music, melody, singing, speech, talking, human voice, traffic, engine, static noise, distortion'
# name: (seeds, words, what it must not become)
SOUNDS = {
    'gate': (3, 'deep space ambience, very low slow rumbling, vast, calm, distant, soft airy texture', 'birds, water, footsteps'),
    'throat': (3, 'falling fast through a huge tunnel, deep roaring wind, rushing air, low rumble', 'birds, water drops'),
    'dune': (5, 'gentle steady breeze over a wide open desert at dusk, fine dry sand grains drifting along the ground, natural field recording, soft, airy, distant', 'rain, thunder, sea waves, birds, whistling, howling, storm, low rumble'),
    'gust': (6, 'slow gusts of wind rise and fall over an open plain, wind swells then dies down to near silence, outdoor field recording, soft', 'rain, thunder, sea waves, birds, whistling, constant hiss, storm, leaves'),
    'sea': (3, 'calm sea at night, small waves lapping against a wooden pier, gentle water', 'seagulls, birds, storm, wind noise'),
    'rain': (2, 'light steady rain falling on calm water at night, soft, close', 'thunder, wind, birds'),
    'sandy': (6, 'slow footsteps in soft dry sand, every step sinks in and slides with a muffled swish, close, natural field recording', 'wind, water, birds, snow, gravel, dry leaves, clicks, hard floor'),
    'wet': (2, 'one person walking slowly on wet stone, shoes in shallow puddles, close footsteps, quiet', 'rain, wind, birds'),
    'puddle': (3, 'slow footsteps of soft leather boots on wet stone pavement, gentle splashes, separate steps, close, silence between the steps', 'rain, wind, birds, running water, clicks, high heels'),
    'stone': (2, 'one person walking slowly on a stone floor, close footsteps, leather shoes, quiet room', 'wind, water, birds'),
    'tile': (3, 'slow footsteps of soft leather boots on a stone floor indoors, dull and quiet, separate steps, close, silence between the steps', 'wind, water, birds, clicks, high heels, echo'),
    'wood': (2, 'one person walking slowly on old wooden floor boards, close footsteps, quiet room', 'wind, water, birds'),
    'plank': (3, 'slow footsteps of soft leather boots on old wooden boards indoors, dull and quiet, separate steps, close, silence between the steps', 'wind, water, birds, clicks, high heels, echo, loud creak'),
    'door': (3, 'an old heavy wooden door opens with a short creak and closes softly, close, quiet room', 'footsteps, wind'),
    'knock': (3, 'three knocks on a small wooden box, close, dry, quiet room', 'footsteps, wind'),
    'cut': (3, 'a katana sword slashes fast through the air, then a big rock cracks and crumbles to the ground', 'footsteps, wind, crowd'),
    'sent': (2, 'a paper letter is folded and flies away with a soft whoosh', 'footsteps, rain'),
    'found': (3, 'small glass wind chimes shimmering softly once, magical, quiet', 'birds, wind, rain'),
    'fountain': (2, 'a small stone fountain in a courtyard, gentle trickling water, close', 'rain, birds, people'),
    'kitchen': (2, 'a pot of ramen soup simmering and bubbling on a small gas stove, close, steam', 'rain, people, dishes'),
    'cat': (2, 'a cat purring, very close, calm', 'meow, people, footsteps'),
    'meow': (5, 'a friendly house cat meows, short soft meow, close, quiet room', 'purring, people, dog, baby, footsteps, angry cat, echo'),
}

raw, device, only = Path(sys.argv[1]), (sys.argv[2:] or ['cpu'])[0], sys.argv[3:]
cfg = all_model_cfg['large_44k_v2']; half = torch.bfloat16
net = get_my_mmaudio(cfg.model_name).to(half)
local = shutil.copy(cfg.model_path, '/tmp/net.pth')  # a folder of Windows cannot be mapped into memory
net.load_weights(torch.load(local, map_location='cpu', weights_only=True, mmap=True)); net = net.to(device).eval()
tools = FeaturesUtils(tod_vae_ckpt=cfg.vae_path, synchformer_ckpt=cfg.synchformer_ckpt, enable_conditions=True, mode=cfg.mode, bigvgan_vocoder_ckpt=None, need_vae_encoder=False).to(device, half).eval()
cfg.seq_cfg.duration = 8.; net.update_seq_lengths(cfg.seq_cfg.latent_seq_len, cfg.seq_cfg.clip_seq_len, cfg.seq_cfg.sync_seq_len)
flow = FlowMatching(min_sigma=0, inference_mode='euler', num_steps=25)
with torch.inference_mode():
    for seed in range(6):
        for name, (seeds, words, never) in SOUNDS.items():
            out = raw / f'{name}-{seed}.flac'
            if seed >= seeds or out.exists() or only and name not in only: continue
            since = time.monotonic()
            sound = generate(None, None, [words], negative_text=[f'{never}, {NEVER}'], feature_utils=tools, net=net, fm=flow, rng=torch.Generator(device).manual_seed(100 + seed), cfg_strength=4.5)
            sf.write(out, sound.float().cpu()[0].T.numpy(), 44100); print('Saved', out.name, round(time.monotonic() - since), 's', flush=True)
