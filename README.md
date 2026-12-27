<h1 align="center"><img src="assets/brand/icon.svg" width="96" alt=""><br>Vale of Banners</h1>

<p align="center"><a href="https://freundschaft.github.io/vale-of-banners/"><img src="assets/brand/preview.jpg" width="800" alt="Vale of Banners: play free now in your browser"></a></p>

<p align="center"><b><a href="https://freundschaft.github.io/vale-of-banners/">Play it in your browser</a></b> · free, no download, no account</p>

A browser strategy game in the style of a classic AOS map: two teams of five heroes, each hero buys soldiers at barracks that march down three lanes. Destroy the enemy castle to win. Play alone with the AI or online with up to ten players.

| A clash by the river | An attack on the towers at dusk |
|---|---|
| ![Varka and Brannoc fight by the river](docs/river-battle.jpg) | ![Varka attacks two towers in the evening](docs/tower-attack.jpg) |
| **Choosing a hero** | **On a phone** |
| ![The hero screen with ten portraits](docs/heroes.jpg) | ![The game on a phone with touch controls](docs/phone.jpg) |

## The heroes

<table>
<tr><td align="center"><img src="assets/portraits/varka.webp" width="140" alt="Varka"><br><b>Varka</b><br>Orc</td><td align="center"><img src="assets/portraits/brannoc.webp" width="140" alt="Brannoc"><br><b>Brannoc</b><br>Dwarf</td><td align="center"><img src="assets/portraits/oriel.webp" width="140" alt="Oriel"><br><b>Oriel</b><br>Celestial</td><td align="center"><img src="assets/portraits/quill.webp" width="140" alt="Quill"><br><b>Quill</b><br>Ravenfolk</td><td align="center"><img src="assets/portraits/brenna.webp" width="140" alt="Brenna"><br><b>Brenna</b><br>Cinderborn</td></tr>
<tr><td align="center"><img src="assets/portraits/isolde.webp" width="140" alt="Isolde"><br><b>Isolde</b><br>Elf</td><td align="center"><img src="assets/portraits/tamsin.webp" width="140" alt="Tamsin"><br><b>Tamsin</b><br>Human</td><td align="center"><img src="assets/portraits/pell.webp" width="140" alt="Pell"><br><b>Pell</b><br>Stagfolk</td><td align="center"><img src="assets/portraits/nyx.webp" width="140" alt="Nyx"><br><b>Nyx</b><br>Demon</td><td align="center"><img src="assets/portraits/odo.webp" width="140" alt="Odo"><br><b>Odo</b><br>Gnome</td></tr>
</table>

Any hero can learn any skill, so every match can be played differently.

## Phones and feedback

On a phone or tablet: hold it sideways (on iPhones and iPads the game turns itself; for full screen there, add it to the home screen). The left thumb walks with a stick; the right thumb attacks and casts (tap a skill, or pull it to aim and let go; pull the attack button towards an enemy, or tap an enemy hero's portrait, to choose whom to attack). Pinch to zoom.

Found a fault or have an idea? Press **Send feedback** in the game or [open an issue](https://github.com/Freundschaft/vale-of-banners/issues/new).

## A tribute

This game exists because we love **The Great Strategy**, the Warcraft III custom map by **Hobgoblinbutter**, **Hank_s** and everyone else who shaped it over the years. Its idea of buying soldiers for your side while leading a hero down three lanes is the heart of Vale of Banners. Thank you!

Vale of Banners is a fan project with its own heroes, art, sounds and code. It is not affiliated with the makers of the map or with Blizzard Entertainment.

## Online play (up to 10 players)

1. One player chooses **Multiplayer**, enters a name and presses **Host a game**. The game appears under **Open games** for everyone in the multiplayer menu (tick **Private game** to keep it off the list), and the host can also send the 5-letter code or the invite link.
2. Others click the game in the list, open the link, or enter the code and press **Join**. Everyone picks a seat and a hero; empty seats are played by the AI.
3. The host presses **Start the battle**.

In the game: Enter chats with your team, Shift+Enter with everyone. P pauses for everyone (3 pauses per player). If a player drops out, the AI plays their hero until they come back with **Rejoin**. If the host leaves, the others can finish the battle against the AI.

Players connect directly to the host with WebRTC (PeerJS). The PeerJS cloud server only introduces the players; it sees a random game code and no names. The list of open games runs on a free public MQTT broker (broker.emqx.io): while a public game waits for players, its code, the host's chosen name and the number of players are posted there, readable by anyone. As in any peer-to-peer game, the players' computers can see each other's IP address. Every player runs the whole game and only commands are sent (lockstep), so the host's computer and connection matter most.

## Art

All models and ground textures are made ahead of time by our own scripts and loaded from `assets/`. If a file there is missing, the game falls back to simple models built in code (`render3d.js`).

1. `python tools/art/serve.py` (serves the game folder on port 8750 and lets the build page write into `assets/`)
2. Open http://127.0.0.1:8750/tools/art/build.html to look at the models, then press **Save all to assets/**.
3. `python -I tools/art/squeeze.py assets/models/*.glb` makes the model files smaller for the download.
4. `python -I tools/art/phone.py` writes the files for phones (`assets/models/phone`), with smaller pictures.

Before every release, `python -I tools/stamp.py` notes which files in `assets/` changed, so that browsers load only those again.

In `tools/art/`:

- `paint.js`: paints the textures (all procedural, our own)
- `models.js`: shared shapes, the pikeman, the Sunward tower
- `roster.js`: body parts and the soldiers' texture sheet
- `heroes.js`: the ten heroes, each of a different people (`heroes.glb`)
- `soldiers.js`: soldiers, beasts, summons, the merchant (`units.glb`)
- `buildings.js`: castles, barracks, shops, fountains, trees, rocks (`buildings.glb`)
- `cursors.js`: the mouse cursors (saved to `assets/ui/cur-*.png`)
- `ui.js`: frame and panel textures

## Code

No build step: open `index.html` through any static web server.

- `game.js`: game rules (deterministic, fixed 30 ticks a second) and the interface
- `render3d.js`: three.js drawing, `icons.js`: icons
- `faces.js`: habits, light and background of the faces beside the map
- `net.js`: lockstep networking (host collects commands into turns, checks every copy stays identical, repairs a drifted copy, rejoin by snapshot)
- `lobby.js`: the online lobby

After changing files, raise the `?v=` numbers and `VALE_V` in `index.html` so browsers fetch the new versions.

## Skills and shops

Any hero can learn any skill. Skill points come from levels (2 each) and enemy hero kills (1 each), or cost 500 gold. The four skill shops by the fountain teach up to five normal skills, one special skill (from minute 8) and one ultimate (from minute 12). The neutral shops between the lanes sell items to both teams.

## Keys worth knowing

Hold **Tab** for the scoreboard. Right-click a skill in its shop to forget it.

## Hero voices

The voices are computer-generated with [Qwen3-TTS VoiceDesign](https://huggingface.co/Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign) (Apache 2.0) from written descriptions, not from recordings of real people, and finished with ffmpeg effects. `tools/voice/cast.py` holds the descriptions and lines; `gen.py` makes several takes, `pick.py` chooses the ones that sound like one person, `build.py` writes the files. The model itself is not part of this repository.

The pictures of units and buildings in `assets/icons` are drawn from the models once; after changing a model, run `tools/art/icons.js` again (instructions inside). The hero portraits are AI-generated: ChatGPT painted them from pictures of our own models and our own descriptions. `tools/art/portraits.py` cuts them for the game. The moving faces beside the map are separate low-polygon heads (150 to 500 triangles each), laid by hand and painted in code: `tools/busts` (`heroes.py`, `people.py`, `creatures.py`, `units.py` hold the shapes, the `cast_` files the paint; `run.sh` builds them with Blender).

## Fight and spell sounds

The sounds in `assets/sfx` were generated for this game with [MOSS-SoundEffect v2.0](https://huggingface.co/OpenMOSS-Team/MOSS-SoundEffect-v2.0) (Apache 2.0) and cut and levelled by `tools/sfx/build.py`. `tools/sfx/takes.json` says which take is used and how it is cut. `render3d.js` also synthesizes a simple version of the main ones, which plays if a file does not load.

## Music

The music was composed for this game and is worked out note by note by `tools/music/make.py`, without recordings or samples. It has three layers (strings and harp, flute, battle drums) that the game fades with what happens around your hero.

## Made with

- [three.js](https://github.com/mrdoob/three.js) (MIT) draws the 3D world
- [PeerJS](https://github.com/peers/peerjs) (MIT) connects the players
- The font Alegreya Sans (SIL Open Font License), from Google Fonts, for running text. The display font, Vale Banner, is our own: `tools/font/make.py` draws it
- Voices and sounds were generated with the Apache 2.0 models named above
- The hero portraits were generated with ChatGPT (OpenAI) from our own hero designs

## Licence

The code, art, music and sounds in this repository are released under the [MIT licence](LICENSE). The libraries and fonts listed above are loaded from their own sources and keep their own licences.
