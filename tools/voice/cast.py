# Who speaks how. v: the voice in words, semi: pitch shift afterwards, fx: ffmpeg filters, then the lines by occasion.
ROOM = 'aecho=0.8:0.5:22:0.12'
HOW = {
 'sel': 'Alert and lively, ready for action.',
 'move': 'Loud, eager and energetic, setting off at once.',
 'atk': 'Shouting a battle cry at full voice, fierce and thrilled to fight.',
 'learn': 'Excited and proud, delighted by new power.',
 'kill': 'Triumphant, exulting loudly over a beaten enemy.',
 'die': 'Mortally wounded, gasping the last words in pain, voice breaking.',
 'back': 'Risen again, fired up, loud and defiant.',
}
HEROES = {
 'varka': dict(v='A huge, battle-scarred orc warrior in a fantasy game. Very deep, rough, gravelly male voice with a chesty growl.', semi=-6,
  fx='acrusher=bits=9:mix=0.18:mode=log,equalizer=f=120:t=q:w=1:g=5,equalizer=f=2600:t=q:w=1.2:g=3,aecho=0.8:0.5:18:0.15',
  how={'sel': 'Low, menacing and amused, with a growl.', 'move': 'Loud, eager and impatient, grinning, itching for a fight.', 'atk': 'Roaring a battle cry at the top of his lungs, wild and thrilled to fight.'},
  sel=['What needs cutting?', 'Ready!', 'You have my cleaver!', "Who's first?"], move=['On my way!', 'Point me at them!', 'Walk faster, world!', 'I smell a fight!', 'Make room!'], atk=['The cleaver is hungry!', 'Down you go!', 'Come here, you!', 'Swing first, talk later!'], learn=['Good! Teach me more!'], kill=['One less!', 'Bigger than you have fallen!'], die=['Not... finished...'], back=['I am back! Angrier!']),
 'isolde': dict(v='A wood elf archer woman in a fantasy game. Clear, cool, agile female voice, sharp and proud, slight British accent.', semi=0, fx='highpass=f=130,' + ROOM,
  how={'atk': 'Calling out sharply in the heat of battle, fierce and precise.'},
  sel=['The string is drawn!', 'I see them already.', 'Speak softly.', 'What moves out there?'], move=['Light steps!', 'As the leaf falls!', 'No twig will snap!', 'I know a quicker path!', 'Between the trees!'], atk=['Four arrows! Count them!', 'Stand still, please!', 'One breath, one arrow!', 'Run. It helps my aim!'], learn=['The bow remembers!'], kill=['Found the gap!', 'You never looked up!'], die=['The wood... grows quiet...'], back=['A new string, a new day!']),
 'brannoc': dict(v='A stout old dwarf warrior in a fantasy game. Deep, booming, hearty male voice, warm and gruff, with a Northern British accent.', semi=-2, fx='equalizer=f=130:t=q:w=1:g=4,' + ROOM,
  how={'atk': 'Bellowing a battle cry at full voice, stubborn and joyful.'},
  sel=['Aye, I am listening!', 'Solid as ever!', 'Need a wall?', 'What are we building?'], move=['Slow and certain!', 'Mind your toes!', 'Boots on the road!', 'One foot, then the other!', 'The hill can wait for me!'], atk=['Not one step back!', 'Hammer and stone!', 'Stand there and be flattened!', 'You will feel this one!'], learn=['Ha! Old bones can still learn!'], kill=['Broke on me, they did!', 'Next!'], die=['Even walls... fall...'], back=['Mortar is dry! Let us go!']),
 'tamsin': dict(v='A young knight woman in a fantasy game, a shield bearer. Strong, bright, commanding female voice, brave and earnest, British accent.', semi=0, fx=ROOM,
  how={'atk': 'Shouting a rallying cry at full voice to the soldiers behind her, courageous and fierce.'},
  sel=['My oath stands!', 'Shield is up!', 'Give the word!', 'Ready when you are!'], move=['Holding formation!', 'Forward, then!', 'Shields up, moving out!', 'Keep in step!', 'I will go first!'], atk=['For everyone behind me!', 'Face me!', 'My shield says no!', 'Swords out, hearts high!'], learn=['Every drill counts!'], kill=['You fought well! Not well enough!', 'The line holds!'], die=['Hold... without me...'], back=['I made a promise!']),
 'oriel': dict(v='A winged angelic singer woman in a fantasy game. Radiant, pure, melodious female voice, warm but powerful.', semi=0.5, fx='chorus=0.7:0.8:28|44:0.22|0.18:0.25|0.35:1.6|1.3,aecho=0.8:0.7:90|180:0.2|0.12',
  how={'atk': 'Calling out with blazing holy power, ringing and exalted.'},
  sel=['Morning finds you!', 'I am listening.', 'Sing, and I will answer!', 'What song today?'], move=['Where the light leads!', 'Gently, now!', 'On open wings!', 'The wind is kind!', 'I hear them calling!'], atk=['Let there be no shadow here!', 'Dawn does not ask!', 'Burn away the night!', 'Hear me, and tremble!'], learn=['A new verse!'], kill=['Rest, and be forgiven!', 'The song goes on!'], die=['The light... dims...'], back=['Every night ends!']),
 'pell': dict(v='An old faun druid man in a fantasy game. Creaky, kindly, slightly scatterbrained elderly male voice, earthy and expressive.', semi=-1, fx='equalizer=f=200:t=q:w=1:g=3,' + ROOM,
  how={'atk': 'Suddenly furious, an old man shouting in anger for his forest.'},
  sel=['Hm? Oh! Yes, friend?', 'The moss says hello!', 'Roots are patient. So am I.', 'Is it raining? Lovely!'], move=['One hoof, then the other!', 'Mind the mushrooms!', 'Trotting along!', 'Oh, this path again!', 'Follow the beetles!'], atk=['The forest has had enough!', 'You trod on something precious!', 'Bramble and thorn!', 'Shoo! Shoo, I said!'], learn=['Ah! Something new is sprouting!'], kill=['You will make fine soil!', 'Hush now. Grow!'], die=['Back... to the earth...'], back=['Look at that! Spring again!']),
 'quill': dict(v='A small raven-like bird thief in a fantasy game. Quick, raspy, cheeky, high male voice, croaky and mischievous.', semi=1.5, fx='acrusher=bits=9:mix=0.12:mode=log,equalizer=f=3000:t=q:w=1:g=3,highpass=f=150',
  how={'atk': 'Shrieking gleefully in the middle of a fight, fast and wild.'},
  sel=['Shiny? Where?', 'You did not see me here!', 'What is it worth?', 'Psst! Over here!'], move=['Gone already!', 'Over the rooftops!', 'Quick as a wink!', 'Feather light!', 'Nobody saw me go!'], atk=['I will be taking that!', 'Quick, quick, done!', 'Mine now!', 'Look behind you!'], learn=['Ooh! A new trick!'], kill=['Finders keepers!', 'Check your pockets!'], die=['Caught? Me...?'], back=['You missed a feather!']),
 'nyx': dict(v='A demon sorceress woman in a fantasy game. Low, smoky, dark, seductive and dangerous female voice.', semi=-2, fx='chorus=0.7:0.8:35|52:0.3|0.24:0.3|0.4:2|1.6,aecho=0.8:0.6:70|130:0.22|0.12,equalizer=f=180:t=q:w=1:g=3',
  how={'sel': 'Purring, amused and dangerous.', 'atk': 'Snarling with cruel delight, loud and vicious.', 'kill': 'Laughing cruelly in triumph.'},
  sel=['You called?', 'I was already listening.', 'Yes?', 'Such a small wish.'], move=['Through the dark, then!', 'They will never see me!', 'As you please!', 'The night walks with me!', 'Slowly. Let them worry.'], atk=['Mine!', 'Sleep now!', 'Bow to the dark!', 'I will have your name!'], learn=['The hollow deepens!'], kill=['How quickly they fall!', 'Another empty shell!'], die=['Finally... quiet...'], back=['Shadows do not die!']),
 'brenna': dict(v='A fire spirit woman in a fantasy game, motherly and fiery. Rich, husky, warm female voice with a crackling edge, big and boisterous.', semi=-1, fx='acrusher=bits=10:mix=0.1:mode=log,equalizer=f=160:t=q:w=1:g=3,' + ROOM,
  how={'atk': 'Yelling with blazing fury and joy at full voice.'},
  sel=['Come, warm yourself!', 'The hearth is lit!', 'All my sparks are listening!', 'Who let the fire go out?'], move=['Keep the embers close!', 'Follow the glow!', 'Sparks fly first!', 'Warm feet, everyone!', 'Make way, hot coals!'], atk=['Burn bright, little ones!', 'Out of my kitchen!', 'Catch this one!', 'Now I am boiling!'], learn=['More wood for the fire!'], kill=['Ash and memory!', 'You got too close!'], die=['Keep it... burning...'], back=['One ember is enough!']),
 'odo': dict(v='A tiny gnome inventor in a fantasy game. High, nasal, frantic, excitable male voice, talking fast like a mad tinkerer.', semi=2, fx='equalizer=f=1800:t=q:w=1:g=2,highpass=f=140',
  how={'atk': 'Yelling over the noise of his own machines, wildly excited.'},
  sel=['Yes, yes, what is it?', 'Mind the springs!', 'I had it working a minute ago!', 'Pass me that wrench!'], move=['Right away!', 'Short legs, quick feet!', 'Oh, oh, coming!', 'Wheels would be faster!', 'Do not step on the screws!'], atk=['Stand clear! I built this one myself!', 'Testing, testing!', 'Pull the lever!', 'It is supposed to explode!'], learn=['Oh! That goes there!'], kill=['Ha! It works!', 'Back to the workshop with you!'], die=['That was not... in the plans...'], back=['Version two!']),
}
KINDS = ['sel', 'move', 'atk', 'learn', 'kill', 'die', 'back']
def lines(h):
    c = HEROES[h]
    return [(k, i, t, c['v'] + ' ' + c.get('how', {}).get(k, HOW[k])) for k in KINDS for i, t in enumerate(c[k])]
