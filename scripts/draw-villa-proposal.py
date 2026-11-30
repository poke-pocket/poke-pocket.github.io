#!/usr/bin/env python3
"""Design proposal for discussion; does not alter the playable villa."""
from pathlib import Path
from html import escape
S=[]
def out(s):S.append(s)
out('''<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1430" viewBox="0 0 1920 1430"><style>
text{font-family:"PingFang SC","Microsoft YaHei",sans-serif;fill:#263747}.title{font-size:38px;font-weight:700}.sub{font-size:18px;fill:#607483}.head{font-size:27px;font-weight:700}.label{font-size:17px;font-weight:600}.small{font-size:13px;fill:#4a5d67}.tiny{font-size:11px;fill:#455c67}.wall{stroke:#283e49;stroke-width:6;fill:none;stroke-linecap:square}.inner{stroke:#334d59;stroke-width:4;fill:none}.window{stroke:#4ca7c2;stroke-width:6;fill:none;stroke-linecap:butt}.door{stroke:#c48756;stroke-width:2;fill:none}.sliding{stroke:#3e95ae;stroke-width:3;fill:none}.railing{stroke:#739b84;stroke-width:5;fill:none}.furn{fill:#dce9df;stroke:#769a81;stroke-width:1.5}.tile{fill:#e3f0f1}.bed{fill:#e9e2d7;stroke:#b99c87;stroke-width:1.5}.chair{fill:#f2e4cd;stroke:#ae8c66;stroke-width:1.5}.rug{fill:#e6e0d7;stroke:#c4ac99;stroke-width:1;stroke-dasharray:4 3}.column{fill:#334d59}.stair{fill:#ebddca;stroke:#9b8069;stroke-width:1.5}.outdoor{fill:#d9e8db}.garage{fill:#e6ebed}.trail{fill:none;stroke:#e1a73a;stroke-width:3;stroke-dasharray:7 5;marker-end:url(#arrow)}.note{font-size:16px;fill:#536a77}.ref{font-size:14px;fill:#687f88}</style>
<defs><marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10z" fill="#dba02c"/></marker></defs><rect width="1920" height="1430" fill="#edf3f0"/>
<text x="50" y="65" class="title">别墅户型调整方案</text><text x="50" y="100" class="sub">参考三卧双车位案例的生活动线，结合靠墙楼梯、独立厨房与阳台；已接入建筑街区预览</text>''')
def txt(x,y,t,c='small',anchor='middle'):out(f'<text x="{x:.1f}" y="{y:.1f}" text-anchor="{anchor}" class="{c}">{escape(t)}</text>')
def panel(left,top,floor):
 out(f'<g transform="translate({left} {top})"><rect width="880" height="890" rx="16" fill="#fff" stroke="#d3e1da"/><text x="28" y="45" class="head">{"一层 · 会客与生活" if floor==1 else "二层 · 家人休息"}</text>')
 scale=33; ox=65; oy=190
 def X(x):return ox+x*scale
 def Y(y):return oy+y*scale
 def box(x,y,w,h,cls):out(f'<rect x="{X(x):.1f}" y="{Y(y):.1f}" width="{w*scale:.1f}" height="{h*scale:.1f}" class="{cls}"/>')
 def line(x1,y1,x2,y2,cls='inner'):out(f'<path d="M{X(x1):.1f} {Y(y1):.1f} L{X(x2):.1f} {Y(y2):.1f}" class="{cls}"/>')
 def label(x,y,s,cls='label'):txt(X(x),Y(y),s,cls)
 def floorblock(x,y,w,h,fill):out(f'<rect x="{X(x):.1f}" y="{Y(y):.1f}" width="{w*scale:.1f}" height="{h*scale:.1f}" fill="{fill}"/>')
 def hs(y,a,b,gaps=(),cls='inner'):
  p=a
  for lo,hi in sorted(gaps):
   if lo>p:line(p,y,lo,y,cls)
   p=hi
  if p<b:line(p,y,b,y,cls)
 def vs(x,a,b,gaps=(),cls='inner'):
  p=a
  for lo,hi in sorted(gaps):
   if lo>p:line(x,p,x,lo,cls)
   p=hi
  if p<b:line(x,p,x,b,cls)
 def swing_h(x,y,width,up=True):
  sign=-1 if up else 1
  line(x,y,x,y+sign*width,'door')
  out(f'<path d="M{X(x+width):.1f} {Y(y):.1f} A{width*scale:.1f} {width*scale:.1f} 0 0 {0 if up else 1} {X(x):.1f} {Y(y+sign*width):.1f}" class="door"/>')
 def swing_v(x,y,width,right=True):
  sign=1 if right else -1
  line(x,y,x+sign*width,y,'door')
  out(f'<path d="M{X(x):.1f} {Y(y+width):.1f} A{width*scale:.1f} {width*scale:.1f} 0 0 {0 if right else 1} {X(x+sign*width):.1f} {Y(y):.1f}" class="door"/>')
 def slider_h(y,a,b):line(a,y-.07,(a+b)/2+.25,y-.07,'sliding');line((a+b)/2-.25,y+.07,b,y+.07,'sliding')
 def full_width_slider(y,a,b):
  mid=(a+b)/2
  line(a,y-.06,mid+.04,y-.06,'sliding');line(mid-.04,y+.06,b,y+.06,'sliding')
 def four_panel_slider(y,a,b):
  width=(b-a)/4
  for i in range(4):
   offset=-.06 if i in (0,3) else .06
   line(a+i*width,y+offset,a+(i+1)*width,y+offset,'sliding')
 def full_width_slider_v(x,a,b):
  mid=(a+b)/2
  line(x-.06,a,x-.06,mid+.04,'sliding');line(x+.06,mid-.04,x+.06,b,'sliding')
 def stairs():
  box(.12,.12,3.72,4.75,'stair')
  for yy in [1.35+i*.43 for i in range(8)]:
   line(.2,yy,1.87,yy,'door');line(2.0,yy,3.75,yy,'door')
  line(1.94,1.3,1.94,4.85,'inner')
  label(2,0.88,'中间平台','tiny');label(.95,3.0,'↓','label');label(2.85,3.0,'↑','label')
 def trail(points):out('<path d="'+' '.join(('M' if i==0 else 'L')+f'{X(x):.1f} {Y(y):.1f}' for i,(x,y) in enumerate(points))+'" class="trail"/>')
 if floor==1:
  garage_boundary = 6.4  # Bathroom, bar, sofa, kitchen and garage share their upper alignment axis.
  floorblock(0,0,16,12,'#faf8ef');floorblock(16,0,6,3.8,'#e8f0e5');floorblock(16,3.8,6,garage_boundary-3.8,'#eef1e8');floorblock(16,garage_boundary,6,12-garage_boundary,'#e6ebed');floorblock(0,6.4,4,2.5,'#faf8ef');floorblock(.03,6.43,1.32,2.44,'#e3f0f1')
  # A soft reading rug sits below the furnishings and may be crossed on foot.
  out(f'<ellipse cx="{X(7.25):.1f}" cy="{Y(2.65):.1f}" rx="{1.35*scale:.1f}" ry="{.8*scale:.1f}" class="rug"/>')
  # Front entrance is offset; its former window is now a solid wall for the TV and shoe cabinet.
  hs(0,0,16,[(5,7.3),(10.4,13.5)],'wall');vs(0,0,12,[(6.9,7.9)],'wall');vs(16,0,12,[(1,2.6),(5.2,6.3)],'wall');hs(12,0,16,[(4.15,5.95),(12.55,15.85)],'wall')
  for a,b in [(5,7.3),(10.4,13.5)]:line(a,0,b,0,'window')
  line(0,6.9,0,7.9,'window');line(16,1,16,2.6,'window');line(12.55,12,15.85,12,'window');swing_h(4.15,12,1.8,True)
  stairs();label(2,1.22,'平台下设柜','tiny');vs(4,0,4.87);hs(6.4,0,4);vs(4,6.4,12,[(7.0,8.0),(10.3,11.3)]);hs(8.9,0,4);swing_v(4,7.0,1,False);swing_v(4,10.3,1,False);label(2.0,5.8,'起步平台','tiny')
  # Enter the dry side first; a sliding partition separates the shower along the exterior wall.
  full_width_slider_v(1.35,6.4,8.9);label(.68,7.7,'淋浴','tiny')
  # Kitchen reaches the front exterior wall; its left boundary leaves space beside the sofa.
  kitchen_left, kitchen_top = 12.4, garage_boundary
  vs(kitchen_left,kitchen_top,12);hs(kitchen_top,kitchen_left,16,[(12.46,15.22)]);full_width_slider(kitchen_top,12.46,15.22)
  # Utility remains connected directly to the dining area and to the garage.
  swing_v(16,5.2,1.1,True)
  # The upper extension is supported over a covered garden; exact structure remains to be designed.
  box(16.08,.08,.28,.28,'column');box(21.62,.08,.28,.28,'column');box(21.62,3.48,.28,.28,'column')
  box(16.02,1.8,.55,.75,'furn');label(17.05,2.25,'长椅 →','tiny');label(19.5,2.45,'有顶庭院','small')
  # Utility is behind the garage, shallow in the front-back direction; garage aisle reaches its door.
  hs(3.8,16,22,[(17.4,18.7),(19.2,20.8)],'wall');swing_h(17.4,3.8,1.3,False);line(19.2,3.8,20.8,3.8,'window')
  vs(22,3.8,12,cls='wall');hs(garage_boundary,16,22,[(18.5,19.6)],'wall');swing_h(18.5,garage_boundary,1.1,True)
  hs(12,16,22,[(16.8,21.2)],'wall');line(16.8,12,21.2,12,'sliding')
  # A shared top edge aligns the bar, sofa and kitchen; the bar joins the longer entry cabinet.
  shoe_top = 8.9
  vs(6.85,kitchen_top,12)
  box(6.10,kitchen_top,.75,shoe_top-kitchen_top,'furn');label(6.475,8.50,'水吧','tiny')
  box(6.22,kitchen_top+.12,.35,.35,'chair');label(7.3,7.2,'咖啡机','tiny');box(6.22,kitchen_top+.65,.35,.35,'chair')
  box(6.10,shoe_top,.75,12-shoe_top,'furn');label(6.475,10.65,'组合','tiny');label(6.475,11.1,'柜','tiny')
  # TV is mounted over a wall-backed cabinet; the plan shows their shared footprint.
  box(8,11.2,3,.8,'furn');label(9.5,11.66,'电视柜','tiny')
  box(8.1,11.91,2.8,.06,'column');label(9.5,11.08,'电视','tiny')
  box(7.7,kitchen_top,3.6,.65,'furn');label(9.5,kitchen_top+.45,'沙发 ↓','tiny')
  box(7.7,kitchen_top+.65,.65,1.6,'furn');label(8.025,kitchen_top+1.55,'沙发','tiny')
  box(10.65,kitchen_top+.65,.65,1.6,'furn');label(10.975,kitchen_top+1.55,'沙发','tiny')
  box(8.8,kitchen_top+.95,1.4,.6,'furn');label(9.5,kitchen_top+1.36,'茶几','tiny')
  # Window bench with storage and cushions; the reading chair faces the side table.
  box(4.04,.05,4.91,.7,'furn');box(4.16,.13,1.05,.18,'chair');box(7.76,.13,1.05,.18,'chair');label(6.5,.58,'卡座 / 收纳','tiny')
  box(4.05,1.2,1.2,1.25,'chair');label(4.78,1.9,'阅读椅 →','tiny')
  box(5.55,1.5,.7,.6,'furn');label(5.9,1.95,'边几','tiny')
  box(4.16,2.62,.38,.38,'chair');label(4.35,2.9,'灯','tiny')
  out(f'<circle cx="{X(8.4):.1f}" cy="{Y(1.25):.1f}" r="{.23*scale:.1f}" fill="#86ad84" stroke="#608c68"/>');label(8.4,1.85,'绿植','tiny')
  label(7.35,2.85,'阅读区','small')
  # Longer eight-seat dining table remains clear of the kitchen and utility routes.
  box(10.55,2.0,4.5,1.45,'furn');label(12.8,2.85,'餐桌','tiny')
  for cx,cy in [(10.9,1.3),(12.45,1.3),(14.0,1.3),(10.9,3.65),(12.45,3.65),(14.0,3.65),(9.85,2.45),(15.2,2.45)]:
   box(cx,cy,.5,.5,'chair');label(cx+.25,cy+.34,'椅','tiny')
  # Continuous worktop along the right and front walls; fridge stays beside the entrance.
  box(15.3,garage_boundary+.05,.65,12-garage_boundary-.1,'furn');box(kitchen_left,11.3,15.3-kitchen_left,.7,'furn')
  box(15.36,8.45,.52,1.2,'tile');label(14.95,9.5,'灶','tiny');box(13.5,11.35,1.25,.5,'tile');label(14.125,11.75,'水槽','tiny')
  # Larger double-door refrigerator below a full-depth adjoining cabinet, both against the left wall.
  box(kitchen_left,6.46,1.3,3.14,'furn');label(13.05,8.2,'柜','tiny')
  box(kitchen_left,9.6,1.3,1.7,'furn');label(13.05,10.25,'双开','tiny');label(13.05,10.65,'冰箱','tiny')
  # Dry-side fixtures clear the entry door; three storage runs use the room perimeter.
  box(1.6,8.15,.75,.7,'furn');label(1.975,8.62,'厕','tiny');box(2.6,8.15,.9,.7,'furn');label(3.05,8.62,'盆','tiny')
  box(.03,8.9,.72,3.1,'furn');box(.75,8.9,3.25,.6,'furn');box(.75,11.3,3.25,.7,'furn');label(2.25,10.35,'储物','tiny')
  box(21.25,3.85,.7,1.0,'furn');label(21.6,4.28,'洗衣','tiny');label(21.6,4.67,'烘干','tiny');box(21.25,4.9,.7,1.45,'furn');label(21.6,5.75,'清洁柜','tiny')
  box(16.35,8.6,1.8,3.0,'furn');box(19.95,8.6,1.8,3.0,'furn');label(17.25,10.2,'车位','tiny');label(20.85,10.2,'车位','tiny')
  label(8.9,5.55,'客厅');label(15.1,4.8,'餐厅');label(14.2,10.3,'厨房');label(2.6,7.8,'公卫','small');label(5.05,11.1,'玄关','small');label(19.0,5.15,'家务区','small');label(19,11.9,'车库','small')
  trail([(5.05,12.4),(5.05,2.8)])
  trail([(5.05,5.55),(3.15,5.55),(3.15,5.25)])
  trail([(5.05,5.95),(7.25,5.95),(7.25,10.4),(9.5,10.4),(9.5,9.95)])
  trail([(7.4,3.05),(9.2,4.95),(14.3,4.95),(14.3,7.25)])
  trail([(7.25,10.4),(7.25,5.15),(13.6,5.15)])
  trail([(19.05,12.4),(19.05,6.6),(19.05,5.2),(17.4,5.2),(17.4,6.1),(15.7,6.1)])
 else:
  # Shared axes keep adjoining partitions and the master / terrace boundary aligned.
  master_left, rear_partition, bath_left = 11, 6.5, 19
  # The bedroom extends right above the covered garden; bathroom is at its outer right end.
  floorblock(0,0,16,12,'#faf8ef');floorblock(16,0,6,6.8,'#faf8ef');floorblock(4,6.5,3,5.5,'#faf8ef');floorblock(4,9.5,3,2.5,'#e3f0f1')
  floorblock(bath_left,0,3,rear_partition,'#e3f0f1');floorblock(master_left,rear_partition,5,2.5,'#eef1e8');floorblock(master_left,9,5,3,'#d9e8db');floorblock(16,rear_partition,6,12-rear_partition,'#d9e8db')
  # Oval rug extends beneath the bed into the open seating area.
  out(f'<ellipse cx="{X(16.3):.1f}" cy="{Y(2.55):.1f}" rx="{2.65*scale:.1f}" ry="{1.75*scale:.1f}" class="rug"/>');label(14.4,3.55,'地毯','tiny')
  hs(0,0,22,[(6.1,7.6),(9.4,10.9),(11.2,12.6),(13.7,15.5),(19.6,21)],'wall');vs(0,0,12,cls='wall');vs(22,0,rear_partition,cls='wall');vs(16,rear_partition,9,cls='wall');hs(12,0,16,[(.8,3.2),(8,9.5),(12.15,16)],'wall')
  for a,b in [(6.1,7.6),(9.4,10.9),(11.2,12.6),(13.7,15.5),(19.6,21)]:line(a,0,b,0,'window')
  line(.8,12,3.2,12,'window');line(8,12,9.5,12,'window');line(12.15,12,22,12,'railing')
  hs(rear_partition,16,22,[(16.06,18.94)]);four_panel_slider(rear_partition,16.06,18.94);vs(22,rear_partition,12,cls='railing')
  label(17.4,9.5,'连通阳台','small');label(19,10.1,'下方：车库','tiny')
  stairs();vs(4,0,5);label(2.0,5.8,'到达平台','tiny')
  # Bedroom fronts align with the stair wall; doors are offset toward their right sides.
  vs(7.7,0,5);vs(master_left,0,rear_partition,[(5.1,6.1)]);hs(5,4,11,[(6.7,7.6),(9.95,10.85)])
  swing_h(6.7,5,.9,True);swing_h(9.95,5,.9,True);swing_v(11,5.1,1,True)
  # Master bath sits at the far right of the enlarged bedroom; entry faces the bedroom.
  vs(bath_left,0,rear_partition,[(3.2,4.1)]);swing_v(bath_left,3.2,.9,True)
  box(19.03,.05,2.94,1.55,'tile');full_width_slider(1.65,19,22);label(20.5,.95,'淋浴','tiny')
  box(21.2,2,.75,.7,'furn');label(21.575,2.45,'厕','tiny');label(20.35,4.3,'主卫','small');box(bath_left,rear_partition-.72,22-bath_left,.72,'furn');label((bath_left+22)/2,rear_partition-.22,'洗手盆 / 柜','tiny')
  # The enlarged bathroom and study share aligned walls; both open from the upper corridor.
  hs(6.5,4,10,[(5,6),(8.5,9.5)]);swing_h(5,6.5,1,False);swing_h(8.5,6.5,1,False)
  vs(4,6.5,12);vs(7,6.5,12);vs(10,6.5,12)
  hs(rear_partition,master_left,16,[(13.2,14.2)]);swing_h(13.2,rear_partition,1,False);vs(master_left,rear_partition,9);hs(9,master_left,16);vs(master_left,9,12,[(10,11.15)]);swing_v(master_left,10,1.15,True)
  # Beds stay clear of windows; each secondary bedroom has a desk in the rear right corner under its own window.
  box(4.08,.05,1.45,2.2,'bed');label(4.805,1.35,'单人床','tiny')
  box(6.05,.05,1.65,.7,'furn');label(6.875,.54,'书桌','tiny');box(6.55,1.0,.6,.6,'chair');label(6.85,1.4,'椅','tiny');box(4.05,4.23,2.35,.72,'furn');label(5.225,4.72,'衣柜','tiny')
  box(7.78,.05,1.45,2.2,'bed');label(8.505,1.35,'单人床','tiny')
  box(9.35,.05,1.65,.7,'furn');label(10.175,.54,'书桌','tiny');box(9.85,1.0,.6,.6,'chair');label(10.15,1.4,'椅','tiny');box(7.75,4.23,2,.72,'furn');label(8.75,4.72,'衣柜','tiny')
  box(16.35,.05,2.1,2.6,'bed');label(17.4,1.45,'双人床','tiny');box(15.72,.05,.55,.6,'furn');label(15.995,.45,'柜','tiny');box(18.48,.05,.48,.6,'furn');label(18.72,.45,'柜','tiny');box(13,.05,2.2,.7,'furn');label(14.1,.55,'窗下梳妆台','tiny');box(11.05,2,1.05,1.15,'chair');label(11.575,2.65,'椅','tiny');box(12.35,2.25,.65,.65,'furn');label(12.675,2.7,'边几','tiny');box(11.05,.05,1.7,.7,'furn');label(11.9,.54,'书桌','tiny');box(11.45,.95,.65,.65,'chair');label(11.775,1.4,'椅','tiny');box(11.05,3.4,.7,1.35,'furn');label(11.4,4.15,'收纳','tiny')
  box(15.05,3.05,1.4,.95,'chair');label(15.75,3.65,'懒人沙发','tiny')
  box(15.23,6.55,.72,2.4,'furn');box(13,8.23,2.23,.72,'furn');label(14,8.72,'衣柜','tiny');label(13.7,7.6,'更衣区','small')
  # Enlarged bathroom uses the former storeroom; sliding leaves isolate the rear shower area.
  box(4.25,7,.65,.95,'furn');label(4.57,7.55,'厕','tiny');box(6.1,7,.7,.65,'furn');label(6.45,7.43,'盆','tiny')
  full_width_slider(9.5,4,7);label(5.5,8.75,'公卫','small');label(5.5,10.8,'淋浴湿区','tiny')
  # Desk fills the window wall; a chair faces it, and the side cabinet meets both the upper wall and the desk.
  box(7,6.5,.85,4.8,'furn');label(7.425,9.1,'书柜','tiny')
  box(7,11.3,3,.7,'furn');label(8.5,11.75,'书桌','tiny')
  box(8.2,10.3,.7,.7,'chair');label(8.55,10.75,'椅','tiny')
  box(.7,11.13,2.6,.7,'furn');label(2,11.6,'沙发','tiny');box(1.3,9.7,1.2,.65,'furn');label(1.9,10.15,'茶几','tiny');label(2,8.2,'家庭起居','small')
  label(6.05,3.65,'次卧 1','small');label(9.4,3.65,'次卧 2','small');label(14.3,5.35,'主卧','small');label(5.5,7.82,'干区','tiny');label(9.1,9.25,'书房','small')
  trail([(1.0,4.7),(1.0,6.1),(4.4,6.1),(8.3,5.65),(10.5,5.65),(10.5,10.5),(11.2,10.5),(13.1,10.5),(17,10.5)])
 label(8,-1.4,'后侧 / 采光面','small');label(8,13.3,'前侧 / 临街','small')
 if floor==1:
  # Elevation clarifies vertical stacking, which cannot be read from the plan footprint alone.
  out('''<text x="40" y="630" class="small">玄关组合柜正立面示意（到顶）</text><g transform="translate(60 650)">
   <path d="M0 0 H260 M0 210 H260" class="inner"/>
   <rect x="20" y="0" width="220" height="130" class="furn"/>
   <path d="M20 45 H240 M20 88 H240 M130 0 V130" class="inner"/>
   <text x="130" y="29" text-anchor="middle" class="small">酒柜 · 上方到顶</text>
   <text x="130" y="75" text-anchor="middle" class="tiny">柜门 / 展示格</text>
   <rect x="20" y="130" width="220" height="80" class="furn"/>
   <path d="M75 130 V210 M130 130 V210 M185 130 V210" class="inner"/>
   <text x="130" y="178" text-anchor="middle" class="small">鞋柜 · 下方</text>
   <text x="275" y="75" class="small">同一柜体上下叠放</text><text x="275" y="105" class="small">平面图只占一块位置</text>
  </g>''')
  # Side elevation makes the under-landing cabinet and under-stair storage legible in a floor plan.
  out('''<text x="540" y="630" class="small">楼梯下收纳侧面示意</text><g transform="translate(540 650)">
   <path d="M0 180 H300" class="inner"/>
   <path d="M15 40 H105" class="wall"/>
   <text x="60" y="28" text-anchor="middle" class="tiny">中间平台</text>
   <rect x="17" y="45" width="86" height="135" class="furn"/>
   <path d="M60 45 V180 M17 86 H103" stroke="#769a81" stroke-width="1.5" fill="none"/>
   <text x="60" y="115" text-anchor="middle" class="small">储物柜</text>
   <text x="60" y="136" text-anchor="middle" class="tiny">顶到平台底</text>
   <path d="M105 40 H130 V60 H155 V80 H180 V100 H205 V120 H230 V140 H255 V160 H280 V180" stroke="#9b8069" stroke-width="5" fill="none"/>
   <path d="M125 94 L141 171 M149 112 L165 171" stroke="#8a6546" stroke-width="4"/>
   <path d="M131 174 H151 M156 174 H176" stroke="#98a4a1" stroke-width="7"/>
   <rect x="181" y="150" width="24" height="28" class="furn"/>
   <path d="M181 154 Q193 141 205 154" stroke="#769a81" stroke-width="1.5" fill="none"/>
   <rect x="213" y="160" width="31" height="18" class="chair"/>
   <text x="190" y="205" text-anchor="middle" class="tiny">拖布 · 扫帚 · 水桶 · 收纳箱</text>
  </g>''')
 if floor==2:
  # Enlarged schematic of the same shared bathroom: hall at top, shower at bottom.
  out('''<text x="40" y="630" class="small">二楼公卫放大图</text><g transform="translate(60 640)">
   <rect x="0" y="0" width="240" height="240" fill="#faf8ef"/><rect x="0" y="132" width="240" height="108" fill="#e3f0f1"/>
   <path d="M0 0 H80 M160 0 H240 V240 H0 V0" class="inner"/><path d="M80 0 V80 M160 0 A80 80 0 0 1 80 80" class="door"/>
   <rect x="20" y="40" width="40" height="60" class="furn"/><text x="40" y="75" text-anchor="middle" class="tiny">厕</text>
   <rect x="180" y="40" width="40" height="48" class="furn"/><text x="200" y="70" text-anchor="middle" class="tiny">盆</text>
   <text x="120" y="112" text-anchor="middle" class="small">干区</text>
   <path d="M0 128 H122 M118 136 H240" class="sliding"/>
   <text x="120" y="190" text-anchor="middle" class="small">淋浴湿区</text>
   <text x="265" y="30" class="small">上方：走廊入口</text><text x="265" y="83" class="small">关闭：双扇并排</text><path d="M265 100 H347 M343 108 H425" class="sliding"/><text x="265" y="153" class="small">滑开：两扇叠在一侧</text><path d="M265 170 H345 M265 178 H345" class="sliding"/><text x="265" y="215" class="small">两侧均可推拉开启</text>
  </g>''')
 out('</g>')
panel(45,130,1);panel(995,130,2)
out('''<g transform="translate(65 1060)"><text x="0" y="25" class="head">这张图怎么组织生活动线</text>
<text x="0" y="72" class="note">① 水吧连接加长的玄关柜；柜体下方为鞋柜、上方为到顶酒柜。</text>
<text x="0" y="108" class="note">② 水吧、沙发和厨房上沿对齐，沙发正对电视；家务区可从餐厅或车库进入。</text>
<text x="0" y="144" class="note">③ 上楼休息：楼梯靠侧墙和后墙，起步、中间折返和二层到达处均设平台，连接完整走道。</text>
<text x="0" y="180" class="note">④ 主卧与更衣区共用墙线；主卫向南延伸并设收纳，阳台边界与主卧墙线对齐。</text>
<text x="0" y="221" class="ref">图例：深色线＝墙体　蓝线＝窗 / 推拉门　棕线＝平开门　绿线＝护栏　黄虚线＝主要动线　绿块＝柜 / 桌　浅棕块＝床 / 椅</text>
<text x="0" y="255" class="ref">示意图表达布局关系与门的开启方向；尺寸、楼梯踏步、采光及碰撞仍需落到游戏模型中校核。</text></g></svg>''')
p=Path('docs/world-demo/villa-floorplan-proposal.svg');p.write_text('\n'.join(S),encoding='utf-8');print(p)
