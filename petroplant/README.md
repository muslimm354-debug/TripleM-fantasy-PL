# أطلس المعالجة | Process Atlas

منصة هندسية للصناعات النفطية والكيميائية: مصنع ثلاثي الأبعاد تتجوّل فيه، تفتح أي معدة وتفكّكها، تغيّر مواصفاتها فتُعاد حساباتها الهندسية وسعرها فورًا، ثم تطلب عرض سعر من حسابك. للمالك لوحة إدارة لمتابعة الطلبات والرد بالعروض والتحكّم في التسعير.

![المصنع](docs/plant.jpg)

## التشغيل بنقرة واحدة (بدون تثبيت أي شيء)

[![افتح في GitHub Codespaces](https://github.com/codespaces/badge.svg)](https://codespaces.new/muslimm354-debug/TripleM-fantasy-PL?ref=claude%2Fbrave-newton-rqvcbf&devcontainer_path=.devcontainer%2Fpetroplant%2Fdevcontainer.json)

1. اضغط الزر أعلاه وأنت مسجّل الدخول في GitHub، ثم اضغط **Create codespace**.
2. انتظر دقيقتين إلى ثلاث حتى يكتمل التجهيز، فتُفتح المنصة تلقائيًا في تبويب جديد. إن لم تُفتح، افتح لسان **PORTS** أسفل الشاشة واضغط أيقونة الكرة الأرضية بجانب المنفذ 3000.
3. اضغط «لوحة المالك» أو افتح `/admin`. في المرة الأولى تظهر صفحة لإنشاء حساب المالك ببريدك وكلمة مرور تختارها (10 أحرف على الأقل). هذا الحساب وحده يدخل لوحة المالك.

الرابط خاص بك: لا يفتحه غيرك إلا إن شاركت المنفذ. لإيقاف الاستهلاك أغلق التبويب، أو أوقف الـ Codespace من github.com/codespaces.

## التشغيل على جهازك

يتطلب Node.js 22.5 أو أحدث (قاعدة البيانات SQLite مدمجة في Node، فلا حاجة لتثبيت خادم قاعدة بيانات).

```bash
cd petroplant
npm install
ADMIN_EMAIL=you@company.com ADMIN_PASSWORD='كلمة-مرور-قوية' npm start
# افتح http://localhost:3000
```

- عند أول تشغيل يُنشأ حساب المالك من `ADMIN_EMAIL` و`ADMIN_PASSWORD`. إن لم تحدّدهما تُطبع كلمة مرور عشوائية في الطرفية مرة واحدة. أو شغّل بـ `OWNER_SETUP=1` لتنشئ حساب المالك من صفحة `/admin` (فقط في بيئة خاصة لا يصلها غيرك).
- البيانات تُحفظ في `petroplant/data/atlas.db` (أو المجلد المحدد في `DATA_DIR`). المجلد مستثنى من git.
- `PORT` لتغيير المنفذ، و`NODE_ENV=production` لتفعيل ملفات تعريف الارتباط الآمنة (HTTPS).

## الصفحات

| الصفحة | ما فيها |
|---|---|
| `/` الرحلة | قصة بالتمرير: برج التقطير C-101 يُغلق في ورشة التصنيع، ويُنقل على مقطورة ذاتية الحركة، ويُرفع برافعتين حتى يقف على قاعدته، ثم تمتد الأنابيب ويبدأ التشغيل مع الفجر. الأرقام (الصواني، السماكة، الوزن، أحمال الرافعتين) محسوبة من مواصفات البرج |
| `/plant` المصنع | تجوّل (مدار، مشي بمنظور الشخص الأول، جولة آلية)، اختر معدة، فكّكها، مقطع عرضي، عدّل المواصفات، ورقة بيانات حيّة، ملاحظات هندسية، سعر تقديري، طلب عرض سعر |
| `/account` حسابي | تسجيل الدخول وإنشاء حساب، الطلبات ومراحلها، قبول العرض أو رفضه، رسالة الفريق، البيانات وكلمة المرور |
| `/admin` لوحة المالك | مؤشرات وقيمة الطلبات المفتوحة ورسوم بيانية، إدارة الطلبات والرد بعرض نهائي ورسالة، العملاء، أسعار المواد وهامش الربح ومؤشر السوق مع معاينة فورية |

## المعدات والحسابات

كل معدة تُرسم بأبعادها الحقيقية من نفس المواصفات التي يُحسب منها السعر (`shared/calc.js`)، ويعيد الخادم الحساب عند الإرسال فلا يمكن التلاعب بالسعر من المتصفح.

| الرمز | المعدة | ما يُحسب | ما يحدث عند التفكيك |
|---|---|---|---|
| C-101 | برج التقطير | سماكة الجسم والرؤوس (ASME VIII UG-27/32)، تباعد الصواني، الوزن | ينشق الجسم نصفين فتظهر الصواني بعددها الحقيقي، ويرتفع الرأس |
| E-101 | مبادل حراري أنبوبي | عدد الأنابيب على خطوة مثلثية، مساحة انتقال الحرارة | تُسحب حزمة الأنابيب من الغلاف كما في جهاز سحب الحزم |
| R-101 | مفاعل خلط بقميص | القطر من الحجم، قدرة الخلّاط وسرعته (P = Np·ρ·N³·D⁵) | يخرج المحرّك والخلّاط من الأعلى وينفصل القميص والجسم |
| V-101 | فاصل ثلاثي الأطوار | زمن بقاء السائل، نسبة L/D | يرتفع النصف العلوي فيظهر الماء والزيت والسدّ ومزيل الضباب |
| P-101 | مضخة طاردة مركزية | القدرة الهيدروليكية، الكفاءة، المحرّك القياسي IEC، قطر الدفّاعة، السرعة النوعية | يُفكّ الغطاء ثم الدفّاعة ثم المحرّك |
| K-101 | ضاغط متعدد المراحل | نسبة الانضغاط، الرفع لكل مرحلة، حرارة الطرد، القدرة | يرتفع نصف الغلاف ثم الدوّار بدفّاعاته |
| TK-201 | خزان بسقف عائم | سماكة كل حلقة (API 650 بطريقة القدم الواحدة)، السعة بالمتر المكعب والبرميل | يرتفع السقف وتتباعد الحلقات |

الأسعار تقديرية للتصنيع تسليم المصنع، وتتحكّم فيها من لوحة المالك (سعر الكيلوغرام لكل مادة، الهامش، مؤشر السوق).

## البنية

```
petroplant/
  server.js          خادم Express: الحسابات، الجلسات، الطلبات، واجهة المالك
  shared/calc.js     النواة الهندسية والتسعير، مشتركة بين المتصفح والخادم
  public/
    index.html, js/home.js, js/story.js  صفحة الرحلة: تمرير ناعم (Lenis) يحرّك المشهد
    plant.html, js/app.js, js/scene.js   المصنع ثلاثي الأبعاد (three.js)
    js/equipment/*.js                    نموذج بارامتري لكل معدة
    account.html, admin.html             صفحتا العميل والمالك
    js/i18n.js                           العربية والإنجليزية
```

## الأمان

- كلمات المرور مشفّرة بـ scrypt مع ملح عشوائي، والجلسات رموز عشوائية يُخزَّن تجزيئها فقط، في ملفات تعريف ارتباط HttpOnly وSameSite.
- كل طلب يغيّر البيانات يجب أن يكون JSON، فلا يمكن لموقع آخر إرسال نموذج باسم المستخدم.
- سياسة أمان المحتوى (CSP) تمنع أي سكربت غير سكربتات الموقع.
- حدّ لمحاولات تسجيل الدخول، وصلاحيات المالك محميّة على الخادم.

---

## English summary

Process Atlas is a 3D engineering platform for oil and chemical plants. The home page is a scroll-driven story: column C-101 is closed up in the fabrication shed, hauled across site on an SPMT, tandem-lifted onto its foundation and hooked up as the plant starts at dawn. From `/plant`, visitors walk a plant, open any of seven units, take them apart, change the specification and watch thickness, weight, power and price recalculate (ASME VIII, API 650, pump and compressor equations), then request a quote from their account. The owner dashboard handles requests and offers, lists customers, and sets material rates, margin and a market index with a live preview.

Run it with `npm install && ADMIN_EMAIL=… ADMIN_PASSWORD=… npm start` (Node 22.5+, no external database).

| | |
|---|---|
| ![Compressor taken apart](docs/compressor-apart.jpg) | ![Separator taken apart](docs/separator-apart.jpg) |
| ![Owner dashboard](docs/owner-dashboard.jpg) | ![Customer account](docs/account.jpg) |
| ![The journey: tandem lift](docs/journey-lift.jpg) | |
