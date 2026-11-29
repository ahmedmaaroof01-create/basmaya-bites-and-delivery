# Basmaya Bites And Delivery

تطبيق ويب تفاعلي متكامل لمطعم «ستي فود» لخدمة مدينة بسماية (City Food Basmaya) بناءً على مواصفات مستودع city-food-basmaya:

1. واجهة مستخدم عربية كاملة (RTL) وهوية مطعم ستي فود، متجاوبة ومناسبة للهواتف (PWA).
2. قائمة طعام (Storefront Catalog): عرض الوجبات والتصنيفات، تفاصيل الوجبة، خيارات الحجم والإضافات.
3. سلة تسوق وإتمام الطلب (Cart & Checkout): حساب التكلفة ورسوم التوصيل، ونموذج إدخال عنوان مخصص لمدينة بسماية (المجمع، رقم البلوك، رقم العمارة، رقم الشقة، رقم الهاتف).
4. تتبع الطلب (Order Tracking): شاشة تتبع مسار وتطور حالة الطلب (تم الاستلام، قيد التحضير، في الطريق، تم التوصيل).
5. لوحة الإدارة والطلبات (/admin و /admin/orders): عرض الطلبات الواردة وتحديث حالاتها وإدارة عناصر القائمة.
6. مهيأ كـ React + TypeScript + Tailwind مع بيانات أولية جاهزة للتجربة وقابلية الربط المباشر مع Supabase.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://basmaya-bites-and-delivery.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/8284bcbd-9bc2-4490-af95-82763eb2c9e8).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
