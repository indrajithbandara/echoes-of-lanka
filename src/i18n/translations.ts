import type { Language, SymbolId } from '../types/game';

export interface TranslationPack {
  title: string;
  subtitle: string;
  missionTag: string;
  missionTitle: string;
  historicalNote: string;
  langSwitch: string;
  selectCharacter: string;
  maleName: string;
  maleRole: string;
  femaleName: string;
  femaleRole: string;
  playNew: string;
  continueGame: string;
  restartGame: string;
  resumeGame: string;
  pauseTitle: string;
  qualityLabel: string;
  qualityAuto: string;
  qualityLow: string;
  qualityMedium: string;
  qualityHigh: string;
  soundOn: string;
  soundOff: string;
  audioHint: string;
  controlsHintMobile: string;
  controlsHintDesktop: string;
  jump: string;
  run: string;
  interact: string;
  close: string;
  confirm: string;
  symbolsLabel: string;
  symbolNames: Record<SymbolId, string>;
  symbolClues: Record<SymbolId, string>;
  objectives: {
    explore: string;
    exploreSub: string;
    collect: string;
    collectSub: string;
    inscription: string;
    inscriptionSub: string;
    puzzle: string;
    puzzleSub: string;
    unlock: string;
    unlockSub: string;
    complete: string;
    completeSub: string;
  };
  prompts: {
    collectSymbol: (name: string) => string;
    readInscription: string;
    solveSeal: string;
    gateLocked: string;
    enterSanctuary: string;
    monasteryOverlook: string;
  };
  toasts: {
    explored: string;
    collected: (name: string, count: number) => string;
    allSymbols: string;
    checkpointSaved: string;
    gateUnlocked: string;
    wrongOrder: string;
    gameRestarted: string;
  };
  inscriptionModal: {
    title: string;
    subtitle: string;
    body: string;
    clueHeading: string;
    clueText: string;
    actionSolve: string;
    actionNeedSymbols: (remaining: number) => string;
  };
  puzzleModal: {
    title: string;
    subtitle: string;
    instruction: string;
    slotTop: string;
    slotLeft: string;
    slotRight: string;
    reset: string;
    verify: string;
    solved: string;
    hint: string;
    disclaimer: string;
  };
  victoryModal: {
    badge: string;
    title: string;
    subtitle: string;
    body: string;
    keepExploring: string;
    playAgain: string;
    statsSymbols: string;
    statsArea: string;
    areaName: string;
  };
  webglError: {
    title: string;
    body: string;
    retry: string;
  };
  contextLost: string;
  loading: string;
  fpsLabel: string;
}

const si: TranslationPack = {
  title: 'ලක්දිව ප්‍රතිරාවය',
  subtitle: 'පුරාණ ශ්‍රී ලංකාවේ ප්‍රතිරාවයන් සොයා යන්න',
  missionTag: 'මෙහෙවර 01',
  missionTitle: 'සැඟවුණු ශිලා ලිපිය',
  historicalNote:
    'සටහන: මෙම පරිසරය රුවන්වැලිසෑය, පොකුණු සහ පුරාණ විහාර ගෘහනිර්මාණ ශිල්පය ඇසුරෙන් නිර්මාණය කළ කලාත්මක ප්‍රතිනිර්මාණයකි; එක් එක් ගල් ව්‍යුහය හෝ ප්‍රහේලිකාව ඓතිහාසිකව තහවුරු කළ ස්ථාන නොවේ.',
  langSwitch: 'EN',
  selectCharacter: 'ගවේෂකයා තෝරන්න',
  maleName: 'රන්දික',
  maleRole: 'පුරාවිද්‍යා ගවේෂක',
  femaleName: 'මධූෂා',
  femaleRole: 'ඉතිහාස ගවේෂිකා',
  playNew: 'ආරම්භ කරන්න',
  continueGame: 'දිගටම කරන්න',
  restartGame: 'නැවත අරඹන්න',
  resumeGame: 'ක්‍රීඩාවට ආපසු',
  pauseTitle: 'විරාමය',
  qualityLabel: 'ග්‍රැෆික් තත්ත්වය',
  qualityAuto: 'ස්වයංක්‍රීය',
  qualityLow: 'අඩු',
  qualityMedium: 'මධ්‍යම',
  qualityHigh: 'ඉහළ',
  soundOn: 'ශබ්දය සක්‍රීයයි',
  soundOff: 'ශබ්දය නිශ්ශබ්දයි',
  audioHint: 'පරිසර ශබ්ද ආරම්භයට ස්පර්ශ කරන්න',
  controlsHintMobile: 'වම්: චලනය • දකුණ: කැමරාව',
  controlsHintDesktop: 'WASD: චලනය • Shift: දුවන්න • Space: පනින්න • E: ක්‍රියා කරන්න',
  jump: 'පනින්න',
  run: 'දුවන්න',
  interact: 'ක්‍රියා',
  close: 'වසන්න',
  confirm: 'තහවුරු කරන්න',
  symbolsLabel: 'සංකේත',
  symbolNames: {
    sun: 'සූර්ය සංකේතය',
    lotus: 'නෙළුම් සංකේතය',
    wheel: 'චක්‍ර සංකේතය',
  },
  symbolClues: {
    sun: 'බටහිර විහාර මණ්ඩපය තුළ පවතී',
    lotus: 'නැගෙනහිර පොකුණ අසල පවතී',
    wheel: 'වයඹ දෙස බෝධි රුක අසල පවතී',
  },
  objectives: {
    explore: 'පුරාණ පරිසරය ගවේෂණය කරන්න',
    exploreSub: 'ගල් මාවත ඔස්සේ ඉදිරියට ගමන් කරන්න',
    collect: 'සැඟවුණු සංකේත තුන සොයන්න',
    collectSub: 'මණ්ඩපය, පොකුණ සහ බෝධි රුක අසල බලන්න',
    inscription: 'පුරාණ ශිලා ලිපිය වෙත යන්න',
    inscriptionSub: 'උතුරු ද්වාරය අසල ඇති සෙල් ලිපිය කියවන්න',
    puzzle: 'ශිලා මුද්‍රා ප්‍රහේලිකාව විසඳන්න',
    puzzleSub: 'සංකේත තුන නිවැරදි ස්ථානවල තබන්න',
    unlock: 'පූජනීය මළුවට පිවිසෙන්න',
    unlockSub: 'විවෘත වූ උතුරු ද්වාරය හරහා ඇතුළට යන්න',
    complete: 'මෙහෙවර 01 සම්පූර්ණයි',
    completeSub: 'පූජනීය මළුව නිදහසේ ගවේෂණය කරන්න',
  },
  prompts: {
    collectSymbol: (name) => `${name} ලබාගන්න`,
    readInscription: 'ශිලා ලිපිය කියවන්න',
    solveSeal: 'ශිලා මුද්‍රාව විවෘත කරන්න',
    gateLocked: 'ද්වාරය මුද්‍රා තබා ඇත — සෙල් ලිපිය පරීක්ෂා කරන්න',
    enterSanctuary: 'පූජනීය මළුවට පිවිසෙන්න',
    monasteryOverlook: 'විහාර පරිශ්‍රය',
  },
  toasts: {
    explored: 'පුරාණ විහාර මළුව හඳුනාගන්නා ලදී!',
    collected: (name, count) => `${name} හමුවිය (${count}/3)`,
    allSymbols: 'සංකේත තුනම හමුවිය! උතුරු ශිලා ලිපිය වෙත යන්න.',
    checkpointSaved: 'ප්‍රගතිය සුරකින ලදී',
    gateUnlocked: 'උතුරු ද්වාරය විවෘත විය!',
    wrongOrder: 'අනුපිළිවෙළ වැරදියි. සෙල් ලිපියේ ඉඟිය නැවත බලන්න.',
    gameRestarted: 'මෙහෙවර නැවත ආරම්භ කළා',
  },
  inscriptionModal: {
    title: 'පුරාණ ශිලා ලිපිය',
    subtitle: 'සැඟවුණු ද්වාරයේ මුද්‍රා සටහන (කලාත්මක ප්‍රතිනිර්මාණය)',
    body: 'පුරාණ ගල් පුවරුවේ කොටා ඇති කාලගුණයෙන් ගෙවුණු රූප රටා අතර ස්ථාන තුනක් පැහැදිලිව දක්වා ඇත.',
    clueHeading: 'ශිලා ලිපියේ ඉඟිය',
    clueText:
      '“අහසේ ඉහළින්ම ආලෝකය දෙන සූර්යයා තබන්න. පොළොව මත වමේ කාලය ගමන් කරන චක්‍රය තබන්න. දකුණින් ජලය මත පිපෙන නෙළුම තබන්න.”',
    actionSolve: 'මුද්‍රා ප්‍රහේලිකාව විවෘත කරන්න',
    actionNeedSymbols: (remaining) => `තවත් සංකේත ${remaining}ක් සොයන්න`,
  },
  puzzleModal: {
    title: 'ශිලා මුද්‍රා ප්‍රහේලිකාව',
    subtitle: 'සඳකඩපහණ ආභාසය ලත් චක්‍ර පෙළගැස්ම',
    instruction: 'එක් එක් කොටුව ස්පර්ශ කර නිවැරදි සංකේතය මාරු කරන්න.',
    slotTop: 'ඉහළ (ආකාශය)',
    slotLeft: 'වම (පොළොව)',
    slotRight: 'දකුණ (ජලය)',
    reset: 'නැවත සකසන්න',
    verify: 'මුද්‍රාව විවෘත කරන්න',
    solved: 'මුද්‍රාව විවෘත විය!',
    hint: 'ඉඟිය: ඉහළ = සූර්යයා • වම = චක්‍රය • දකුණ = නෙළුම',
    disclaimer: 'සටහන: ක්‍රීඩා නිර්මාණයේ පහසුව සඳහා නිර්මාණය කළ ප්‍රහේලිකාවකි.',
  },
  victoryModal: {
    badge: 'මෙහෙවර සම්පූර්ණයි',
    title: 'පූජනීය මළුව විවෘතයි',
    subtitle: 'සැඟවුණු ශිලා ලිපියේ රහස විසඳින ලදී',
    body: 'ඔබ සංකේත තුනම සොයාගෙන උතුරු ගල් ද්වාරය විවෘත කළෙහිය. දැන් රුවන්වැලිසෑය ඇසුරෙන් නිර්මාණය කළ මහා සෑ මළුව වටා නිදහසේ ගවේෂණය කළ හැකිය.',
    keepExploring: 'තවදුරටත් ගවේෂණය කරන්න',
    playAgain: 'නැවත ක්‍රීඩා කරන්න',
    statsSymbols: 'සොයාගත් සංකේත',
    statsArea: 'විවෘත වූ ප්‍රදේශය',
    areaName: 'ඇතුළු සෑ මළුව',
  },
  webglError: {
    title: '3D දර්ශනය ආරම්භ කළ නොහැක',
    body: 'ඔබගේ බ්‍රව්සරයේ හෝ උපාංගයේ WebGL සක්‍රීය නැත. කරුණාකර Chrome/Edge/Firefox නවතම අනුවාදයකින් උත්සාහ කරන්න.',
    retry: 'නැවත උත්සාහ කරන්න',
  },
  contextLost: 'ග්‍රැෆික් සම්බන්ධතාව තාවකාලිකව බිඳ වැටුණි — ප්‍රතිස්ථාපනය වෙමින් පවතී…',
  loading: 'පුරාණ අනුරාධපුරය ගොඩනැගෙමින් පවතී…',
  fpsLabel: 'FPS',
};

const en: TranslationPack = {
  title: 'Echoes of Lanka',
  subtitle: 'Discover the Echoes of Ancient Sri Lanka.',
  missionTag: 'Mission 01',
  missionTitle: 'The Lost Inscription',
  historicalNote:
    'Note: This world is an artistic re-creation inspired by Ruwanwelisaya, ancient pokuna ponds, and monastic architecture; individual stone placements and puzzles are fictional gameplay elements, not historically verified reconstructions.',
  langSwitch: 'සිං',
  selectCharacter: 'Choose Explorer',
  maleName: 'Randika',
  maleRole: 'Heritage Explorer',
  femaleName: 'Madhusha',
  femaleRole: 'History Explorer',
  playNew: 'Begin Journey',
  continueGame: 'Continue',
  restartGame: 'Restart Mission',
  resumeGame: 'Resume',
  pauseTitle: 'Paused',
  qualityLabel: 'Graphics Quality',
  qualityAuto: 'Auto',
  qualityLow: 'Low',
  qualityMedium: 'Medium',
  qualityHigh: 'High',
  soundOn: 'Sound On',
  soundOff: 'Sound Muted',
  audioHint: 'Tap to enable ambience & music',
  controlsHintMobile: 'Left: Move • Right: Camera',
  controlsHintDesktop: 'WASD: Move • Shift: Run • Space: Jump • E: Interact',
  jump: 'Jump',
  run: 'Run',
  interact: 'Act',
  close: 'Close',
  confirm: 'Confirm',
  symbolsLabel: 'Symbols',
  symbolNames: {
    sun: 'Sun Symbol',
    lotus: 'Lotus Symbol',
    wheel: 'Wheel Symbol',
  },
  symbolClues: {
    sun: 'Hidden inside the western pillared pavilion',
    lotus: 'Resting beside the eastern stone pokuna pond',
    wheel: 'Placed near the north-west sacred Bo-tree shrine',
  },
  objectives: {
    explore: 'Explore the ancient grounds',
    exploreSub: 'Follow the stone pathway toward the central courtyard',
    collect: 'Find three hidden historical symbols',
    collectSub: 'Search the pavilion, pokuna pond, and Bo-tree grove',
    inscription: 'Inspect the ancient stone inscription',
    inscriptionSub: 'Approach the stele before the sealed northern gate',
    puzzle: 'Solve the stone seal puzzle',
    puzzleSub: 'Align all three symbols according to the inscription',
    unlock: 'Enter the inner Sacred Terrace',
    unlockSub: 'Walk through the unsealed northern stone gateway',
    complete: 'Mission 01 Complete',
    completeSub: 'Explore the Sacred Stupa Terrace freely',
  },
  prompts: {
    collectSymbol: (name) => `Collect ${name}`,
    readInscription: 'Read Stone Inscription',
    solveSeal: 'Open Stone Seal',
    gateLocked: 'Gateway is sealed — inspect the inscription nearby',
    enterSanctuary: 'Enter Sacred Terrace',
    monasteryOverlook: 'Monastic Precinct',
  },
  toasts: {
    explored: 'Ancient precinct discovered!',
    collected: (name, count) => `${name} collected (${count}/3)`,
    allSymbols: 'All symbols found! Return to the northern inscription.',
    checkpointSaved: 'Progress saved',
    gateUnlocked: 'The northern gateway has opened!',
    wrongOrder: 'Alignment mismatch. Check the inscription clue again.',
    gameRestarted: 'Mission restarted',
  },
  inscriptionModal: {
    title: 'Ancient Stone Inscription',
    subtitle: 'Northern Gate Seal — Artistic Inspiration',
    body: 'Weathered carved emblems across the stone slab indicate three sacred positions that unseal the pathway to the stupa terrace.',
    clueHeading: 'Inscription Clue',
    clueText:
      '“Place the Sun that illuminates the sky above. Set the turning Wheel upon the earth to the left. Set the blooming Lotus upon the water to the right.”',
    actionSolve: 'Open Seal Puzzle',
    actionNeedSymbols: (remaining) => `Find ${remaining} more symbol${remaining > 1 ? 's' : ''}`,
  },
  puzzleModal: {
    title: 'Stone Seal Puzzle',
    subtitle: 'Moonstone-Inspired Concentric Alignment',
    instruction: 'Tap each carved socket to cycle through the discovered symbols.',
    slotTop: 'Top (Sky)',
    slotLeft: 'Left (Earth)',
    slotRight: 'Right (Water)',
    reset: 'Reset',
    verify: 'Unseal Gate',
    solved: 'Seal Unlocked!',
    hint: 'Clue: Top = Sun • Left = Wheel • Right = Lotus',
    disclaimer: 'Note: Designed as an interactive game puzzle inspired by Sri Lankan motifs.',
  },
  victoryModal: {
    badge: 'Mission Complete',
    title: 'The Sacred Terrace Opens',
    subtitle: 'Mystery of the Lost Inscription Solved',
    body: 'You gathered all three symbols and unsealed the northern stone gateway. Step freely across the inner terrace overlooking the Ruwanwelisaya-inspired stupa.',
    keepExploring: 'Keep Exploring',
    playAgain: 'Play Again',
    statsSymbols: 'Symbols Found',
    statsArea: 'Unlocked Area',
    areaName: 'Inner Stupa Terrace',
  },
  webglError: {
    title: 'Unable to start 3D view',
    body: 'WebGL is unavailable on this browser or device. Please try an updated version of Chrome, Edge, or Firefox.',
    retry: 'Retry',
  },
  contextLost: 'Graphics context interrupted — restoring view…',
  loading: 'Building ancient Anuradhapura…',
  fpsLabel: 'FPS',
};

export const translations: Record<Language, TranslationPack> = { si, en };
