// All user-visible text (Hebrew). Elements with data-str="key" get STR[key] as textContent.
// Keep numbers and nicknames out of these strings: they are inserted into <bdi> elements.

export const STR = {
  title: 'המסע לפסגת הר שכניה',
  subtitle: 'עזרו לתות האמיץ לטפס אל הפסגה!',

  play: 'התחל לשחק',
  changeNickname: 'שנה כינוי',
  leaderboard: 'טבלת השיאים',
  yourNickname: 'הכינוי שלך:',
  noNicknameYet: 'עוד לא נבחר כינוי',

  howToTitle: 'איך משחקים?',
  howTo1: 'התות קופץ לבד – אתם רק מכוונים אותו ימינה ושמאלה.',
  howTo2: 'בטלפון: גוררים את האצבע על המסך ימינה ושמאלה.',
  howTo3: 'במחשב: מקשי החיצים או המקשים A ו-D.',
  howTo4: 'יוצאים מצד אחד של המסך – נכנסים מהצד השני.',
  howTo5: 'הניקוד הוא הגובה הכי גבוה שהגעתם אליו.',

  legendRock: 'סלע – קופצים עליו',
  legendCracked: 'סלע סדוק – מחזיק קפיצה אחת',
  legendHusky: 'האסקי ישן – לא לנחות עליו!',
  legendTiramisu: 'טירמיסו – הזנקה ענקית למעלה',

  nicknameTitle: 'מה הכינוי שלך?',
  nicknameHint: 'הכינוי יופיע בטבלת השיאים. בלי שם מלא – רק כינוי.',
  nicknamePlaceholder: 'כינוי',
  nicknameSave: 'שמור והמשך',
  cancel: 'ביטול',
  errTooShort: 'הכינוי קצר מדי – צריך לפחות 2 תווים.',
  errTooLong: 'הכינוי ארוך מדי – עד 16 תווים.',
  errBadChars: 'אפשר להשתמש רק באותיות, בספרות, ברווחים ובסימנים _ . - \'',

  hudHeight: 'גובה',
  metersShort: 'מ\'',
  meters: 'מטר',
  pause: 'השהה',
  mute: 'השתק צלילים',
  unmute: 'הפעל צלילים',

  pausedTitle: 'המשחק מושהה',
  resume: 'המשך',
  toMenu: 'למסך הראשי',

  gameOver: 'המשחק נגמר',
  reasonFell: 'אוי! התות נפל מההר…',
  reasonHusky: 'העירות את ההאסקי!',
  reachedHeight: 'הגעת לגובה',
  yourBest: 'השיא שלך:',
  newBest: 'שיא אישי חדש!',
  playAgain: 'שחק שוב',

  top10: 'עשרת המטפסים הטובים',
  colRank: 'מקום',
  colName: 'כינוי',
  colScore: 'גובה (מ\')',
  loading: 'טוען…',
  boardError: 'לא הצלחנו לטעון את טבלת השיאים.',
  boardOffline: 'אין חיבור לטבלת השיאים כרגע. השיא שלך נשמר במכשיר.',
  boardEmpty: 'עוד אין שיאים – היו הראשונים!',
  retry: 'נסה שוב',
  you: 'את/ה',
  back: 'חזרה',

  // Signs drawn on the mountain (pure Hebrew: rendered into canvas sprites).
  signMosque: 'כאוכאו',
  signDeli: 'טוטסי',

  summitTitle: 'הגעת לפסגת הר שכניה!',
  summitSub: 'ממשיכים לטפס אל העננים…',

  rotateTitle: 'נא לסובב את המכשיר לאורך',
  rotateSub: 'המשחק מיועד למצב עומד.',

  canvasLabel: 'אזור המשחק',
};
