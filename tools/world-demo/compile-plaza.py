"""Compile the approved B1 drawing's symbols to metres, in north-up plan coordinates."""
import json
import math
import re
from pathlib import Path
from xml.etree import ElementTree as ET

base = Path(__file__).resolve().parent
svg = ET.parse(base / "../../docs/world-demo/sunken-plaza-b1-public-core.svg")
plan = {name: [] for name in ("walls", "glass", "doors", "stairs", "fixtures", "people", "routes", "signs", "staffRooms")}
colors = dict(zip(
    "#e7ddc8 #e2d8c4 #d4e1df #e7d7bf #ebdec9 #dbcaab #becdb9 #d6deca #f6e9d4 #d7bfa0 #ddcfb7 #dbe4df #fffdfa #dce5cd #cad7ce #d1cec0 #617c74 #68817a #687f79 #dce4e1".split(),
    "stage shelf cold display counter bench booth bench table chair chair work sink planter terminal crate gate register register work".split()))
number = r"[-+]?(?:\d*\.\d+|\d+)(?:[eE][-+]?\d+)?"

plain_dining_chairs = []

def visit(n, origin=(0, 0), angle=0, group="", rack="", route=""):
    tag = n.tag.rsplit("}", 1)[-1]
    def xy(x, z):
        a = math.radians(angle)
        return [round(origin[0]+x*math.cos(a)-z*math.sin(a), 4),
                round(origin[1]+x*math.sin(a)+z*math.cos(a), 4)]
    transform = re.fullmatch(r"translate\(([^ ]+) ([^)]+)\) rotate\(([^)]+)\)", n.get("transform", ""))
    if transform:
        tx, tz, rot = map(float, transform.groups())
        origin, angle = xy(tx, tz), angle+rot
    group = n.get("id", group)
    if group == "garden-escalators":
        return
    rack = n.get("data-side", rack)
    route = n.get("data-floor-service", route)
    attrs = n.attrib
    fill, stroke = n.get("fill"), n.get("stroke")
    nums = lambda *names: [float(attrs.get(k, 0)) for k in names]
    if "data-position" in attrs:
        x, z, a = map(float, attrs["data-position"].split(","))
        if 0 <= x <= 100 and 0 <= z <= 76:
            plan["people"].append([x, z, a, attrs["data-role"], attrs["aria-label"]])
        return
    if "data-seat" in attrs:
        x, z, dx, dz = map(float, attrs["data-seat"].split(","))
        plan["fixtures"].append(["chair", x, z, .46, .46, round(math.degrees(math.atan2(-dx,dz)),2), ""])
        return
    if tag == "g" and any(c.get("fill") == "#ede9de" and c.get("height") == "7.5" for c in n):
        slab = next(c for c in n if c.get("fill") == "#ede9de")
        plan["stairs"].append([*origin, angle%360, float(slab.get("width")), group])
        return
    if tag == "path":
        d = attrs["d"]
        pts = re.fullmatch(fr"M({number}),({number}) L({number}),({number})", d)
        sw = float(n.get("stroke-width", 0))
        if pts and stroke in ("#263f43","#427992","#889791"):
            x,z,X,Z = map(float,pts.groups())
            a,b = xy(x,z),xy(X,Z)
            if min(a+b)>=0 and max(a[0],b[0])<=100 and max(a[1],b[1])<=76:
                if stroke=="#427992":
                    if sw==.07 and math.dist(a,b)>.36:
                        # Each glazing symbol contains two offset lines. Use its centre once.
                        prev=plan["glass"][-1] if plan["glass"] else []
                        if prev and math.dist(prev[:2],a)<.16 and math.dist(prev[2:],b)<.16:
                            plan["glass"][-1]=[round((i+j)/2,4) for i,j in zip(prev,a+b)]
                        else:plan["glass"].append(a+b)
                else:plan["walls"].append([*a,*b,sw,stroke=="#889791",group])
        if stroke=="#637572" and " A" in d:
            span=float(d[1:].split(",")[0])
            plan["doors"].append([*origin,*xy(span,0),*xy(0,math.copysign(span,float(d.split(",")[-1]))),group])
        if route and d.startswith("M") and " L" in d and "transform" not in attrs:
            points=[[float(a),float(b)] for a,b in re.findall(fr"[ML]\s*({number}),({number})",d)]
            if len(points)>1:plan["routes"].append([route,n.get("stroke"),points])
        if stroke=="#889c98" and group.endswith("-men") and "Q" in d:
            points=re.findall(fr"[ML]({number}),({number})",d)
            if points:
                x,z=map(float,points[0]);plan["fixtures"].append(["urinal",*xy(x,z),.38,.38,angle,""])
    if tag=="rect":
        x,z,w,h=nums("x","y","width","height")
        if attrs.get("data-access") == "staff":
            a,b = xy(x,z),xy(x+w,z+h)
            plan["staffRooms"].append([min(a[0],b[0]), min(a[1],b[1]), max(a[0],b[0]), max(a[1],b[1])])
        if fill=="none" and stroke=="#263f43":
            for a,b,c,e in [(x,z,x+w,z),(x+w,z,x+w,z+h),(x,z+h,x+w,z+h),(x,z,x,z+h)]:
                plan["walls"].append([*xy(a,b),*xy(c,e),float(n.get("stroke-width")),False,group])
        if fill in colors or fill=="#e4eeed":
            cx,cz=xy(x+w/2,z+h/2)
            if 0<cx<100 and 0<cz<76:
                kind=attrs.get("data-fixture", colors.get(fill,"toilet"))
                if kind=="work":
                    siblings = symbols.get(id(n), [])
                    if any(q.get("fill")=="#ecf1ed" for q in siblings): kind="wash"
                    elif any(q.get("stroke")=="#768d83" for q in siblings): kind="range"
                    elif any(q.get("stroke")=="#95a59d" for q in siblings): kind="oven"
                if kind=="table" and w<.6 and h<.6: kind="tray"
                if kind=="toilet":cx,cz=xy(x+w/2,z+.54);w,h=.65,.91
                rotation = angle
                if kind in ("bench", "booth"):
                    # Build seats in local coordinates, with the backrest on the +z edge.
                    rotation += {"S":0, "W":90, "N":180, "E":270}[attrs["data-backrest"]]
                    w,h = max(w,h),min(w,h)
                fixture = [kind,cx,cz,round(w,4),round(h,4),rotation%360,rack]
                plan["fixtures"].append(fixture)
                if fill=="#d7bfa0":
                    plain_dining_chairs.append(fixture)
    if tag=="circle" and fill in ("#d2ddc6","#f6e9d4","#ebdec9") and float(n.get("r"))>.28:
        x,z,r=nums("cx","cy","r")
        if 0<x<100 and 0<z<76:plan["fixtures"].append(["tree" if fill=="#d2ddc6" else "round",*xy(x,z),2*r,2*r,0,""])
    if tag=="text" and (n.text or "") in ("男厕","女厕","无障碍卫生间","客梯厅"):
        plan["signs"].append([n.text,*xy(*nums("x","y")), angle%360])
    for child in n:visit(child,origin,angle,group,rack,route)

# Equipment details immediately follow the plan symbol that owns their footprint.
symbols = {}
for parent in svg.iter():
    siblings = list(parent)
    for i, n in enumerate(siblings):
        if n.get("fill")!="#dbe4df":continue
        details=[]
        for q in siblings[i+1:]:
            if q.get("fill")=="#dbe4df" or q.tag.rsplit("}",1)[-1] in ("g","text"):break
            details.append(q)
        symbols[id(n)]=details
visit(svg.getroot())
# Plain four-seat symbols omit a facing vector. Their backrests face away from the tabletop.
tables = [f for f in plan["fixtures"] if f[0] in ("table", "round")]
for chair in plain_dining_chairs:
    table = min(tables, key=lambda t: math.dist(t[1:3], chair[1:3]))
    chair[5] = round(math.degrees(math.atan2(table[1]-chair[1], chair[2]-table[2])), 2)
out = base / "src/plaza/plan.json"
out.write_text("{\n"+",\n".join('  '+json.dumps(k)+': [\n'+',\n'.join('    '+json.dumps(v,ensure_ascii=False,separators=(',',':')) for v in values)+'\n  ]' for k,values in plan.items())+"\n}\n")
print({k:len(v) for k,v in plan.items()})
