import pathlib
s=pathlib.Path('src/shell.html').read_text()
css=pathlib.Path('src/style.css').read_text()
js='(() => {\n"use strict";\n'+'\n'.join(pathlib.Path('src/'+f).read_text() for f in ['data.js','audio.js','store.js','engine.js','app.js','views.js'])+'\n})();'
s=s.replace('/*CSS*/',css).replace('/*JS*/',js)
pathlib.Path('index.html').write_text(s)
print(len(s))
