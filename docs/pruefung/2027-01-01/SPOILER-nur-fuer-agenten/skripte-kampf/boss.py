import json, sys, math
R=sys.argv[1]
J=lambda p: json.load(open(R+'/'+p))
b=J('content/bosse.json')['bosses'][0]; c=J('content/spielwerte.json')['combat']
items={i['id']:i for i in J('content/gegenstaende.json')['items']}
A=b['attacks']; S=b['sections']
def cyc(a): return a['cycleSeconds'] if a['kind']=='shot' else a['windupSeconds']+a['activeSeconds']+a['recoverSeconds']
hook=items['boat-hook']['light']; ham=items['salt-hammer']['heavy']; haml=items['salt-hammer']['light']
print('Gesamtleben', sum(s['health'] for s in S), 'zu zweit', sum(round(s['health']*b['sharedHealthFactor']) for s in S))
print('Angriffe: ', {k:(v['announceSeconds'],v['attackSeconds'],v['damage']) for k,v in A.items()})
# Abschnitt 1: Zyklus aus pattern, offen nach openAfterAttacks
def cycle_time(sec):
    pat=sec['pattern']; n=b['openAfterAttacks']; t=0; busy=0
    for i in range(n):
        a=A[pat[i%len(pat)]]
        t+=a['announceSeconds']+a['attackSeconds']
        t+= b['openSeconds'] if i==n-1 else a['recoverSeconds']
        t+=sec['pauseSeconds']
    return t
for i,s in enumerate(S): print('Abschnitt',i+1,'HP',s['health'],'Zyklus (3 Angriffe + offen 3 s, ohne Laufweg)', round(cycle_time(s),2),'s')
def sec1(weapon, wet, greedy):
    """Schlaege nur im offenen Fenster (greedy=False) oder dauernd (True, dann ausserhalb ohne Schwachstelle)."""
    s=S[0]; hp=s['health']; t=0; crust=0; broken_until=-1; T=cycle_time(s); open_start=T-b['openSeconds']-s['pauseSeconds']
    cy=cyc(weapon)
    while hp>0 and t<600:
        ph=t%T; is_open= open_start<=ph<open_start+b['openSeconds']
        if not is_open and not greedy:
            t+= max(1/60, (open_start-ph) % T); continue
        crusted = (not wet) and t>=broken_until
        dmg=weapon['damage']*(c['weakSpotFactor'] if is_open else 1)*(c['crust']['damageFactor'] if crusted else 1)
        t+=cy; hp=max(0,round(hp-dmg))
        if crusted and weapon.get('breaksCrust'):
            crust+=1
            if crust>=s['crustHits']: broken_until=t+c['crust']['brokenSeconds']; crust=0
    return round(t,1)
print('\nAbschnitt 1 (Sekunden bis 0 HP, ohne eigene Fehler/Ausweichen):')
for name,w in (('Haken leicht',hook),('Hammer schwer',ham),('Hammer leicht',haml)):
    print(f"  {name:14s} nur im offenen Fenster: trocken {sec1(w,False,False)} | nass {sec1(w,True,False)}  || dauernd schlagen: trocken {sec1(w,False,True)} | nass {sec1(w,True,True)}")
# Abschnitt 2
s=S[1]; per_bump=s['health']/s['bumps']
print('\nAbschnitt 2: je Aufprall frei', round(per_bump,1), 'HP; benommen', s['dazedSeconds'],'s')
for name,w in (('Haken leicht',hook),('Hammer schwer',ham)):
    n=int(s['dazedSeconds']//cyc(w)); d=w['damage']*c['weakSpotFactor']*c['crust']['damageFactor']; dw=w['damage']*c['weakSpotFactor']
    print(f"  {name}: {n} Schlaege je Benommenheit -> trocken {n*d:.0f} HP, nass {n*dw:.0f} HP (Deckel {per_bump:.0f})")
roll=A['roll']
print('  Zeit je Runde mindestens: Ansage', roll['announceSeconds'], '+ Rollen (Strecke/10) + benommen', s['dazedSeconds'], '+ Pause', s['pauseSeconds'])
for dist in (5,10,20): print('   Rollstrecke',dist,'Felder ->', round(roll['announceSeconds']+dist/roll['speed']+s['dazedSeconds']+s['pauseSeconds'],2),'s je Runde, x3 =', round(3*(roll['announceSeconds']+dist/roll['speed']+s['dazedSeconds']+s['pauseSeconds']),1))
# Ausweichen durch die Walze
d=c['dodge']; box=roll['to']-roll['from']; pw=0.75
rel=(d['distance']/d['seconds']+roll['speed'])*d['seconds']
print('  Walze: Trefferfeld', box, '+ Figur', pw, '=', box+pw, 'Felder zu durchqueren; im Satz relativ zurueckgelegt', rel)
print('  Sprunghoehe 2.4 vs Trefferhoehe', roll['height'])
# Abschnitt 3
s=S[2]
print('\nAbschnitt 3: HP', s['health'], 'Tempo', s['speed'], '(Figur 6), nass', s['speed']*s['wetSpeedFactor'])
for name,w in (('Haken leicht',hook),('Hammer leicht',haml),('Hammer schwer',ham)):
    n=math.ceil(s['health']/w['damage']); print(f"  {name}: {n} Treffer = {n*cyc(w):.1f} s reine Schlagzeit (ohne Schwachstelle); mit offen x1.5: {math.ceil(s['health']/(w['damage']*1.5))} Treffer")
print('\nRuhe zwischen Abschnitten', b['restSeconds'], 's x2; Aufwachen', b['wakeSeconds'])
print('Ankuendigungen (s):', sorted((v['announceSeconds'],k) for k,v in A.items()), '| Satz unverwundbar', d['seconds'], '| aktive Trefferzeiten', {k:v['attackSeconds'] for k,v in A.items()})
print('Steine: Fallzeit', b['rocks']['fallSeconds'], 'Schaden', b['rocks']['damage'], 'Breite', b['rocks']['width'], 'Abstand', b['rocks']['spread'])
