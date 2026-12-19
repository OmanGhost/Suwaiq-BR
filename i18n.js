export const ar = document.documentElement.lang === "ar";
const labels = {
  "Team is full.": "الفريق مكتمل.",
  "REJOIN LATER · 2 MIN": "العودة لاحقًا · دقيقتان",
  "SAVE & EXIT": "حفظ وخروج",
  "Save failed. Free device storage.": "تعذّر الحفظ. حرّر مساحة على الجهاز.",
  "REJOIN MATCH": "العودة للمباراة",
  REJOIN: "عودة",
  LATER: "لاحقًا",
  "LEAVE MATCH": "مغادرة المباراة",
  "RESUME SOLO": "متابعة اللعب",
  "The match continues while you are away. Rejoin within two minutes of losing connection if you are still alive.":
    "تستمر المباراة في غيابك. يمكنك العودة خلال دقيقتين من انقطاع الاتصال إذا بقيت على قيد الحياة.",
  "Your solo match is paused on this device.":
    "مباراتك الفردية متوقفة مؤقتًا على هذا الجهاز.",
  "Leave this match permanently?": "هل تريد مغادرة المباراة نهائيًا؟",
  "This match is no longer available.": "لم تعد هذه المباراة متاحة.",
  "Reconnect to the server and try again.": "أعد الاتصال بالخادم وحاول مجددًا.",
  "REJOINING…": "جارٍ العودة…",

  "1 km · 100 players": "1 كم · 100 لاعب",
  "100 PLAYERS": "100 لاعب",
  "2–8 friends plus bots · 100 total":
    "من 2 إلى 8 أصدقاء مع بوتات · 100 لاعب إجمالًا",
  WAVE: "الموجة",
  ERANGLE: "إيرانغل",
  "SELECT MAP": "اختر الخريطة",
  "200 m · Desert outposts": "200 م · مواقع صحراوية",
  "1 km · Nine villages": "1 كم · تسع قرى",
  "2–8 players · Free for all": "من 2 إلى 8 لاعبين · الكل ضد الكل",
  "Tap the Erangle minimap or press M to see the whole island.":
    "المس خريطة إيرانغل المصغرة أو اضغط M لعرض الجزيرة كاملة.",
  "GAME INVITE": "دعوة للعب",
  "INVITE FRIENDS": "دعوة الأصدقاء",
  INVITE: "دعوة",
  INVITED: "تمت الدعوة",
  "IN YOUR ROOM": "في غرفتك",
  "IN A ROOM": "في غرفة",
  "FRIEND REQUEST": "طلب صداقة",
  "Only friends can exchange invitations.": "الدعوات متاحة للأصدقاء فقط.",
  "Invitation expired.": "انتهت صلاحية الدعوة.",
  "Friend is unavailable.": "صديقك غير متاح حاليًا.",
  "Invite friends or share your room code.": "ادعُ أصدقاءك أو شارك رمز الغرفة.",
  "Remove this friend?": "هل تريد إزالة هذا الصديق؟",
  "Add friends by player name or ID, then invite them to a match.":
    "أضف أصدقاء بالاسم أو المعرّف ثم ادعهم إلى مباراة.",
  Connected: "متصل",
  "Offline. Play Solo or reconnect to use multiplayer.":
    "أنت غير متصل. العب فرديًا أو اتصل بالإنترنت للعب الجماعي.",
  "60 FPS": "60 إطارًا/ث",
  "90 FPS": "90 إطارًا/ث",
  "120 FPS": "120 إطارًا/ث",

  "Your character. Drag to rotate.": "شخصيتك. اسحب لتدويرها.",
  "↔ DRAG TO ROTATE": "↔ اسحب للتدوير",
  "PLAYER PROFILE": "الملف الشخصي",
  FRIENDS: "الأصدقاء",
  SETTINGS: "الإعدادات",
  "TOGGLE AUDIO": "تشغيل الصوت أو كتمه",
  SOUND: "الصوت",
  CONTROLS: "التحكم",
  FULLSCREEN: "ملء الشاشة",
  "BATTLE ROYALE": "باتل رويال",
  "RED CANYON": "الوادي الأحمر",
  SOLO: "فردي",
  "16 PLAYERS": "16 لاعبًا",
  SHOP: "المتجر",
  INVENTORY: "مقتنياتي",
  "Earn coins": "اكسب عملات",
  LOADOUT: "العتاد",
  CHANGE: "تعديل",
  "PLAY SOLO": "العب فرديًا",
  ONLINE: "عبر الإنترنت",
  "INSTALL GAME": "تثبيت اللعبة",
  "CHECK FOR UPDATE": "البحث عن تحديث",
  "CHECKING…": "جارٍ البحث…",
  "DOWNLOADING…": "جارٍ التنزيل…",
  "UPDATE NOW": "حدّث الآن",
  "UP TO DATE": "لديك أحدث إصدار",
  "CHECK FAILED": "تعذّر البحث",
  "ALIVE /": "أحياء /",
  KILLS: "إقصاءات",
  "KILLS /": "إقصاءات /",
  DAMAGE: "ضرر",
  Pause: "إيقاف مؤقت",
  "Backpack (B)": "الحقيبة (B)",
  "Cycle sight (Q)": "تغيير المنظار (Q)",
  "Hold G to preview, release to throw":
    "اضغط مطولًا على G للمعاينة وأفلت للرمي",
  "Nova grenade (G)": "قنبلة نوفا (G)",
  "Smoke (H)": "دخان (H)",
  "Left fire": "إطلاق من اليسار",
  Sprint: "ركض",
  Jump: "قفز",
  Crouch: "انحناء",
  Prone: "انبطاح",
  Fire: "إطلاق",
  Zoom: "تقريب",
  RELOAD: "تلقيم",
  EARN: "المكافآت",
  Close: "إغلاق",
  CHARACTERS: "الشخصيات",
  "GUN SKINS": "مظاهر الأسلحة",
  "COIN REWARDS": "مكافآت العملات",
  "Finish a match to earn 10 coins, plus 5 per elimination and 30 for a win.":
    "أكمل مباراة لتحصل على 10 عملات، و5 لكل إقصاء و30 للفوز.",
  "DAILY MATH CHALLENGE": "تحدي الحساب اليومي",
  "Earn 10 coins per correct answer. Three rewards per day.":
    "اربح 10 عملات لكل إجابة صحيحة، حتى 3 مرات يوميًا.",
  Answer: "الإجابة",
  CHECK: "تحقق",
  BACKPACK: "الحقيبة",
  "Close backpack": "إغلاق الحقيبة",
  EQUIPMENT: "المعدات",
  HEALTH: "الصحة",
  ARMOR: "الدرع",
  SIGHTS: "المناظير",
  SUPPLIES: "الإمدادات",
  MEDKIT: "حقيبة إسعاف",
  "Restores up to 45 HP": "تستعيد حتى 45 نقطة صحة",
  USE: "استخدم",
  "RETURN TO MATCH": "العودة للمباراة",
  "Close profile": "إغلاق الملف",
  "CHANGE PHOTO": "تغيير الصورة",
  "Copy player ID": "نسخ معرّف اللاعب",
  ID: "المعرّف",
  Copy: "نسخ",
  REMOVE: "إزالة",
  "DISPLAY NAME": "اسم اللاعب",
  "3 to 16 letters, numbers or underscores":
    "من 3 إلى 16 حرفًا إنجليزيًا أو رقمًا أو شرطة سفلية",
  "COUNTRY & FLAG": "الدولة والعلم",
  "Not selected": "غير محدد",
  "SAVE CHANGES": "حفظ التغييرات",
  "PLAY ONLINE": "لعب جماعي",
  PROFILE: "ملفي",
  "Red Canyon · 2–8 players · Free for all":
    "الوادي الأحمر · من 2 إلى 8 لاعبين · الكل ضد الكل",
  "CREATE ROOM": "إنشاء غرفة",
  "Room code": "رمز الغرفة",
  JOIN: "انضمام",
  "Share your code with friends on this server.":
    "شارك الرمز مع أصدقائك على هذا الخادم.",
  ROOM: "الغرفة",
  LEAVE: "مغادرة",
  "START MATCH": "بدء المباراة",
  "Player name or ID": "اسم اللاعب أو معرّفه",
  ADD: "إضافة",
  "INSTALL SUWAIQ BR": "تثبيت Suwaiq BR",
  OK: "حسنًا",
  Language: "اللغة",
  "Look sensitivity": "حساسية النظر",
  "Effects volume": "صوت المؤثرات",
  Graphics: "الرسومات",
  Smooth: "سلسة",
  Balanced: "متوازنة",
  High: "عالية",
  "Frame rate": "معدل الإطارات",
  Unlimited: "بلا حد",
  "Touch buttons": "حجم الأزرار",
  "Button opacity": "وضوح الأزرار",
  "Auto reload": "تلقيم تلقائي",
  "Auto sprint": "ركض تلقائي",
  "EDIT TOUCH LAYOUT": "تخصيص أزرار اللمس",
  DONE: "تم",
  "DRAG TOUCH BUTTONS": "اسحب الأزرار",
  RESET: "إعادة ضبط",
  SAVE: "حفظ",
  "RETURN TO LOBBY": "العودة للردهة",
  "GOT IT": "فهمت",
  "Fullscreen is unavailable in this browser.":
    "هذا المتصفح لا يدعم ملء الشاشة.",
  "MATCH CONTINUES": "المباراة مستمرة",
  PAUSED: "توقف مؤقت",
  RESUME: "متابعة",
  VICTORY: "فوز",
  ELIMINATED: "تم إقصاؤك",
  LOBBY: "الردهة",
  "PLAY AGAIN": "العب مجددًا",
  "ALREADY FULL": "المخزن ممتلئ",
  "NO RESERVE AMMO": "لا توجد ذخيرة احتياطية",
  "3D UNAVAILABLE": "العرض ثلاثي الأبعاد غير متاح",
  "Enable WebGL in your browser to play.": "فعّل WebGL في متصفحك للعب.",
  YOU: "أنت",
  ZONE: "المنطقة",
  "OUTSIDE ZONE": "خارج المنطقة الآمنة",
  "EMPTY - FIND AMMO": "نفدت الذخيرة، ابحث عن المزيد",
  "CLICK TO LOOK": "انقر لتحريك الكاميرا",
  "ARMOR   50 / 50": "الدرع 50 / 50",
  "+1 MEDKIT": "حقيبة إسعاف +1",
  "RECONNECTING…": "جارٍ إعادة الاتصال…",
  DISCONNECTED: "انقطع الاتصال",
  "The game server stopped responding.": "توقف خادم اللعبة عن الاستجابة.",
  "ELIMINATED BY THE ZONE": "أقصتك المنطقة",
  OFFLINE: "غير متصل",
  "RED DOT": "نقطة حمراء",
  HOLO: "هولو",
  "MATCH LIVE": "المباراة مستمرة",
  "SOLO PAUSED": "اللعب متوقف",
  "NOVA   /   RELEASE TO THROW   ·   8s": "نوفا  /  أفلت للرمي  ·  8 ث",
  MULTIPLAYER: "اللعب الجماعي",
  "Add friends by player name or ID. Join their waiting rooms here.":
    "أضف أصدقاء بالاسم أو المعرّف وانضم إلى غرفهم هنا.",
  SENT: "أُرسل",
  REQUEST: "طلب",
  ACCEPT: "قبول",
  CANCEL: "إلغاء",
  DECLINE: "رفض",
  HOST: "المضيف",
  READY: "جاهز",
  "Share the code to invite a friend.": "شارك الرمز لدعوة صديق.",
  "Everyone is ready.": "الجميع جاهز.",
  "Waiting for the host to start.": "بانتظار بدء المباراة من المضيف.",
  "Choose a JPG, PNG or WebP smaller than 10 MB.":
    "اختر صورة JPG أو PNG أو WebP أصغر من 10 ميغابايت.",
  "Connecting…": "جارٍ الاتصال…",
  "Offline preview. Reconnect to edit.": "معاينة دون اتصال. اتصل للتعديل.",
  "Preparing photo…": "جارٍ تجهيز الصورة…",
  "Player ID copied.": "تم نسخ المعرّف.",
  "ID selected. Use Copy to share it.": "تم تحديد المعرّف. انسخه للمشاركة.",
  "Saving…": "جارٍ الحفظ…",
  "Profile saved.": "تم حفظ الملف.",
  "Installation and offline play require HTTPS or a browser on localhost. This network address is using HTTP.":
    "يتطلب التثبيت واللعب دون اتصال استخدام HTTPS أو localhost. هذا العنوان يستخدم HTTP.",
  "Open your browser menu and choose Install app or Add to Home Screen. On iPhone or iPad, use Share, then Add to Home Screen. Solo mode works offline after the first download.":
    "من قائمة المتصفح اختر تثبيت التطبيق أو إضافة إلى الشاشة الرئيسية. على أجهزة آيفون وآيباد اختر مشاركة ثم إضافة إلى الشاشة الرئيسية. يعمل اللعب الفردي دون اتصال بعد التنزيل الأول.",
  "Solo ready offline": "اللعب الفردي جاهز دون اتصال",
  "Offline files unavailable. Reconnect and reload.":
    "تعذّر تحميل الملفات. اتصل بالإنترنت وأعد التحميل.",
  "Match reward already collected": "حصلت على مكافأة المباراة سابقًا",
  PRIMARY: "أساسي",
  SECONDARY: "ثانوي",
  EQUIPPED: "مجهّز",
  OWNED: "مملوك",
  EQUIP: "تجهيز",
  "One finish applies to all four guns.": "ينطبق المظهر على الأسلحة الأربعة.",
  "Cosmetic only. Match stats stay the same.":
    "يتغير المظهر فقط وتبقى خصائص اللعب كما هي.",
  "Equipped. Saved on this device.": "تم التجهيز والحفظ على هذا الجهاز.",
  "Daily rewards complete.": "اكتملت مكافآت اليوم.",
  "Try again. Multiply first.": "حاول مجددًا. ابدأ بالضرب.",
  "Failed to fetch": "تعذّر الاتصال بالخادم.",
  "Open the game through the PHP server.": "افتح اللعبة عبر خادم PHP.",
  "Game server unavailable. Check the database and retry.":
    "الخادم غير متاح. تحقق من قاعدة البيانات وحاول مجددًا.",
  "Invalid request": "طلب غير صالح",
  "Reopen Online to connect.": "أعد فتح اللعب عبر الإنترنت للاتصال.",
  "Use 3 to 16 letters, numbers or underscores.":
    "استخدم من 3 إلى 16 حرفًا إنجليزيًا أو رقمًا أو شرطة سفلية.",
  "Leave the room before changing your name.": "غادر الغرفة قبل تغيير الاسم.",
  "Choose a country from the list.": "اختر دولة من القائمة.",
  "Invalid photo.": "صورة غير صالحة.",
  "Photo could not be decoded.": "تعذّرت قراءة الصورة.",
  "That name is taken. Try another.": "الاسم مستخدم. جرّب اسمًا آخر.",
  "Enter a valid name or player ID.": "أدخل اسمًا أو معرّفًا صالحًا.",
  "Enter another player name or ID.": "أدخل اسم لاعب آخر أو معرّفه.",
  "Leave your current room first.": "غادر غرفتك أولًا.",
  "Enter a six-character code.": "أدخل رمزًا من 6 خانات.",
  PLAYERS: "اللاعبون",
  "PLAYER CARD": "بطاقة اللاعب",
  STATUS: "الحالة",
  PLAYING: "يلعب الآن",
  KNOCKED: "أُسقط",
  ELIMINATIONS: "الإقصاءات",
  PING: "زمن الاستجابة",
  TEAM: "الفريق",
  "ADD FRIEND": "إضافة صديق",
  "ACCEPT FRIEND": "قبول الصداقة",
  "REQUEST SENT": "أُرسل الطلب",
  "MUTE VOICE": "كتم الصوت",
  "UNMUTE VOICE": "إلغاء الكتم",
  "MIC ON": "المايك يعمل",
  "MIC OFF": "المايك مغلق",
  "SPEAKER ON": "السماعة تعمل",
  "SPEAKER OFF": "السماعة مغلقة",
  "MICROPHONE (T)": "الميكروفون (T)",
  "VOICE SPEAKER (Y)": "سماعة المحادثة (Y)",
  "Microphone blocked. Allow it for this site in your browser and phone settings, then reload.":
    "الميكروفون محظور. اسمح به لهذا الموقع من إعدادات المتصفح والهاتف ثم أعد التحميل.",
  "The microphone is busy. Close calls and other apps that use it, then try again.":
    "الميكروفون مشغول. أغلق المكالمات والتطبيقات التي تستخدمه ثم حاول مجددًا.",
  "Voice does not work in this browser. Open the game in Chrome or Safari.":
    "المحادثة الصوتية لا تعمل في هذا المتصفح. افتح اللعبة في Chrome أو Safari.",
  "{name} has the mic on. Turn on Speaker to listen.":
    "شغّل {name} المايك. شغّل السماعة للاستماع.",
  "Your mic is silent. Say something, or check that it is not muted.":
    "لا يصل صوت من المايك. تحدث أو تأكد أنه غير مكتوم.",
  "Voice is on. Nobody else can hear you yet.":
    "الصوت يعمل. لا يوجد من يسمعك بعد.",
  "The network is blocking voice with {name}. Try both on Wi-Fi.":
    "الشبكة تمنع الصوت مع {name}. جرّبا الاتصال عبر Wi-Fi.",
  "{name} must turn on Mic or Speaker to hear you.":
    "على {name} تشغيل المايك أو السماعة ليسمعك.",
  "Connecting voice…": "جارٍ توصيل الصوت…",
  "Voice connected. Turn on Mic to talk.": "الصوت متصل. شغّل المايك للتحدث.",
  "Voice connected.": "الصوت متصل.",
  "No microphone found.": "لم يتم العثور على ميكروفون.",
  "Details are only shown to friends and room members.":
    "التفاصيل متاحة للأصدقاء ولاعبي غرفتك فقط.",
  "PLAYERS (L)": "اللاعبون (L)",
  OUT: "خارج المباراة",
  "NO SIGNAL": "لا يوجد اتصال",
  "Room not found.": "الغرفة غير موجودة.",
  "This room has started or is full.": "الغرفة ممتلئة أو بدأت المباراة.",
  "The host needs at least two players.": "يلزم لاعبان على الأقل للبدء.",
};
export function t(key) {
  return ar && key ? (labels[key] ?? labels[key.toUpperCase()] ?? key) : key;
}
if (ar) {
  const walker = document.createTreeWalker(document, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    const key = node.data.trim().replace(/\s+/g, " ");
    if (key && t(key) !== key)
      node.data = node.data.replace(node.data.trim(), t(key));
  }
  for (const attr of ["aria-label", "title", "alt", "placeholder"]) {
    for (const el of document.querySelectorAll("[" + attr + "]"))
      el.setAttribute(attr, t(el.getAttribute(attr)));
  }
}
const picker = document.getElementById("language");
picker.value = ar ? "ar" : "en";
function changeLanguage(value) {
  localStorage.dustLanguage = value;
  location.reload();
}
picker.onchange = () => {
  sessionStorage.dustReturnSettings = "yes";
  changeLanguage(picker.value);
};
if (sessionStorage.dustReturnSettings) {
  sessionStorage.removeItem("dustReturnSettings");
  document.getElementById("preferences").showModal();
}
document.getElementById("switchLanguage").onclick = () =>
  changeLanguage(ar ? "en" : "ar");
