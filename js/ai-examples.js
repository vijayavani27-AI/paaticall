/* Labelled example replies ("prototypes") used by the in-browser AI classifier.
   Each reply is turned into a sentence embedding by a multilingual model; a new reply is labelled by the examples it is closest to.
   Written by the PaatiCall team for this prototype (English, Tamil script, Tanglish / romanised Tamil, mixed). Not real elders' data.
   The evaluation set in tests/eval-set.js is a separate list and none of its sentences appear here. */
(function (root) {
  var PC = root.PaatiCall = root.PaatiCall || {};
  var YES_GENERIC = ['yes', 'yes yes', 'aama', 'aamaa pa', 'ஆமா', 'ஆமாம்', 'haan', 'seri', 'ok done', 'aachu', 'ஆச்சு', 'mudinjidichu'];
  var NO_GENERIC = ['no', 'no no', 'illa', 'illai', 'இல்லை', 'இல்ல', 'not yet', 'innum illa', 'இன்னும் இல்ல', 'nope'];
  var UNCLEAR = ['hello?', 'hello hello', 'who is speaking', 'yaaru pesurathu', 'யாரு பேசுறது', 'enna sonninga', 'என்ன சொன்னீங்க', 'kekkala, sathama pesunga', 'கேக்கல', 'puriyala', 'புரியல',
    'the weather is very hot today', 'my grandson came yesterday', 'tv la serial paathutu irukken', 'konjam kazhichu pesunga', 'wait a minute', 'oru nimisham', 'what is this call', 'enakku theriyala', 'தெரியல', 'hmm', 'paal vaangitu varen'];

  PC.AI_EXAMPLES = {
    q1: {
      yes: YES_GENERIC.concat(['I took my tablets', 'yes I took the medicine after breakfast', 'already had my pills', 'took the BP tablet', 'done, medicine over',
        'maathirai pottachu', 'mathirai pottuten', 'kaalaiyila maathirai saapten', 'BP maathirai eduthuten', 'sugar tablet pottachu ma', 'tablet potten',
        'மாத்திரை போட்டுட்டேன்', 'காலையிலேயே மாத்திரை சாப்பிட்டேன்', 'மருந்து எடுத்துட்டேன்', 'மாத்திரை போட்டாச்சு', 'aama, tablet pottachu']),
      no: NO_GENERIC.concat(['I did not take my tablets', 'I forgot my medicine', 'not taken yet', 'the tablets are finished', 'I will take it later',
        'maathirai podala', 'innum mathirai podala', 'marandhutten', 'tablet theernthu pochu', 'appuram poduven', 'maathirai saapdala',
        'மாத்திரை போடல', 'மறந்துட்டேன்', 'மாத்திரை தீர்ந்து போச்சு', 'இன்னும் மருந்து எடுக்கல', 'illa ma, tablet podala']),
      unclear: UNCLEAR.concat(['which tablet?', 'entha maathirai?', 'எந்த மாத்திரை'])
    },
    q2: {
      yes: YES_GENERIC.concat(['yes I ate', 'I had rice and sambar', 'had my breakfast', 'ate two idlis', 'lunch done', 'finished eating',
        'saapten', 'saapttachu', 'idli saapten', 'dosai saapten pa', 'kanji kudichen', 'sappadu aachu', 'saadham saapten',
        'சாப்பிட்டேன்', 'சாப்பிட்டாச்சு', 'இட்லி சாப்பிட்டேன்', 'கஞ்சி குடிச்சேன்', 'சாப்பாடு ஆச்சு']),
      no: NO_GENERIC.concat(['I have not eaten', 'not hungry, did not eat', 'skipped lunch', 'nothing yet', 'I will eat later',
        'saapdala', 'innum saapdala', 'pasikala', 'appuram saapduven', 'onnum saapdala', 'sappadu illa',
        'சாப்பிடல', 'பசிக்கல', 'இன்னும் சாப்பிடல', 'ஒண்ணும் சாப்பிடல', 'சமைக்கல']),
      unclear: UNCLEAR.concat(['what did you ask', 'saapadu pathi enna?'])
    },
    /* q3: severity none / mild / concerning (+ symptom), or unclear */
    q3: {
      none: [['no', 'none'], ['illa', 'none'], ['இல்லை', 'none'], ['no pain, all fine', 'none'], ['I am fine', 'none'], ['I am doing well', 'none'], ['nothing like that', 'none'],
        ['vali illa', 'none'], ['onnum illa', 'none'], ['nalla irukken', 'none'], ['ellam ok', 'none'], ['udambu nalla irukku', 'none'],
        ['நல்லா இருக்கேன்', 'none'], ['வலி எதுவும் இல்லை', 'none'], ['ஒண்ணும் இல்ல', 'none'], ['தலை சுத்தல் இல்லை', 'none']],
      mild: [['kaal valikkudhu', 'pain'], ['konjam muttu vali', 'pain'], ['கால் வலிக்குது', 'pain'], ['முட்டி வலி கொஞ்சம்', 'pain'], ['a little knee pain', 'pain'],
        ['back pain, little bit', 'pain'], ['இடுப்பு வலி கொஞ்சம்', 'pain'], ['kai valikkudhu', 'pain'],
        ['slightly tired today', 'tiredness'], ['konjam sorva irukku', 'tiredness'], ['சோர்வா இருக்கு', 'tiredness'],
        ['sali pidichirukku', 'cold'], ['I have a cold and cough', 'cold'], ['இருமல் இருக்கு', 'cold'],
        ['lesa thalai vali', 'headache'], ['small headache', 'headache'], ['தலை வலிக்குது கொஞ்சம்', 'headache']],
      concerning: [['I feel dizzy', 'dizziness'], ['thala suthudhu', 'dizziness'], ['mayakkama irukku', 'dizziness'], ['தலை சுத்துது', 'dizziness'], ['மயக்கமா இருக்கு', 'dizziness'],
        ['chest pain', 'chest_pain'], ['nenju valikkudhu', 'chest_pain'], ['நெஞ்சு வலிக்குது', 'chest_pain'],
        ['I cannot breathe properly', 'breathless'], ['moochu vida mudiyala', 'breathless'], ['மூச்சு விட முடியல', 'breathless'],
        ['I fell down in the bathroom', 'fall'], ['keezha vizhundhutten', 'fall'], ['கீழே விழுந்துட்டேன்', 'fall'], ['I cannot get up', 'fall'],
        ['high fever since morning', 'fever'], ['romba kaichal', 'fever'], ['காய்ச்சல் அதிகமா இருக்கு', 'fever'],
        ['very bad pain', 'pain'], ['romba vali, thaanga mudiyala', 'pain'], ['ரொம்ப வலிக்குது', 'pain']],
      unclear: UNCLEAR.map(function (s) { return [s, 'none']; })
    }
  };
  /* which q3 symptoms are urgent enough to also raise the emergency flag */
  PC.AI_URGENT = ['chest_pain', 'breathless', 'fall'];
  if (typeof module !== 'undefined') module.exports = PC;
})(typeof globalThis !== 'undefined' ? globalThis : this);
