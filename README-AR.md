# منصة اللعبة العربية — دليل V5 للنشر من الهاتف أو الكمبيوتر

هذه الحزمة مبنية على ملف HTML الوحيد الذي وفره صاحب المشروع. الملف الأصلي محفوظ في `public/game/index.html` دون إعادة بناء محرك اللعبة. أضيفت لوحة إدارة أولية وخادم Node/Express وقاعدة Supabase ومكتبة هتافات ودوريات تأسيسية.

## حدود النسخة بوضوح
- ملف اللعبة HTML مجمّع؛ لا توجد ملفات React الأصلية. لذلك لا يمكن ضمان دمج كل ميزة داخل محرك اللعب دون مصدره الأصلي.
- مكتبة الهتافات تتيح إضافة روابط تسجيلات حسب الدولة والمحافظة واللهجة. لا توجد تسجيلات بشرية جاهزة مرفقة.
- جداول الدوريات وإدارتها أساس أولي؛ احتساب نقاط تنافسي موثوق، مباريات مباشرة، ترتيب حي، ومكافحة غش كاملة لم تُنجز بعد.
- لا توجد غرف صوتية جماعية حقيقية حتى الآن.
- لم يتم النشر على حساب المستخدم أو اختبار حساب Supabase/Telegram الخاص به.

## A) تجهيز Supabase
1. افتح https://supabase.com/dashboard وأنشئ New Project.
2. افتح SQL Editor ثم New Query.
3. إذا كان مشروعاً جديداً، شغّل كامل `supabase/schema.sql` مرة واحدة.
4. إذا سبق تشغيل V3، شغّل فقط الجزء الإضافي من `-- Regional voice shouts` إلى نهاية الملف بعد التأكد من عدم وجود الجداول؛ لا تعِد تشغيل ملف ترقية عشوائياً.
5. من Project Settings / API انسخ Project URL ومفتاح Secret أو service_role الخاص بالخادم فقط.
6. افتح Storage وأنشئ Bucket باسم `game-voices`. اجعله Public فقط إذا كانت التسجيلات عامة، وارفع ملفات صوت تملك حق استخدامها. انسخ Public URL لكل تسجيل.
7. لا تضع مفتاح الخدمة في `public` أو ترسله في محادثة أو ترفعه إلى GitHub.

## B) إنشاء مستودع GitHub
1. افتح https://github.com/new وأنشئ مستودعاً باسم `global-game-platform`.
2. الأفضل أن يكون Private.
3. اتركه فارغاً دون README أو License أو .gitignore.
4. ارفع المشروع بإحدى الطريقتين التاليتين.

### الطريقة الأولى — Android بدون رفع المجلدات يدوياً (مناسبة للهاتف)
1. ثبّت ZArchiver وفك `game-platform-pro-v5.zip` داخل Download.
2. يجب أن يكون لديك مجلد `Download/game-platform-pro` وداخله مباشرة `package.json` و`public` و`server` و`supabase`.
3. ثبّت Termux من F-Droid: https://f-droid.org/packages/com.termux/
4. افتح Termux ونفّذ:

```bash
termux-setup-storage
pkg update -y && pkg upgrade -y
pkg install git -y
cd ~/storage/shared/Download/game-platform-pro
ls
```

5. تأكد أن `ls` يعرض `package.json` و`public` و`server` و`supabase`، ثم نفّذ:

```bash
git init
git add .
git status
git commit -m "Initial game platform upload"
git branch -M main
git remote add origin https://github.com/USER/global-game-platform.git
git push -u origin main
```

6. استبدل `USER` باسم حساب GitHub. عند طلب Username أدخل اسم الحساب. عند طلب Password استخدم Personal Access Token لا كلمة مرور GitHub.
7. لإنشاء الرمز: GitHub → Settings → Developer settings → Personal access tokens → Fine-grained tokens. اختر المستودع وحده وامنح Contents: Read and write. انسخه مرة واحدة ولا تشاركه.
8. إذا ظهر `remote origin already exists` استخدم:

```bash
git remote set-url origin https://github.com/USER/global-game-platform.git
git push -u origin main
```

9. لا ترفع `.env` أو مفاتيح سرية. `.gitignore` موجود لحمايتها.

### الطريقة الثانية — الكمبيوتر
1. فك الضغط.
2. ثبّت Git من https://git-scm.com/ أو GitHub Desktop من https://desktop.github.com/.
3. افتح GitHub Desktop واختر File → Add Local Repository → اختر مجلد `game-platform-pro`.
4. اضغط Create a repository إذا طلب ذلك، ثم Commit to main، ثم Publish repository.
5. اجعل المستودع Private إن رغبت. تحقق من عدم تضمين `.env` أو أسرار.

## C) إنشاء حساب Render ونشر الخادم
1. افتح https://render.com/ من Chrome أو Firefox.
2. إذا تعذر تسجيل الدخول عبر GitHub، جرّب نافذة خاصة، أو سجّل بالبريد وكلمة المرور، وعطّل مؤقتاً مانع الإعلانات/حجب المحتوى وVPN، واسمح بالكوكيز وJavaScript. لا تنشئ حسابات متعددة لمجرد فشل OAuth.
3. في Render اختر New → Web Service.
4. اختر مستودع `global-game-platform` بعد منح Render صلاحية الوصول إليه. إن لم يظهر، افتح إعداد Render GitHub App وتأكد من منح المستودع إذن الوصول: https://github.com/apps/render/installations/new
5. إعدادات الخدمة:
   - Runtime: Node
   - Branch: main
   - Build Command: `npm install`
   - Start Command: `npm start`
   - Instance: Free للتجربة فقط إذا كانت متاحة.
6. أضف Environment Variables:
   - `SUPABASE_URL` = رابط مشروع Supabase
   - `SUPABASE_SERVICE_ROLE_KEY` = مفتاح الخدمة السري
   - `TELEGRAM_BOT_TOKEN` = رمز بوت BotFather
   - `ADMIN_TELEGRAM_IDS` = رقم Telegram ID الرقمي للمشرف، ويمكن فصل عدة أرقام بفواصل
   - `APP_SIGNING_SECRET` = سلسلة عشوائية قوية وفريدة
7. لتوليد APP_SIGNING_SECRET على الكمبيوتر مع Node:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

8. اضغط Deploy Web Service. تابع Events/Logs حتى ترى نجاح النشر.
9. اختبر:
   - `https://SERVICE.onrender.com/healthz` يجب أن يعرض JSON فيه `ok: true`.
   - `https://SERVICE.onrender.com/` الصفحة الرئيسية.
   - `https://SERVICE.onrender.com/game/` اللعبة.
   - `https://SERVICE.onrender.com/admin/` الإدارة.

استبدل SERVICE باسم الخدمة الفعلي. الخادم يستمع إلى PORT الذي يحدده Render على `0.0.0.0`.

## D) إعداد Telegram للإدارة
1. افتح Telegram وابحث عن @BotFather.
2. أرسل `/newbot` واتبع التعليمات.
3. ضع Bot Token في `TELEGRAM_BOT_TOKEN` داخل Render فقط.
4. أضف Telegram numeric ID للمشرف في `ADMIN_TELEGRAM_IDS`.
5. اضبط زر Web App/Menu Button ليشير إلى رابط `/admin/` المنشور.
6. افتح الإدارة من داخل Telegram Web App. تسجيل الدخول الإداري لا يعمل بمجرد فتح الرابط في متصفح عادي؛ يحتاج initData صالحاً من Telegram.

## E) إضافة الهتافات
1. سجّل مقاطع قصيرة أصلية أو استخدم أصواتاً مرخصة بموافقة أصحابها.
2. اجعل كل مقطع قصيراً وواضحاً (يفضل 1–4 ثوانٍ)، مع مستوى صوت متقارب.
3. ارفع الملفات إلى Storage / `game-voices` في Supabase.
4. انسخ Public URL.
5. من لوحة الإدارة أضف اسم الهتاف والعبارة ورابط الصوت ورمز الدولة مثل YE واسم المحافظة واللهجة ونوع الحدث.
6. اختبر الصوت داخل اللعبة بعد أول تفاعل للمستخدم؛ المتصفحات تمنع التشغيل التلقائي قبل التفاعل.

## F) تشغيل محلي اختياري
يتطلب Node.js 20 أو أحدث. من مجلد المشروع:

```bash
npm install
cp .env.example .env
```

املأ `.env` بالقيم السرية محلياً، ثم:

```bash
npm run check
npm start
```

افتح `http://localhost:10000/game/`. لا ترفع `.env` إلى GitHub.

## G) حل المشاكل
- **Render OAuth لا يكمل:** استخدم نافذة خاصة، أوقف مانع المحتوى/VPN مؤقتاً، اسمح بالكوكيز وJavaScript، جرّب البريد وكلمة المرور أو متصفحاً آخر.
- **المستودع لا يظهر في Render:** ثبّت/حدّث Render GitHub App وامنحه صلاحية المستودع: https://github.com/apps/render/installations/new
- **GitHub لا يقبل كلمة المرور في Termux:** استخدم Personal Access Token ككلمة مرور Git HTTPS.
- **صفحة 500 أو تعطل الخادم:** افتح Render Logs؛ تأكد من كل متغيرات البيئة الأربعة المطلوبة وبيانات Supabase.
- **`/healthz` لا يعمل:** راجع Deploy Logs وتأكد من آخر commit على main.
- **الرابط لا يفتح من اليمن:** اختبر شبكة أخرى أو مزوداً آخر. لا يوجد ضمان أن Render متاح من كل الشبكات.
- **المشروع بطيء عند أول فتح:** خدمات Render المجانية تنام بعد الخمول وتستيقظ عند وصول طلب جديد؛ هذا يسبب تأخيراً. لا تعتبر الخطة المجانية مناسبة لضمان استجابة مستمرة أو جمهور كبير.

## H) ما الذي تم فحصه؟
تم فحص صياغة ملفات JavaScript بواسطة `node --check`، وإضافة مسار فحص صحة `/healthz`، وإضافة تعليمات رفع Git من Android. هذا لا يثبت نجاح النشر أو اتصال Supabase أو مصادقة Telegram على حسابك؛ هذه الاختبارات لا تتم إلا بعد إدخال إعداداتك ونشر الخدمة.


---

## ملحق الإصدار V6 — نشر Cloudflare بأمان

### المتغيرات المطلوبة في Worker

أضف من Cloudflare Dashboard → Workers & Pages → telegram-game-platform → Settings → Variables and Secrets:

- `SUPABASE_URL` — Text، رابط مشروع Supabase.
- `SUPABASE_SERVICE_ROLE_KEY` — Secret، المفتاح الخادمي السري للمشروع نفسه.
- `TELEGRAM_BOT_TOKEN` — Secret، رمز BotFather.
- `ADMIN_TELEGRAM_IDS` — Text، معرّفات Telegram الرقمية للمشرفين مفصولة بفواصل.
- `APP_SIGNING_SECRET` — Secret، قيمة عشوائية طويلة وفريدة.

لا تضف المفاتيح إلى GitHub أو ملفات `public` أو `wrangler.toml`. لا تشاركها في المحادثات.

### النشر من GitHub

- Repository: `global-game-platform`
- Production branch: `main`
- Root directory: جذر المستودع
- Build command: `npm install`
- Deploy command: `npx wrangler deploy`

تأكد من أن Worker اسمه `telegram-game-platform` كما في `wrangler.toml`. بعد حفظ Secrets أعد النشر.

### فحوصات أولية

- افتح `/healthz` على نطاق Worker؛ يجب أن يعيد JSON يتضمن `ok: true`.
- افتح `/api/public/voice-lines`؛ يعيد قائمة الأصوات النشطة أو قائمة فارغة إذا لم توجد سجلات.
- واجهات الإدارة تبقى محمية بمصادقة Telegram للمشرف.

### حدود هذا الإصدار

هذا إصدار تثبيت ونشر محسّن للنسخة الحالية، وليس ادعاءً باكتمال كل خصائص اللعبة. مصادقة Telegram الحالية في Worker مخصصة للمشرفين؛ تسجيل دخول اللاعبين، واجهات المكافآت والمحافظ والدوريات والغرف، وWebhook للبوت تحتاج تنفيذًا واختبارًا مستقلًا قبل إطلاقها للجمهور. لا تفعّل تداولًا أو سحبًا نقديًا للنقاط قبل مراجعة قانونية وأمنية.

### النطاقات والوصول من اليمن

لا يوجد نطاق فرعي مجاني يمكن ضمان عدم حجبه من جميع مزودي الإنترنت. نطاق `workers.dev` و`pages.dev` تابعان لـCloudflare وقد يتأثران بالحجب نفسه. ربط نطاق مخصص يتطلب امتلاك نطاق، ولا يضمن تجاوز الحجب إذا بقيت حركة المرور تمر عبر Cloudflare. اختبر الوصول من شبكات اللاعبين قبل اعتماد الرابط.

## تحديث V7 — لوحة المالك والوسائط
- مسار الإدارة: `/admin/`، ولا يظهر رابطها في واجهة اللاعبين. الوصول يتطلب Telegram WebApp initData صالحًا ومعرفًا موجودًا في `ADMIN_TELEGRAM_IDS`.
- أضيف `/api/overview` لعرض ملخص اللاعبين والمراحل والأصول والمكافآت والهتافات والدوريات والغرف، مع قوائم اللاعبين والمحافظ وسجل العملات والغرف.
- أضيفت إدارة سجلات الغرف الصوتية (إنشاء/حذف). هذا لا يشغّل بث WebRTC/LiveKit بذاته؛ البث الحي يحتاج خادم LiveKit وإعداد مفاتيحه وتكامل عميل اللعبة.
- أضيف رفع وسائط إلى Supabase Storage عبر الخادم، بحد 20MB للملف. اضبط `SUPABASE_STORAGE_BUCKET=game-media` اختياريًا أو اترك القيمة الافتراضية.
- شغّل `supabase/optional-storage-bucket.sql` مرة واحدة فقط إذا لم يكن Bucket `game-media` موجودًا. لا ينشئ SQL سياسات رفع عامة.
- لا تُرسل `SUPABASE_SERVICE_ROLE_KEY` إلى المتصفح أو GitHub.
- هذه التغييرات تخص خادم Node/Render. يجب اختبارها على نسخة Render أولًا؛ Worker الحالي لم تتم مزامنته مع كل واجهات V7.


## تحديث V8 — إصلاح مكتبة الوسائط وربطها بقاعدة البيانات

- لوحة الإدارة أصبحت تتيح اختيار رفع أصل عام أو هتاف صوتي محلي.
- عند رفع أصل: يرفع الخادم الملف إلى `game-media` ثم يسجل/يحدّث صف `game_assets` تلقائيًا.
- عند رفع هتاف: يرفع الخادم الصوت ثم ينشئ صفًا في `game_voice_lines` ببيانات البلد والمحافظة واللهجة ونوع الحدث.
- فشل تسجيل البيانات بعد رفع الملف يؤدي إلى محاولة حذف الملف المرفوع لمنع الملفات اليتيمة.
- تعرض قائمة الأصول معاينة الصور ومشغّل الصوت والفيديو. الهتافات تعرض مشغّل صوت.
- أضيف مسار قراءة عام محدود `GET /api/public/assets`، ومسار الهتافات العام الموجود مسبقًا.
- الحد الأقصى للملف 20MB. الرفع محمي بجلسة إدارة Telegram؛ مفتاح Supabase الخادمي لا يصل إلى المتصفح.
- لا يحتاج هذا التحديث إلى ترحيل SQL إذا كانت جداول V7 موجودة كما في `supabase/schema.sql`. لا تعِد تشغيل Schema على قاعدة البيانات الحالية لمجرد هذا التحديث.
- بما أن Bucket `game-media` موجود ومضبوط Public بالفعل، لا تشغّل `optional-storage-bucket.sql` مرة أخرى؛ لا حاجة له.

### حدود يجب معرفتها قبل الإطلاق

- ملف `public/game/index.html` المرفق هو واجهة لعبة مجمّعة من نسخة سابقة، ويحتوي على محاكاة محلية لبعض وظائف اللعب. إصلاح مكتبة الإدارة لا يحوّل تلقائيًا كل المحاكاة إلى لعبة متصلة بقاعدة البيانات.
- لم تُرفق ملفات أصول خارجية أصلية للصور والأصوات؛ توجد صور مضمنة داخل HTML، ولا توجد مكتبة صوت بشرية جاهزة في الأرشيف. يجب رفع التسجيلات والصور التي تملك حقوق استخدامها من لوحة الإدارة.
- واجهة الغرف الحالية تدير سجلات الغرف فقط. الاتصال الصوتي الحي بين لاعبين غير مفعّل؛ يتطلب LiveKit (أو مزودًا مماثلًا)، مفاتيح خادم، إصدار رموز دخول آمن، وربط عميل اللعبة واختبار جهازين. لا تعتبر الغرفة منشأة هنا بثًا صوتيًا عاملًا.
- فحوصات `npm run check` هي فحوصات صياغة JavaScript فقط. لم يتم الاتصال بقاعدة Supabase الخاصة بك أو رفع ملف فعلي أو إجراء اختبار نشر على Render من بيئة البناء هذه.

### النشر

1. ارفع ملفات هذه الحزمة إلى نفس مستودع GitHub الحالي على الفرع `main`، دون حذف إعداداتك أو إنشاء مشروع Supabase جديد.
2. تأكد في Render أن `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `TELEGRAM_BOT_TOKEN`, `ADMIN_TELEGRAM_IDS`, `APP_SIGNING_SECRET` موجودة كما هي. لا تغيّرها إذا كانت تعمل. أضف `SUPABASE_STORAGE_BUCKET=game-media` اختياريًا لتثبيت الاسم صراحة.
3. انشر Render ثم افتح `/healthz` و`/admin/` من Telegram.
4. جرّب رفع صورة صغيرة، ثم تحقق من ظهورها في الأصول مع معاينتها. جرّب ملف MP3 صغيرًا كأصل صوتي، ثم جرّب رفعه كهتاف مع بيانات المنطقة.
5. تحقق من وجود الملفات داخل Storage/`game-media` ومن ظهور الصفوف في `game_assets` و`game_voice_lines`. لا تضع مفاتيح سرية في المحادثة.
