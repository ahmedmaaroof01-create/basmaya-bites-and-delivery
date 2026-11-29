# مطعمكم — Mat3amkom

تطبيق طلب وتوصيل الطعام لمدينة بسماية، بواجهة عربية RTL ومتجاوبة.

## البنية المعتمدة
- React 19 + TanStack Start + TypeScript + Tailwind CSS.
- GitHub: `ahmedmaaroof01-create/basmaya-bites-and-delivery`.
- Supabase: مشروع **ATHAR**، المرجع `lckumqvlxnvbatigoxww`.
- بيانات المطعم محفوظة في جداول `city_food_*` داخل ATHAR؛ لا تُستخدم جداول ATHAR الأخرى.
- Edge Function: `city-food-api`، النسخة المنشورة التي تم التحقق منها: **v15**.
- قائمة الطعام والتصنيفات والأسعار والتوصيل والطلبات والتتبع والإدارة مصدرها Supabase.
- المتصفح يحتفظ بالسلة ورمز التتبع فقط.

## إعداد التطوير
انسخ `.env.example` إلى `.env.local` واضبط:
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY` (المفضل)، أو `VITE_SUPABASE_ANON_KEY` للتوافق مع إعدادات legacy.

لا تضع `SUPABASE_SERVICE_ROLE_KEY` أو أي مفتاح إداري في المتصفح أو GitHub.

التشغيل:
```bash
bun install --frozen-lockfile
bun run dev
```

## فحوصات الجودة
```bash
bun run lint
bun run test
bun run build
```

GitHub Actions يشغّل الفحوصات الثلاثة ويتحقق من endpoint الصحة المنشور.

## صلاحيات الإدارة
- دخول الإدارة عبر Supabase email OTP.
- أول مدير لا يُنشأ إلا للبريد الموثق المحدد في إعداد Edge Function، وعند خلو `city_food_admins` فقط.
- كل مسارات `admin/*` محمية بالتحقق من access token وعضوية `city_food_admins` بعد انتهاء نافذة الوصول المؤقتة. توجد نافذة عامة مؤقتة تنتهي تلقائياً في 2026-11-30 23:59:59 UTC؛ أي شخص يعرف رابط الإدارة يستطيع خلالها التعديل والحذف.
- قاعدة البيانات لا تحتوي حالياً على مدير أو مستخدم Auth؛ يلزم إكمال OTP من صفحة `/admin` بحساب المالك قبل اختبار CRUD.

## الحالة التشغيلية
- آخر جرد موثق: 5 تصنيفات، 14 منتجاً، منطقة توصيل واحدة، وطلب واحد مغلق.
- لا تُحذف سجلات الطلبات أو بيانات المطعم خلال التنظيف.
- `trial_mode.enabled=true` و`synthetic_data_only=true`؛ التطبيق ما زال في وضع الاختبار، ولا يُعلن جاهزاً لاستقبال طلبات الإنتاج.
- رقم الدعم المسجل `07700000000` قيمة مؤقتة؛ يجب استبداله برقم المطعم الصحيح قبل الإطلاق.
- Vercel ما زال متصلاً بمستودع GitHub القديم. لا يوجد نشر إنتاجي من هذا المستودع حتى ربط Vercel بالمستودع الحالي والتحقق من بيئة المتغيرات.

## سجل التنفيذ
راجع [docs/EXECUTION-LOG.md](docs/EXECUTION-LOG.md) للمرحلة الحالية، قرارات التنظيف، المخاطر، والمتبقي.