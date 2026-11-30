#!/usr/bin/env python3
"""Schematic of the current world-demo plans; positions follow the generators."""
from pathlib import Path
from html import escape
parts = ['''<svg xmlns="http://www.w3.org/2000/svg" width="1480" height="2180" viewBox="0 0 1480 2180"><style>
text{font-family:PingFang SC,Microsoft YaHei,Noto Sans CJK SC,sans-serif;fill:#253342}.title{font-size:31px;font-weight:700}.subtitle{font-size:17px;fill:#566876}.cardtitle{font-size:23px;font-weight:700}.small{font-size:15px}.mini{font-size:13px}.wall{fill:none;stroke:#344955;stroke-width:7}.partition{stroke:#344955;stroke-width:5;fill:none}.door{stroke:#d18a44;stroke-width:4;fill:none}.window{stroke:#64a8c0;stroke-width:5;fill:none}.furn{fill:#dce9e1;stroke:#6c9380;stroke-width:2}.wet{fill:#dcebf2;stroke:#72a3b6;stroke-width:2}.path{fill:#fbf3d7;stroke:#d9bc76;stroke-width:2}.accent{fill:#e8d9c8;stroke:#b08b6d;stroke-width:2}.note{fill:#657789;font-size:13px}
</style><rect width="1480" height="2180" fill="#f2f5f3"/><text class="title" x="55" y="55">Demo 建筑平面示意</text><text class="subtitle" x="55" y="86">依据当前模型的墙体与家具位置整理 · 上方为建筑后侧，下方为入口 · 非施工图</text>''']
def add(s): parts.append(s)
def card(x,y,title,subtitle):
 add(f'<g transform="translate({x},{y})"><rect width="670" height="370" rx="13" fill="#fff" stroke="#d8e2de"/><text class="cardtitle" x="22" y="35">{title}</text><text class="note" x="22" y="57">{subtitle}</text>')
def end(): add('</g>')
def rect(x,y,w,h,cls='furn',label=None):
 add(f'<rect class="{cls}" x="{x}" y="{y}" width="{w}" height="{h}"/>')
 if label: text(x+w/2,y+h/2+5,label,'mini','middle')
def line(x1,y1,x2,y2,cls='partition'): add(f'<path class="{cls}" d="M{x1} {y1} L{x2} {y2}"/>')
def text(x,y,s,cls='small',anchor='start'): add(f'<text class="{cls}" x="{x}" y="{y}" text-anchor="{anchor}">{escape(s)}</text>')
def bounds(x=48,y=85,w=540,h=230): rect(x,y,w,h,'wall')
def marker(x,y,t): add(f'<circle cx="{x}" cy="{y}" r="10" fill="#e6ab55"/><text class="mini" x="{x}" y="{y+5}" text-anchor="middle" fill="#263747">{t}</text>')
# Building-level apartment footprint.
card(45,115,'日式外廊公寓 · 各层','两层均为三户，外侧楼梯与外廊相接')
rect(110,100,450,155,'wall'); line(260,100,260,255);line(410,100,410,255)
for x,n in [(185,'01'),(335,'02'),(485,'03')]:
 text(x,166,n+' 室','small','middle');add(f'<rect x="{x-75}" y="177.5" width="62" height="46.5" fill="#dcebf2"/>');line(x-75,177.5,x-13,177.5);line(x-13,177.5,x-13,224);line(x-75,224,x-50,224);text(x-44,205,'浴室','mini','middle');rect(x+49,155,14,60,'furn');line(x+20.5,255,x+52.5,255,'door')
rect(110,100,450,155,'wall');line(260,100,260,255);line(410,100,410,255)
for x in [185,335,485]:line(x+20.5,255,x+52.5,255,'door');line(x-21,100,x+21,100,'window')
rect(110,255,450,43,'path','露天外廊');rect(50,155,60,143,'accent','楼梯');line(560,255,560,298,'partition');
for x in [185,335,485]:line(x+20.5,255,x+52.5,255,'door');line(x-42,255,x-8,255,'window')
text(52,330,'三户共用外廊；尽头栏杆，靠外侧可晾晒衣物','note');end()
# Unit detail.
card(765,115,'公寓单户 · 一、二层','按生成器中的相对位置绘制；每户布局相同')
bounds(105,90,405,230);add('<rect x="105" y="205" width="167" height="69" fill="#dcebf2"/>');line(272,205,272,274);line(105,205,272,205);line(105,274,172,274);text(185,245,'浴室','small','middle');bounds(105,90,405,230)
rect(111,116,116,45,'furn','床');rect(112,98,30,14,'furn');rect(290,98,78,20,'furn','书桌');rect(450,98,50,17,'furn','书架');rect(450,165,34,15,'wet');rect(440,190,45,14,'wet');rect(425,216,80,15,'furn');text(435,158,'厨房','mini');rect(434,277,45,30,'furn','柜');rect(370,280,70,33,'path','玄关');line(363,320,450,320,'door');line(250,90,360,90,'window');text(405,350,'入口 / 外廊','note','middle');marker(485,118,'空');marker(469,303,'电');text(520,135,'空：室内空调','note');text(520,160,'电：门外配电箱','note');text(520,185,'浴室：洗手盆','note');text(520,205,'马桶、淋浴','note');end()
# Roof and stairs.
card(45,525,'公寓屋顶与外楼梯','楼梯间与主体贯通；后侧另设竖梯')
rect(170,90,390,180,'wall');rect(170,270,390,42,'path','外廊上方屋面');rect(70,110,100,115,'accent','楼梯间');rect(118,225,52,45,'path');line(170,145,170,195,'door');line(205,90,244,90,'door');text(224,75,'竖梯 ↓ 地面','mini','middle');text(365,182,'主体屋顶','small','middle');text(78,252,'折返楼梯','mini');text(78,272,'↓ 通外廊','mini');text(215,345,'顶层踏步 → 平台 → 屋顶门','note');end()
# Shop.
card(765,525,'便利店 · 一层','可选 ATM、冷柜、收银台；货架保留模型配置高度')
bounds();rect(55,92,526,50,'accent','后场 / 储物');line(55,145,468,145);line(520,145,580,145);line(470,145,516,145,'door')
rect(76,166,45,49,'furn','ATM');rect(150,185,62,95,'furn','货架');rect(255,185,62,95,'furn','货架');rect(375,183,58,85,'wet','冰柜');rect(520,166,45,97,'wet','冷藏');rect(95,280,115,27,'accent','收银');line(268,315,355,315,'door');text(310,345,'入口','note','middle');end()
# Restaurant.
card(45,935,'餐厅 · 一层','后厨与就餐区分开，左侧为楼梯')
bounds();rect(54,92,65,215,'accent','楼梯');rect(130,94,450,67,'wet','后厨：炉灶 / 水槽 / 冰箱');line(130,165,400,165);line(465,165,581,165);line(404,165,462,165,'door')
for x in [225,422]:
 for y in [195,263]:rect(x,y,70,38,'furn','餐桌')
rect(130,178,65,32,'accent','收银');line(275,315,360,315,'door');text(315,345,'入口','note','middle');end()
card(765,935,'餐厅 · 二层','楼梯接后方走廊，前侧为两间包厢')
bounds();rect(54,92,65,215,'accent','楼梯');rect(122,92,459,67,'path','走廊');line(122,160,581,160);line(352,160,352,315)
rect(185,205,80,55,'furn','餐桌');rect(429,205,80,55,'furn','餐桌');text(230,292,'包厢 1','small','middle');text(468,292,'包厢 2','small','middle');line(200,160,250,160,'door');line(445,160,495,160,'door');end()
# Villa.
card(45,1345,'住宅 · 一层','楼梯、客厅、餐区与后侧厨房')
bounds();rect(54,92,65,215,'accent','楼梯');rect(365,100,205,58,'wet','厨房 / 冰箱');rect(165,100,100,35,'furn','沙发');rect(175,155,80,32,'furn','茶几');rect(385,220,100,52,'furn','餐桌');line(270,315,365,315,'door');text(315,345,'入口','note','middle');end()
card(765,1345,'住宅 · 二层','卧室、独立卫浴和书房，入口接楼梯')
bounds();rect(54,92,65,215,'accent','楼梯');line(156,92,156,315);line(156,209,581,209);line(156,163,156,200,'door');line(300,209,350,209,'door');rect(158,94,100,64,'wet','浴室');line(258,94,258,158);line(158,158,258,158);line(258,112,258,140,'door');rect(285,96,110,63,'furn','双人床');rect(220,250,95,30,'furn','书桌');rect(445,250,90,30,'furn','书架');text(470,142,'卧室','small');text(455,296,'书房 / 起居','small');end()
# Hotel both stories.
card(45,1755,'酒店 · 一层','前台、大堂休息区与二层楼梯')
bounds();rect(54,92,65,215,'accent','楼梯');rect(255,145,150,40,'accent','前台');rect(435,225,90,35,'furn','沙发');rect(340,226,65,38,'furn','茶几');text(280,270,'大堂','small');line(275,315,360,315,'door');text(315,345,'入口','note','middle');end()
card(765,1755,'酒店 · 二层','201、202 客房与 203 套房；套房另设会客区')
bounds();rect(54,92,65,215,'accent','楼梯');rect(122,250,459,57,'path','客房走廊');line(275,92,275,250);line(428,92,428,250)
for x,n in [(165,'201'),(318,'202'),(470,'203')]:rect(x+45,95,60,50,'wet','卫浴');rect(x-30,155,75,37,'furn','床');text(x+5,198,n,'mini','middle');line(x+10,250,x+60,250,'door');line(x-22,92,x+12,92,'window')
line(428,205,581,205);line(535,205,565,205,'door');text(505,235,'会客区','mini','middle')
end()
add('''<g transform="translate(55 2150)"><text class="note">说明：图为现有生成器的功能分区和主要家具示意，未逐一绘制装饰与所有门扇；具体家具、功能随配置和尺寸变化。</text></g></svg>''')
path=Path('docs/world-demo/building-floorplans.svg');path.write_text('\n'.join(parts),encoding='utf-8');print(path)
