# Sounds and music

Everything you hear in the lifelike version is made here. Nothing runs in the game: it only gets finished mp3 files.

| Script | Makes |
|---|---|
| `game_music.py` | The Caper score, in layers: `src/assets/music/*.mp3` |
| `fx_game.py <tight\|wide\|office>` | Every effect, in one file: `src/assets/sounds/effects.mp3` and `src/config/effectSheet.json` |
| `places.py` | What a place sounds like when nothing happens: `src/assets/sounds/place-*.mp3` |

`band.py` is a small sampler (one recorded note per key), `insts.py` the orchestra, `songs.py` the tune and the three first scores. `fx2.py` designs the effects, `fx.py` holds the first batch and the library index.

**You need** Python with numpy, scipy and soundfile, `ffmpeg`, and these free libraries in `libs/` (or wherever `SOUND_LIBS` points). All are CC0:
- `VSCO-2-CE`: github.com/sgossner/VSCO-2-CE
- `VCSL`: github.com/sgossner/VCSL
- `CC0-Public-Domain-Sounds`: a collection of OpenGameArt and Kenney packs on GitHub
- `npm/gse` (game-sound-effects) and `npm/sbk` (SFX Kit by Wyzowl), from npm
