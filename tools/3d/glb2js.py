import base64,sys
src,name,out=sys.argv[1:4]
b=base64.b64encode(open(src,'rb').read()).decode()
open(out,'w').write(f'/* CC0 3D asset ({name}) packed as base64 so it loads from file:// */\n(window.AKT_GLB = window.AKT_GLB || {{}})[{name!r}] = "{b}";\n')
print(out, len(b))
