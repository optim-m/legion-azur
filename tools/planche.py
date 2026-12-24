import sys
from PIL import Image
out,cols,*fs=sys.argv[1:];cols=int(cols)
ims=[Image.open(f).convert('RGB') for f in fs]
w,h=ims[0].size;r=(len(ims)+cols-1)//cols
o=Image.new('RGB',(w*cols,h*r))
for i,m in enumerate(ims):o.paste(m,((i%cols)*w,(i//cols)*h))
o.save(out)
