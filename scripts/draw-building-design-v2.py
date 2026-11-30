#!/usr/bin/env python3
"""Draw reviewable vector floor plans from captured world-demo model geometry."""
import json, math
from pathlib import Path
from reportlab.pdfgen import canvas
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.colors import HexColor

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'docs/world-demo/design-v2'
DATA=json.loads((OUT/'model-geometry.json').read_text())
pdfmetrics.registerFont(TTFont('CJK','/System/Library/Fonts/STHeiti Light.ttc',subfontIndex=0))
PAPER=(1680,1120)
c=canvas.Canvas(str(OUT/'building-floorplans-v2.pdf'),pagesize=PAPER)
INK=HexColor('#233c46'); WALL=HexColor('#28414a'); FURN=HexColor('#d8e8dc'); EDGE=HexColor('#6c927b')
WINDOW=HexColor('#39a2bd'); DOOR=HexColor('#cb813b'); SOFT=HexColor('#f8f7ef'); WET=HexColor('#dceef1'); NOTE=HexColor('#596f77')
def txt(x,y,s,size=16,color=INK,align='left'):
 c.setFont('CJK',size);c.setFillColor(color);{'left':c.drawString,'center':c.drawCentredString,'right':c.drawRightString}[align](x,y,s)
def frame(title,subtitle):
 c.setFillColor(HexColor('#edf3ef'));c.rect(0,0,*PAPER,fill=1,stroke=0)
 txt(60,1064,title,35);txt(62,1028,subtitle,18,NOTE)
 for x in (48,850):
  c.setFillColor(HexColor('#ffffff'));c.setStrokeColor(HexColor('#d5e1dc'));c.roundRect(x,138,782,862,12,fill=1,stroke=1)
 txt(65,91,'深色：墙体     蓝色：窗 / 玻璃     橙色：门及开口     绿色：家具     浅蓝：卫浴',17,NOTE)
 txt(65,60,'按游戏坐标绘制，前侧 / 街道位于图下；尺寸单位为游戏单位。门和通道以角色碰撞体积核查。',16,NOTE)
def pane(x,title,subtitle,bounds):
 txt(x+24,957,title,25);txt(x+24,927,subtitle,15,NOTE)
 x0,x1,z0,z1=bounds;w=x1-x0;d=z1-z0;s=min(690/w,720/d)
 px=x+46+(690-w*s)/2; py=177+(720-d*s)/2
 c.setFillColor(SOFT);c.rect(px,py,w*s,d*s,fill=1,stroke=0)
 return {'x':px,'y':py,'s':s,'x0':x0,'x1':x1,'z0':z0,'z1':z1}
def xy(p,x,z):return p['x']+(x-p['x0'])*p['s'],p['y']+(p['z1']-z)*p['s']
def line(p,x0,z0,x1,z1,color=WALL,width=4):
 a,b=xy(p,x0,z0);u,v=xy(p,x1,z1);c.setStrokeColor(color);c.setLineWidth(width);c.line(a,b,u,v)
def rect(p,x0,z0,x1,z1,fill=FURN,stroke=EDGE,lw=1):
 a,b=xy(p,x0,z1);u,v=xy(p,x1,z0);c.setFillColor(fill);c.setStrokeColor(stroke);c.setLineWidth(lw);c.rect(a,b,u-a,v-b,fill=1,stroke=1)
def label(p,x,z,s,size=13,color=INK):
 a,b=xy(p,x,z);txt(a,b-4,s,size,color,'center')
def bbox(p,b,fill=FURN,stroke=EDGE):rect(p,b[0],b[2],b[3],b[5],fill,stroke)
def objects(key,name,y=None):
 return [o for o in DATA[key]['objects'] if o['name']==name and (y is None or abs(o['box'][1]-y)<.22)]
def meshes(key,names,y=None):
 return [o for o in DATA[key]['objects'] if o['name'] in names and o['type']=='Mesh' and (y is None or abs(o['box'][1]-y)<.3)]
def topoutline(p,x0,x1,z0,z1,thickness=.85):
 for a,b,u,v in [(x0,z0,x1,z0),(x0,z1,x1,z1),(x0,z0,x0,z1),(x1,z0,x1,z1)]:line(p,a,b,u,v,WALL,thickness*p['s'])
def feature(p,b,name='',wet=False):
 bbox(p,b,WET if wet else FURN,HexColor('#79a8b0') if wet else EDGE)
 if name:label(p,(b[0]+b[3])/2,(b[2]+b[5])/2,name,11)
def byname(p,key,name,y,text='',wet=False):
 for o in objects(key,name,y):feature(p,o['box'],text,wet)
def door_marks(p,key,y):
 for d in DATA[key]['doors']:
  if abs(d['y']-y)>.25 or not d.get('collider'):continue
  q=d['collider'];x=d['x'];z=d['z'];hw=q.get('halfW',0);hd=q.get('halfD',0);rot=q.get('rotY',0)
  # Draw the real opening in the partition; leaf mechanisms are noted in labels.
  if abs(math.sin(rot))>.7 or hd>hw:dx,dz=0,max(hw,hd)
  else:dx,dz=max(hw,hd),0
  line(p,x-dx,z-dz,x+dx,z+dz,HexColor('#ffffff'),max(8,p['s']*.9+2))
  line(p,x-dx,z-dz,x+dx,z+dz,DOOR,3)
def interior(p,key,y):
 if not(key=='restaurant' and y>7):
  for o in meshes(key,['Interior_partition_wall'],y):bbox(p,o['box'],WALL,WALL)
 for o in meshes(key,['Side_window_glass','Bedroom_rear_window','Restaurant_private_room_rear_window','Hotel_staff_rear_window']):
  b=o['box'];
  if not(y<=b[1]<y+7.4):continue
  if key in ('hotel','restaurant') and o['name']=='Side_window_glass' and b[0]<0:continue
  if b[3]-b[0] > b[5]-b[2]:line(p,b[0],(b[2]+b[5])/2,b[3],(b[2]+b[5])/2,WINDOW,5)
  else:line(p,(b[0]+b[3])/2,b[2],(b[0]+b[3])/2,b[5],WINDOW,5)
 for o in meshes(key,['Storefront_front_glass']):
  b=o['box'];
  if y<=b[1]<y+7.4:line(p,b[0],(b[2]+b[5])/2,b[3],(b[2]+b[5])/2,WINDOW,5)
 for o in meshes(key,['Switchback_stair_tread']):bbox(p,o['box'],HexColor('#f1e4d1'),HexColor('#be936b'))
 door_marks(p,key,y)
def mark_outer_openings(p,key,y):door_marks(p,key,y)
def dining(p,x,z,seats=4,along_x=False):
 if along_x:
  rect(p,x-1.45,z-1.0,x+1.45,z+1.0);rect(p,x-2.3,z-.45,x-1.55,z+.45);rect(p,x+1.55,z-.45,x+2.3,z+.45)
 else:
  width=3.1 if seats==6 else 2.35;rect(p,x-width/2,z-1.025,x+width/2,z+1.025)
  for dx in ([-1,0,1] if seats==6 else [-.65,.65]):
   for dz in [-1.46,1.46]:rect(p,x+dx-.35,z+dz-.34,x+dx+.35,z+dz+.34,HexColor('#f1e5d3'),EDGE)
def restaurant():
 w,d=36*.94,30*.94;frame('饭店 · 空间方案与户型图','贴边折返楼梯；后厨、卫生间、进货门独立；二楼两侧包厢之间保留通道')
 for i,y in enumerate([.16,7.66]):
  p=pane(48 if i==0 else 850,'一层 · 接待、就餐与后厨' if i==0 else '二层 · 包厢与走廊',f'建筑外边界 {w:.1f} × {d:.1f}',(-w/2,w/2,-d/2,d/2));topoutline(p,-w/2,w/2,-d/2,d/2);interior(p,'restaurant',y)
  if i==0:
   rear=-d*.5+.5
   for x in [-4.2,.2]:feature(p,[x-1.2,0,rear,x+1.2,0,rear+1.52],'灶台')
   feature(p,[w*.08-.85,0,rear,w*.08+.85,0,rear+.96],'水槽',True)
   feature(p,[w*.39-.63,0,rear,w*.39+.63,0,rear+1.1],'冰箱')
   for b,t in [([-7.03,0,-8.09,-5.83,0,-4.89],'冷藏'),([-4.24,0,-3.16,-.56,0,-1.64],'收银')]:feature(p,b,t)
   for name,t,wet in [('Restaurant_kitchen_storage','储物',False),('Restaurant_public_toilet','厕',True),('Restaurant_public_basin','盆',True)]:byname(p,'restaurant',name,y,t,wet)
   for x,z in [(-w*.16,2.2),(w*.27,2.2),(-w*.16,9),(w*.27,9)]:dining(p,x,z,4,not(x>0 and z<5))
   label(p,2,-8.5,'后厨',16);label(p,13.8,-.9,'公卫',13);label(p,-12,4.7,'楼梯',13);label(p,1,12.2,'主入口',13);label(p,8.8,-13.2,'后门',11)
  else:
   for n,seats in [('Restaurant_table_4_seats',4),('Restaurant_table_6_seats',6)]:
    for o in objects('restaurant',n,y):
     b=o['box'];dining(p,(b[0]+b[3])/2,(b[2]+b[5])/2,seats)
   byname(p,'restaurant','Voxel_bookshelf',y,'柜')
   start=-w*.44+7.7;end=w*.5-.5;mid=(start+end)/2;back=-d*.5;front=-d*.25
   corridor=-d*.09
   for a,b in [(start,mid),(mid,end)]:
    center=(a+b)/2
    line(p,a,corridor,center-1.6,corridor,WALL,5);line(p,center+1.6,corridor,b,corridor,WALL,5);line(p,center-1.6,corridor,center+1.6,corridor,DOOR,3)
   line(p,mid,corridor,mid,d*.5,WALL,5)
   for x in [start,mid]:line(p,x,back,x,front,WALL,5)
   for a,b in [(start,mid),(mid,end)]:
    center=(a+b)/2
    door=b-2.1
    line(p,a,front,door-1.6,front,WALL,5);line(p,door+1.6,front,b,front,WALL,5);line(p,door-1.6,front,door+1.6,front,DOOR,3)
    dining(p,center,-d*.375,4 if a==start else 6);line(p,center-1.7,-d/2,center+1.7,-d/2,WINDOW,5)
    label(p,center,-d*.46,'后侧包厢',12)
   rect(p,-w*.5+.5,-d*.36-1.4,-w*.5+1.3,-d*.36+1.4);label(p,-w*.5+.9,-d*.36,'柜',11)
   label(p,-2,10.5,'包厢 1',15);label(p,10.4,10.5,'包厢 2',15);label(p,4.4,-5.5,'二层通道',14);label(p,-12,5,'楼梯',13)
  if i==0:line(p,-3.1,d/2,3.1,d/2,HexColor('#ffffff'),p['s']*.9+2);line(p,-3.1,d/2,3.1,d/2,DOOR,4)
  mark_outer_openings(p,'restaurant',y)
 c.showPage()
def hotel():
 w,d=44*.94,34*.94;frame('酒店 · 空间方案与户型图','大堂区分接待、休息、行李和员工空间；客房独立卫浴与可推拉淋浴隔断')
 for i,y in enumerate([.16,7.66]):
  p=pane(48 if i==0 else 850,'一层 · 大堂与后场' if i==0 else '二层 · 客房与走廊',f'建筑外边界 {w:.1f} × {d:.1f}',(-w/2,w/2,-d/2,d/2));topoutline(p,-w/2,w/2,-d/2,d/2);interior(p,'hotel',y)
  if i==0:
   for n,t in [('Hotel_luggage_shelf','架'),('Hotel_stored_luggage','行李'),('Hotel_staff_sofa','沙发'),('Hotel_staff_desk','桌'),('Voxel_bookshelf','柜')]:byname(p,'hotel',n,y,t)
   rect(p,-2.6,-9.43,6.6,-6.39);label(p,2,-7.9,'前台',13)
   for b,t in [([10.78,0,1.8,12.38,0,6.6],'沙发'),([4.68,0,3.08,7.72,0,5.32],'茶几'),([5.68,0,1.28,6.72,0,2.32],'椅'),([5.68,0,6.08,6.72,0,7.12],'椅')]:feature(p,b,t)
   label(p,-9,-14,'行李间',12);label(p,14,-12,'员工休息',12);label(p,8,8.5,'休息区',13);label(p,-17,7,'楼梯',13);label(p,0,14.4,'主入口',13)
  else:
   for n,t,wet in [('Hotel_bed_201','双人床',False),('Hotel_bed_202','双人床',False),('Hotel_bed_203','双人床',False),('Hotel_bath_shower','淋浴',True),('Interior_toilet','厕',True),('Hotel_bath_vanity_201','盆',True),('Hotel_bath_vanity_202','盆',True),('Hotel_bath_vanity_203','盆',True),('Hotel_suite_sofa','沙发',False)]:byname(p,'hotel',n,y,t,wet)
   for b,t in [([-2.97,0,-4.02,-.97,0,-.98],'书桌'),([7.15,0,-4.02,9.15,0,-.98],'书桌'),([17.26,0,-5.82,19.26,0,-2.78],'书桌')]:feature(p,b,t)
   for o in meshes('hotel',['Hotel_shower_glass'],y):bbox(p,o['box'],WET,WINDOW)
   for x,no in [(-5.4,'201'),(4.7,'202'),(14.8,'203')]:label(p,x,-5,no,14)
   # Planned low seating near the front windows, with the corridor kept clear.
   rect(p,4.4,10.7,7.4,12.9);label(p,5.9,11.8,'茶几',11)
   for x in [4.8,7.0]:rect(p,x-.52,14.9-.52,x+.52,14.9+.52,HexColor('#f1e5d3'),EDGE)
   label(p,9,13.4,'楼层休息区',12);label(p,0,6,'客房走廊',14);label(p,-17,7,'楼梯',13)
  if i==0:line(p,-3.1,d/2,3.1,d/2,HexColor('#ffffff'),p['s']*.9+2);line(p,-3.1,d/2,3.1,d/2,DOOR,4)
  mark_outer_openings(p,'hotel',y)
 c.showPage()
def apartment():
 frame('日式外廊公寓 · 楼层与单户户型','三户一层；后窗移离床头并与卧室对应，湿区贴外墙，外廊中部设悬挂晾衣')
 p=pane(48,'标准层 · 三户与外廊','可配置层数 / 走廊宽度；图示默认宽度',(-34,23,-18,10))
 rect(p,-22.5,-17,22.5,3,SOFT,WALL,4);rect(p,-22.5,3,22.5,9.4,HexColor('#e6ece0'),WALL,2)
 for o in meshes('apartment',['Apartment_front_wall','Apartment_unit_side','Bathroom_side_wall','Bathroom_front_wall'],.16):bbox(p,o['box'],WALL,WALL)
 for cx in [-15,0,15]:
  # Planned rear window: x=cx+.5, width=3.4; do not straddle bathroom or bed.
  line(p,cx-7.5,-17,cx-1.2,-17,WALL,4);line(p,cx+2.2,-17,cx+7.5,-17,WALL,4);line(p,cx-1.2,-17,cx+2.2,-17,WINDOW,5)
  for o in objects('apartment','Apartment_bed',.16):
   b=o['box']
   if abs((b[0]+b[3])/2-(cx+4.8))<1:feature(p,b,'床')
  label(p,cx,-5,'住户',13);label(p,cx-4.4,-13.5,'卫浴',11);line(p,cx-4.92,-11,cx-1.48,-11,DOOR,3);line(p,cx+2.05,3,cx+5.25,3,DOOR,3);line(p,cx-4.2,3,cx-.8,3,WINDOW,4)
 for o in meshes('apartment',['Steel_stair_tread']):bbox(p,o['box'],HexColor('#f1e4d1'),HexColor('#be936b'))
 bbox(p,objects('apartment','Stair_mid_landing')[0]['box'],HexColor('#f3e5d3'),EDGE)
 label(p,-25,-4,'楼梯',12);label(p,-28,6,'平台',12);label(p,0,6.4,'外廊 / 晾衣',14)
 p=pane(850,'单户 · 玄关、厨房与卫浴','后窗位于床侧；门按实际开口绘制',(-7.5,7.5,-17,3))
 topoutline(p,-7.5,7.5,-17,3,.3)
 for o in meshes('apartment',['Apartment_front_wall','Apartment_unit_side','Bathroom_side_wall','Bathroom_front_wall','Bathroom_shower_partition_wall','Bathroom_shower_side_screen'],.16):
  b=o['box'];
  if b[0]>=-7.65 and b[3]<=7.65 and b[2]>=-17.2 and b[5]<=3.2:bbox(p,b,WET if 'shower' in o['name'] else WALL,WINDOW if 'shower' in o['name'] else WALL)
 for name,t,wet in [('Apartment_entry_cabinet','玄关柜',False),('Apartment_kitchen_range','灶',False),('Apartment_kitchen_sink','水槽',True),('Apartment_fridge','冰箱',False),('Apartment_bed','床',False),('Apartment_nightstand','柜',False),('Apartment_desk','书桌',False),('Apartment_shelf','书柜',False),('Bathroom_toilet','厕',True),('Bathroom_sink','盆',True),('Bathroom_shower_tray','淋浴',True)]:
  for o in objects('apartment',name,.16):
   b=o['box']
   if b[0]>=-7.65 and b[3]<=7.65:feature(p,b,t,wet)
 rect(p,-7.35,-6.38,-5.75,-3.38);label(p,-6.55,-4.88,'沙发',12)
 rect(p,-3.2,-5.45,-1.6,-4.35);label(p,-2.4,-4.9,'茶几',12)
 line(p,-1.2,-17,2.2,-17,WINDOW,5);line(p,-4.2,3,-.8,3,WINDOW,5)
 for d in DATA['apartment']['doors']:
  if d.get('id') not in ('gallery-room-102','gallery-bathroom-102','gallery-shower-102'):continue
  q=d['collider'];x=d['x'];z=d['z'];hw=q['halfW'];hd=q['halfD'];
  if hw>hd:line(p,x-hw,z,x+hw,z,HexColor('#ffffff'),8);line(p,x-hw,z,x+hw,z,DOOR,3)
  else:line(p,x,z-hd,x,z+hd,HexColor('#ffffff'),8);line(p,x,z-hd,x,z+hd,DOOR,3)
 label(p,-4.3,-14.3,'卫浴',13);label(p,0,-5,'起居',14);label(p,3.7,1,'玄关',12)
 c.showPage()
def plaza():
 frame('下沉商业广场 · 地面与庭院','中央通行，摊位靠两侧；主商铺后方保留与侧向通道相连的服务通路')
 p=pane(48,'地面层 · 入口与护栏','浅色区域为下沉庭院开口',(-40,40,-32,32))
 rect(p,-40,-32,40,32,HexColor('#e5eae4'),EDGE);rect(p,-16,-16,16,16,HexColor('#d8e8dc'),WALL,3)
 line(p,-3.3,16,3.3,16,HexColor('#d8e8dc'),8)
 rect(p,-3.3,16,3.3,24,HexColor('#f1e4d1'),HexColor('#be936b'))
 for i in range(1,16):line(p,-3.3,16+i*.5,3.3,16+i*.5,HexColor('#be936b'),1)
 label(p,0,0,'下沉庭院',17);label(p,0,20,'楼梯',12);label(p,0,28,'地面入口',14)
 p=pane(850,'下沉层 · 商铺、摊位与服务通路','两侧环绕可到达后门；中央保持畅通',(-16.5,16.5,-16.5,16.5))
 rect(p,-16,-16,16,16,HexColor('#eef3ed'),WALL,4)
 line(p,-3.3,16,3.3,16,HexColor('#eef3ed'),9)
 rect(p,-11.28,-12.58,11.28,.58,SOFT,WALL,3)
 line(p,-3.1,-12.58,3.1,-12.58,DOOR,3);line(p,-3.1,.58,3.1,.58,DOOR,3)
 for name,t,wet in [('Mart_checkout_counter','收银',False),('Mart_ATM','ATM',False),('Mart_stocked_shelf','货架',False),('Mart_drink_cooler','冷饮',True),('Mart_chilled_cabinet','冷藏',True),('Mart_chest_freezer','冰柜',True)]:byname(p,'plaza',name,-3.84,t,wet)
 for o in meshes('plaza',['Plaza_kiosk_counter','Plaza_kiosk_shelf'], -4):bbox(p,o['box'])
 for o in meshes('plaza',['Courtyard_bench']):bbox(p,o['box'])
 label(p,-13.4,5.1,'摊位',12);label(p,13.4,5.1,'摊位',12);label(p,0,7.5,'开放庭院 / 通道',14)
 label(p,0,-14.1,'后方服务通道',11);label(p,0,-1.3,'商铺入口',12);label(p,0,15,'楼梯落脚',11)
 c.showPage()
restaurant();hotel();apartment();plaza();c.save()
print(OUT/'building-floorplans-v2.pdf')
