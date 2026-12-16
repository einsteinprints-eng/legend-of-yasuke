import pathlib, json
d = pathlib.Path(__file__).parent
page = (d / 'page.html').read_text()
game = (d / 'game.js').read_text()
atlas = json.loads((d.parent / 'art' / 'atlas.json').read_text())
envj = json.loads((d.parent / 'art' / 'env.json').read_text())
game = game.replace('/*ATLAS*/null', json.dumps(atlas, separators=(',', ':')))
game = game.replace('/*ENV*/null', json.dumps(envj, separators=(',', ':')))
assert '</script' not in game and '/*ENV*/' not in game
(d.parent / 'index.html').write_text(page.replace('/*GAME*/', game))
