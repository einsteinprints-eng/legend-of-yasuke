import pathlib, json
d = pathlib.Path(__file__).parent
page = (d / 'page.html').read_text()
core = (d / 'game.js').read_text().rstrip()
assert core.endswith('})();')
game = core[:-5] + (d / 'act2.js').read_text() + '})();\n'  # boards 3 to 7 share the game's scope
atlas = json.loads((d.parent / 'art' / 'atlas.json').read_text())
envj = json.loads((d.parent / 'art' / 'env.json').read_text())
game = game.replace('/*ATLAS*/null', json.dumps(atlas, separators=(',', ':')))
game = game.replace('/*ENV*/null', json.dumps(envj, separators=(',', ':')))
assert '</script' not in game and '/*ENV*/' not in game
(d.parent / 'index.html').write_text(page.replace('/*GAME*/', game))
