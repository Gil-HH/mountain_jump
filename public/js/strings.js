// All user-visible text (Hebrew). Elements with data-str="key" get STR[key] as textContent,
// data-str-label="key" sets aria-label. Keep menus minimal: short labels, no explanations.
// Keep numbers and nicknames out of these strings: they are inserted into <bdi> elements.

export const STR = {
  title: 'המסע לפסגת הר שכניה',

  // start screen
  play: 'שחק',
  legendRock: 'קופצים',
  legendCracked: 'נשבר',
  legendHusky: 'לא לנחות',
  legendTiramisu: 'הזנקה',
  changeNickname: 'שינוי כינוי',
  noNicknameYet: 'כינוי',
  leaderboard: 'שיאים',

  // steering hint (shown briefly at the start of the first game)
  steerTouch: 'גררו ימינה ושמאלה',
  steerKeys: 'חיצים ימינה ושמאלה',

  // nickname
  nicknameTitle: 'הכינוי שלך',
  nicknamePlaceholder: 'עד 16 תווים',
  nicknameSave: 'שמירה',
  cancel: 'ביטול',
  errTooShort: 'לפחות 2 תווים',
  errTooLong: 'עד 16 תווים',
  errBadChars: 'רק אותיות, מספרים ורווח',

  // in game
  metersShort: 'מ\'',
  pause: 'הפסקה',
  mute: 'השתק צלילים',
  unmute: 'הפעל צלילים',
  summitTitle: 'הגעת לפסגת הר שכניה!',

  // pause
  pausedTitle: 'הפסקה',
  resume: 'המשך',
  toMenu: 'תפריט',

  // game over
  reasonFell: 'נפלת!',
  reasonHusky: 'הערתם את ההאסקי!',
  yourBest: 'שיא אישי:',
  newBest: 'שיא חדש!',
  playAgain: 'שוב',

  // leaderboard
  top10: 'טבלת שיאים',
  loading: 'טוען…',
  boardError: 'לא הצלחנו לטעון',
  boardOffline: 'אין חיבור',
  boardEmpty: 'עוד אין שיאים',
  retry: 'נסה שוב',
  you: 'את/ה',
  back: 'חזרה',

  // signs drawn on the mountain (pure Hebrew: rendered into canvas sprites)
  signMosque: 'כאוכאו',
  signDeli: 'טוטסי',

  rotateTitle: 'סובבו את הטלפון',

  canvasLabel: 'אזור המשחק',
};
