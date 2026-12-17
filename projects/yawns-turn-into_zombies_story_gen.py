from pathlib import Path
import json

P=Path('/mnt/data/blocky-studio/projects/yawns-turn-you-into-zombies')
# Approved storyboard beat boundaries, in seconds. Phrase-level cues are estimated to these approved cuts.
ends=[0,15,29,41,57,70,87,102,116,129,147,161,172.277]
times=[]
for a,b in zip(ends[:-1],ends[1:]):
    for j in range(3): times.append(round(a+(b-a)*j/3,3))
words=[{"w":f"beat_{i+1:02d}","t":t,"end":round(min(t+1.2, times[i+1] if i+1<len(times) else 172.2),3)} for i,t in enumerate(times)]
(P/'words.json').write_text(json.dumps({"speech_end":172.278,"words":words},ensure_ascii=False,indent=2))

# Helpers
def cam(cx,cz,dist=13,height=5.2,ty=4.0,dx=1.0,fov=47):
    pos0=[round(cx+dx,2),round(height+0.4,2),round(cz+dist*1.12,2)]
    pos1=[round(cx+dx*.88,2),round(height,2),round(cz+dist,2)]
    target=[round(cx,2),round(ty,2),round(cz,2)]
    return {"fov":fov,"keys":[{"u":0,"pos":pos0,"target":target},{"u":1,"pos":pos1,"target":target,"ease":"linear"}]}
def actor(key,x,z,yaw=0,face='neutralTalk',clips=None,baseY=0,faces=None,**extra):
    d={"character":key,"pos":[x,z],"yaw":yaw,"faces":[{"f":0,"v":face}]}
    if baseY: d['baseY']=baseY
    if clips: d['clips']=clips
    if faces: d['faces']+=faces
    d.update(extra)
    return d
def basins(points):
    items=[]
    for x,z in points:
        items.extend([
          {"shape":"cyl","pos":[x,0.34,z],"size":[0.86,0.62,0.86],"color":"#237b9c"},
          {"shape":"cyl","pos":[x,0.68,z],"size":[0.73,0.045,0.73],"color":"#75dce3","glow":0.12}
        ])
    return {"type":"props","items":items}
def sfx(kind,at=0,dur=None,gain=0,lead=0):
    q={"type":kind,"at":at}
    if dur is not None:q['dur']=dur
    if gain:q['gain']=gain
    if lead:q['lead']=lead
    return q

shots=[]
def add(i,setid,mode,look,actors=None,camdata=None,vfx=None,crowds=None,sounds=None,shadow=None,overrides=None):
    sh={"id":f"shot_{i+1:02d}","cue":i,"set":setid,"look":look,"actors":actors or [],"camera":camdata or cam(0,-10),"motionBlur":"auto"}
    if mode: sh['setParams']={"mode":mode}
    if vfx: sh['vfx']=vfx
    if crowds: sh['crowds']=crowds
    if sounds: sh['sfx']=sounds
    if shadow: sh['shadow']=shadow
    if overrides: sh['lookOverrides']=overrides
    shots.append(sh)

# BEAT 1: the unusual rule lives everywhere in town.
add(0,'waterStreet',None,'DAY_SUN',[],cam(0,-30,34,13,3.5,6),[basins([(-7.2,-3),(-7.2,-21),(-7.2,-40)])],[{"palette":"water","count":22,"area":[-7,-46,7,-8],"facing":0,"mood":"calm","walk":0.13,"seed":11}], [sfx('drip',1)])
add(1,'waterStreet',None,'DAY_SUN',[actor('townsperson',-4,-9,0,'worried')],cam(-4,-9,8.5,5.4,4.1,2),[basins([(-6,-8)])],None,[sfx('drip',0)])
add(2,'waterStreet',None,'DAY_SUN',[actor('townsperson',-5,-11,0,'worried',clips=[{"clip":"reachForward","at":10}],faces=[{"f":28,"v":"bigHappy"}])],cam(-5,-11,10,5.4,4,1),[basins([(-6,-8)]) , {"type":"waterBurst","from":[-6,1.0,-8],"dir":[0,1,0],"count":28,"speed":0.2,"spread":0.25,"size":0.07,"life":30}],None,[sfx('water_burst',20),sfx('splash',22)])

# BEAT 2: demonstrate the wash-to-human rule and empty-basin warning.
add(3,'waterStreet',None,'DAY_SUN',[actor('townsperson',-4,-13,0,'disgust',clips=[{"clip":"reachForward","at":12}],faces=[{"f":26,"v":"bigHappy"}])],cam(-4,-13,9,5.5,4.1,2),[basins([(-6,-11)])],None,[sfx('splash',15)])
add(4,'waterStreet',None,'DAY_SUN',[],cam(0,-23,22,9,3.5,4),[basins([(-7,-10),(-7,-25),(-7,-39)])],[{"palette":"water","count":24,"area":[-7,-44,7,-7],"mood":"calm","walk":0.1,"seed":14}], [sfx('drip',0)])
add(5,'waterStreet',None,'DAY_SUN',[actor('townsperson',-4,-14,0,'worried')],cam(-4,-14,7.7,5.4,4.4,1),[basins([(-6,-12)])],None,[sfx('click',5)])

# BEAT 3: establish the school and classroom.
add(6,'chakkaratSchool','schoolExterior','DAY_SUN',[],cam(0,-8,48,18,6,5),[],None,[sfx('school_bell',0)],{"focus":[0,5,-20],"extent":65})
add(7,'chakkaratSchool','schoolExterior','DAY_SUN',[],cam(0,-23,23,11,9,3),[],None,[sfx('transition',0)])
add(8,'chakkaratSchool','classroom','INTERIOR_NEUTRAL',[actor('teacher',0,-8,0,'neutralTalk') ,actor('pan',-6,-2,0,'blank'),actor('khamin',1,1,0,'happyArcs'),actor('phuphumi',7,-2,0,'bigHappy')],cam(0,-5,20,9,4,2),[],None,[sfx('school_bell',0)])

# BEAT 4: strict physics teacher and basin rule.
add(9,'chakkaratSchool','classroom','INTERIOR_NEUTRAL',[actor('teacher',0,-8,0,'angryTalk',clips=[{"clip":"pointUp","at":12}]),actor('pan',-5,-2,0,'blank'),actor('khamin',2,-2,0,'blank')],cam(0,-8,12,6.4,4,1),[],None,[sfx('click',12)])
add(10,'chakkaratSchool','classroom','INTERIOR_NEUTRAL',[actor('teacher',0,-8,0,'angryTalk',clips=[{"clip":"handUpQuick","at":8}])],cam(0,-12,8.2,6.0,6.7,1),[],None,[sfx('clock_tick',0,gain=-7)])
add(11,'chakkaratSchool','classroom','INTERIOR_NEUTRAL',[actor('pan',-5,-2,0,'mouthSmall',faces=[{"f":35,"v":"worried"}]),actor('teacher',0,-8,0,'angryTalk',clips=[{"clip":"pointUp","at":8}])],cam(-3,-5,10,5.8,4.2,2),[basins([(-13,-7)])],None,[sfx('splash',45)])

# BEAT 5: after class, warm teacher and four friends.
add(12,'chakkaratSchool','classroom','INTERIOR_NEUTRAL',[actor('teacher',0,-8,0,'bigHappy',clips=[{"clip":"wave","at":10}]),actor('pan',-5,-1,0,'laugh'),actor('khamin',0,1,0,'happyArcs'),actor('phuphumi',5,-1,0,'bigHappy'),actor('pim',7,4,0,'laugh')],cam(0,-2,17,8,4,1),[],None,[sfx('pop_soft_in',3)])
add(13,'chakkaratSchool','classroom','INTERIOR_NEUTRAL',[actor('teacher',0,-8,0,'laugh',clips=[{"clip":"shrugOut","at":4}]),actor('pan',-4,-1,0,'laugh'),actor('khamin',1,-1,0,'laugh'),actor('phuphumi',6,-1,0,'laugh')],cam(0,-4,12,6.8,4,1),[],None,[sfx('pop_b',8)])
add(14,'chakkaratSchool','classroom','INTERIOR_NEUTRAL',[actor('hero5',0,4,0,'deadpan'),actor('pan',-5,2,0,'bigHappy'),actor('khamin',-1,3,0,'happyArcs'),actor('phuphumi',4,2,0,'bigHappy'),actor('pim',8,4,0,'laugh')],cam(1,2,16,7.8,4,1),[],None,[sfx('transition',0)])

# BEAT 6: the unnamed boy's lifelong sleeplessness.
add(15,'chakkaratSchool','bedroom','NIGHT_EMBER',[actor('hero5',-3.8,-2.5,0,'deadpan')],cam(-3.8,-2.5,15,7.5,4,1),[],None,[sfx('clock_tick',0,gain=-4)])
add(16,'chakkaratSchool','bedroom','NIGHT_EMBER',[actor('hero5',-3.8,-2.5,0,'deadpan',faces=[{"f":35,"v":"worried"}])],cam(-3.8,-2.5,7.8,5.1,4.7,0.5),[],None,[sfx('clock_tick',0,gain=-8)])
add(17,'chakkaratSchool','bedroom','DUSK_MAGENTA',[actor('hero5',-3.8,-2.5,0,'blank',clips=[{"clip":"rest","at":0}])],cam(-3.8,-4.0,12,8.0,5,1),[{"type":"props","items":[{"shape":"cyl","pos":[8,7,-12.2],"size":[1.0,0.08,1.0],"color":"#e7e2ff","glow":0.8}]}],None,[sfx('transition',0)])

# BEAT 7: alien ship appears; violet beam makes everyone yawn.
add(18,'waterStreet',None,'DUSK_MAGENTA',[],cam(0,-34,46,23,10,5),[{"type":"ufo","pos":[0,39,-36],"beam":False}],None,[sfx('ufo_hum',0,dur='shot',gain=-8),sfx('riser_fear',0,lead=7.15)])
add(19,'waterStreet',None,'DUSK_MAGENTA',[actor('townsperson',-3,-13,0,'hollowShock')],cam(0,-22,20,15,6,1),[{"type":"ufo","pos":[0,36,-27],"beam":True}],None,[sfx('ufo_beam',0),sfx('ufo_hum',0,dur='shot',gain=-7)])
add(20,'waterStreet',None,'DUSK_MAGENTA',[],cam(0,-24,27,12,4,2),[{"type":"ufo","pos":[0,34,-30],"beam":True}],[{"palette":"water","count":30,"area":[-8,-44,8,-8],"mood":"stunned","walk":0.12,"seed":20}], [sfx('ufo_hum',0,dur='shot',gain=-8),sfx('whoosh_air',18)])

# BEAT 8: the city becomes a cartoon zombie crowd; basins are dry.
add(21,'waterStreet',None,'NIGHT_EMBER',[],cam(0,-25,34,12,4,3),[basins([(-7,-11),(-7,-26),(-7,-40)])],[{"palette":"zombie","count":48,"area":[-8,-54,8,-8],"mood":"zombie","walk":0.24,"run":True,"speed":0.27,"seed":81}], [sfx('crowd_panic',0,dur='shot',gain=-8)])
add(22,'waterStreet',None,'NIGHT_EMBER',[],cam(0,-23,16,7.5,4,1),[{"type":"ufo","pos":[0,33,-35],"beam":True},basins([(-7,-19)])],[{"palette":"zombie","count":32,"area":[-7,-38,7,-10],"mood":"zombie","walk":0.35,"run":True,"seed":82}], [sfx('crowd_panic',0,dur='shot',gain=-7)])
add(23,'waterStreet',None,'NIGHT_EMBER',[actor('townsperson',-4,-12,0,'hollowShock')],cam(-4,-12,8.5,5.5,4.4,1),[basins([(-6,-10)])],[{"palette":"zombie","count":24,"area":[-7,-34,7,-13],"mood":"zombie","walk":0.2,"run":False,"seed":83}], [sfx('crowd_panic',0,dur='shot',gain=-9)])

# BEAT 9: the hero stays awake, finds teacher; she plans and points toward the tank.
add(24,'waterStreet',None,'NIGHT_EMBER',[actor('hero5',-3,-12,0,'worried',clips=[{"clip":"runLeaning","at":0}])],cam(-3,-12,8.2,5.7,4.3,1),[],None,[sfx('whoosh_quick',0)])
add(25,'chakkaratSchool','waterTower','NIGHT_EMBER',[actor('hero5',-4,1,0,'worried',clips=[{"clip":"runLeaning","at":0}]),actor('teacher',-1,-4,0,'worried')],cam(-1,-1,17,9.5,5,2),[],None,[sfx('transition',0)])
add(26,'chakkaratSchool','waterTower','DUSK_MAGENTA',[actor('teacher',-2,-1,0,'angryTalk',clips=[{"clip":"pointUp","at":8}]),actor('hero5',2,-2,0,'worried',faces=[{"f":36,"v":"bigHappy"}])],cam(0,-1,12,8.5,7,1),[],None,[sfx('click',10)])

# BEAT 10: climb the tower and turn its valve. Height offsets put the avatar on the platforms.
add(27,'chakkaratSchool','waterTower','NIGHT_EMBER',[actor('hero5',0.2,4.0,0,'worried',baseY=0.2,clips=[{"clip":"reachForward","at":14}])],cam(0,2,19,9,6,1),[],None,[sfx('whoosh_air',0)])
add(28,'chakkaratSchool','waterTower','NIGHT_EMBER',[actor('hero5',0.2,4.0,0,'worried',baseY=6.4,clips=[{"clip":"handUpQuick","at":8}])],cam(0,2,14,14,10,1),[],None,[sfx('wind_rush',0,dur='shot',gain=-8)])
add(29,'chakkaratSchool','waterTower','NIGHT_EMBER',[actor('hero5',3.2,3.1,180,'nervous',baseY=13.0,clips=[{"clip":"reachForward","at":4},{"clip":"handUpQuick","at":23}],faces=[{"f":26,"v":"bigHappy"}])],cam(4,3.2,9.5,18.0,16.8,1),[{"type":"waterBurst","from":[4,13.4,3.1],"dir":[0.2,0.95,0.05],"count":110,"speed":0.45,"spread":0.28,"size":0.09,"life":46}],None,[sfx('valve_clank',18),sfx('water_rush',22,dur='shot',gain=-5),sfx('water_burst',26)])

# BEAT 11: downpour restores the town; the ship nods off and leaves.
add(30,'waterStreet',None,'RAIN_OVERCAST',[],cam(0,-25,34,14,5,3),[{"type":"rain","count":1800,"box":[52,28,48],"centre":[0,14,-20],"length":8,"opacity":0.48}],[{"palette":"zombie","count":35,"area":[-8,-50,8,-10],"mood":"zombie","walk":0.22,"seed":91}], [sfx('rain_heavy',0,dur='shot',gain=-3),sfx('thunder',8)])
add(31,'waterStreet',None,'RAIN_OVERCAST',[],cam(0,-24,22,10,4,2),[{"type":"rain","count":2200,"box":[52,28,48],"centre":[0,14,-20],"length":8,"opacity":0.55}],[{"palette":"water","count":40,"area":[-8,-52,8,-8],"mood":"cheer","cheer":0.3,"walk":0.12,"seed":92}], [sfx('rain_heavy',0,dur='shot',gain=-4),sfx('splash',12),sfx('crowd_cheer',16,dur='shot',gain=-7)])
add(32,'waterStreet',None,'RAIN_OVERCAST',[actor('hero5',-2,-12,0,'bigHappy'),actor('teacher',2,-13,0,'bigHappy')],cam(0,-13,14,7.4,4,1),[{"type":"rain","count":1300,"box":[45,24,42],"centre":[0,12,-15],"length":7,"opacity":0.38},{"type":"ufo","pos":[0,40,-48],"beam":False,"floatAmp":1.1}], [{"palette":"water","count":26,"area":[-8,-34,8,-9],"mood":"cheer","cheer":0.52,"seed":93}], [sfx('rain_light',0,dur='shot',gain=-7),sfx('crowd_cheer',0,dur='shot',gain=-7)])

# BEAT 12: warm payoff, the first yawn and friends ready with the basins.
add(33,'waterStreet',None,'PEACH_HIGHKEY',[actor('teacher',-2,-12,0,'bigHappy',clips=[{"clip":"handUpQuick","at":12}],talk=[33]),actor('hero5',2,-12,0,'happyArcs')],cam(0,-12,12,6.2,4.2,1),[basins([(-6,-11),(6,-11)])],None,[sfx('warm_sting',0)])
add(34,'waterStreet',None,'DUSK_MAGENTA',[actor('hero5',0,-12,0,'mouthSmall',faces=[{"f":24,"v":"hollowShock"}]),actor('pan',-4,-11,0,'bigHappy'),actor('khamin',-2,-15,0,'happyArcs'),actor('phuphumi',3,-11,0,'bigHappy'),actor('pim',5,-15,0,'laugh')],cam(0,-12,13,6.7,4.1,1),[basins([(-6,-10),(0,-8),(6,-10)])],None,[sfx('pop_c',18),sfx('splash',42)])
add(35,'waterStreet',None,'PEACH_HIGHKEY',[actor('hero5',0,-12,0,'bigHappy'),actor('pan',-5,-12,0,'laugh'),actor('khamin',-2,-16,0,'happyArcs'),actor('phuphumi',3,-12,0,'bigHappy'),actor('pim',6,-16,0,'laugh')],cam(0,-13,19,9.5,4,1),[basins([(-7,-9),(0,-7),(7,-9)])],None,[sfx('crowd_cheer',0,dur='shot',gain=-10),sfx('warm_sting',0)])

story={
  "audio":"audio/yawns_turn_you_into_zombies_mix.wav",
  "names":["Nuchjaree","Pan","Khamin","Phuphumi","Pim"],
  "sfx":[],"showCaptions":False,"endHoldFrames":32,"width":720,"height":960,
  "shots":shots
}
(P/'story.json').write_text(json.dumps(story,ensure_ascii=False,indent=2))
print('Wrote',len(shots),'shots,',len(words),'timing anchors')
print('Shot starts (s):', ', '.join(f'{w["t"]:.1f}' for w in words))
