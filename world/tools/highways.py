"""Build ES Town's highway overlay from OSM (ODbL) and the existing road tiles.
Run from world with python3 tools/highways.py overpass.json.
Overpass query:
[out:json][timeout:40];(way["highway"~"^(trunk|motorway|primary)(_link)?$"](12.04,74.86,12.8,75.44);
node["highway"="crossing"](12.04,74.86,12.8,75.44);way["tunnel"]["highway"](12.04,74.86,12.8,75.44););out geom;
"""
import base64, functools, json, math, sys, struct, collections, heapq
from pathlib import Path
root=Path('public/map')
meta=json.loads((root/'meta.json').read_text())
osm=json.load(open(sys.argv[1]))
frame=meta['frame']
def xy(p):
    a=(p['lon']-meta['site']['lon'])*frame['kx']-frame['origin'][0]
    b=(meta['site']['lat']-p['lat'])*frame['kz']-frame['origin'][1]
    return tuple(round(a*frame[k][0]+b*frame[k][1],1) for k in ('ax','az'))
def near(p,q):return math.dist(p,q)
tags=collections.defaultdict(list)
crossings=[]
tunnels=[]
for item in osm['elements']:
    t=item['tags']
    if item['type']=='node':
        if t.get('crossing:markings')!='no':crossings.append(xy(item))
        continue
    points=list(map(xy,item['geometry']))
    if t.get('tunnel')=='yes': tunnels.append(points)
    if t['highway'] in ('trunk','trunk_link','motorway','motorway_link'):
        for p in points:tags[p].append(t)
roads={}
local=[]
for file in sorted((root/'t').glob('*.json')):
    i,j=map(int,file.stem.split('_'))
    for n,b in enumerate(json.loads(file.read_text()).get('b',[])):
        pts=[((x+10000*i)/10,(z+10000*j)/10) for x,z in zip(b[3::2],b[4::2])]
        if len(pts)<2:continue
        key=file.stem+':'+str(n)
        if b[0]!=0:
            if b[0]<=6 or b[0]==8:local.append((pts,b[1],key,b[0]))
            continue
        matches=[t for p in pts for t in tags[p]]
        if not matches:
            matches=[t for x,z in pts for dx in (-.1,0,.1) for dz in (-.1,0,.1) for t in tags.get((round(x+dx,1),round(z+dz,1)),[])]
        t=max(matches,key=lambda t:sum(t in tags[p] for p in pts),default={})
        link=t.get('highway','').endswith('link')
        lanes=max(1,min(4,int(t.get('lanes') or (1 if link else 2))))
        roads[key]=dict(pts=pts,bridge=b[2],lanes=lanes,link=link,ref=t.get('ref',''),one=t.get('oneway')=='yes')
print(len(roads),collections.Counter(r['ref'] for r in roads.values()),sum(r['link'] for r in roads.values()))
def project(p,a,b):
    dx,dz=b[0]-a[0],b[1]-a[1]
    f=max(0,min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/(dx*dx+dz*dz or 1)))
    return (a[0]+f*dx,a[1]+f*dz)
# Use the same 6 m sampling as MapTiles. Shared endpoints carry the approach onto adjoining runs.
def samples(pts):
    yield pts[0]
    for a,b in zip(pts,pts[1:]):
        n=math.ceil(near(a,b)/6)
        for k in range(1,n+1):yield b if k==n else tuple(x+(y-x)*k/n for x,y in zip(a,b))
adj=collections.defaultdict(list)
dist={}
def seed(p):dist[p]=0
grid=collections.defaultdict(list)
def cell(p):return (math.floor(p[0]/40),math.floor(p[1]/40))
for key,r in roads.items():
    ps=r['samples']=list(samples(r['pts']))
    for p in ps:
        grid[cell(p)].append((p,key))
        if r['bridge']:seed(p)
    for a,b in zip(ps,ps[1:]):
        adj[a].append(b);adj[b].append(a)
def candidates(p):
    x,z=cell(p)
    for i in range(x-1,x+2):
        for j in range(z-1,z+2):yield from grid[i,j]
# A tunnel is kept at terrain height. Raise the highway above it only at a mapped crossing.
under=[]
for line in tunnels:
    for a,b in zip(line,line[1:]):
        for q in samples([a,b]):
            for p,key in candidates(q):
                if near(q,p)<6 and near(project(p,a,b),p)<4:
                    seed(p)
                    if not any(near(p,v[0])<35 for v in under):under.append((p,a,b))
queue=[(d,p) for p,d in dist.items()]
heapq.heapify(queue)
while queue:
    d,p=heapq.heappop(queue)
    if d!=dist[p]:continue
    for q in adj[p]:
        nd=d+near(p,q)
        if nd<116 and nd<dist.get(q,116):
            dist[q]=nd;heapq.heappush(queue,(nd,q))
def rise(p):
    f=max(0,min(1,(116-dist.get(p,116))/100))
    return round(6.6*f*f*(3-2*f),3)
# Locate real one-way branches by node identity in the OSM routing graph.
buf=(root/'roads.bin').read_bytes()
nv,ne,np=struct.unpack_from('<III',buf)
v=[(x/10,z/10) for x,z in struct.iter_unpack('<ii',buf[12:12+nv*8])]
edges=collections.defaultdict(list)
for i in range(ne):
    a,b,f,n,c,one=struct.unpack_from('<IIIHBB',buf,12+nv*8+16*i)
    def point(j):
        x,z=struct.unpack_from('<ii',buf,12+nv*8+ne*16+8*j)
        return x/10,z/10
    edges[a].append((c,one,1,point(f) if n else v[b]))
    edges[b].append((c,one,-1,point(f+n-1) if n else v[a]))
signs=[]
for i,arms in edges.items():
    main=[a for a in arms if a[0]==0 and a[1]]
    if len(main)<2 or len(arms)<3:continue
    p=v[i]
    match=min(candidates(p),key=lambda a:near(a[0],p),default=None)
    if not match or near(p,match[0])>4 or roads[match[1]]['ref']!='NH66':continue
    for direction,label in [(1,'EXIT'),(-1,'ENTRY')]:
        branches=[a for a in arms if a[2]==direction and (a[0]!=0 or len(main)>2)]
        approach=next((a for a in main if a[2]!=direction),None)
        if not branches or not approach:continue
        q=approach[3]
        if direction<0:q=branches[0][3]
        if near(q,p)<.5:continue
        dx,dz=(p[0]-q[0])/near(q,p),(p[1]-q[1])/near(q,p)
        signs.append([*p,round(dx,5),round(dz,5),label,rise(match[0])])
        break
zebras=[]
for p in crossings:
    best=5
    stripe=None
    for pts,w,key,c in local:
        if c>=6:continue
        for a,b in zip(pts,pts[1:]):
            if min(a[0],b[0])-5>p[0] or max(a[0],b[0])+5<p[0]:continue
            pt=project(p,a,b)
            if near(p,pt)<best and near(a,b)>0:
                best=near(p,pt)
                stripe=[*pt,(b[0]-a[0])/near(a,b),(b[1]-a[1])/near(a,b),w]
    if stripe:zebras.append(stripe)
# Keep a common height on both sides of tile boundaries.
@functools.lru_cache(None)
def terrain(i,j):
    file=root/'t'/f'{i}_{j}.json'
    data=json.loads(file.read_text()) if file.exists() else {}
    return struct.unpack('<676h',base64.b64decode(data['g'])) if 'g' in data else [0]*676
def height(p):
    x,z=p
    g=terrain(math.floor(x/1000),math.floor(z/1000))
    a,b=(x%1000)/40,(z%1000)/40
    k=int(a)+26*int(b)
    a,b=a%1,b%1
    h=g[k]+a*(g[k+1]-g[k])+b*(g[k+26]-g[k]) if a+b<=1 else g[k+27]+(1-a)*(g[k+26]-g[k+27])+(1-b)*(g[k+1]-g[k+27])
    return h/10
out={}
# Continue a raised carriageway onto its connecting side roads. No transfer at a geometric crossing.
joins={tuple(s[:2]):s[-1] for s in signs if s[-1]>0}
for pts,w,key,c in local:
    if c>5 or not (pts[0] in joins or pts[-1] in joins):continue
    ps=list(samples(pts))
    h=[max(0,joins.get(pts[0],0)-near(p,pts[0])*.075,joins.get(pts[-1],0)-near(p,pts[-1])*.075) for p in ps]
    out[key]=[1,1,0,[round(height(p)+d,3) for p,d in zip(ps,h)]]
for k,r in roads.items():
    if not r['ref'] and not r['link'] and not any(rise(p) for p in r['samples']): continue
    h=[rise(p) for p in r['samples']]
    out[k]=[r['lanes'],int(r['link']),int(r['one']),[round(height(p)+d,3) for p,d in zip(r['samples'],h)] if any(h) else []]
print('underpasses',len(under),sorted(under,key=lambda v:near(v[0],(0,0)))[:2])
print('signs',collections.Counter(a[4] for a in signs),sorted(signs,key=lambda a:near(a[:2],(0,0)))[:4])
print('zebras',len(zebras),sorted(zebras,key=lambda a:near(a[:2],(0,0)))[:2])
Path('src/world/highways.json').write_text(json.dumps(dict(roads=out,signs=signs,zebras=zebras,under=under),separators=(',',':'))+'\n')
