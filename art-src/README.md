# art-src: original game art

Put the generated originals here (WebP, PNG or JPG), one file per sprite, named by its key:

`strawberry`, `strawberry_hurt`, `rock0`, `rock1`, `rock2`, `rock_cracked`, `husky_sleep`, `husky_awake`, `tiramisu`, `mosque`, `village_sign`, `deli`

For example: `strawberry.webp`.

Each image must show one object on a flat magenta `#FF00FF` background, with blank sign boards. Then run:

```bash
python3 tools/prepare_sprites.py
```

The tool writes the game-ready sprites to `public/assets/`. This folder is not deployed. See "Use your own art" in the main README.
