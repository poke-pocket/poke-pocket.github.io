#!/usr/bin/env python3
"""Schematic derived from the demo villa's local-space partitions and furniture."""
from pathlib import Path
from html import escape
w,d=30*.94,28*.94
parts=['''<svg xmlns="http://www.w3.org/2000/svg" width="1440" height="960" viewBox="0 0 1440 960"><style>
text{font-family:PingFang SC,Microsoft YaHei,sans-serif;fill:#263544}.title{font-size:29px;font-weight:bold}.sub{font-size:16px;fill:#546879}.heading{font-size:23px;font-weight:bold}.label{font-size:15px}.small{font-size:12px}.room{fill:#f8f4e9}.wet{fill:#deedf2}.balcony{fill:#e4eee5;stroke:#789887;stroke-width:3}.circulation{fill:#fff1c9}.furn{fill:#d9e7d8;stroke:#739984;stroke-width:2}.stairs{fill:#d5c0a3;stroke:#8d6c54;stroke-width:2}.wall{stroke:#384d58;stroke-width:5;fill:none}.door{stroke:#b8733d;stroke-width:3;fill:none}.glass{stroke:#6fa8b6;stroke-width:3;fill:none}.dash{stroke:#8d6c54;stroke-width:2;stroke-dasharray:5 4;fill:none}.outline{fill:none;stroke:#263f4a;stroke-width:6}.note{fill:#5b6e77;font-size:14px}</style>
<rect width="1440" height="960" fill="#eff3f0"/><text x="40" y="50" class="title">别墅现状户型图 · 供调整讨论</text><text x="40" y="80" class="sub">当前街区别墅：两层 · 上方为后侧、下方临街 · 按现有模型坐标绘制，非改造完成图</text>''']
def text(x,y,s,cls='label',anchor='middle'):
 parts.append(f'<text x="{x:.1f}" y="{y:.1f}" text-anchor="{anchor}" class="{cls}">{escape(s)}</text>')
def panel(px,py,floor):
 parts.append(f'<g transform="translate({px} {py})"><rect width="665" height="625" rx="12" fill="#fff" stroke="#d3e0dc"/><text x="22" y="36" class="heading">别墅 · {"一层" if floor==1 else "二层"}</text>')
 k=min(545/w,460/(d+4.8));left=(665-w*k)/2;top=75
 def X(x):return left+(x+w/2)*k
 def Z(z):return top+(z+d/2)*k
 def rect(x0,z0,x1,z1,cls,label=None):
  parts.append(f'<rect x="{X(x0):.2f}" y="{Z(z0):.2f}" width="{(x1-x0)*k:.2f}" height="{(z1-z0)*k:.2f}" class="{cls}"/>')
  if label:text((X(x0)+X(x1))/2,(Z(z0)+Z(z1))/2+4,label,'small')
 def line(x0,z0,x1,z1,cls='wall'):
  parts.append(f'<path d="M{X(x0):.2f} {Z(z0):.2f} L{X(x1):.2f} {Z(z1):.2f}" class="{cls}"/>')
 def door_x(z,x0,x1,c,half=1.25):
  line(x0,z,c-half,z);line(c+half,z,x1,z);line(c-half,z,c+half,z,'door')
 def door_z(x,z0,z1,c,half=1.25):
  line(x,z0,x,c-half);line(x,c+half,x,z1);line(x,c-half,x,c+half,'door')
 rect(-w/2,-d/2,w/2,d/2,'room')
 minx=-w*.5+.85*.53+.07;maxx=minx+5.48;start=4;end=-5
 rect(minx,min(start,end),maxx,max(start,end),'stairs')
 rect(minx,end-2.8,maxx,end,'stairs')
 line(minx+2.65,start,minx+2.65,end,'dash')
 text(X(minx+1.32),Z(0),'上 ↑','small');text(X(maxx-1.32),Z(0),'↓ 上','small')
 text(X((minx+maxx)/2),Z(end-1.25),'转折平台','small')
 if floor==1:
  wetx=w*.255;back=-d*.49;front=-d*.19
  rect(wetx,back,w*.49,front,'wet');line(wetx,back,wetx,front);door_x(front,wetx,w*.49,(wetx+w*.49)/2)
  line(wetx,back+3,wetx+2.4,back+3,'door');line(wetx+2.4,back+3,w*.49,back+3,'glass')
  text(X((wetx+w*.49)/2),Z(-8.8),'卫生间','small')
  rect(wetx+0.65,back+.5,wetx+2.45,back+2.3,'furn','淋浴')
  rect(w*.46-.6,front-3.9,w*.46+.45,front-2.9,'furn','厕')
  rect(w*.46-.6,front-1.8,w*.46+.45,front-.8,'furn','盆')
  kitchen=wetx-.85
  rect(kitchen-.78,back+.85,kitchen+.78,back+3.35,'furn','灶台')
  rect(kitchen-.48,back+4.15,kitchen+.48,back+5.85,'furn','水槽')
  rect(kitchen-.53,front+.57,kitchen+.53,front+1.83,'furn','冰箱')
  rect(-w*.25-2.3,-d*.5+.45,-w*.25+2.3,-d*.5+2.25,'furn','沙发')
  rect(-w*.25+.3,-d*.5+3.3,-w*.25+3.3,-d*.5+5.3,'furn','茶几')
  rect(w*.24-2.1,1.25,w*.24+2.1,3.55,'furn','餐桌')
  line(2,-d*.5+3.8,2,4.4);door_x(-2,2,w*.49,9,1.6)
  line(-3.8,8.6,-3.8,d*.49);line(3.8,8.6,3.8,d*.49)
  line(-3.8,8.6,-1.9,8.6);line(1.9,8.6,3.8,8.6)
  rect(2.4,d*.43-1.1,3.6,d*.43+1.1,'furn','柜')
  text(X(0),Z(11.0),'玄关','small');text(X(-w*.15),Z(-4.7),'客厅','small');text(X(9.3),Z(5.5),'餐厅','small');text(X(4),Z(-6.7),'厨房','small')
  text(X(maxx+2.3),Z(.4),'梯下柜','small')
 else:
  room=-w*.44+7.7;endx=w*.49;split=w*.25
  rect(room,-d*.49,endx,1.2,'room');rect(room,1.2,split,d*.49,'circulation');rect(split,1.2,endx,d*.49,'room')
  door_z(room,-d*.49,d*.49,4,1.7);door_x(1.2,room,endx,(room+endx)/2,1.65);door_z(split,1.2,d*.49,d*.32,1.4)
  back=-d*.49+.15;front=back+6.2;bathx=room+5.6
  rect(room,back,bathx,front,'wet');line(room,front,bathx,front);door_z(bathx,back,front,(back+front)/2,1.25)
  line(room,back+2.5,room+2.4,back+2.5,'door');line(room+2.4,back+2.5,bathx,back+2.5,'glass')
  text(X((room+bathx)/2),Z((back+front)/2),'卫生间','small')
  mb=(room+w*.48)/2;bedz=-d*.5+2.7
  rect(mb+1-1.9,bedz-2.2,mb+1+1.9,bedz+2.2,'furn','主卧床')
  sx=(split+endx)/2;rect(sx-1.9,1.8,sx+1.9,6.2,'furn','次卧床')
  rect(mb-3.25,d*.34-.8,mb-.35,d*.34+.8,'furn','书桌')
  rect(room+.16,d*.35-1.5,room+1.36,d*.35+1.5,'furn','书柜')
  rect(w*.38-1.6,-d*.5+.51,w*.38+1.6,-d*.5+1.35,'furn','衣柜')
  rect(w*.5-1.35,d*.39-1.6,w*.5-.51,d*.39+1.6,'furn','衣柜')
  text(X((room+split)/2),Z(3.7),'书房 / 走廊','small');text(X((split+endx)/2),Z(10.5),'次卧','small');text(X(7.7),Z(-3.5),'主卧','small')
 rect(-w/2,-d/2,w/2,d/2,'outline')
 if floor==1:
  line(-2.1,d/2,2.1,d/2,'door');line(-2.1,-d/2,2.1,-d/2,'door')
  text(X(0),Z(d/2)+25,'前门','small');text(X(0),Z(-d/2)-10,'后门','small')
 else:
  rect(-4.8,d/2,4.8,d/2+4.8,'balcony','现状：外挑阳台');line(-2.1,d/2,2.1,d/2,'door')
 # Window locations are taken from the facade generator, on both floors.
 wing=2.1+(w-4.2)*.25
 for center in [-wing, ((w*.25+w*.49)*.5 if floor==2 else wing)]:line(center-1.55,d/2,center+1.55,d/2,'glass')
 for side in [-1,1]:
  for z in [-d*.19,d*.19]:line(side*w/2,z-min(4.4,d*.15)/2,side*w/2,z+min(4.4,d*.15)/2,'glass')
 if floor==2:
  rear=(-w*.44+7.7+w*.48)*.5;line(rear-1.7,-d/2,rear+1.7,-d/2,'glass')
 parts.append('</g>')
panel(35,115,1);panel(740,115,2)
parts.append('''<g transform="translate(45 770)"><text x="0" y="15" class="heading">当前问题与图例</text><text x="0" y="50" class="note">① 阳台目前伸出外墙；计划改为内嵌式，需重新确定二层房间与楼梯口的边界。</text><text x="0" y="78" class="note">② 厨房待重新规划：连续台面、上柜、大冰箱和玻璃门；房门可以不居中。</text><text x="0" y="106" class="note">③ 楼梯目前只靠左墙；后续可同时靠后墙，须留出折返平台和上下楼通路。</text><rect x="0" y="126" width="22" height="15" class="wet"/><text x="32" y="139" class="note">卫生间</text><rect x="155" y="126" width="22" height="15" class="stairs"/><text x="187" y="139" class="note">楼梯</text><path d="M285 133 h26" class="door"/><text x="322" y="139" class="note">门洞</text><path d="M400 133 h26" class="glass"/><text x="436" y="139" class="note">窗 / 玻璃隔断</text></g></svg>''')
path=Path('docs/world-demo/villa-stair-layout.svg');path.parent.mkdir(parents=True,exist_ok=True);path.write_text('\n'.join(parts),encoding='utf-8');print(path)
