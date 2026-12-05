"""Redraw the section and three plates from the game's local station coordinates."""
import json
from pathlib import Path
from xml.sax.saxutils import escape

folder = Path(__file__).resolve().parent
p = json.loads((folder.parents[2] / 'tools/world-demo/src/metro/layout.json').read_text())
ink, teal, mint, paper, gold, coral = '#193f43', '#167d79', '#badbd0', '#f6f1df', '#e4b154', '#b95b40'
font = 'Helvetica Neue, PingFang SC, Hiragino Sans GB, sans-serif'
out = []


def start(w, h, title):
    out.clear()
    out.append(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}" font-family="{font}"><title>{title}</title>')
    out.append('<defs><pattern id="hatch" width="8" height="8" patternUnits="userSpaceOnUse"><path d="M-2 2L2 -2M0 8L8 0M6 10L10 6" stroke="#a1aaa0" stroke-width="2"/></pattern></defs>')


def rect(x, y, w, h, fill, edge='none', sw=1):
    out.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{fill}" stroke="{edge}" stroke-width="{sw}"/>')


def line(x, y, X, Y, color=ink, sw=1, dash=''):
    out.append(f'<path d="M{x} {y}L{X} {Y}" stroke="{color}" stroke-width="{sw}" stroke-dasharray="{dash}"/>')


def label(x, y, words, size=18, color=ink, weight=450, anchor='start'):
    out.append(f'<text x="{x}" y="{y}" font-size="{size}" fill="{color}" font-weight="{weight}" text-anchor="{anchor}">{escape(str(words))}</text>')


def dot(x, y, r, color, edge='none'):
    out.append(f'<circle cx="{x}" cy="{y}" r="{r}" fill="{color}" stroke="{edge}" stroke-width="2"/>')


def save(name):
    (folder / name).write_text('\n'.join([*out, '</svg>']) + '\n')


def section():
    start(1200, 680, '汐桥站 · 沿北侧楼梯展开的概念剖面')
    rect(0, 0, 1200, 680, paper)
    rect(0, 0, 1200, 112, ink)
    label(44, 38, 'TIDELINE     /     STATION 03', 17, '#a8d1c5', 700)
    label(44, 86, '汐桥站   /   步行剖面', 34, paper, 700)
    label(1152, 81, 'XI QIAO    •    SECTION', 17, paper, 500, 'end')
    x = lambda v: 145 + (v + 32) * 14.6
    y = lambda v: 240 - v * 21
    for h, level in [(0,'1F'),(-6,'B1'),(-12,'B2')]:
        label(40, y(h)+1, level, 30, ink, 750)
        label(42, y(h)+25, f'Y {h:+}', 14, teal)
        line(125, y(h), 1120, y(h), '#c8c6b8', 1, '3 4')
    for h, sections in [(0,[(-32,-26),(-10,32)]),(-6,[(-32,-26),(-10,5),(21,32)]),(-12,[(-32,5),(21,32)])]:
        for lo,hi in sections:
            rect(x(lo),y(h),x(hi)-x(lo),9,ink)
    for stair, top in [(p['streetStair'],0),(p['platformStair'],-6)]:
        a,b,n = stair['startX'],stair['endX'],stair['steps']
        for i in range(n):
            left,right=x(a+(b-a)*i/n),x(a+(b-a)*(i+1)/n)
            depth=y(top-6*(i+1)/n)
            rect(left,depth,right-left+.2,7,teal)
            rect(left,depth-5,.9,6,teal)
        line(x(a),y(top)-15,x(b),y(top-6)-15,teal,3)
    for wx in [-26,-11]:
        rect(x(wx),173,4,64,teal)
    rect(x(-27),163,x(-9)-x(-27),10,teal)
    for wx in range(-27,-9,2):
        rect(x(wx),159,9,4,teal)
    label(x(-27),146,'A / B   街面入口',17)
    label(x(-7),211,'西堤路  /  鱼市街',16,teal)
    label(x(-10)+8,319,'售票岛',16)
    label(x(-4)+8,391,'三道双向闸机',15)
    rect(x(-4),y(-6)-25,17,25,gold,ink)
    label(x(10),330,'01 灯塔港   /   02 西堤',19,teal,700)
    label(x(22),y(-12)-20,'候车站台',19)
    label(44,567,'从任一入口下楼，先到非付费厅；过闸后，沿站台号选择第二跑楼梯。',22,ink,600)
    line(44,594,1156,594,'#bbc5b8')
    label(44,633,'64 × 44   站体平面',17)
    label(388,633,'6.0   每层高差',17)
    label(672,633,'24 × 0.25   每跑踏步',17)
    label(1154,633,'概念剖面 · 竖向展开',15,teal,550,'end')
    save('concept.svg')


def plans():
    start(1240, 1770, '汐桥站 · 同比例三层平面图')
    rect(0,0,1240,1770,paper)
    rect(0,0,1240,120,ink)
    label(44,41,'TIDELINE     /     STATION 03',17,'#a8d1c5',650)
    label(44,91,'汐桥站   /   分层平面',36,paper,700)
    label(1196,87,'64 × 44     •     北 ↑    东 →',19,paper,500,'end')
    scale=9.5
    def X(v): return 78+(v+32)*scale
    for j,(floor,title,y) in enumerate([('1F','街面入口',0),('B1','检票站厅',-6),('B2','双向站台',-12)]):
        top=175+j*516
        def Z(v): return top+(v+22)*scale
        def box(a,b,c,d,color,edge='none',sw=1):
            rect(X(a),Z(b),(c-a)*scale,(d-b)*scale,color,edge,sw)
        def bench(x,z,front):
            hw=p['benches']['width']/2;hd=p['benches']['depth']/2
            box(x-hw,z-hd,x+hw,z+hd,'#bc9f7a',ink,.8)
            line(X(x-hw),Z(z-front*.59),X(x+hw),Z(z-front*.59),ink,2.25)
            arm=p['benches']['armOffset']
            for dx in (-arm,0,arm):
                line(X(x+dx),Z(z-.53),X(x+dx),Z(z+.53),ink,1.1)
        def stair(s,z,tag,hi):
            a,b,w,n=s['startX'],s['endX'],s['width']/2,s['steps']
            box(a,z-w,b,z+w,'#ead6a3',ink,1.6)
            for i in range(1,n):
                v=a+(b-a)*i/n;line(X(v),Z(z-w),X(v),Z(z+w),'#a58955',.8)
            mid=Z(z);line(X(a+1),mid,X(b-1),mid,ink,1.7)
            tip,tail=(b-1,b-2) if hi else (a+1,a+2)
            line(X(tail),mid-4,X(tip),mid,ink,1.7);line(X(tail),mid+4,X(tip),mid,ink,1.7)
            label(X((a+b)/2),Z(z)+(18 if z<0 else -10),tag+(' 下' if hi else ' 上'),12,ink,700,'middle')
            if hi:
                line(X(b),Z(z-w),X(b),Z(z+w),teal,3)
        box(-32,-22,32,22,'#e5e9da',ink,2)
        for x in [-32,-16,0,16,32]:
            label(X(x),top-9,str(x),12,teal,500,'middle')
        for z in [-22,0,22]: label(68,Z(z)+4,str(z),12,teal,500,'end')
        if j==0:
            box(-32,-22,32,-18,'#9ba9a1')
            box(-32,18,32,22,'#9ba9a1')
            for z in [-20,20]:
                line(X(-32),Z(z),X(32),Z(z),'#f5ead4',1.7,'12 11')
            for e in p['entrances']: stair(p['streetStair'],e['z'],e['id'],True)
            for z in [-7,7]:
                box(1,z-1.45,12,z+1.45,'#9ab394',ink)
                side=1 if z>0 else -1
                bench(p['benches']['streetX'],side*p['benches']['streetZ'],-side)
            for e in p['entrances']:
                z=e['z']-(4.8 if e['z']>0 else -4.8)
                box(-26.55,z-.57,-25.45,z+.57,teal)
            label(X(5),Z(0)+5,'站前步道',14,teal,600,'middle')
            note=[('A  西堤路','北入口  ·  Z −12'),('B  鱼市街','南入口  ·  Z +12'),('无台阶入口','两座雨棚之间的客梯通往 B1 非付费厅。')]
        elif j==1:
            box(-32,-22,-4,22,'#f4e1b9')
            box(-4,-22,32,22,'#d2e6da')
            s=p['staff']; box(s['minX'],s['minZ'],s['maxX'],s['maxZ'],'url(#hatch)',ink)
            label(X(-26),Z(-18.6),'站务',12)
            for m in p['machines']:
                x=m['x'];box(x-1.38,-.835,x+1.38,.835,ink);line(X(x-.9),Z(.86),X(x+.45),Z(.86),gold,2)
                label(X(x),Z(3.8),m['label'],10,ink,650,'middle')
            for lo,hi in [(-22,-8.4),(8.4,22)]:box(-4.25,lo,-3.75,hi,teal)
            for z in p['gatePostsZ']: box(-5.1,z-.43,-2.9,z+.43,ink)
            line(X(-4),Z(-8.4),X(-4),Z(8.4),teal,1.5,'3 3')
            for lo,hi in zip(p['gatePostsZ'],p['gatePostsZ'][1:]):
                for side,z in [(-1,hi),(1,lo)]:
                    dot(X(p['gateX']+side*1.24),Z(z),3.3,gold,ink)
            for e in p['entrances']: stair(p['streetStair'],e['z'],e['id']+' 口',False)
            for d in p['directions']: stair(p['platformStair'],d['z'],d['id'],True)
            for r in p['restrooms']:
                a,b=r['minX'],r['maxX']; front,back=r['frontZ'],r['backZ']
                direction=1 if back>front else -1
                door=r['doorX']; dw=r['doorWidth']/2
                box(a,min(front,back),b,max(front,back),'#dfebe9',ink,1.6)
                line(X(door-dw),Z(front),X(door+dw),Z(front),'#e3e9db',2.5)
                line(X(door-dw),Z(front)-direction*1.6,X(door+dw),Z(front)-direction*1.6,teal,1.25)
                basin=a+1.82;wc=b-1.58
                box(basin-.77,min(back-direction*.12,back-direction*1.04),basin+.77,max(back-direction*.12,back-direction*1.04),'#fafafa',teal)
                dot(X(wc),Z(back-direction*.94),4.4,'#fafafa',teal)
                label(X((a+b)/2),Z(front+direction*2.05)+3,'无障碍厕' if r['id']=='accessible' else r['label'][0]+'厕',10,teal,650,'middle')
            for e in p['entrances']:
                z=e['z'];xx=p['streetStair']['endX']+1.85
                line(X(xx),Z(z-2),X(xx),Z(z+2),'#946a32',2)
            label(X(6),Z(0)+4,'付费厅',14,teal,700,'middle')
            note=[('西侧  非付费厅','购票、充值均在对应机身屏幕确认。'),('X −4  检票线','金点为读卡器。进出站均在右手边刷卡。'),('东侧  付费厅','中部设男厕、女厕和无障碍独立厕室。'),('前往站台','两侧楼梯与东端客梯均在付费区内。')]
        else:
            box(-32,-6.5,32,6.5,'#88989a')
            for z in [-3.3,3.3]:
                for x in range(-31,32,2):box(x-.14,z-1.6,x+.14,z+1.6,'#657174')
                for rail in [z-1,z+1]:box(-32,rail-.11,32,rail+.11,'#d3d1bb')
            train=p['train'];front=train['z']+train['width']/2;back=train['z']-train['width']/2
            half=train['doorWidth']/2;doors=[x+off for x in train['centresX'] for off in train['doors']]
            for n,x in enumerate(train['centresX']):
                lo=x-train['length']/2;hi=x+train['length']/2
                box(lo,back,hi,front,'#d9ece1',teal)
                cab=lo+train['cabDepth'] if n==0 else hi-train['cabDepth']
                box(lo if n==0 else cab,back,cab if n==0 else hi,front,'#879c94',teal)
                seats=train['seating'];quarter=seats['width']/4
                for row in seats['offsets']:
                    for side in [-1,1]:
                        centre=x+row+side*quarter
                        box(centre-quarter+.0325,back+.055,centre+quarter-.0325,back+1.005,'#669f95',teal,.5)
            a=train['centresX'][0]+train['length']/2;b=train['centresX'][1]-train['length']/2
            box(a,back,b,front,'#85aca1')
            for d in p['directions']:
                z=d['z'];sgn=1 if z>0 else -1
                box(-32,sgn*6.5-.11,32,sgn*6.5+.11,ink)
                if sgn>0:
                    for door in doors:
                        box(door-half,front-.15,door+half,sgn*6.5+.17,'#c6dec2')
                        xx=X(door);zz=Z(front+1.1)
                        line(xx,zz+4,xx,zz-6,teal,1.5)
                        line(xx-3,zz-3,xx,zz-6,teal,1.5);line(xx+3,zz-3,xx,zz-6,teal,1.5)
                line(X(-31.8),Z(sgn*7.6),X(31.8),Z(sgn*7.6),gold,2)
                xx=p['wayfinding']['platformMapX'];ez=sgn*21.7
                line(X(xx-7),Z(ez),X(xx+7),Z(ez),teal,3.5)
                for xx in [p['wayfinding']['platformGuideX'],p['platformStair']['endX']+2.85]:
                    az=sgn*p['wayfinding']['aisleZ']
                    line(X(xx),Z(az-2.0),X(xx),Z(az+2.0),'#946a32',2)
                for bx in p['benches']['platformX']:bench(bx,sgn*p['benches']['platformZ'],-sgn)
                stair(p['platformStair'],z,d['id'],False)
                label(X(-15),Z(z)+5,d['id']+'  '+d['end']+'方向',16,teal,700,'middle')
            note=[('01  灯塔港方向','北侧候车，屏蔽门关闭。下一站海关。'),('02  西堤方向','四处车门，贯通客室共 8 席。下一站盐仓。'),('离开站台','沿候车通道向东，至东端再选楼梯或客梯。'),('跨站台换向','乘各台东端客梯，经 B1 付费厅换向。')]
        for lift in p['lifts']:
            street=lift['id']=='street'
            if (street and j==2) or (not street and j==0):
                continue
            x,z,sign=lift['x'],lift['z'],lift['dir']
            half=p['liftCarDepth']+.05
            box(x-2.68,z-half,x+2.68,z+half,'#e1e9d8',teal,1.5)
            label(X(x),Z(z)+4,'客梯',11,ink,700,'middle')
            line(X(x-1.6),Z(z+sign*half),X(x+1.6),Z(z+sign*half),gold,3.4)
        rect(733,top,5,48,teal)
        label(754,top+36,f'{floor}   {title}',30,ink,700)
        label(754,top+69,f'楼面   Y {y:+}     /     北向上',15,teal)
        for k,(head,desc) in enumerate(note):
            yy=top+129+k*87;label(754,yy,head,19,ink,680);label(754,yy+28,desc,16,'#486664')
        if j<2:line(44,top+453,1196,top+453,'#b9c6bb')
    rect(0,1704,1240,66,ink)
    label(44,1744,'楼梯箭头按本层标示上、下行　／　棕线为导向吊牌，站台外墙绿线为线路图',16,paper)
    line(930,1736,1082,1736,paper,3)
    for xx in [930,1006,1082]: line(xx,1731,xx,1741,paper,2)
    label(1095,1742,'16 单位',15,paper)
    save('floor-plans.svg')


section()
plans()

