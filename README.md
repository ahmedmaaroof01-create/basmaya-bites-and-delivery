# مطعمكم — Mat3amkom

تطبيق طلب وتوصيل الطعام لمدينة بسماية، بواجهة عربية RTL وتجربة متجاوبة قابلة للتثبيت.

## المكونات
- React 19 + TanStack Start + TypeScript + Tailwind CSS.
- Supabase project: `ATHAR` (project ref: `lckumqvlxnvbatigoxww`) — يستخدم مساحة الجداول ذات البادئة `city_food_`.
- Edge Function: `city-food-api` (deployed v15) لإنشاء الطلبات والتتبع وإدارة بيانات المطعم.
- تخزين السلة محلياً فقط؛ الطلبات والقائمة والإعدادات مصدرها قاعدة البيانات.

## إعداد التطوير
أنشئ ملف `.env.local` اعتماداً على `.env.example`:
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY` (استخدم مفتاح anon legacy المخصص للمتصفح؛ لا تستخدم service role)

لا تضع Service Role Key أو أي مفتاح إداري في المتصفح أو المستودع.

التشغيل: `bun install --frozen-lockfile` ثم `bun run dev`.

## اختبارات الجودة
- `bun run lint`
- `bun run test`
- `bun run build`

## أمان الإدارة
- جميع مسارات `admin/*` محمية في Edge Function بالتحقق من Supabase Auth وعضوية `city_food_admins`.
- Bootstrap المدير الأول محصور بالبريد الموثق `ahmed.maaroof01@gmail.com`، ويُسمح به مرة واحدة فقط إذا لم يوجد مدير.
- صلاحية الخادم هي المرجع؛ إخفاء رابط الإدارة ليس حماية.

## ملاحظات تشغيل
- قاعدة البيانات الحالية تحتوي 5 تصنيفات و14 منتجاً ومنطقة توصيل واحدة وسجلاً واحداً لطلب مغلق. لم تُحذف هذه البيانات.
- إعداد `trial_mode` الحالي محفوظ كما هو، ولم يتم تحويل النظام إلى استقبال إنتاجي قبل تهيئة المدير ومراجعة إعدادات المطعم.
- رقم الدعم المسجل حالياً يبدو قيمة تجريبية؛ يجب تغييره قبل الإطلاق.