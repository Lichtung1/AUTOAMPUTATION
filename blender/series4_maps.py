"""Deterministic 1024² point-filtered colour sheet. The right-hand tiles carry silk screens."""
import sys
from pathlib import Path
root=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root/'.tmp/series4-deps'))
from PIL import Image,ImageDraw,ImageFont
import numpy as np
out=root/'blender/series4'
out.mkdir(exist_ok=True)
rng=np.random.default_rng(481)
base=Image.new('RGB',(1024,1024))
cream='#8a9d96'; orange='#b67840'; dark='#242b31'; amber='#ffcc74'
def font(sz):
    return ImageFont.truetype(str(root/'fonts/FiraSansCondensed-Medium.otf'),sz)
def label(x,y,s,sz,col=cream,lit=False):
    d.text((x,y),s,fill=col,font=font(sz),anchor='mm')

def band(x,y,w,h,col):
    d.rectangle((x,y,x+w,y+h),fill=col)
def circle(x,y,r,col):
    d.ellipse((x-r,y-r,x+r,y+r),fill=col)
def trace(points,col,w=4,lit=False):
    d.line(points,col,w)

palette=[(cream,0,111),(orange,0,78),('#677779',195,136),('#a8b8b5',245,75),
         ('#d09b70',234,103),('#565f66',0,174),('#f5f0db',0,90),(amber,0,60),
         ('#e06545',0,100),(dark,75,116),('#10171a',0,80),(dark,0,112),
         ('#142022',0,96),(dark,140,110),('#737d80',222,94),('#e3b57f',0,70)]
for i,(tint,_,_) in enumerate(palette):
    p=Image.new('RGB',(1024,1024),tint);d=ImageDraw.Draw(p)

    if i==2:
        for x in (40,975):
            for y in (50,970):
                circle(x,y,21,'#95999a');circle(x,y,13,'#383f42')
    if i==0:
        for x,y in [(37,42),(981,39),(41,980),(980,980)]:
            circle(x,y,13,'#706e68');circle(x,y,9,'#a6a397');band(x-7,y-2,14,4,dark)
    if i==6:
        # Etched copper returns branch from each of three porcelain terminals.
        import math
        circle(512,512,740,'#233032')
        for r,col in [(496,'#ad875e'),(482,'#354345'),(460,'#182122'),(434,'#80603d'),(422,'#233032')]:
            circle(512,512,r,col)
        for k in range(3):
            a=k*math.tau/3-math.pi/2
            def polar(r,da):
                return (512+r*math.cos(a+da),512+r*math.sin(a+da))
            for j in range(-8,9):
                t=j*.103
                path=[polar(182,.35*t),polar(235+abs(j)*8,.35*t),polar(314,t),polar(390,t)]
                trace(path,'#bd8554',8)
                circle(*polar(390,t),9,'#f3cb83')
                circle(*polar(390,t),4,'#171f23')
            for r,col in [(83,'#97724b'),(75,'#28221e'),(57,'#dab277'),(43,'#442e22'),(36,'#101618')]:
                circle(*polar(166,0),r,col)
    if i==8:
        band(0,0,1024,202,'#424d4d')
        for x in (8,800):
            band(x,19,214,156,'#b5b5a4')
            for j in range(5):band(x+18+j*40,23,16,141,'#424746')
        for x in (266,671):band(x,10,79,182,'#ca7736')
        for x,y,w,h in [(170,275,684,74),(486,344,74,390),(170,489,255,72),(640,489,214,72),(190,682,211,72),(630,682,150,72)]:
            band(x,y,w,h,cream)
    if i==9:
        # Transport caps. Keep the legends clear of the raised front skirt.
        for j in range(5):
            x=102+j*204
            band(x-101,0,202,331,'#111b1d')
            label(x,51,['REW','STOP','PLAY','PAUSE','FWD'][j],45,'#e3dcbf')
            d.rounded_rectangle((x-89,91,x+89,320),18,fill='#836438' if j==2 else '#586668')
            d.rounded_rectangle((x-86,94,x+86,282),15,fill=amber if j==2 else '#b3bdb2')
            band(x-73,99,146,10,'#f3eacc')
            if j==1:band(x-36,145,72,88,dark)
            elif j==3:
                for k in (-1,1):band(x+k*29-12,139,24,99,dark)
            else:
                sign=-1 if j==0 else 1
                for k in ([0] if j==2 else [-33,33]):
                    u=x+k
                    d.polygon([(u-30*sign,130),(u+31*sign,189),(u-30*sign,248)],fill=dark)
        band(0,336,1024,690,'#485456')
        for x in (12,886):
            band(x,362,124,628,'#18262a')
            for y in range(400,956,58):
                band(x+17,y,87,20,'#81928c')
        for x in (167,781):
            band(x,360,72,628,'#ba794d')
            band(x+12,374,48,600,'#283337')
        for y in range(406,790,48):
            band(271,y,482,32,'#233036')
            band(272,y+31,481,5,'#83918c')
        band(261,816,502,148,'#182326')
        label(512,888,'A–381    /    06',76,'#ead6a4')
    if i==10:
        label(512,94,'SERIES 4   MATERIAL CONTINUITY SYSTEM',44,amber,True)
        label(512,171,'MO-06  //  ENTRY INTERLOCK',49,amber,True)
        for rad in [273,259,233,70]:
            d.ellipse((512-rad,503-rad,512+rad,503+rad),outline=amber,width=6)
        for x,y in [(512,347),(387,592),(637,592)]:
            d.ellipse((x-45,y-45,x+45,y+45),outline=amber,width=8)
        trace([(245,454),(308,479),(348,453),(389,505)],amber,7,True)
        label(512,852,'MATERIAL: RECONSTRUCTING',50,amber,True)
        label(512,925,'VARIANCE: 0.000',44,amber,True)
        for j in range(0,1024,5):band(0,j,1024,1,'#0b0b09')
    if i==11:
        band(26,28,974,965,'#a83824')
        label(512,223,'M / C    04',226)
        label(512,515,'MATERIAL RETURN',108)
        label(512,735,'INSTRUMENT SERVICES',75)
        for j in range(67):band(78+j*13,823,int(rng.integers(2,10)),118,cream)
    if i==12:
        band(0,0,1024,209,'#10171a')
        band(12,9,1000,8,'#8e9184')
        label(512,111,'MO–06',156,amber)
        for x in (142,882):
            d.polygon([(x,40),(x-72,121),(x-26,121),(x-26,167),
                       (x+26,167),(x+26,121),(x+72,121)],fill=amber)
        for row,legends in enumerate([('7','8','9','CLR'),('4','5','6','SET'),('1','2','3','RUN')]):
            for col,glyph in enumerate(legends):
                x,y=col*256+128,336+232*row
                d.rounded_rectangle((x-118,y-110,x+118,y+110),22,fill='#464c49')
                d.rounded_rectangle((x-111,y-107,x+111,y+89),19,fill='#ad693b' if col==3 else '#d8d5b9')
                band(x-94,y-102,188,8,'#ebdfbd')
                label(x,y-12,glyph,90 if col==3 else 158,'#192424')
        # Narrow instrument strip, mapped across the 569 mm control bank.
        band(0,913,1024,111,'#364343')
        for x in (35,94,153,212):
            for y in (938,993):
                cx=x*1024/569
                d.ellipse((cx-34,y-23,cx+34,y+23),fill='#151d20',outline='#a6aca0',width=3)
                band(cx-3,y-24,6,9,cream)
        for x in (252,367,508):
            band(x*1024/569,921,3,94,'#869390')
        for x in (382,430,478,546):
            cx=int(x*1024/569)
            for radius,color in [(32,'#151f23'),(27,'#bcc0ae'),(22,'#606f70'),(17,'#20292b')]:
                d.regular_polygon((cx,977,radius),6,fill=color)
            band(cx-5,923,10,16,amber)
            band(cx-12,1010,24,6,'#aabab1')
        for x in (428,475,522):
            for y in (942,1001):
                circle(x*1024/569,y,14,'#141d20')
        for x in (35,94,153,212):
            for y in (938,993):
                for a in (-.8,.8):
                    cx=x*1024/569
                    trace([(cx+31*np.sin(a),y-20*np.cos(a)),(cx+43*np.sin(a),y-30*np.cos(a))],'#d2d3bd',6)
    if i==13:
        # Rolled bezel and slightly yellowed Bourdon dial.
        for r,col in [(512,'#151e21'),(493,'#aebcba'),(470,'#5b6664'),
                      (448,'#172428'),(425,'#eadfb8'),(391,'#d4cba8')]:
            circle(512,512,r,col)
        def radial(a,r):
            return (512+r*np.sin(a),536-r*np.cos(a))
        for j,a in enumerate(np.linspace(-2.12,2.12,41)):
            color='#ad4226' if j>=34 else '#192326'
            trace([radial(a,272 if j%5==0 else 326),radial(a,381)],color,18 if j%5==0 else 9)
            if j%10==0:label(*radial(a,208),str(j//10),94,color)
        d.arc((110,134,914,938),-6,33,'#be4329',35)
        label(512,760,'kPa',94,'#263436')
        trace([radial(.61,-90),radial(.61,355)],'#a32612',34)
        circle(512,536,58,'#253034');circle(512,536,25,'#bebdac')
    if i==3:
        for y in range(1024):
            if y%128<25:band(0,y,1024,1,'#a5adb0')
    if i==14:
        for x in range(-1024,2048,44):
            for s in [-1,1]:trace([(x,0),(x+s*1024,1024)],'#343d41',8)
    if i==15:
        circle(512,512,486,cream)
        label(512,481,'06',248,dark);label(512,665,'A–381',62,dark)
        trace([(0,399),(170,463),(227,435),(306,518),(362,533)],'#453c34',19)

    # Top half of selected finishes is reserved for individually unwrapped faces.
    def screw(x,y,r):
        for scale,col in [(1.25,'#b8b9a9'),(1.08,'#161d1d'),(.76,'#88938d'),(.44,'#272f32')]:
            circle(x,y,int(scale*r),col)
        trace([(x-r*.55,y+r*.38),(x+r*.55,y-r*.38)],'#20282b',5)

    if i==11:
        # Pack the service plate below the deck, wheel face and CRT edge strips.
        plate=p.resize((540,322),Image.Resampling.LANCZOS)
        band(0,0,1024,1024,'#273436')
        p.paste(plate,(0,700))
        for k,col in [(8,'#10181b'),(15,'#94a099'),(21,'#566666')]:
            d.rounded_rectangle((k,k,1023-k,504-k),24,fill=col)
        for x in (42,982):
            for y in (43,458):screw(x,y,15)
        for r,col in [(229,'#abb3a4'),(224,'#243033'),(189,'#121d20')]:circle(242,253,r,col)
        for j in range(-12,13):
            a=j*.21
            trace([(242+r*np.sin(a),253-r*np.cos(a)) for r in (193,220 if j%3==0 else 206)],amber if not j else '#d0d3b9',8)
        label(242,449,'JOG',34,'#e5d9aa')
        for x in (482,858):band(x,33,6,436,'#1f3033')
        for j in range(3):
            for k in range(4):
                x=565+121*k;y=148+125*j
                d.rounded_rectangle((x-58,y-57,x+58,y+57),15,fill='#182427',outline='#87938b',width=4)
        label(646,56,'REGISTER',42,'#e3dec4')
        band(800,43,141,21,'#c76c38')
        # Longitudinal gasket and enamel strips for the recessed bezel.
        for y,col in [(514,'#899c97'),(605,'#344346')]:
            band(0,y,1024,82,col)
            band(0,y+5,1024,9,'#172224')
            band(0,y+16,1024,5,'#b8bdae')
            band(0,y+69,1024,10,'#222d30')
            for x in (54,970):screw(x,y+43,17)
            if y==605:
                for x in range(405,625,36):band(x,y+31,17,24,'#788982')
            else:
                for x in (130,893):band(x,y+22,6,48,'#344043')
        # Contact shadow inside the intake, darkest under the window.
        for j in range(320):
            value=13+int(50*(j/320)**1.8)
            band(546,700+j,78,1,(value-4,value,value+2))
        for x in (547,618):band(x,700,5,320,'#0c1415')
        # Spun alloy, with a dark lathe groove and a painted index.
        for r in range(153,0,-1):
            v=int(165+13*np.cos(.32*r)+6*np.cos(1.8*r))
            circle(782,861,r,(v-7,v,v-2))
        for r in (143,101,96,36):
            d.ellipse((782-r,861-r,782+r,861+r),outline='#586361',width=5)
        band(775,970,14,35,'#222c31')
    if i==0:
        # Cast stator segments. A narrow witness stripe meets each index lamp.
        band(0,0,1024,510,'#859691')
        for k,col in [(4,'#303c3c'),(17,'#536565'),(29,'#b7c3b2'),(35,'#849692')]:
            d.rounded_rectangle((k,k,1024-k,511-k),36,fill=col)
        for x in (92,932):
            for y in (95,407):screw(x,y,36)
            for y in range(180,345,72):
                band(x-34,y,68,18,'#c4cbbd')
                band(x-35,y-7,70,18,'#384341')
        for x in [177,831]:
            band(x,10,11,490,'#485554')
            band(x+11,10,6,490,'#c1c5b5')
        for x in (238,676):
            band(x,349,111,81,'#34413f')
            for j in range(3):band(x+12+j*32,368,16,40,'#c2bda3')
        for x in (389,613):band(x,322,19,170,'#eee2b8')
    if i==2:
        band(0,0,1024,511,'#445155')
        for k,col in [(8,'#10191e'),(17,'#86928d'),(24,'#353f43')]:
            d.rounded_rectangle((k,k,1024-k,512-k),26,fill=col)
        for x in (57,967):
            for y in (59,453):screw(x,y,18)
        label(308,111,'MC  /  04',126,'#c6c9b4')
        label(310,190,'OPTICAL  TRANSFER',38,'#adb4aa')
        band(112,235,800,6,'#83948d')
        for y in range(273,443,32):
            for x in (131,344,557):
                band(x,y,183,19,'#77817c')
                band(x,y-6,183,19,'#0f181c')
    if i==5:
        # Two arced scales with a common inner datum.
        band(0,0,1024,510,'#424f53')
        for y in (32,450):
            band(0,y,1024,24,'#171e22')
            band(0,y+24,1024,9,'#82918a')
        for j in range(0,31,2):
            x=17+33*j
            band(x,80,5,110 if j%5==0 else 49,'#a49c80')
            if j%10==4:
                # Compress the numerals to compensate for the long arc.
                plate=Image.new('RGB',(256,204),'#424f53')
                ImageDraw.Draw(plate).text((128,102),str(j*2+2),fill='#b9b197',
                                            font=font(184),anchor='mm')
                p.paste(plate.resize((52,204),Image.Resampling.LANCZOS),(x-24,201))
        for x in (26,992):band(x,196,7,197,'#89846f')
    if i==1:
        band(0,0,1024,511,'#ab7847')
        for x in (106,918):
            band(x-64,10,128,488,'#634533')
            for y in (91,421):screw(x,y,40)
        for x in range(245,800,136):
            trace([(x,128),(x+63,255),(x,378)],'#372f29',52)
    if i in (3,4):
        # The top half wraps the turned metal. The highlights follow the
        # circumference while the dark bands sit in the machined shoulders.
        x=np.linspace(0,1,1024)
        y=np.linspace(0,1,512)[:,None]
        value=.68+.28*np.sin(x*2*np.pi)+.32*np.exp(-((x-.33)/.044)**2)+.21*np.exp(-((x-.91)/.054)**2)
        value=value*(.76+.24*np.sin(y*np.pi)**.3)
        for row in (.07,.14,.86,.93):
            value+=.23*np.exp(-((y-row-.016)/.009)**2)-.33*np.exp(-((y-row)/.013)**2)
        value+=rng.normal(0,.042,(512,1))
        metal=np.array([182,197,193] if i==3 else [231,145,86])
        p.paste(Image.fromarray(np.clip(value[:,:,None]*metal,0,255).astype('uint8')))
        if i==4:
            for x in range(0,1024,188):
                band(x,531,17,466,'#855432')
                band(x+17,531,14,466,'#efb372')
    # Bake scuffs into colour. No normal or gloss maps at runtime.
    wear=Image.new('L',p.size);brush=ImageDraw.Draw(wear)
    if i<6 or i==14:
        for k in range(1350):
            x,y=rng.integers(0,1024,2)
            brush.line((x,y,x+int(rng.integers(4,132)),y+int(rng.integers(-4,5))),fill=int(rng.integers(8,100)))
        for k in range(340):
            x,y=rng.integers(0,1024,2)
            if k%2:x=int(rng.integers(0,30))
            else:y=int(rng.integers(0,30))
            brush.ellipse((x,y,x+int(rng.integers(2,10)),y+4),int(rng.integers(24,178)))
    w=np.asarray(wear,dtype=np.float32)
    haze=np.asarray(Image.fromarray(rng.integers(0,24,(22,22),dtype='uint8')).resize(p.size,3),dtype=np.float32)-12
    brushed=rng.normal(0,4,(1024,1)) if i in (3,4,14) else 0
    f=haze*.28+brushed*.46-w*.29
    if i<6:
        grain=np.asarray(Image.fromarray(rng.integers(0,50,(211,211),dtype='uint8')).resize(p.size,3),dtype=float)-25
        f+=haze*.55+grain*.18-w*.27
        # Rubbed paint at edges and irregular breaks in the oxide.
        for k in range(225):
            x,y=rng.integers(0,983),rng.choice([31,474])+rng.integers(-20,21)
            f[y:y+int(rng.integers(3,11)),x:x+int(rng.integers(7,39))]+=rng.choice([-53,43])
    colour=Image.fromarray(np.clip(np.asarray(p)+f[:,:,None],0,255).astype('uint8'))
    base.paste(colour.resize((256,256),Image.Resampling.LANCZOS),(i%4*256,i//4*256))
base.save(out/'Albedo.png')
