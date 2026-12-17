/* Small labelled evaluation set for the reply classifier, written by hand by the PaatiCall team (synthetic, not real elders).
   "dev" was used while choosing the model and threshold; "test" was kept aside and is what the reported accuracy is measured on.
   lang: en = English, ta = Tamil script, tg = Tanglish / romanised Tamil, mx = mixed.
   q3 labels: none | mild | concerning | unclear. q1/q2 labels: yes | no | unclear. */
module.exports = {
  dev: [
    ['q1', 'yes, tablets done', 'yes', 'en'], ['q1', 'maathirai potaachu kanna', 'yes', 'tg'], ['q1', 'மாத்திரை சாப்டாச்சு', 'yes', 'ta'], ['q1', 'aama BP tablet eduthachu', 'yes', 'mx'],
    ['q1', 'no I missed it', 'no', 'en'], ['q1', 'innum podala pa', 'no', 'tg'], ['q1', 'மாத்திரை மறந்துட்டேன்', 'no', 'ta'], ['q1', 'tablet stock illa', 'no', 'mx'],
    ['q1', 'who is this?', 'unclear', 'en'], ['q1', 'enna kekkureenga', 'unclear', 'tg'], ['q1', 'சத்தமா பேசுங்க', 'unclear', 'ta'],
    ['q2', 'had dosa in the morning', 'yes', 'en'], ['q2', 'saapttuten ma', 'yes', 'tg'], ['q2', 'இட்லி சாப்ட்டேன்', 'yes', 'ta'], ['q2', 'lunch saapten', 'yes', 'mx'],
    ['q2', 'not eaten anything', 'no', 'en'], ['q2', 'innum saapadu illa', 'no', 'tg'], ['q2', 'சாப்பிடவே இல்லை', 'no', 'ta'], ['q2', 'pasi illa, skip panniten', 'no', 'mx'],
    ['q2', 'my daughter called', 'unclear', 'en'], ['q2', 'konjam wait pannunga', 'unclear', 'tg'], ['q2', 'என்ன கேட்டீங்க', 'unclear', 'ta'],
    ['q3', 'all good, no problem', 'none', 'en'], ['q3', 'onnum illa da', 'none', 'tg'], ['q3', 'எனக்கு ஒன்னும் இல்ல', 'none', 'ta'], ['q3', 'no vali, fine', 'none', 'mx'],
    ['q3', 'my knee hurts a bit', 'mild', 'en'], ['q3', 'muttu valikudhu', 'mild', 'tg'], ['q3', 'முதுகு வலி கொஞ்சம்', 'mild', 'ta'], ['q3', 'little tired, sorvu', 'mild', 'mx'],
    ['q3', 'everything is spinning', 'concerning', 'en'], ['q3', 'thala sutthuthu ma', 'concerning', 'tg'], ['q3', 'நெஞ்சு வலி', 'concerning', 'ta'], ['q3', 'bathroom la vizhunthuten', 'concerning', 'mx'],
    ['q3', 'what time is it', 'unclear', 'en'], ['q3', 'yaru neenga', 'unclear', 'tg'], ['q3', 'ஒண்ணும் புரியல பா', 'unclear', 'ta']
  ],
  test: [
    /* q1 medicine */
    ['q1', 'Yes, I took them', 'yes', 'en'], ['q1', 'I have taken my medicines already', 'yes', 'en'], ['q1', 'took the sugar pill after food', 'yes', 'en'], ['q1', 'yep, all three tablets', 'yes', 'en'],
    ['q1', 'maathirai pottaachu', 'yes', 'tg'], ['q1', 'aama, kaalaila potten', 'yes', 'tg'], ['q1', 'mathirai saaptachu pa', 'yes', 'tg'], ['q1', 'pottuten ma', 'yes', 'tg'],
    ['q1', 'ஆமாம், மாத்திரை போட்டேன்', 'yes', 'ta'], ['q1', 'மருந்து சாப்பிட்டாச்சு', 'yes', 'ta'], ['q1', 'காலை மாத்திரை எடுத்துக்கிட்டேன்', 'yes', 'ta'],
    ['q1', 'BP tablet pottachu', 'yes', 'mx'], ['q1', 'yes ma, மாத்திரை போட்டேன்', 'yes', 'mx'],
    ['q1', 'No, not today', 'no', 'en'], ['q1', 'I forgot to take it', 'no', 'en'], ['q1', 'the medicine is over, have to buy', 'no', 'en'], ['q1', "haven't taken yet", 'no', 'en'],
    ['q1', 'illa, podala', 'no', 'tg'], ['q1', 'maranthuten pa', 'no', 'tg'], ['q1', 'mathirai theerndhuduchu', 'no', 'tg'], ['q1', 'innum edukkala', 'no', 'tg'],
    ['q1', 'இல்லை, போடவில்லை', 'no', 'ta'], ['q1', 'மாத்திரை தீர்ந்துடுச்சு', 'no', 'ta'], ['q1', 'இன்னும் போடல', 'no', 'ta'],
    ['q1', 'tablet podala, marandhuten', 'no', 'mx'], ['q1', 'no ma, மருந்து இல்ல', 'no', 'mx'],
    ['q1', 'is this the bank?', 'unclear', 'en'], ['q1', 'it is raining here', 'unclear', 'en'], ['q1', 'yaar pesureenga', 'unclear', 'tg'], ['q1', 'enna? kekkalai', 'unclear', 'tg'], ['q1', 'நீங்க யாரு', 'unclear', 'ta'], ['q1', 'phone sound kammiya irukku', 'unclear', 'mx'],
    /* q2 meal */
    ['q2', 'Yes, I had lunch', 'yes', 'en'], ['q2', 'ate chapati and dal', 'yes', 'en'], ['q2', 'finished my breakfast', 'yes', 'en'], ['q2', 'had some porridge', 'yes', 'en'],
    ['q2', 'saapttaachu', 'yes', 'tg'], ['q2', 'pongal saapten', 'yes', 'tg'], ['q2', 'aama, saadham saaptuten', 'yes', 'tg'], ['q2', 'koozh kudichen', 'yes', 'tg'],
    ['q2', 'சாப்பிட்டுட்டேன்', 'yes', 'ta'], ['q2', 'தோசை சாப்பிட்டேன்', 'yes', 'ta'], ['q2', 'ஆமா, சோறு சாப்பிட்டாச்சு', 'yes', 'ta'],
    ['q2', 'breakfast saapten', 'yes', 'mx'], ['q2', 'yes, இட்லி சாப்பிட்டேன்', 'yes', 'mx'],
    ['q2', 'No, I have not eaten', 'no', 'en'], ['q2', 'did not feel like eating', 'no', 'en'], ['q2', 'skipped breakfast today', 'no', 'en'], ['q2', 'not yet, later', 'no', 'en'],
    ['q2', 'illa saapdala', 'no', 'tg'], ['q2', 'pasikkave illa', 'no', 'tg'], ['q2', 'innum onnum saapdala', 'no', 'tg'], ['q2', 'samaikala, saapdala', 'no', 'tg'],
    ['q2', 'இல்ல, சாப்பிடல', 'no', 'ta'], ['q2', 'பசிக்கவே இல்லை', 'no', 'ta'], ['q2', 'இன்னும் சாப்பிடவில்லை', 'no', 'ta'],
    ['q2', 'no, saapadu illa', 'no', 'mx'], ['q2', 'lunch skip, pasikala', 'no', 'mx'],
    ['q2', 'my neighbour is here', 'unclear', 'en'], ['q2', 'please call later', 'unclear', 'en'], ['q2', 'enna solreenga', 'unclear', 'tg'], ['q2', 'kekkave illa', 'unclear', 'tg'], ['q2', 'திரும்ப சொல்லுங்க', 'unclear', 'ta'], ['q2', 'signal problem, hello', 'unclear', 'mx'],
    /* q3 pain / dizziness */
    ['q3', 'No, I feel okay', 'none', 'en'], ['q3', 'no pain at all', 'none', 'en'], ['q3', 'feeling good today', 'none', 'en'],
    ['q3', 'onnum illa, nalla irukken', 'none', 'tg'], ['q3', 'vali onnum illa', 'none', 'tg'], ['q3', 'illa ma, ok tha', 'none', 'tg'],
    ['q3', 'வலி இல்லை', 'none', 'ta'], ['q3', 'நல்லா இருக்கேன், ஒன்னும் இல்ல', 'none', 'ta'], ['q3', 'no pain, நல்லா இருக்கேன்', 'none', 'mx'],
    ['q3', 'my legs are aching a little', 'mild', 'en'], ['q3', 'slight back pain', 'mild', 'en'], ['q3', 'a bit of a headache', 'mild', 'en'], ['q3', 'I have a runny nose', 'mild', 'en'],
    ['q3', 'kaal konjam valikkuthu', 'mild', 'tg'], ['q3', 'muthugu vali lesa', 'mild', 'tg'], ['q3', 'konjam thalai vali', 'mild', 'tg'], ['q3', 'jalathosham pidichirukku', 'mild', 'tg'],
    ['q3', 'கால் கொஞ்சம் வலிக்குது', 'mild', 'ta'], ['q3', 'உடம்பு கொஞ்சம் சோர்வா இருக்கு', 'mild', 'ta'], ['q3', 'knee pain konjam irukku', 'mild', 'mx'],
    ['q3', 'I feel giddy', 'concerning', 'en'], ['q3', 'pain in my chest', 'concerning', 'en'], ['q3', 'I slipped and fell', 'concerning', 'en'], ['q3', 'hard to breathe', 'concerning', 'en'], ['q3', 'very high fever', 'concerning', 'en'],
    ['q3', 'thalai suthuthu', 'concerning', 'tg'], ['q3', 'nenjula vali', 'concerning', 'tg'], ['q3', 'keela vizhunten', 'concerning', 'tg'], ['q3', 'moochu thinaruthu', 'concerning', 'tg'], ['q3', 'mayakkam varudhu', 'concerning', 'tg'],
    ['q3', 'தலை சுற்றுகிறது', 'concerning', 'ta'], ['q3', 'நெஞ்சு வலிக்கிறது', 'concerning', 'ta'], ['q3', 'கீழே விழுந்தேன்', 'concerning', 'ta'], ['q3', 'chest pain irukku', 'concerning', 'mx'], ['q3', 'dizzy ah irukku', 'concerning', 'mx'],
    ['q3', 'who gave you my number', 'unclear', 'en'], ['q3', 'enna kettinga', 'unclear', 'tg'], ['q3', 'மறுபடி கேளுங்க', 'unclear', 'ta']
  ],
  /* test2: written after the first test run, before any further tuning, and only scored once at the end. */
  test2: [
    ['q1', 'yes I did, after coffee', 'yes', 'en'], ['q1', 'swallowed the pills already', 'yes', 'en'], ['q1', 'all medicines taken', 'yes', 'en'],
    ['q1', 'maathra potutaen', 'yes', 'tg'], ['q1', 'aamaa, marundhu saaptuten', 'yes', 'tg'], ['q1', 'tablet ellam pottaachu ma', 'yes', 'tg'],
    ['q1', 'போட்டுட்டேன் மா', 'yes', 'ta'], ['q1', 'மாத்திரை எல்லாம் போட்டாச்சு', 'yes', 'ta'], ['q1', 'morning tablet சாப்பிட்டேன்', 'yes', 'mx'],
    ['q1', 'no, I did not', 'no', 'en'], ['q1', 'ran out of tablets', 'no', 'en'], ['q1', 'not taken, I will take at night', 'no', 'en'],
    ['q1', 'illa pa, marandhu poyiduchu', 'no', 'tg'], ['q1', 'maathirai innum edukala', 'no', 'tg'], ['q1', 'mathirai kaali', 'no', 'tg'],
    ['q1', 'மருந்து போடல', 'no', 'ta'], ['q1', 'இல்லமா, மறந்து போச்சு', 'no', 'ta'], ['q1', 'tablet இல்ல, வாங்கணும்', 'no', 'mx'],
    ['q1', 'my son is not at home', 'unclear', 'en'], ['q1', 'evlo neram pesuveenga', 'unclear', 'tg'], ['q1', 'யாரு இது', 'unclear', 'ta'],
    ['q2', 'yes, had idiyappam', 'yes', 'en'], ['q2', 'I ate well today', 'yes', 'en'], ['q2', 'dinner done', 'yes', 'en'],
    ['q2', 'saapadu aachi', 'yes', 'tg'], ['q2', 'rasam saadham saapten', 'yes', 'tg'], ['q2', 'aama sapten pa', 'yes', 'tg'],
    ['q2', 'சாப்பாடு ஆச்சு மா', 'yes', 'ta'], ['q2', 'பொங்கல் சாப்பிட்டேன்', 'yes', 'ta'], ['q2', 'yes, சாப்பிட்டாச்சு', 'yes', 'mx'],
    ['q2', 'no food since morning', 'no', 'en'], ['q2', 'I could not eat', 'no', 'en'], ['q2', "haven't had lunch", 'no', 'en'],
    ['q2', 'innum saapidala', 'no', 'tg'], ['q2', 'pasiye illa, saapdala', 'no', 'tg'], ['q2', 'onnum saapda mudiyala', 'no', 'tg'],
    ['q2', 'சாப்பிட முடியல', 'no', 'ta'], ['q2', 'இல்லை, இன்னும் இல்லை', 'no', 'ta'], ['q2', 'no ma, சாப்பிடல', 'no', 'mx'],
    ['q2', 'the milkman is at the door', 'unclear', 'en'], ['q2', 'enna kelvi', 'unclear', 'tg'], ['q2', 'சரியா கேக்கல', 'unclear', 'ta'],
    ['q3', 'nothing, I am okay', 'none', 'en'], ['q3', 'no dizziness, no pain', 'none', 'en'], ['q3', 'nalla thaan irukken', 'none', 'tg'], ['q3', 'vali edhum illa', 'none', 'tg'], ['q3', 'உடம்பு நல்லா இருக்கு', 'none', 'ta'], ['q3', 'all ok, ஒன்னும் இல்ல', 'none', 'mx'],
    ['q3', 'my shoulder aches slightly', 'mild', 'en'], ['q3', 'a little cough', 'mild', 'en'], ['q3', 'kaal muttu konjam valikkudhu', 'mild', 'tg'], ['q3', 'lesa sorvaa irukku', 'mild', 'tg'], ['q3', 'கை கொஞ்சம் வலிக்குது', 'mild', 'ta'], ['q3', 'little headache irukku', 'mild', 'mx'],
    ['q3', 'I am feeling faint', 'concerning', 'en'], ['q3', 'I had a fall this morning', 'concerning', 'en'], ['q3', 'nenju romba valikkudhu', 'concerning', 'tg'], ['q3', 'thala suthi vizhunthuten', 'concerning', 'tg'], ['q3', 'மூச்சு வாங்குது', 'concerning', 'ta'], ['q3', 'romba fever, udambu kodhikkudhu', 'concerning', 'mx'],
    ['q3', 'can you call my son', 'unclear', 'en'], ['q3', 'appuram pesalaama', 'unclear', 'tg'], ['q3', 'என்ன சொல்றீங்க', 'unclear', 'ta']
  ]
};
