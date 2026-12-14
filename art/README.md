# Afternoon

The runtime source is afternoon.png, a 2048 × 2048 indexed sheet. Its 256 px squares are in data/palette.json insertion order, left to right then top to bottom. Keep that order and the existing UVs if you repaint a square. The second UV channel receives the light and shadow map at runtime.

Run `python3 tools/embed_assets.py` to embed the painted file unchanged. The initial procedural sheet is reproducible with `node tools/atlas.cjs` using Node 22. The exporter refuses to replace existing art unless explicitly invoked with --replace. The CPU previews decode the exporter's unfiltered indexed PNG layout.
