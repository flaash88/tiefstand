import json, math, sys
R=sys.argv[1]
J=lambda p: json.load(open(R+'/'+p))
items=J('content/gegenstaende.json')['items']; species=J('content/gegner.json')['species']; tun=J('content/spielwerte.json'); c=tun['combat']
boss=J('content/bosse.json')['bosses'][0]
weapons=[i for i in items if i['kind']=='weapon']
def cyc(a): return a['cycleSeconds'] if a['kind']=='shot' else a['windupSeconds']+a['activeSeconds']+a['recoverSeconds']
print("== Waffen: Takt und Schaden/Sekunde (ohne Bewegung) ==")
for w in weapons:
    for k in ('light','heavy'):
        a=w[k]; print(f"{w['id']:12s} {k:5s} dmg={a['damage']:>3} cycle={cyc(a):.2f}s dps={a['damage']/cyc(a):5.1f} reach={a['reach']} kb={a['knockback']} flags={[f for f in ('around','pulls','breaksCrust','knocksDown','wide','counters','leashSeconds','close') if f in a]}")
def hits(hp, dmg):
    n=0
    while hp>0:
        hp=max(0,round(hp-dmg)); n+=1
        if n>200: return None
    return n
print("\n== Treffer bis besiegt / reine Schlagzeit (Treffer x Takt), je Gegner ==")
conds={'Kruste intakt (x0.5)':c['crust']['damageFactor'],'blank (x1)':1,'Schwachstelle blank (x1.5)':c['weakSpotFactor'],'Schwachstelle+Kruste (x0.75)':c['weakSpotFactor']*c['crust']['damageFactor']}
for s in species:
    print(f"-- {s['id']} HP {s['health']} crustHits={s.get('crustHits')}")
    for w in weapons:
        for k in ('light','heavy'):
            a=w[k]
            row=[]
            for name,f in conds.items():
                if 'Kruste' in name and 'intakt' in name and s.get('crustHits') is None: row.append('   -   '); continue
                if 'Schwachstelle+Kruste' in name and s.get('crustHits') is None: row.append('   -   '); continue
                n=hits(s['health'],a['damage']*f); row.append(f"{n:2d}/{n*cyc(a):4.1f}s")
            print(f"   {w['id']:12s}{k:5s} " + " | ".join(row))
    print("   Spalten: "+" | ".join(conds))
# hammer path: 2 heavy on crust then light/heavy bare
print("\n== Hammer-Weg trocken: schwere Schläge, Kruste bricht nach crustHits (brechender Treffer zählt noch auf Kruste) ==")
ham=[w for w in weapons if w['id']=='salt-hammer'][0]
for s in species:
    if s.get('crustHits') is None: continue
    hp=s['health']; t=0; n=0; ch=s['crustHits']; seq=[]
    while hp>0:
        a=ham['heavy']; f=c['crust']['damageFactor'] if ch>0 else 1
        hp=max(0,round(hp-a['damage']*f)); t+=cyc(a); n+=1; seq.append(hp)
        if ch>0: ch-=1
    print(s['id'], 'schwere Schläge', n, 'Zeit', round(t,2), 'HP-Verlauf', seq, '(Kruste 8 s gebrochen; reicht)' )
print("\n== Was die Figur aushält (100 Leben), Treffer bis Ohnmacht ==")
for d,dt in c['difficulties'].items():
    row=[]
    for s in species:
        dmg=s['attack']['damage']*dt['damageFactor']; row.append(f"{s['id']}: {hits(c['health'],dmg)} (je {round(dmg)})")
    for name,a in boss['attacks'].items():
        dmg=a['damage']*dt['damageFactor']; row.append(f"boss.{name}: {hits(c['health'],dmg)} (je {round(dmg)})")
    row.append(f"boss.rocks: {hits(c['health'],boss['rocks']['damage']*dt['damageFactor'])}")
    print(d, '; '.join(row))
print("mit vollem Segeltuchzeug (10 %, NICHT im Kern verdrahtet), normal:", {s['id']:hits(100,s['attack']['damage']*0.9) for s in species})
print("\n== Gegner-Angriffstakt und Schaden/Sekunde gegen stehende Figur ==")
for s in species:
    a=s['attack']; per=a['announceSeconds']+a['attackSeconds']+a['openSeconds']+a['pauseSeconds']
    print(s['id'], 'Zyklus', round(per,2),'s', 'dps', round(a['damage']/per,2), 'Ankündigung', a['announceSeconds'], 'offen', a['openSeconds'], 'Anteil offen', round(a['openSeconds']/per,2))
    if 'wetAttack' in s:
        b={**a,**s['wetAttack']}; per=b['announceSeconds']+b['attackSeconds']+b['openSeconds']+b['pauseSeconds']; print('   nass: Zyklus', round(per,2), 'Ankündigung', b['announceSeconds'])
print("\n== Ausweichen ==")
d=c['dodge']; print('Satz', d, 'Tempo', d['distance']/d['seconds'], 'Felder/s; Zyklus', d['seconds']+d['cooldownSeconds'], 's; Anteil unverwundbar', round(d['seconds']/(d['seconds']+d['cooldownSeconds']),3), '; Schonfrist nach Treffer', c['graceSeconds'])
print("\n== Heilung ==")
print('Hafen', c['harborHealPerSecond'],'/s -> 0..100 in', 100/c['harborHealPerSecond'],'s; Rast/Schlaf', c['restHealPerSecond'],'/s ->', 100/c['restHealPerSecond'],'s')
for i in items:
    if i['kind']=='food': print(i['id'], 'heilt', i['heals'], 'essen', i['eatSeconds'],'s; Pause', c['eating']['cooldownSeconds'], 's -> max', round(i['heals']/c['eating']['cooldownSeconds'],2), 'Leben/s im Dauerbetrieb; boost', i.get('boost'))
print("\n== upgradeFactor 1.25 (nicht verdrahtet): Treffer leicht, blank ==")
for s in species:
    print(s['id'], {w['id']:(hits(s['health'],w['light']['damage']), hits(s['health'],w['light']['damage']*c['upgradeFactor'])) for w in weapons})
print("\n== Koop x1.6 Leben (nur Boss verdrahtet): leichter Haken blank ==")
print({s['id']:(hits(s['health'],12), hits(round(s['health']*1.6),12)) for s in species})
