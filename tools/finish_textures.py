"""Seed missing hospital finishes. Existing paint and maps always win."""
import math, random, struct, zlib
from pathlib import Path
root = Path(__file__).resolve().parents[1]/'textures'
root.mkdir(exist_ok=True)
N = 256
def chunk(kind, data):
    return struct.pack('>I', len(data))+kind+data+struct.pack('>I',zlib.crc32(kind+data))
def save(name, pixels):
    path=root/(name+'.png')
    if path.exists(): return
    raw=bytearray()
    for i,rgb in enumerate(pixels):
        if i%N==0: raw.append(0)
        raw.extend(max(0,min(255,round(v))) for v in rgb)
        raw.append(255)
    path.write_bytes(b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',N,N,8,6,0,0,0))+
                     chunk(b'IDAT',zlib.compress(raw,9))+chunk(b'IEND',b''))
for name,col,shine in [
    ('screed','919392',14),
    ('terrazzo','b6b2a0',144),('block','96c1bf',200),('sea','62978d',174),
    ('bone','d5cdb3',58),('steel','a6b1b0',189),('copper','a25d3e',128),
    ('rubber','323b40',45),('oxblood','823e32',80),('slate','666e70',52),('ceiling','bdbba9',48),
    ('slide','705b4d',169),('caution','cda247',102),('flute','754838',120),
    ('runoff','c6c5bb',76),('shear','c6c5bb',76),('splash','c6c5bb',76),('plinth','a5a39a',115),('brine','67696c',162),('drift','d2dadf',36),
    ('form','cac9bf',87),('rust','8f5135',116),('grate','766058',154),
    ('board','346277',210),('salt','e0e7de',91),('iron','525862',110),('basalt','51525c',94),('wet','555661',184)]:
    if all((root/f'{name}_{kind}.png').exists() for kind in ('albedo','normal','gloss')): continue
    rng=random.Random('runoff' if name in ('shear','splash') else name)
    rand=rng.random
    chips={}
    for i in range(2900):
        x,y=rng.randrange(N),rng.randrange(N)
        value=rng.choice([-90,-52,52,79,-29])
        for j in range(rng.randrange(1,5)):
            chips[x%N,y%N]=value
            x+=rng.randrange(-1,2)
            y+=rng.randrange(2)
    rgb=[]; h=[]; gloss=[]
    for y in range(N):
        brush=rand()*29-14
        for x in range(N):
            u,v=x%32,y%32
            edge=min(u,v,31-u,31-v)
            t=math.tau/N
            cloud=math.sin(t*x*3+math.sin(t*y*2))*math.cos(t*y*4)+.45*math.cos(t*(x*9+y*7))
            grain=rand()-.5
            color=bytes.fromhex(col)
            d=grain*14+cloud*5
            height=0; g=shine
            if name=='screed':
                joint=min(x%128,y%128)
                d+=chips.get((x,y),0)*.18+4*((x//128)^(y//128))-24*(joint==0)+5*(joint==1)
                height=.025*grain-.08*(joint==0)
            elif name=='slide':
                streak=math.sin(x*.29+cloud*.09)**16
                if streak*(.8+.3*cloud)>.49: color=(88,45,30)
                d+=grain*36-19*streak+cloud*8
                height=.08*grain-.02*streak
                if x%128<3:height=-.43;d-=42
            elif name=='caution':
                if (x+y)%64<32: color=(35,31,28)
                d+=grain*32+chips.get((x,y),0)+cloud*8
                height=.05*grain
            elif name=='flute':
                ridge=math.cos(x*math.pi/8)
                d+=ridge*26+grain*32+cloud*19
                height=.23*ridge+.05*grain
            elif name=='drift':
                d+=grain*28+cloud*10
                height=.12*grain+.09*cloud
            elif name=='brine':
                tide=math.sin(t*x*4)+.7*cloud+grain*.7
                d+=grain*36+cloud*14+(93 if tide>1.16 else 34 if tide>.85 else 0)
                if y%64<2:d-=49
                height=.09*grain
                g-=max(0,tide)*61
            elif name in ('form','runoff','plinth','shear','splash'):
                if name!='form':
                    # Vertical capillary trails fed by horizontal construction joints
                    a=t*x+.004*cloud
                    drip=(.5+.5*math.sin(11*a+math.sin(7*a)))**4
                    drip*=.6+.37*math.cos(51*a)+.21*math.sin(97*a)
                    wet=max(0,1-(y%128)/115+.14*cloud)
                    if name in ('shear','splash'):
                        # Slender runnels cross the joint. Avoid a repeating
                        # full-width shadow at the start of each casting lift.
                        wet*=.21+.79*drip
                        d-=22*drip+11*math.sin(19*a)**12
                    d-=(33+124*drip)*wet+13*drip
                    g+=83*wet*drip
                    if name in ('plinth','splash'):
                        base=255-y+cloud*6+grain*8+math.sin(6*a)*7
                        d-=max(0,1-base/72)*84
                        d+=117 if 9<base<16 else 59 if 0<base<25 else 0
                        g+=42 if base<10 else 0
                d+=grain*14-9*abs(math.sin(x*4.3))**18*(1+cloud)
                height=.025*grain
                if min(x%128,y%128)==0:d-=49;height=-.17
                r=(x%64-32)**2+(y%64-32)**2
                if r<14:d-=116 if r<10 else 44;height=-.28
            elif name=='rust':
                d+=grain*46+cloud*27+chips.get((x,y),0)*.7
                g-=cloud*65;height=.14*(grain+cloud)
                if min(x%128,y%64)<3:d-=38;height=-.32
                if (x%32-7)**2+(y%64-7)**2<10:d+=55;height=.33
            elif name=='grate':
                if x%12>2 and y%32>3:d-=109;height=-.42;g=4
                elif x%12==1:d+=56;height=.23
            elif name=='board':
                a=(x+min(16,max(0,v-8))*(1-2*((x//64)%2)))%32
                if a<3 or min(x,y)<4 or (a-1)**2+(v-5)**2<17:d+=129;height=.3
            elif name=='salt':
                height=.023*grain
                d+=grain*13+chips.get((x,y),0)*.19
            elif name=='wet':
                joint=min(x%64,y%128)
                d+=chips.get((x,y),0)*.4+12*cloud
                g=235 if cloud+grain*.35>-.16 else 44
                height=.035*cloud+.018*grain
                if joint<2:
                    g=12;d-=44;height=-.46
                elif joint==2:
                    d+=25;g=157
            elif name=='basalt':
                edge=min((x+64*(y//32))%128,y%32)
                d+=cloud*14+grain*29+((y//32)%3-1)*6
                height=.17*cloud+.08*grain
                if edge<2: d-=45;height=-.36;g=21
            elif name=='iron':
                d+=cloud*17+brush*.52
                height=brush*.004+cloud*.08
                if min(x%64,y%128)<2: height=-.29;d-=32
                if (x%64-7)**2+(y%32-7)**2<9: height=.41;d+=48
            elif name=='terrazzo':
                chip=chips.get((x,y),0)
                if not chip and (x+2*y)%5: chip=chips.get((x-1,y),0)
                d+=chip
                height=chip*.00063
                g-=abs(chip)*.41
                if min(x%128,y%128)<2:
                    color=(95,76,54) if min(x%128,y%128)==0 else (184,148,93)
                    height=-.15
            elif name in ('sea','block'):
                d+=((u-x+3*(v-y))%43-21)*.39
                if edge<2:
                    d-=56 if not edge else 24
                    height=-.65 if not edge else -.32
                    g=28
                elif edge==2: d+=34
                if name=='block':
                    wave=math.sin(u*.92+math.sin(v*.3))*.09
                    height+=min(edge,6)*.14+wave
                    d+=wave*190+(u-v)*.9+(26 if edge==4 else 0)
            elif name=='steel':
                d+=brush*1.68+grain*14+9*math.sin(t*y*8)
                height=brush*.006
            elif name=='oxblood':
                height=.022*math.sin(x*math.pi/2)*math.cos(y*math.pi/2)
            elif name=='copper':
                if cloud+grain>.64: color=(63,123,110); g=42
                d+=grain*22
                height=.04*cloud+(.061 if g==42 else 0)
            elif name=='rubber':
                if x%6==1: d-=17; height=-.16
            elif name=='slate':
                d+=grain*36
                if min(x%128,y%128)<2: d-=32; height=-.31
            elif name=='ceiling':
                line=min(x%64,y%64)
                if line<3:
                    color=(66,79,79) if line<2 else (231,224,201)
                    height=-.47 if line<2 else .18
                    g=136
                else:
                    d+=grain*19-53*(rand()<.065)-28*max(0,cloud-.68)
            elif name=='bone':
                d-=max(0,cloud+grain-.6)*43
                if x==0: d-=32; height=-.21
            rgb.append([k+d for k in color]); h.append(height)
            gloss.append([g+round(d/12)*6]*3)
    def bump(x,y): return h[(y%N)*N+x%N]
    def normal(x,y):
        a,b=bump(x-1,y)-bump(x+1,y),bump(x,y+1)-bump(x,y-1)
        scale=127/math.sqrt(1+a*a+b*b)
        return [128+a*scale,128+b*scale,128+scale]
    save(name+'_albedo',rgb)
    save(name+'_normal',(normal(x,y) for y in range(N) for x in range(N)))
    save(name+'_gloss',gloss)
