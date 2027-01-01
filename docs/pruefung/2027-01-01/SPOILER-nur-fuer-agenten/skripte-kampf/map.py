import json,sys,collections
m=json.load(open(sys.argv[1]))
print({k:(v if not isinstance(v,(list,dict)) else type(v).__name__+str(len(v))) for k,v in m.items()})
objs=m.get('objects',[])
print(collections.Counter(o['kind'] for o in objs))
print(collections.Counter(o.get('species') for o in objs if o['kind']=='stranded'))
for o in objs:
    if o['kind'] in('stranded','boss','zone','harbor','rest'):
        print(json.dumps(o,ensure_ascii=False)[:600])
rows=m.get('rows',[])
print('rows',len(rows),'cols',len(rows[0]) if rows else 0)
