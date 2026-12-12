# RSAtero — فاز دوم پروژه درس طراحی وب (Frontend)

- **نام سامانه:** RSAtero — سامانه مطالعه، خلاصه‌نویسی و ارزیابی مقالات دانشجویی
- **دانشجو:** مهدی یوسفی (`402103224`) — دانشگاه صنعتی قم، دانشکده مهندسی کامپیوتر
- **فناوری‌های سمت کاربر:** HTML5، Tailwind CSS (نسخه لوکال)، Vanilla JavaScript (ES6+)، Fetch API و Mock JSON

---

## معرفی پروژه

این مخزن پیاده‌سازی فاز دوم (رابط کاربری و داده‌های JSON) پروژه **RSAtero** بر اساس مستند تاییدشده فاز اول است. کل سامانه در قالب **۱۱ صفحه مستقل** طراحی شده و تمام نیازمندی‌های عملکردی (`FR-01` تا `FR-18`)، موارد کاربرد (`UC-01` تا `UC-11`) و قوانین کسب‌وکار (`BR-01` تا `BR-10`) در لایه سمت کاربر (`assets/js/core/store.js` و `validators.js`) پیاده‌سازی شده‌اند.

### ویژگی‌های اصلی رابط کاربری
- **پشتیبانی کامل از راست‌به‌چپ (RTL)** با فونت لوکال **Vazirmatn** (بدون نیاز به اینترنت یا CDN خارجی).
- **تم روشن و تیره (Light / Dark Mode)** با مدیریت متمرکز رنگ‌ها از طریق CSS Variables در `assets/css/design-system.css` و ذخیره انتخاب کاربر در `localStorage`.
- **جست‌وجوی سریع (`Ctrl+K`)** در صفحات داخلی: جست‌وجوی همزمان در مقالات قابل دسترس (عنوان، نویسندگان، DOI، برچسب‌ها) و یادداشت‌های شخصی برای پژوهشگر، و جست‌وجو در کاربران و دسته‌بندی‌ها برای مدیر سیستم.
- **حالت تمرکز (`Zen Mode`)** در صفحه جزئیات مقاله برای مطالعه بدون مزاحمت همراه با دفترچه یادداشت خصوصی چسبان (Sticky).
- **اعتبارسنجی سمت کاربر** برای فرم‌ها و فایل‌ها (کنترل پسوند، سقف حجم ۲۰ مگابایت برای PDF و ۵ مگابایت برای ضمیمه‌ها و بررسی `Magic Bytes`).

---

## ساختار پوشه‌ها و فایل‌ها

```text
RSAtero-Phase2/
├── index.html                  # ۱. ثبت‌نام و ورود (FR-01, FR-02)
├── dashboard.html              # ۲. داشبورد پژوهشگر (FR-06, FR-08)
├── library.html                # ۳. کتابخانه مقالات من (FR-05..FR-08)
├── paper-form.html             # ۴. افزودن و ویرایش مقاله (FR-03, FR-04)
├── paper-detail.html           # ۵. جزئیات مقاله، خلاصه، یادداشت و دیدگاه‌ها (FR-05, FR-08..10, FR-13..15)
├── notes.html                  # ۶. یادداشت‌های شخصی من (FR-10, BR-01, BR-07)
├── shared-with-me.html         # ۷. مقالات اشتراکی با من (FR-06..08, FR-13)
├── share-management.html       # ۸. مدیریت اشتراک‌های مقاله (FR-11, FR-12)
├── admin-users.html            # ۹. پنل مدیریت و کاربران (FR-16, BR-08)
├── admin-categories.html       # ۱۰. مدیریت دسته‌بندی‌ها (FR-18, BR-10)
├── admin-reports.html          # ۱۱. گزارش‌های مدیریتی (FR-17 — ۴ گزارش)
├── assets/
│   ├── css/
│   │   ├── design-system.css   # توکن‌های رنگ، تم روشن/تیره، فونت Vazirmatn و RTL
│   │   └── components.css      # سایدبار، هدر، کارت‌ها، جداول، مودال، Toast و Zen Mode
│   ├── fonts/                  # فایل‌های لوکال فونت Vazirmatn (woff2)
│   ├── images/                 # لوگوهای SVG و Favicon اختصاصی RSAtero
│   └── js/
│       ├── config/tailwind-config.js
│       ├── vendor/tailwindcss.min.js
│       ├── core/               # api-client.js, auth-service.js, store.js, validators.js
│       ├── ui/                 # theme.js, icons.js, layout.js, modal.js, toast.js, charts.js
│       └── pages/              # کنترلر اختصاصی هر یک از ۱۱ صفحه
└── data/
    ├── mock-db.json            # منبع اصلی داده‌های نمونه (قرارداد نهایی JSON — ۱۳ جدول)
    └── mock-db-fallback.js     # نسخه همگام برای اجرای بدون خطا در پروتکل file://
```

---

## روش اجرا

### ۱. اجرا با سرور محلی (بارگذاری مستقیم `data/mock-db.json` با Fetch API)
```bash
python3 -m http.server 8080
# سپس در مرورگر باز کنید: http://localhost:8080/index.html
```
همچنین می‌توانید فایل `index.html` را با افزونه **Live Server** در VS Code اجرا کنید.

### ۲. اجرای مستقیم بدون سرور (`file://`)
باز کردن مستقیم `index.html` در مرورگر نیز بدون خطا کار می‌کند؛ در این حالت داده‌ها به‌صورت خودکار از `data/mock-db-fallback.js` (دقیقاً همگام با `data/mock-db.json`) بارگذاری شده و تغییرات آزمایشی در `localStorage` ذخیره می‌شوند.

---

## برنامه فاز بعدی (مهاجرت به Backend و Razor Pages)

مطابق معماری فنی تعریف‌شده در مستند فاز اول، در فاز سوم پروژه به بستر **ASP.NET Core (C#)** و **Razor Pages** منتقل خواهد شد:
- انتقال صفحات HTML و سیستم طراحی (`design-system.css` و `components.css`) به قالب `_Layout.cshtml` و صفحات `.cshtml`.
- پیاده‌سازی لایه دسترسی به داده و هویت با **Entity Framework Core**، **ASP.NET Core Identity** (کلید `int`) و پایگاه داده **Microsoft SQL Server**.
- اعمال امنیت سمت سرور شامل توکن ضدجعل (`RequestVerificationToken`) در درخواست‌های `Fetch API`، کنترل دسترسی مبتنی بر مالکیت منبع (مقابله با `IDOR`)، بررسی وضعیت `IsActive` حساب کاربران و اعتبارسنجی سه لایه فایل‌ها (`Magic Bytes`).

---

## Project Status

> **Work in Progress (Active Development):** This repository currently implements **Phase 2 (Frontend & Mock JSON Data)**. Backend integration with ASP.NET Core Razor Pages, Entity Framework Core, and SQL Server is planned for upcoming phases and will be updated continuously.