// Uppercase letters mark the target spelling, including repeated occurrences.

const patterns = {
  1: 'PaPer Pencil oPen haPPy Pizza sPider airPort maP lamP aPPle Parrot Pig cuP sPoon soaP Piano',
  2: 'Book aBout Brother Brown Ball raBBit BaBy tuB gloBe craB Banana zeBra taBle Bed Boat Bus',
  3: 'Man tiMe coMe hoMe Moon Mouse haMMer creaM Milk leMon toMato caMel Monkey arM Mouth druM',
  4: 'Today Talk Try Two Tree TurTle sTar kiTe poTaTo caT Tiger Tooth boaT Train guiTar haT',
  5: 'hAppy mAp lAmp rAbbit blAck fAt bAg flAg sAndwich Apple cArrot Ant bAt hAnd hAt jAcket',
  6: 'rEd mEn sEnd hElp bEll hEn nEt tEn brEAd lEmon Elephant lEg bEd dEsk pEn drEss',
  7: 'lIttle wIndow sIster dInner fIsh shIp rIng sIx gIft hIll kIng zIp chIcken mIlk pIg brIdge',
  8: 'shOp stOp prOblem dOctor mOp sOck rOck pOt fOx lOck dOll bOttle wAtch pOpcorn frOg clOck',
  9: 'booK Can Call Cold sCHool Key Camera biKe chiCKen CaKe Cat Cow duCK monKey CloCK jaCKet',
  10: 'toDay winDow Doll Different Down Done laDDer panDa birD clouD breaD Dog Dolphin hanD Door Desk',
  11: 'peNcil mooN Net wiNdow Now Never suNNy Number NiNe Nest suN baNaNa lioN Nose Nurse traiN',
  12: 'baG Gift Good Game Going aGain Girl Green draGon maGnet eGG doG froG Goat tiGer Guitar',
  13: 'sUnny nUmber sUn fUn Under trUck Umbrella jUmp bUtter Onion dUck mOnkey cUp bUs drUm glOve',
  14: 'pizzA camerA pandA Again UmbrellA thE Above sofA bAlloon salAd gorillA bAnanA carrOt lemOn elEphAnt zebrA',
  15: 'gOOd lOOk fOOt cOOk wOOl hOOk cOOkie bUll hOOd pUsh pUll sUgar bUsh wOlf cUshion wOOd',
  16: 'trEE kEY grEEn EAt thEse citY bEE lEAf bEAch whEEl quEEn sEAl chEEse shEEp fEEt tEEth',
  17: 'Fish Fun leaF Food PHone Friend Fire Flower Fan coFFee dolPHin elePHant wolF rooF Fork scarF',
  18: 'neVer haVe loVe oVer Van Vase Violin Vest Volcano seVen riVer fiVe waVe caVe oVen gloVe',
  19: 'penCil mouSe Star Sock School Sun City niCe Sometimes caStle iCe Sandwich horSe Snake biCycle buS',
  20: 'Window Watch WHeel qUeen Work Want Weekend WHite Wind Wing sWing sWim sandWich Watermelon WHale Wolf',
  21: 'bAby lAtE rAIn plAY grEAt plAnE EIGHt pAInt gAtE cAkE grApEs snAkE whAlE fAcE tAble trAIn',
  22: 'spIder kItE bIkE nInE fIvE IcE mY nIGHt skY lIGHt smIlE flY pIE lIon tIger EYE',
  23: 'phOnE rOAd snOW gO rOpE yellOW rainbOW tOAst rOsE gOAt bOnE nOsE pillOW sOAp bOAt cOAt',
  24: 'mOOn schOOl ballOOn fOOd nEW stUdent jUnE canOE shOE pOOl frUIt bOOt jUIce gOOse tOOth spOOn',
  25: 'muSic eaSy craZy buSy Zoo Zipper Zero liZard puZZle glasseS keyS cheeSe roSe Zebra noSe sciSSorS',
  26: 'Happy Home Hammer Help Hen Hill How Heart Helicopter House Hippo Honey Horse Hair Hand Hat',
  27: 'Yellow mUsic Year Young Yesterday Yogurt Yarn Yacht Yak Yolk Yawn Yard cUbe Unicorn onIon Yoga',
  28: 'Lamp beLL LittLe Ladder baLLoon Leaf wheeL Listen famiLy faLL taiL appLe Lemon eLephant Lion piLLow',
  29: 'Rabbit Red Ring River Rain Road Robot Ready Rocket cRown bRead caRRot Rose fRog tRain dRum',
  30: 'tURtle bIRd gIRl wORk shIRt bURger pURple cIRcle dIRt pURse sURf pEARl wORm nURse chURch skIRt',
  // US HEART has AA R, not the AE of US FAST.
  31: 'cAstle glAsses hAt Afternoon dAnce bAth grAss plAnt mAsk bAsket pAth brAnch clAss lAUgh girAffe glAss',
  32: 'bAll tAlk yAWn smAll wAlk pAW strAW hAWk clAW drAW dAWn chAlk sAUce sAlt jAW wAll',
  33: 'baTH THank THree someTHing monTH THumb earTH THief THorn THunder THirteen THermometer THeater aTHlete mouTH tooTH',
  34: 'broTHer THat THey moTHer faTHer feaTHer weaTHer cloTHes breaTHe baTHe smooTH grandmoTHer grandfaTHer togeTHer leaTHer',
  35: 'fiSH SHip SHoe Sure speCIal soCIal informaTIon SHell bruSH diSH muSHroom buSH SHark SHeep cuSHion SHower',
  36: 'waTCH beaCH CHange CHild teaCHer CHerry CHips kitCHen benCH maTCH CHeese CHicken sandwiCH CHocolate peaCH CHurCH',
  37: 'treaSure unuSual deciSIon televiSIon massaGE beiGE camouflaGE collaGE miraGE meaSure exploSIon garaGE',
  38: 'Jump Just General proJect manaGer Jelly caGE baDGE enGine Jam Juice oranGE Giraffe briDGE Jacket Jeans',
  39: 'riNG kiNG wiNG swiNG youNG morniNG loNG soNG spriNG striNG toNGue peNguin fiNger baNk moNkey siNk',
  40: 'tOY cOIn nOIse vOIce bOY pOInt bOIl sOIl cowbOY jOYstick destrOY enjOY OYster OIl tOIlet',
  41: 'abOUt brOWn mOUse clOUd flOWer hOUse crOWn OUt tOWn OWl clOWn mOUntain cOUch fOUntain cOW tOWel',
  42: 'chERRy chAIR thERE whERE bEAR squARE pAIR scARE repAIR fAIRy wheelchAIR fAIR pEAR hAIR stAIRs AIRplane',
  43: 'yEAR hEAR nEAR hERE dEER bEARd tEARs gEAR chEER pIER EARring spEAR clEAR EAR mIRRor',
  44: 'siX foX boX eXplain aXe duCKS roCKS cloCKS waX miX oX eXercise taXi fiX booKS soCKS',
  // EXPERT has /ks/, not /gz/.
  45: 'eXam eGGS eXample eXecutive doGS baGS froGS piGS leGS flaGS peGS loGS buGS ruGS muGS',
  46: 'Brother Brown Bell Bottle Bike Balloon Bee Basket Brush Bear Best Bring Button Bread Belt Boots',
  47: 'haVe loVe oVer Van Vase Violin Vest Volcano caVe Vet Village Vegetables Vacuum VelVet aVocado shoVel'
};

const spellings = new Map();
for (const [number, words] of Object.entries(patterns)) {
  for (const pattern of words.split(' ')) {
    spellings.set('session-' + number + ':' + pattern.toUpperCase(), pattern);
  }
}

export function quickSoundPattern(sessionId, word) {
  return spellings.get(sessionId + ':' + word.toUpperCase());
}


// Keep the shared guided lessons intact. Apply the same substitutions to
// the four default cards and the expanded pool (which already includes EGGS).
export function practiceWords(id, words) {
  const change = id === 'session-31' ? ['HEART', 'HAT']
    : id === 'session-45' ? ['EXPERT', 'EGGS'] : null;
  if (!change || !words) return words;
  return [...new Set(words.map(word => word.toUpperCase() === change[0] ? change[1] : word))];
}
