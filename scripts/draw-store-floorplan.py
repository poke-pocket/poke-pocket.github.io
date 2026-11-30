#!/usr/bin/env python3
"""Draw a vector convenience-store floor plan with ReportLab."""
from pathlib import Path
from reportlab.pdfgen import canvas
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.colors import HexColor, Color

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'docs/world-demo/store-floorplan-concept.pdf'
OUT.parent.mkdir(parents=True, exist_ok=True)
pdfmetrics.registerFont(TTFont('CJK','/System/Library/Fonts/STHeiti Light.ttc',subfontIndex=0))
W,H=1600,1120
c=canvas.Canvas(str(OUT),pagesize=(W,H))
c.setTitle('便利店平面布局方案')
ink=HexColor('#213848'); muted=HexColor('#5b6e78'); wall=HexColor('#263f4c'); teal=HexColor('#35a1b6')
orange=HexColor('#c88432'); green=HexColor('#dcebe1'); green_stroke=HexColor('#789d85'); cold=HexColor('#dceef3'); back=HexColor('#edf1ec'); cream=HexColor('#faf8ef'); linegray=HexColor('#ccd8d5')
def txt(x,y,text,size=18,color=ink,align='left'):
 c.setFont('CJK',size);c.setFillColor(color)
 {'left':c.drawString,'center':c.drawCentredString,'right':c.drawRightString}[align](x,y,text)
def rect(x,y,w,h,fill,stroke=None,lw=1,r=0):
 c.setFillColor(fill);c.setStrokeColor(stroke or fill);c.setLineWidth(lw)
 (c.roundRect if r else c.rect)(x,y,w,h,r,fill=1,stroke=int(stroke is not None)) if r else c.rect(x,y,w,h,fill=1,stroke=int(stroke is not None))
def l(x1,y1,x2,y2,color=wall,width=3):
 c.setStrokeColor(color);c.setLineWidth(width);c.line(x1,y1,x2,y2)
def circle(x,y,r,color,stroke=None):
 c.setFillColor(color);c.setStrokeColor(stroke or color);c.circle(x,y,r,stroke=int(bool(stroke)),fill=1)
# Pale paper, one clean drawing panel.
rect(0,0,W,H,HexColor('#eef4f1'))
txt(60,1056,'便利店平面布局方案',40)
txt(62,1018,'单层街边店 · 前场营业 + 后场服务 · 尺寸为方案示意',19,muted)
rect(50,116,1500,875,HexColor('#ffffff'),HexColor('#d5e2dc'),1.2,14)
# Drafting area and scale: 18 × 12 plan units, shared for all geometry.
S=57; OX=118; OY=226
X=lambda x:OX+x*S
Y=lambda y:OY+y*S
def plan_rect(x,y,w,h,fill=green,stroke=green_stroke):rect(X(x),Y(y),w*S,h*S,fill,stroke,1.5)
def line(x1,y1,x2,y2,col=wall,width=4):l(X(x1),Y(y1),X(x2),Y(y2),col,width)
def label(x,y,text,size=16,color=ink,align='center'):txt(X(x),Y(y),text,size,color,align)
def multiline(x,y,lines,size=15,color=ink,step=.29):
 for i,s in enumerate(lines):label(x,y-i*step,s,size,color)
def opening_h(y,x0,x1,gaps=(),col=wall,width=5):
 last=x0
 for a,b in sorted(gaps):
  if a>last:line(last,y,a,y,col,width)
  last=b
 if last<x1:line(last,y,x1,y,col,width)
def door_h(x,y,w,up=True):
 # Hinge is at the left edge; leaf is shown open into the indicated room.
 direction=1 if up else -1
 line(x,y,x,y+direction*w,orange,2)
 p=c.beginPath();p.moveTo(X(x+w),Y(y));p.curveTo(X(x+w),Y(y+direction*w*.55),X(x+w*.55),Y(y+direction*w),X(x),Y(y+direction*w));c.setStrokeColor(orange);c.setLineWidth(1.5);c.drawPath(p)
def fixture(x,y,w,h,text,fill=green,size=14):
 plan_rect(x,y,w,h,fill)
 if isinstance(text,list):multiline(x+w/2,y+h/2+.12,text,size)
 else:label(x+w/2,y+h/2-.08,text,size)
def dashed(points,color=orange,width=2.5):
 c.saveState();c.setStrokeColor(color);c.setLineWidth(width);c.setDash(8,6)
 p=c.beginPath();p.moveTo(X(points[0][0]),Y(points[0][1]))
 for x,y in points[1:]:p.lineTo(X(x),Y(y))
 c.drawPath(p);c.restoreState()
def arrow(x,y,dx,dy,color=orange):
 # Small directional triangle, centered at its tip.
 import math
 length=math.hypot(dx,dy);ux,uy=dx/length,dy/length;px,py=-uy,ux;tip=(X(x),Y(y));k=11
 p=c.beginPath();p.moveTo(*tip);p.lineTo(tip[0]-ux*k+px*5,tip[1]-uy*k+py*5);p.lineTo(tip[0]-ux*k-px*5,tip[1]-uy*k-py*5);p.close();c.setFillColor(color);c.drawPath(p,fill=1,stroke=0)
# Background floors, then shared boundary and partition lines.
rect(X(0),Y(0),18*S,12*S,cream)
rect(X(0),Y(8.65),9.4*S,3.35*S,back)
rect(X(0),Y(8.65),9.4*S,.9*S,HexColor('#f4f5ed'))
# Outer walls, with entrance, rear receiving door, and uninterrupted shopfront glazing.
opening_h(0,0,18,[(.2,7.1),(7.25,10.0),(10.25,11.5),(12.7,17.8)],wall,6)
for a,b in [(.2,7.1),(10.25,11.5),(12.7,17.8)]:line(a,0,b,0,teal,5)
line(0,0,0,12,wall,6);line(18,0,18,12,wall,6)
opening_h(12,0,18,[(1.35,2.45)],wall,6);door_h(1.35,12,1.1,True)
# Entrance: two overlapping tracks, no central pillar; arrows indicate lateral sliding.
line(7.25,.04,8.67,.04,teal,4);line(8.62,-.04,10,-.04,teal,4)
# Back-of-house circulation with doors opening into rooms.
opening_h(8.65,0,9.4,[(1.1,2.15)],wall,4);door_h(1.1,8.65,1.05,False)
opening_h(9.55,0,9.4,[(2.55,3.45),(5.45,6.35),(8.05,8.95)],wall,4)
line(4.55,9.55,4.55,12,wall,4);line(7.15,9.55,7.15,12,wall,4)
for x in [2.55,5.45,8.05]:door_h(x,9.55,.9,True)
label(2.25,10.85,'仓库 / 收货',17);label(5.85,10.85,'员工休息',17);label(8.26,10.95,'卫生间',12)
label(4.4,8.98,'员工通道',14,muted)
# Stock shelves, staff bench and washroom fixtures are up against side/rear walls.
for yy in [10.0,10.62,11.24]:plan_rect(.15,yy,.85,.52,HexColor('#d7e3d7'))
plan_rect(4.75,11.45,2.05,.4,HexColor('#d7e3d7'));label(5.78,11.59,'储物 / 长椅',11)
plan_rect(7.28,10.85,.6,.72,cold);label(7.58,11.15,'厕',12)
plan_rect(8.64,10.9,.62,.55,cold);label(8.95,11.1,'盆',12)
# Perimeter retail: a drinks case along rear; side wall has chilled and frozen sections.
for x,w,s in [(9.55,2.75,'饮料柜'),(12.3,2.75,'饮料柜'),(15.05,2.8,'饮料柜')]:
 fixture(x,11.1,w,.78,s,cold,14)
 # narrow door divisions show a refrigerated display, not a plain block
 for i in range(1,4):line(x+w*i/4,11.13,x+w*i/4,11.85,HexColor('#a4c8d0'),.8)
for y,h,s in [(8.25,2.5,'冷藏柜'),(5.7,2.4,'冷冻柜'),(3.05,2.5,'鲜食冷柜')]:
 plan_rect(17.1,y,.75,h,cold)
 c.saveState();c.translate(X(17.48),Y(y+h/2));c.rotate(90);txt(0,-5,s,14,ink,'center');c.restoreState()
# Shelves at left wall; shelving rows have consistent widths and continuous aisles.
for y,h,s in [(3.75,1.65,'咖啡 / 热食'),(5.4,2.25,'面包 / 点心')]:
 fixture(.15,y,.8,h,'',green,14)
 c.saveState();c.translate(X(.55),Y(y+h/2));c.rotate(90);txt(0,-5,s,13,ink,'center');c.restoreState()
for x,s in [(3.1,'零食'),(5.3,'零食'),(7.5,'食品'),(9.7,'食品'),(11.9,'日用品'),(14.1,'季节商品')]:
 plan_rect(x,4.2,.8,3.55,green)
 # Open shelf bays drawn as slim, repeated dividers.
 for j in range(1,6):line(x+.05,4.2+j*3.55/6,x+.75,4.2+j*3.55/6,HexColor('#9ebda6'),.8)
 c.saveState();c.translate(X(x+.4),Y(5.98));c.rotate(90);txt(0,-5,s,14,ink,'center');c.restoreState()
# Checkout faces the shopping area; POS and cashier have an accessible work side.
fixture(.8,1.8,4.4,1.05,'收银台',HexColor('#e5e1d5'),16)
plan_rect(3.75,2.35,.48,.32,HexColor('#8da3a6'));label(3.99,2.46,'机',9,HexColor('#ffffff'))
label(2.7,3.12,'收银员工作区',13,muted);label(5.92,1.55,'排队区',13,muted)
# ATM is mounted against a solid front-wall section and faces the shop.
fixture(11.55,.12,1.05,.78,'ATM',HexColor('#cfe3e7'),14)
# Pixel-like entrance mat and directional lines, kept away from furniture footprints.
rect(X(7.6),Y(.2),2.05*S,.38*S,HexColor('#e5ebe5'))
label(8.63,.34,'入  口',13,muted)
dashed([(8.65,-.62),(8.65,3.05),(8.65,7.95),(16.35,7.95)])
arrow(8.65,2.6,0,1);arrow(8.65,6.8,0,1);arrow(15.9,7.95,1,0)
dashed([(6.15,3.25),(6.15,1.25),(7.15,1.25)],HexColor('#799da5'),2.4);arrow(6.15,1.5,0,-1,HexColor('#799da5'))
# A small staff-only sign next to the controlled doorway.
label(1.62,8.37,'员工',11,muted)
# Scale and exterior context.
txt(X(16.2),Y(12)+18,'后侧 / 收货',16,muted,'center')
txt(X(3.15),Y(12)+19,'收货门',13,muted,'center')
txt(X(9),Y(0)-41,'前侧 / 街道',17,muted,'center')
# Compact dimensions on the outer edges (plan-only estimates).
l(X(0),Y(12)+48,X(1.25),Y(12)+48,linegray,1);l(X(2.55),Y(12)+48,X(18),Y(12)+48,linegray,1)
for xx in [0,18]:l(X(xx),Y(12)+43,X(xx),Y(12)+53,muted,1)
txt(X(9),Y(12)+54,'约 18 m',14,muted,'center')
c.saveState();c.translate(X(0)-26,Y(6));c.rotate(90);txt(0,0,'约 12 m',14,muted,'center');c.restoreState()
# Right-hand notes show decisions and keep labels out of the floor plan.
RX=1200
txt(RX,910,'布局说明',25)
l(RX,892,1490,892,linegray,1)
for y,title,lines in [
 (855,'01 入口与收银',['入口正对主通道；','收银台设于入口一侧，','排队不横穿门口。']),
 (728,'02 陈列与冷柜',['货架平行排列并留出过道；','饮料柜靠后墙，冷藏、','冷冻及鲜食柜靠右墙。']),
 (588,'03 后场与收货',['仓库设后侧收货门；','员工休息室、卫生间从','员工通道进入。']),
 (447,'04 使用与验证',['ATM 靠入口实墙设置；','预留补货及门扇活动空间。','具体尺寸可按模型比例微调。'])]:
 txt(RX,y,title,19,ink)
 for i,s in enumerate(lines):txt(RX,y-28-i*24,s,15,muted)
# legend
txt(120,155,'图例',15,ink)
for x,col,name in [(183,green,'货架 / 柜台'),(384,cold,'冷藏 / 冷冻'),(585,back,'后场空间')]:
 rect(x,151,20,14,col,green_stroke,0.7);txt(x+28,151,name,14,muted)
l(788,158,824,158,orange,2);txt(834,151,'顾客行走方向',14,muted)
txt(60,70,'户型讨论稿 · 尺寸为布局示意，可按具体场地调整',14,muted)
c.showPage();c.save();print(OUT)
