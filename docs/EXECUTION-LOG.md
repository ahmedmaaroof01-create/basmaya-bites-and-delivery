# سجل التنفيذ — مطعمكم

**المستودع:** `ahmedmaaroof01-create/basmaya-bites-and-delivery`  
**الفرع الأساسي:** `main`  
**فرع هذه المتابعة:** `maintenance/repository-cleanup-and-supabase-hardening-2026-11-29`  
**آخر HEAD لـ main وقت بدء المتابعة:** `74d489cad9318f8a3a8d5be3002b146f14bc0bf4`

## 1. مصدر الحقيقة والحالة

- GitHub هو مستودع التطبيق المعتمد، وليس `ahmedfouaadqi-glitch/city-food-basmaya`.
- PR #2 دمج التكامل الأساسي مع Supabase والهوية.
- PR #4 دمج الأصول والتنظيف الأمني وPWA.
- PR #5 دمج تصحيح استخدام Supabase Publishable Key.
- لا توجد PRs مفتوحة وقت بدء هذه المتابعة؛ PRs السابقة مغلقة، وبعضها مدمج وبعضها superseded.
- آخر تشغيل CI على `main`: [run #118](https://github.com/ahmedmaaroof01-create/basmaya-bites-and-delivery/actions/runs/46306839455) — **success** بتاريخ 2026-11-29، ويشمل lint وVitest وbuild وفحص صحة Supabase.

## 2. Supabase المستخدم

- المشروع: **ATHAR**، ref: `lckumqvlxnvbatigoxww`، الحالة `ACTIVE_HEALTHY`.
- بيانات المطعم موجودة ضمن مساحة `public.city_food_*` فقط.
- جرد قاعدة البيانات عند آخر تحقق: 5 تصنيفات، 14 منتجاً، منطقة توصيل واحدة، طلب واحد مغلق، 0 مديرين، و0 مستخدمين في Auth.
- الإعدادات: اسم المطعم «مطعمكم»، رسوم التوصيل 1,000 د.ع، التوصيل المجاني من 30,000 د.ع، والحد الأدنى 0.
- `trial_mode.enabled=true` و`synthetic_data_only=true`. لا تغيّر إلى وضع الإنتاج قبل اكتمال تهيئة المدير والاختبارات التشغيلية.
- رقم الدعم `07700000000` مؤقت/غير مؤكد؛ لا نستبدله برقم مخمّن.
- مشروع Supabase المنفصل `city-food` ما زال `INACTIVE` وتعذرت استعادته بسبب حد المشاريع المجانية. لا حاجة لإنشاء مشروع جديد ما دام ATHAR يعمل.
- لا تُحذف جداول ATHAR غير التابعة للمطعم، ولا سجلات الطلبات الحالية.

## 3. Edge Function

- `city-food-api` نشطة على ATHAR.
- النسخة المنشورة بعد هذه المتابعة: **v16**.
- تتحقق مسارات `admin/*` من access token عبر Supabase Auth ومن عضوية `city_food_admins`.
- Bootstrap المدير الأول محصور بالبريد الموثق المحدد في Secret/الإعداد الافتراضي، ومتاح فقط إذا كان جدول المديرين فارغاً.
- الطلبات العامة تتحقق من المنتجات والأسعار ورسوم التوصيل على الخادم، وتخزن الطلب والعناصر ورمز التتبع المجزأ وسجل الحالة.
- v16 يصلح حساب مؤشرات «طلبات اليوم/إيراد اليوم» ليستخدم توقيت بغداد `Asia/Baghdad` بدلاً من UTC.
- لم يتم إدخال Service Role Key في المتصفح أو المستودع.

## 4. تغييرات هذه المتابعة

- تصحيح تعليمات `AGENTS.md` التي كانت تصف المشروع خطأً كتطبيق demo/localStorage وتوصي بالانتقال إلى Lovable Cloud؛ أصبحت تصف Supabase ATHAR كمصدر البيانات الفعلي.
- تحديث `README.md` ليشرح مصدر البيانات، مفاتيح البيئة، صلاحيات الإدارة، حالة التجربة، ومتطلبات الإطلاق.
- دعم `VITE_SUPABASE_PUBLISHABLE_KEY` كخيار أول مع إبقاء `VITE_SUPABASE_ANON_KEY` للتوافق مع البيئات القديمة.
- تحديث `.env.example` إلى Publishable Key، دون أي أسرار حقيقية.
- تعديل إحصاءات لوحة الإدارة لاستخدام اليوم المحلي في بغداد، ثم نشر Edge Function v16.
- لا تغييرات على مخطط قاعدة البيانات أو سجلات العملاء والطلبات في هذه المتابعة.

## 5. تنظيف المخلفات — ما أبقيناه ولماذا

- أزيلت مسبقاً بيانات seed المحلية وأيقونة CF وملفات Lovable telemetry غير المستخدمة؛ لا يعاد إدخالها.
- أبقينا `.lovable/project.json` و`@lovable.dev/vite-tanstack-config` لأن المشروع ما زال يستخدم إعداد Lovable/Vite؛ حذفها قبل استبدال إعداد البناء سيكسر workflow.
- أبقينا `src/routes/README.md` لأنه يشرح قواعد file-based routing وملف route tree المولد.
- أبقينا `src/lib/store.ts` لأنه يدير السلة محلياً فقط، ولا يخزن الطلبات أو القائمة.
- أبقينا `src/lib/menu-data.ts` لتعريف الأنواع وبيانات العرض المساعدة؛ لا يحتوي seed menu ثابتاً كمصدر بيانات.
- أبقينا `supabase/migrations/20261129225000_city_food_public_views_security_invoker.sql` لأنه يسجل تغييراً مطبقاً فعلياً على ATHAR.
- الفروع القديمة المرتبطة بـ PRs مغلقة بقيت كمرجع تاريخي؛ لم تُحذف مراجع Git ولا نعيد كتابة التاريخ المنشور.

## 6. ما تبقى قبل التشغيل الكامل

1. تسجيل دخول المالك عبر OTP من `/admin`، ثم إنشاء أول صف في `city_food_admins` واختبار صلاحيات الإدارة.
2. إدخال رقم دعم المطعم الحقيقي وتأكيد بيانات التوصيل.
3. اختبار CRUD للمنتجات، وتحديث حالات الطلب، والتتبع من جهاز/متصفح مختلف.
4. التأكد من أن وضع التجربة لا يسمح بتلقي طلبات تشغيلية قبل اعتماد المالك.
5. تثبيت ربط Vercel بالمستودع الحالي. الربط الموجود ما زال للمستودع القديم، ومحاولة إنشاء ربط جديد فشلت لأن GitHub App غير مثبت للحساب الثاني.
6. اختبار PWA الفعلي على Android وiOS؛ ملفات الأيقونات وManifest موجودة، لكن الاختبار على الأجهزة لم يتم.
7. مراجعة بصرية نهائية بعد نشر Preview صحيح من هذا المستودع.

## 7. سجل التحقق

- Supabase project ATHAR: `ACTIVE_HEALTHY`.
- Edge Function: `city-food-api` v16 — deployment API returned ACTIVE.
- CI على main قبل هذه المتابعة: [46306839455](https://github.com/ahmedmaaroof01-create/basmaya-bites-and-delivery/actions/runs/46306839455) — success.
- لم يتم إجراء اختبار OTP فعلي أو إنشاء طلب حي أثناء هذه المتابعة.
- لم يتم النشر إلى Vercel ولم يتم تغيير `trial_mode`.
- لا تعتبر هذه الوثيقة إعلان إطلاق؛ إنها سجل التنفيذ والبوابات المتبقية.


## إغلاق مرحلة التنظيف — 2026-11-29

- PR #6 مدمج في `main`: https://github.com/ahmedmaaroof01-create/basmaya-bites-and-delivery/pull/6
- Merge commit: `d3b1771fffbc3201f423d48d471830ddf4b67865`.
- CI بعد الدمج: [run #120](https://github.com/ahmedmaaroof01-create/basmaya-bites-and-delivery/actions/runs/46307173926) — **success** (lint, unit tests, production build, Supabase health check).
- Edge Function `city-food-api` على ATHAR: **v16 ACTIVE**.
- فحص ما بعد الدمج أكد بقاء 5 تصنيفات، 14 منتجاً، منطقة توصيل واحدة، طلب واحد، و0 مديرين. لم تتغير سجلات قاعدة البيانات في مرحلة التنظيف.
- تكامل Vercel ما زال متصلاً فقط بمساحة GitHub `ahmedfouaadqi-glitch`؛ الحساب الثاني `ahmedmaaroof01-create` غير مثبت كتطبيق GitHub داخل Vercel. لذلك لم يتم إنشاء deployment أو تغيير بيئة الإنتاج.
- PRs السابقة (#1 إلى #5) مغلقة؛ الفروع القديمة بقيت محفوظة كمرجع، ولم يُعاد كتابة تاريخ Git أو حذف سجلات.
- المرحلة التالية تعتمد على OTP المالك وربط Vercel بالحساب الثاني، ثم اختبار دورة الطلب الحقيقية قبل تعطيل وضع التجربة.

## إصلاح خطأ Vercel وفتح الإدارة مؤقتاً — 2026-11-29

- سجل Vercel الفعلي كشف خطأ SSR: `ReferenceError: freeDeliveryThreshold is not defined` داخل `src/routes/index.tsx`. تم إصلاحه بقراءة قيمة الحد من Store عبر `useStore`.
- مشروع Vercel `basmaya-bites-and-delivery` مرتبط فعلياً بمستودع GitHub الصحيح `ahmedmaaroof01-create/basmaya-bites-and-delivery`، والـ deployment السابق كان READY لكن بلا متغيرات بيئة.
- أضيف `VITE_TEMP_ADMIN_OPEN` في واجهة الإدارة كإعداد نشر مؤقت، مع تحقق خادمي مستقل.
- نافذة الإدارة العامة في Edge Function محددة حتى `2026-11-30T23:59:59Z` وتنتهي تلقائياً؛ لا تتطلب OTP، لكنها تسمح لأي زائر بتنفيذ عمليات الإدارة حتى انتهاء النافذة.
- بعد الانتهاء، تعود حماية OTP + عضوية `city_food_admins` تلقائياً.
- لا يُحوّل وضع الطلبات من التجربة إلى الإنتاج، ولا تُحذف بيانات.


- `city-food-api` تم تحديثها إلى **v17 ACTIVE** لفتح لوحة الإدارة مؤقتاً دون OTP حتى 2026-11-30T23:59:59Z، مع انتهاء تلقائي في الخادم.
- Vercel envs أضيفت: `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_TEMP_ADMIN_OPEN=true` للـ production/preview/development.
- يجب تعطيل `VITE_TEMP_ADMIN_OPEN` بعد انتهاء الفترة، مع العلم أن الخادم سيرفض العمليات الإدارية تلقائياً بعد الموعد حتى لو بقيت قيمة الواجهة true.

## مرحلة تجربة الواجهة وPWA وموقع التوصيل — 2026-11-30

### تغييرات الفرع
- أضيفت حركة ظهور خفيفة للعنوان والبطاقات مستوحاة من React Bits (Blur Text / Scroll Reveal) مع احترام `prefers-reduced-motion`، دون إدخال مكتبة حركة إضافية أو التأثير على وظائف المتجر.
- أضيف اختيار موقع العميل اختيارياً عبر Geolocation في صفحة Checkout، مع معاينة OpenStreetMap وإرسال إحداثيات الموقع إلى Edge Function.
- Edge Function الحالية تحفظ رابط OpenStreetMap الناتج داخل `address_text` الموجود أصلاً؛ لم نضف أعمدة أو نغيّر مخطط قاعدة البيانات.
- لوحة الطلبات تعرض رابط فتح موقع العميل على الخريطة عند وجود إحداثيات.
- أضيف Service Worker محدود للأصول الثابتة وصفحة Offline عربية؛ لا يخزن بيانات الطلبات ولا استجابات Supabase ولا محتوى الإدارة.
- حدّث Manifest ووسوم iOS PWA وألوان المتصفح لتتوافق مع الخلفية السوداء واللون الأحمر، مع إبقاء الأصفر والأزرق كلوني تمييز.
- لم تُستبدل ملفات الأيقونات الحالية ولم يتم إيداع شعار أصلي جديد في هذه المرحلة.

### ملاحظات التحقق
- موقع العميل اختياري؛ رفض إذن الموقع لا يمنع إكمال العنوان اليدوي.
- الخريطة تتطلب اتصالاً خارجياً، وإرسال الطلب يبقى عبر Supabase فقط.
- صفحة Offline لا تدّعي إمكانية إرسال الطلب دون اتصال.
- لم يتم إجراء تعديل على بيانات ATHAR أو جداولها.
- لم يتم تغيير نافذة فتح الإدارة المؤقتة؛ ما زالت فعالة حتى الموعد المحدد مسبقاً في الخادم.
- الفرع الحالي: `design/brand-storefront-and-pwa-polish-2026-11-30`. لم يتم دمجه بعد، ونتائج CI لهذه المرحلة بانتظار تشغيل PR.
- مصدر الإلهام للحركة: https://reactbits.dev/text-animations/blur-text و https://reactbits.dev/animations/animated-content

## إكمال مرحلة الخرائط وPWA — 2026-11-30

- PR #9 مدمج في `main`: https://github.com/ahmedmaaroof01-create/basmaya-bites-and-delivery/pull/9
- Merge commit: `81b56889629de42fbd7fcd6ff65b0d2ea5a2696c`.
- CI بعد الدمج: [run #127](https://github.com/ahmedmaaroof01-create/basmaya-bites-and-delivery/actions/runs/46313248683) — **success** (lint, Vitest, production build, Supabase health check).
- Checkout يدعم اختيار موقع العميل اختيارياً عبر Geolocation ومعاينة OpenStreetMap؛ الإحداثيات تصل إلى Edge Function وتُحفظ كرابط خريطة ضمن `address_text`، دون تغيير مخطط قاعدة البيانات.
- لوحة الطلبات تعرض رابط موقع العميل عند وجود الإحداثيات.
- تم إضافة Service Worker وصفحة Offline عربية. التخزين المؤقت يقتصر على ملفات PWA الثابتة، ولا يخزن الطلبات أو بيانات Supabase أو صفحات الإدارة.
- تم تحديث Manifest ووسوم iOS وألوان المتصفح. الحركات الجديدة خفيفة وتراعي `prefers-reduced-motion`.
- أول CI على PR #9 كشف خطأ lint بسبب محارف أسطر جديدة escaped داخل `__root.tsx`؛ أُصلح قبل الدمج، وأصبح CI النهائي ناجحاً.
- نافذة الإدارة العامة لم تُمدد؛ ما زالت مفتوحة وفق انتهاء الخادم المحدد في `2026-11-30T23:59:59Z` (2026-12-01 02:59:59 بتوقيت بغداد).
- Vercel deployment API رفض نشر نسخة جديدة بسبب بلوغ حد الخطة المجانية `api-deployments-free-per-day`، مع مهلة إعادة محاولة 24 ساعة. لم يتم تجاوز الحد أو تغيير الخطة. الإنتاج ما زال على آخر نشر READY سابق، والتغييرات الجديدة مدمجة في GitHub فقط حتى يتاح نشر جديد.
- الاختبارات الفعلية على جهاز iOS/Android، وتجربة geolocation، وتجربة Offline بعد تثبيت PWA ما زالت بوابة يدوية لم تُنجز.

- مراجعة أخيرة لـ Service Worker: حذف الكاش عند التفعيل أصبح محصوراً بأسماء تبدأ بـ `mat3amkom-` حتى لا يحذف Cache API الخاص بتطبيق آخر على نفس النطاق.
- سجل الوثائق للمرحلة أضيف بعد الدمج؛ CI الخاص بتحديثات الوثائق قيد التحقق.
