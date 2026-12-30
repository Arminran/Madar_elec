# مدار | درس مدار های الکتریکی

[![CI](https://github.com/Arminran/Madar_elec/actions/workflows/ci.yml/badge.svg)](https://github.com/Arminran/Madar_elec/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/Arminran/Madar_elec?display_name=tag&sort=semver)](https://github.com/Arminran/Madar_elec/releases/latest)
[![Platform](https://img.shields.io/badge/platform-Windows%20%7C%20Android-0a7c6d)](https://github.com/Arminran/Madar_elec/releases/latest)
[![Offline](https://img.shields.io/badge/offline-no%20network%20permission-102e3b)](https://github.com/Arminran/Madar_elec)

نسخهٔ ویندوز و اندروید اپلیکیشن «مدار» با **همان منطق و همان رابط کاربری** فایل HTML اولیه، به‌همراه **صفحهٔ معرفی (Landing Page)** که پیش از ورود به برنامه نمایش داده می‌شود.

<p align="center">
  <img src="docs/screenshots/landing-desktop.png" width="720" alt="صفحهٔ معرفی مدار در دسکتاپ">
  &nbsp;
  <img src="docs/screenshots/landing-mobile.png" width="190" alt="صفحهٔ معرفی مدار در موبایل">
</p>

## بنر معرفی (لینکدین و گیت‌هاب)

<p align="center">
  <img src="docs/banner/linkedin-banner-1584x396.png" width="860" alt="بنر درس مدار های الکتریکی — کاور پروفایل لینکدین">
  <br><br>
  <img src="docs/banner/github-social-1280x640.png" width="620" alt="بنر پیش‌نمایش اجتماعی گیت‌هاب — درس مدار های الکتریکی">
</p>

| بنر | ابعاد | کاربرد |
|---|---|---|
| [`linkedin-banner-1584x396.png`](docs/banner/linkedin-banner-1584x396.png) | ۱۵۸۴×۳۹۶ (و ۲x) | کاور پروفایل لینکدین و بنر بالای همین README |
| [`linkedin-post-1200x627.png`](docs/banner/linkedin-post-1200x627.png) | ۱۲۰۰×۶۲۷ (و ۲x) | تصویر پست فید لینکدین |
| [`github-social-1280x640.png`](docs/banner/github-social-1280x640.png) | ۱۲۸۰×۶۴۰ (و ۲x) | پیش‌نمایش اجتماعی مخزن گیت‌هاب (Settings → Social preview) |

هر سه بنر با فونت **لاله‌زار (Lalezar)** برای تیترها و **ریدکس پرو (Readex Pro)** برای متن‌ها (هر دو با مجوز SIL OFL 1.1) طراحی شده‌اند. سورس HTML، فونت‌ها، راهنمای آپلود در لینکدین و گیت‌هاب و متن آمادهٔ پست در [`docs/banner/`](docs/banner/README.md) قرار دارد. برای رندر مجدد: `npm run banner`.

## خروجی‌های آماده

آخرین نسخه از بخش [Releases](https://github.com/Arminran/Madar_elec/releases/latest) قابل دانلود است. همان فایل‌ها پس از ساخت محلی در مسیرهای زیر قرار می‌گیرند:

| پلتفرم | فایل | حجم | توضیح |
|---|---|---|---|
| ویندوز (۶۴ بیتی) | [`Madar-Elec-Setup-1.0.1.exe`](https://github.com/Arminran/Madar_elec/releases/download/v1.0.1/Madar-Elec-Setup-1.0.1.exe) | ۱۳۲ مگابایت | نصب‌کنندهٔ NSIS (ویندوز ۱۰ و ۱۱) |
| ویندوز (بدون نصب) | `dist/windows/win-unpacked/MadarElec.exe` | — | نسخهٔ اجرای مستقیم |
| اندروید | [`Madar-Elec-Android-1.0.1.apk`](https://github.com/Arminran/Madar_elec/releases/download/v1.0.1/Madar-Elec-Android-1.0.1.apk) | ۱۶ مگابایت | اندروید ۷٫۰ به بالا (API 24+) |

> تگ انتشار: [`v1.0.1`](https://github.com/Arminran/Madar_elec/releases/tag/v1.0.1) — اصلاح عنوان استاد، نام دانشکده و افزودن Contributors

هر دو برنامه کاملاً آفلاین هستند و هیچ مجوز اینترنتی نمی‌خواهند. پیشرفت مطالعه، کارت‌های مرور و تنظیمات روی خود دستگاه ذخیره می‌شود.

> **نکتهٔ ویندوز:** نصب‌کننده با گواهی تجاری امضا نشده است؛ بنابراین ویندوز ممکن است پیام SmartScreen نشان بدهد. روی **More info** و سپس **Run anyway** بزنید.
>
> **نکتهٔ اندروید:** فایل APK با کلید محلی پروژه امضا شده است. برای نصب، در گوشی اجازهٔ «نصب از منابع ناشناس» را بدهید. بستهٔ برنامه `ir.kntu.madar.elec` است. خروجی‌های SVG/PNG/متنی در اندروید ۱۰ و بالاتر در پوشهٔ `Download/Madar` ذخیره می‌شوند.

## صفحهٔ معرفی (Landing)

در اولین اجرا، صفحهٔ معرفی تمام‌صفحه نمایش داده می‌شود و شامل این موارد است:

- عنوان: **درس مدار های الکتریکی**
- **تهیه کنندگان : امیر ارشان حقی پور و آرمین رنجبران**
- **استاد : دکتر سیفی پور**
- **لوگوی رسمی دانشگاه خواجه نصیرالدین طوسی** (نسخهٔ سفید روی زمینهٔ سرمه‌ای) همراه با نام دانشگاه و دانشکدهٔ مهندسی کامپیوتر
- دکمه‌های «شروع مطالعه» (ورود به جزوهٔ تعاملی) و «ورود مستقیم به آزمایشگاه»
- نمایش زندهٔ یک مدار نمونه، آمار محتوا (۴۱ بخش درس، ۲۱۶ صفحهٔ دست‌نوشته، ۱۱ مدار آماده) و سه کارت امکانات

پس از ورود، همان رابط و منطق قبلی برنامه اجرا می‌شود. یک دکمهٔ خانه (آیکون خانه در سمت چپ نوار بالا) اضافه شده تا از هر جای برنامه به صفحهٔ معرفی برگردید. در اندروید، دکمهٔ بازگشت سیستم ابتدا پنجره‌های باز را می‌بندد، سپس به صفحهٔ معرفی برمی‌گردد و از صفحهٔ معرفی برنامه را می‌بندد.

## امکانات (بدون تغییر نسبت به فایل اصلی)

- جزوهٔ تعاملی ۴۱ بخشی با متن، فرمول‌های KaTeX، دست‌نوشتهٔ استاد (۲۱۶ صفحه) و کارت‌های مرور
- آزمایشگاه رسم و شبیه‌سازی مدار: تحلیل گره‌ای (KCL) و مش (KVL)، حل جای‌گذاری/گاوسی/معکوس ماتریس، حل گام‌به‌گام
- تمرین‌های تعاملی: تقسیم ولتاژ و جریان، ابرگره، تونن و نورتن، برهم‌نهی، پاسخ پلهٔ RC/RL، فازور RLC و…
- ورود و خروج متنی مدار (netlist)، ذخیرهٔ متن مدار و خروجی SVG و PNG
- بانک تمرین‌های کتاب و راهنمای حل
- ذخیرهٔ خودکار پیشرفت مطالعه و مرور روی دستگاه

## Contributors

| نام | نقش | ارتباط |
|---|---|---|
| **امیر ارشان حقی پور** | تهیه‌کننده | [Arshanhp2005@gmail.com](mailto:Arshanhp2005@gmail.com) · [@Arshanhp](https://github.com/Arshanhp) |
| **آرمین رنجبران** | تهیه‌کننده | [@Arminran](https://github.com/Arminran) |

فهرست کامل مشارکت‌کنندگان در [`CONTRIBUTORS.md`](CONTRIBUTORS.md) و بخش [Contributors گیت‌هاب](https://github.com/Arminran/Madar_elec/graphs/contributors) در دسترس است.

## ساختار پروژه

```
1a2bb81ae86de275c451.html    فایل اصلی (دست‌نخورده)
CONTRIBUTORS.md              فهرست مشارکت‌کنندگان و نویسندگان پروژه
landing/                     سورس صفحهٔ معرفی: landing.html، landing.css، landing.js
scripts/prepare-web.js       ساخت web/index.html از فایل اصلی + تزریق Landing و پل دانلود
web/                         خروجی مشترک وب (index.html و assets) برای هر دو پلتفرم — ساخته می‌شود
desktop/                     پوستهٔ Electron ویندوز + تنظیمات electron-builder
  electron/main.js           پنجره، منو، دیالوگ ذخیرهٔ فایل، مدیریت دانلود
  build/icon.ico             آیکون ویندوز
android/                     پوستهٔ بومی اندروید (Java + WebView)
  app/src/main/java/ir/kntu/madar/elec/MainActivity.java
  app/src/main/java/ir/kntu/madar/elec/MadarBridge.java   ذخیرهٔ خروجی‌ها در Downloads
  app/src/main/res/          آیکون‌ها، تم، اسپلش صفحهٔ شروع
  keystore/madar-release.keystore   کلید امضای APK
assets/brand/                لوگوی رسمی دانشگاه خواجه نصیرالدین طوسی
assets/app/                  سورس آیکون برنامه
docs/screenshots/            تصاویر پیش‌نمایش برای README
docs/banner/                 بنرهای لینکدین و گیت‌هاب (استاندارد و ۲x)، سورس HTML، فونت‌ها، متن پست و راهنمای آپلود
tests/e2e.js                 تست‌های وب (Landing، جزوه، آزمایشگاه، خروجی‌ها، شبیه‌سازی پل اندروید)
tests/e2e-electron.js        تست‌های اپ بسته‌بندی‌شدهٔ ویندوز
.github/workflows/ci.yml     CI: تست وب، ساخت و تست نصب‌کنندهٔ ویندوز، ساخت APK اندروید
dist/                        خروجی‌های محلی (در گیت نگهداری نمی‌شوند و در Releases منتشر می‌شوند)
```

> پوشه‌های `web/`، `desktop/web/`، `android/app/src/main/assets/www/` و `dist/` خروجی ساخت هستند و در مخزن گیت نگهداری نمی‌شوند؛ با `npm run build:web` / `npm run build:win` / `npm run build:android` از منابع بازسازی می‌شوند.

### تفاوت‌های فنی با فایل اصلی

1. صفحهٔ معرفی به‌صورت یک لایهٔ `fixed` روی برنامه قرار می‌گیرد؛ برنامهٔ اصلی از ابتدا بارگذاری می‌شود ولی تا زمان ورود، `inert` است. بنابراین هیچ‌کدام از منطق‌ها یا رویدادهای اصلی تغییر نکرده‌اند.
2. تابع `download(blob, ext, filename)` یک مسیر جایگزین برای اندروید دارد: اگر `window.MadarNative.saveBase64` موجود باشد، فایل از طریق `FileReader` به Base64 تبدیل و با پل جاوا در `Download/Madar` ذخیره می‌شود. در ویندوز/مرورگر همان دانلود معمولی انجام می‌شود.
3. در ویندوز، دانلودهای Blob از طریق رویداد `will-download` الکترون با دیالوگ «ذخیرهٔ فایل» و فیلتر مناسب (SVG/PNG/TXT) ذخیره می‌شوند.
4. آیکون‌ها و اسپلش صفحهٔ شروع اضافه شده‌اند؛ محتوای آموزشی و تصاویر دست‌نوشته‌ها دقیقاً همان فایل اصلی هستند (به‌صورت Data URI درون `web/index.html`).

## ساخت مجدد

پیش‌نیاز: Node.js 22 یا جدیدتر.

```powershell
npm install

# ساخت آیکون‌ها و خروجی مشترک وب
npm run icons
npm run build:web

# رندر مجدد بنرهای لینکدین و گیت‌هاب (اختیاری)
npm run banner

# ساخت نصب‌کنندهٔ ویندوز
npm run build:win

# ساخت APK اندروید (ابزارها باید در .toolchain موجود باشند)
npm run build:android
```

اگر پوشهٔ `.toolchain` را ندارید، ابتدا ابزار کمینهٔ اندروید (JDK 17، build-tools 35، platform 35) را دانلود کنید؛ نیازی به Android Studio یا Gradle نیست:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/setup-android-toolchain.ps1
```

خروجی‌ها همیشه در `dist/windows/` و `dist/android/` ساخته می‌شوند. نسخه در `desktop/package.json` تعیین می‌شود.

## تست‌ها

```powershell
npm run test:e2e    # ۱۵ تست وب در Chrome واقعی (دسکتاپ و موبایل + شبیه‌سازی پل اندروید)
npm run test:win    # ۷ تست روی فایل اجرایی بسته‌بندی‌شدهٔ ویندوز (Electron)
npm test            # هر دو
```

تست‌های وب شامل بررسی متن‌های الزامی Landing، لوگو، ورود به جزوه و آزمایشگاه، بارگذاری دست‌نوشته‌ها، ذخیره و بازیابی پیشرفت، تحلیل گره‌ای/مش، تولید تمرین، دانلود معتبر SVG/PNG/TXT، بانک کتاب و راهنمای حل، رفتار دکمهٔ بازگشت اندروید و عدم سرریز افقی در موبایل است. تست ویندوز علاوه بر این‌ها، ماندگاری پیشرفت پس از بستن و اجرای مجدد و دیالوگ ذخیرهٔ فایل را می‌آزماید.

APK خروجی با `zipalign`، `apksigner` و `aapt2` بررسی شده است (امضای v2/v3 معتبر، مسیرهای دارایی‌ها اصلاح‌شده برای Android AssetManager، بدون مجوز اینترنت). امکان اجرای شبیه‌ساز اندروید در محیط ساخت وجود نداشت؛ منطق وب و پل ذخیره‌سازی با شبیه‌سازی `window.MadarNative` در مرورگر تست شده‌اند.
