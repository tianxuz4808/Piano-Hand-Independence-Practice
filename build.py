import pathlib
s=pathlib.Path('src/shell.html').read_text()
css=pathlib.Path('src/style.css').read_text()
js='(() => {\n"use strict";\n'+'\n'.join(pathlib.Path('src/'+f).read_text() for f in ['data.js','audio.js','store.js','engine.js','notation.js','score.js','app.js','views.js'])+'\n})();'
vf=pathlib.Path('vendor/vexflow-bravura.js').read_text()
s=s.replace('/*CSS*/',css).replace('/*VEXFLOW*/',vf).replace('/*JS*/',js)
pathlib.Path('index.html').write_text(s)
print(len(s))
