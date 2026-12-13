// Arabic first, English second. Every page uses this one dictionary.
const DICT = {
  brand: ['أطلس المعالجة', 'Process Atlas'],
  'nav.plant': ['المصنع', 'Plant'],
  'nav.account': ['حسابي', 'My account'],
  'nav.admin': ['لوحة المالك', 'Owner dashboard'],
  'nav.signin': ['تسجيل الدخول', 'Sign in'],
  'nav.signout': ['تسجيل الخروج', 'Sign out'],
  'lang.switch': ['English', 'العربية'],

  'nav.story': ['الرحلة', 'The journey'],
  'story.skip': ['تخطَّ إلى المصنع', 'Skip to the plant'],
  'story.scroll': ['مرّر للأسفل', 'Scroll down'],
  'story.ch.night': ['الفجر', 'Before dawn'],
  'story.ch.build': ['التصنيع', 'Fabrication'],
  'story.ch.haul': ['النقل', 'Haulage'],
  'story.ch.lift': ['الرفع', 'The lift'],
  'story.ch.hook': ['التوصيل', 'Hook-up'],
  'story.ch.start': ['التشغيل', 'Start-up'],
  'story.hero.title': ['من صفائح الفولاذ إلى أول برميل', 'From steel plate to first barrel'],
  'story.hero.body': ['تابع برج التقطير C-101 من ورشة التصنيع إلى قاعدته في المصنع. كل رقم تراه محسوب من مواصفاته الفعلية.', 'Follow column C-101 from the fabrication shop to its foundation. Every number you see is calculated from its actual specification.'],
  'story.build.title': ['يُغلق الغلاف على {trays} صينية', 'The shell closes over {trays} trays'],
  'story.build.body': ['الصواني على تباعد {spacing} م، والغلاف بسماكة {t} مم حسب ASME VIII لضغط {p} بار. تدوّر بكرات اللحام الجسم ببطء حتى يكتمل الخط.', 'Trays sit {spacing} m apart inside a {t} mm shell, sized to ASME VIII for {p} bar. Turning rolls rotate the shell slowly until the seam is complete.'],
  'story.haul.title': ['{mass} طن على مقطورة ذاتية الحركة', '{mass} t on a self-propelled trailer'],
  'story.haul.body': ['يعبر البرج الموقع ممدّدًا. المقطورة تسير جانبيًا عند المنعطف دون أن تستدير.', 'The column crosses the site lying down. At the corner the trailer crabs sideways without turning.'],
  'story.units': ['سبع معدّات، كلها قابلة للتصميم', 'Seven units, every one configurable'],
  'story.lift.title': ['رفع مزدوج', 'A tandem lift'],
  'story.lift.body': ['الرافعة الرئيسية ترفع الرأس، ورافعة التذييل تمسك القاعدة، حتى يقف البرج عموديًا فوق مسامير التثبيت.', 'The main crane raises the head while the tailing crane holds the base, until the column stands upright over its anchor bolts.'],
  'story.hud.angle': ['زاوية البرج', 'Column angle'],
  'story.hud.main': ['حمل الرافعة الرئيسية', 'Main crane load'],
  'story.hud.tail': ['حمل رافعة التذييل', 'Tailing crane load'],
  'story.hook.title': ['الأنابيب تربط كل شيء', 'Pipework ties it together'],
  'story.hook.body': ['جسر الأنابيب يحمل الهيدروكربونات والبخار والماء والغاز إلى كل معدّة. كل لون يدل على خدمة.', 'The pipe rack carries hydrocarbons, steam, water and gas to every unit. Each colour marks a service.'],
  'story.start.title': ['الشعلة متّقدة. المصنع جاهز.', 'The flare is lit. The plant is ready.'],
  'story.start.body': ['ادخل المصنع، افتح أي معدّة، غيّر مواصفاتها، واطلب عرض سعر.', 'Go into the plant, open any unit, change its specification and request a quote.'],
  'story.enter': ['ادخل المصنع', 'Enter the plant'],
  'story.from': ['ابتداءً من', 'From'],
  'story.foot': ['منصة هندسية لتصميم معدّات المعالجة وتسعيرها.', 'An engineering platform for designing and pricing process equipment.'],

  'hero.title': ['تجوّل في المصنع، افتح أي معدة، وسعّرها على مواصفاتك.', 'Walk the plant, open any unit, and price it to your spec.'],
  'hero.body': ['سبع معدات بأبعادها الحقيقية. تُعاد حساب السماكة والوزن والقدرة وفق ASME وAPI لحظة تغيير أي رقم.', 'Seven units at real dimensions. Thickness, weight and power are recalculated to ASME and API rules the moment you change a number.'],
  'hero.tour': ['ابدأ الجولة', 'Start the tour'],
  'hero.explore': ['استكشف بنفسي', 'Explore on my own'],

  'index.title': ['قائمة المعدات', 'Equipment list'],
  'index.from': ['من', 'from'],
  'legend.title': ['ألوان الأنابيب حسب الخدمة', 'Pipe colour by service'],
  'svc.hydrocarbon': ['هيدروكربونات', 'Hydrocarbons'],
  'svc.water': ['مياه تبريد', 'Cooling water'],
  'svc.steam': ['بخار', 'Steam'],
  'svc.gas': ['غاز', 'Gas'],
  'svc.air': ['هواء أدوات', 'Instrument air'],
  'svc.fire': ['مياه إطفاء', 'Fire water'],

  'mode.orbit': ['مدار', 'Orbit'],
  'mode.walk': ['تجوّل', 'Walk'],
  'mode.tour': ['جولة', 'Tour'],
  'mode.stopTour': ['أوقف الجولة', 'Stop tour'],
  'walk.look': ['انقر على المشهد للتحكم بالنظر', 'Click the scene to look around'],
  'walk.move': ['للحركة', 'to move'],
  'walk.run': ['للإسراع', 'to run'],
  'walk.open': ['انقر على معدة لفتحها', 'Click a unit to open it'],
  'walk.exit': ['للخروج', 'to exit'],

  'insp.close': ['إغلاق', 'Close'],
  'insp.apart': ['التفكيك', 'Take apart'],
  'insp.play': ['فكّك', 'Take apart'],
  'insp.assemble': ['أعد التركيب', 'Reassemble'],
  'insp.cut': ['مقطع عرضي', 'Cutaway'],
  'insp.isolate': ['إخفاء ما حولها', 'Fade the rest'],
  'insp.spec': ['المواصفات', 'Specification'],
  'insp.reset': ['القيم الافتراضية', 'Reset to defaults'],
  'insp.sheet': ['ورقة البيانات', 'Datasheet'],
  'insp.checks': ['ملاحظات هندسية', 'Engineering checks'],
  'insp.noChecks': ['لا ملاحظات: التصميم ضمن الحدود المعتادة.', 'No flags: the design sits inside normal limits.'],
  'insp.estimate': ['السعر التقديري', 'Estimated price'],
  'insp.lead': ['مدة التصنيع', 'Lead time'],
  'insp.weeks': ['أسبوعًا', 'weeks'],
  'insp.note': ['تقدير مبدئي لسعر التصنيع تسليم المصنع. يصلك العرض النهائي من فريقنا خلال يومَي عمل.', 'Preliminary ex-works fabrication estimate. Our team sends the final offer within two working days.'],
  'insp.request': ['اطلب عرض سعر', 'Request a quote'],

  'q.title': ['طلب عرض سعر', 'Request a quote'],
  'q.summary': ['ملخّص المواصفات', 'Specification summary'],
  'q.qty': ['الكمية', 'Quantity'],
  'q.site': ['موقع المشروع', 'Project site'],
  'q.sitePh': ['مثال: الجبيل، السعودية', 'e.g. Jubail, Saudi Arabia'],
  'q.needed': ['مطلوب بحلول', 'Needed by'],
  'q.note': ['ملاحظات للفريق', 'Notes for our team'],
  'q.notePh': ['الخدمة، الحرارة، الشهادات المطلوبة…', 'Service, temperature, certificates required…'],
  'q.send': ['أرسل الطلب', 'Send request'],
  'q.cancel': ['إلغاء', 'Cancel'],
  'q.sent': ['أُرسل الطلب {ref}. تابِعه من صفحة حسابي.', 'Request {ref} sent. Track it in My account.'],
  'q.total': ['الإجمالي التقديري', 'Estimated total'],
  'q.needAccount': ['سجّل الدخول لإرسال الطلب. مواصفاتك محفوظة.', 'Sign in to send the request. Your specification is kept.'],

  'auth.signin': ['تسجيل الدخول', 'Sign in'],
  'auth.create': ['حساب جديد', 'New account'],
  'auth.email': ['البريد الإلكتروني', 'Email'],
  'auth.password': ['كلمة المرور', 'Password'],
  'auth.passwordHint': ['8 أحرف على الأقل', 'At least 8 characters'],
  'auth.name': ['الاسم الكامل', 'Full name'],
  'auth.company': ['الشركة', 'Company'],
  'auth.phone': ['الهاتف', 'Phone'],
  'auth.country': ['الدولة', 'Country'],
  'auth.signinBtn': ['سجّل الدخول', 'Sign in'],
  'auth.createBtn': ['أنشئ الحساب', 'Create account'],
  'auth.welcome': ['أهلًا {name}', 'Welcome, {name}'],

  'err.wrong_credentials': ['البريد أو كلمة المرور غير صحيحة.', 'Email or password is incorrect.'],
  'err.email_taken': ['هذا البريد مسجّل مسبقًا. سجّل الدخول بدلًا من ذلك.', 'That email already has an account. Sign in instead.'],
  'err.weak_password': ['كلمة المرور يجب أن تكون 8 أحرف على الأقل.', 'Password needs at least 8 characters.'],
  'err.invalid_email': ['اكتب بريدًا إلكترونيًا صحيحًا.', 'Enter a valid email address.'],
  'err.name_required': ['اكتب اسمك.', 'Enter your name.'],
  'err.too_many_attempts': ['محاولات كثيرة. انتظر 15 دقيقة ثم أعد المحاولة.', 'Too many attempts. Wait 15 minutes and try again.'],
  'err.sign_in_required': ['انتهت الجلسة. سجّل الدخول مجددًا.', 'Your session ended. Sign in again.'],
  'err.offer_required': ['اكتب قيمة العرض قبل تغيير الحالة إلى "عرض جاهز".', 'Enter the offer amount before setting the status to "Offer ready".'],
  'err.weak_owner_password': ['كلمة مرور المالك يجب أن تكون 10 أحرف على الأقل.', 'The owner password needs at least 10 characters.'],
  'err.owner_exists': ['حساب المالك موجود مسبقًا. سجّل الدخول به.', 'The owner account already exists. Sign in with it.'],
  'err.setup_wrong_password': ['هذا البريد مسجّل كحساب عميل وكلمة المرور لا تطابقه. اكتب كلمة مرور ذلك الحساب لتحويله إلى حساب المالك.', 'That email already has a customer account and the password does not match. Enter that account\'s password to make it the owner account.'],
  'nav.setupOwner': ['إعداد حساب المالك', 'Set up owner account'],
  'err.network': ['تعذّر الاتصال بالخادم. تحقّق من الشبكة وأعد المحاولة.', 'Could not reach the server. Check the connection and try again.'],
  'err.generic': ['لم يكتمل الطلب. أعد المحاولة.', 'The request did not go through. Try again.'],

  'st.new': ['مستلم', 'Received'],
  'st.review': ['قيد الدراسة', 'In review'],
  'st.offered': ['عرض جاهز', 'Offer ready'],
  'st.won': ['مقبول', 'Accepted'],
  'st.lost': ['مغلق', 'Closed'],

  'acc.title': ['حسابي', 'My account'],
  'acc.requests': ['طلباتي', 'My requests'],
  'acc.empty': ['لا طلبات بعد. افتح أي معدة في المصنع واطلب عرض سعر عليها.', 'No requests yet. Open any unit in the plant and request a quote on it.'],
  'acc.toPlant': ['اذهب إلى المصنع', 'Go to the plant'],
  'acc.estimate': ['التقدير', 'Estimate'],
  'acc.offer': ['العرض النهائي', 'Final offer'],
  'acc.accept': ['اقبل العرض', 'Accept offer'],
  'acc.decline': ['ارفض', 'Decline'],
  'acc.accepted': ['قبلت العرض. سيتواصل معك فريقنا لتوقيع العقد.', 'Offer accepted. Our team will contact you to sign the contract.'],
  'acc.declined': ['رفضت العرض وأُغلق الطلب.', 'Offer declined and the request closed.'],
  'acc.profile': ['بياناتي', 'My details'],
  'acc.save': ['احفظ البيانات', 'Save details'],
  'acc.saved': ['حُفظت البيانات.', 'Details saved.'],
  'acc.password': ['تغيير كلمة المرور', 'Change password'],
  'acc.current': ['كلمة المرور الحالية', 'Current password'],
  'acc.new': ['كلمة المرور الجديدة', 'New password'],
  'acc.changePw': ['غيّر كلمة المرور', 'Change password'],
  'acc.pwChanged': ['غُيّرت كلمة المرور.', 'Password changed.'],
  'acc.ownerNote': ['رسالة من الفريق', 'Message from our team'],
  'acc.qty': ['الكمية', 'Qty'],
  'acc.signInTitle': ['ادخل إلى حسابك', 'Sign in to your account'],
  'acc.signInBody': ['تابع طلبات عروض الأسعار، واقبل العروض، وعدّل بياناتك.', 'Track your quote requests, accept offers and keep your details up to date.']
};

const KEY = 'atlas.lang';
export let lang = localStorage.getItem(KEY) || 'ar';
const subs = [];

export function t(key, vars) {
  const e = DICT[key];
  let s = e ? e[lang === 'ar' ? 0 : 1] : key;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replace(`{${k}}`, v);
  return s;
}
// Bilingual objects from the catalogue: { ar, en }
export const L = (o) => (o ? o[lang] ?? o.en : '');

export function applyStatic(root = document) {
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  root.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
  root.querySelectorAll('[data-i18n-ph]').forEach((el) => { el.placeholder = t(el.dataset.i18nPh); });
  root.querySelectorAll('[data-i18n-label]').forEach((el) => { el.setAttribute('aria-label', t(el.dataset.i18nLabel)); });
}

export function setLang(l) {
  lang = l;
  localStorage.setItem(KEY, l);
  applyStatic();
  subs.forEach((f) => f(l));
}
export const onLang = (f) => subs.push(f);

const locale = () => (lang === 'ar' ? 'ar-u-nu-latn' : 'en-US');
export const num = (n, d = 0) => new Intl.NumberFormat(locale(), { maximumFractionDigits: d }).format(n);
// Wrapped in Unicode isolates so a Latin amount never reorders the Arabic around it.
export const money = (n, cur = 'USD') => `\u2068${new Intl.NumberFormat(locale(), { style: 'currency', currency: cur, maximumFractionDigits: 0 }).format(n)}\u2069`;
export const date = (s) => new Intl.DateTimeFormat(locale(), { dateStyle: 'medium' }).format(new Date(s.replace(' ', 'T') + (s.includes('Z') ? '' : 'Z')));
