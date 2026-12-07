# مستند ساختار نهایی داده‌های JSON سامانه RSAtero

مطابق الزام بخش ۳.۲ دستورالعمل فاز دوم پروژه درس طراحی وب، ساختار نهایی داده‌های JSON در فایل `data/mock-db.json` دقیقاً منطبق با مدل پایگاه داده رابطه‌ای **Microsoft SQL Server** و موجودیت‌های **ASP.NET Core Identity** طراحی‌شده در بخش ۵.۲ مستند فاز اول نهایی شده است تا در فازهای سوم تا پنجم بدون تغییر ساختاری قابل استفاده باشد.

---

## ۱. موجودیت‌های ریشه در `data/mock-db.json`

تمامی کلیدهای اصلی (`Id`) و کلیدهای خارجی (`OwnerId`، `UserId`، `SharedWithUserId`، `PaperId`، `CategoryId`، `TagId`، `SummaryId`، `RoleId`) از نوع عدد صحیح (`int`) هستند.

### ۱. `Roles` (معادل `AspNetRoles`)
| فیلد | نوع | توضیح |
| :--- | :--- | :--- |
| `Id` | `int` (PK) | شناسه نقش (`1` برای Researcher، `2` برای Admin) |
| `Name` | `string` | نام نقش (`Researcher` یا `Admin`) |
| `NormalizedName` | `string` | نام نرمال‌شده با حروف بزرگ |

### ۲. `Users` (معادل `AspNetUsers` / `ApplicationUser`)
| فیلد | نوع | توضیح |
| :--- | :--- | :--- |
| `Id` | `int` (PK) | شناسه یکتای کاربر |
| `FullName` | `string` | نام و نام خانوادگی کاربر |
| `Email` | `string` (Unique) | آدرس ایمیل کاربر |
| `NormalizedEmail` | `string` | ایمیل نرمال‌شده جهت کنترل یکتایی |
| `PasswordHash` | `string` | مقدار هش رمز عبور (شبیه‌سازی PBKDF2 در فاز دوم) |
| `IsActive` | `boolean` | وضعیت فعال/غیرفعال حساب (BR-08) |
| `SecurityStamp` | `string` | مهر امنیتی که هنگام غیرفعال‌سازی به‌روزرسانی می‌شود |
| `CreatedAt` | `string (ISO-8601)` | زمان ایجاد حساب کاربری |

### ۳. `UserRoles` (معادل `AspNetUserRoles`)
| فیلد | نوع | توضیح |
| :--- | :--- | :--- |
| `UserId` | `int` (PK, FK → `Users.Id`) | شناسه کاربر |
| `RoleId` | `int` (PK, FK → `Roles.Id`) | شناسه نقش |

### ۴. `Categories`
| فیلد | نوع | توضیح |
| :--- | :--- | :--- |
| `Id` | `int` (PK) | شناسه دسته‌بندی موضوعی سراسری |
| `Name` | `string` (Unique) | عنوان یکتای دسته‌بندی |
| `Description` | `string` | توضیحات دسته‌بندی |
| `IsActive` | `boolean` | وضعیت فعال/غیرفعال منطقی (BR-10) |
| `CreatedAt` | `string (ISO-8601)` | زمان ایجاد |

### ۵. `Papers`
| فیلد | نوع | توضیح |
| :--- | :--- | :--- |
| `Id` | `int` (PK) | شناسه مقاله |
| `OwnerId` | `int` (FK → `Users.Id`) | مالک مقاله |
| `CategoryId` | `int` (FK → `Categories.Id`) | دسته‌بندی اصلی (`ON DELETE NO ACTION`) |
| `Title` | `string` | عنوان مقاله |
| `NormalizedTitle` | `string` | عنوان نرمال‌شده (برای کنترل یکتایی مقالات بدون DOI — BR-06) |
| `Authors` | `string` | نام نویسندگان |
| `PublicationYear` | `int` | سال انتشار |
| `DOI` | `string \| null` | شناسه دیجیتال اختیاری |
| `NormalizedDOI` | `string \| null` | شناسه DOI نرمال‌شده (`null` در صورت خالی بودن — BR-06) |
| `Venue` | `string` | نام ژورنال یا کنفرانس |
| `Abstract` | `string` | چکیده مقاله |
| `PdfFilePath` | `string` | مسیر ذخیره‌سازی امن فایل PDF خارج از `wwwroot` |
| `FileSizeInBytes` | `int` | حجم فایل PDF به بایت (حداکثر ۲۰ مگابایت — NFR-02) |
| `CreatedAt` | `string (ISO-8601)` | زمان ثبت مقاله |

### ۶. `Tags` و ۷. `PaperTags`
- `Tags`: `{ Id, OwnerId, Name, NormalizedName }` — برچسب‌های شخصی هر مالک با قید یکتایی `(OwnerId, NormalizedName)` (BR-10).
- `PaperTags`: `{ PaperId, TagId }` — جدول واسط چندبه‌چند میان مقالات و برچسب‌ها (`ON DELETE CASCADE`).

### ۸. `PaperSummaries`
| فیلد | نوع | توضیح |
| :--- | :--- | :--- |
| `Id` | `int` (PK) | شناسه خلاصه |
| `PaperId` | `int` (Unique FK → `Papers.Id`) | رابطه ۱ به ۰..۱ با مقاله (BR-09) |
| `Content` | `string` | متن خلاصه علمی متعلق به مالک |
| `CreatedAt` | `string (ISO-8601)` | زمان ایجاد |
| `UpdatedAt` | `string (ISO-8601)` | زمان آخرین ویرایش |

### ۹. `SummaryAttachments`
| فیلد | نوع | توضیح |
| :--- | :--- | :--- |
| `Id` | `int` (PK) | شناسه فایل ضمیمه خلاصه |
| `SummaryId` | `int` (FK → `PaperSummaries.Id`) | شناسه خلاصه مرتبط |
| `OriginalFileName` | `string` | نام اصلی فایل آپلودشده |
| `StoredFilePath` | `string` | مسیر ذخیره‌سازی امن خارج از `wwwroot` |
| `ContentType` | `string` | نوع MIME معتبر (`pdf/docx/png/jpg`) |
| `FileSizeInBytes` | `int` | حجم به بایت (حداکثر ۵ مگابایت — FR-09 / NFR-02) |
| `UploadedAt` | `string (ISO-8601)` | زمان بارگذاری |

### ۱۰. `PersonalNotes`
| فیلد | نوع | توضیح |
| :--- | :--- | :--- |
| `Id` | `int` (PK) | شناسه یادداشت شخصی |
| `PaperId` | `int` (FK → `Papers.Id`) | مقاله مرتبط |
| `UserId` | `int` (FK → `Users.Id`) | نویسنده یادداشت (فیلتر اجباری `UserId == CurrentUserId` — BR-01) |
| `Content` | `string` | متن یادداشت خصوصی |
| `CreatedAt` | `string (ISO-8601)` | زمان ثبت |
| `UpdatedAt` | `string (ISO-8601)` | زمان آخرین ویرایش |

### ۱۱. `PaperShares`
| فیلد | نوع | توضیح |
| :--- | :--- | :--- |
| `Id` | `int` (PK) | شناسه اشتراک فعال |
| `PaperId` | `int` (FK → `Papers.Id`) | مقاله به اشتراک گذاشته شده |
| `SharedWithUserId` | `int` (FK → `Users.Id`) | پژوهشگر دریافت‌کننده اشتراک (`!= Paper.OwnerId` — BR-05) |
| `SharedAt` | `string (ISO-8601)` | زمان اعطای اشتراک |

### ۱۲. `UserPaperStatuses`
| فیلد | نوع | توضیح |
| :--- | :--- | :--- |
| `UserId` | `int` (Composite PK, FK) | شناسه پژوهشگر |
| `PaperId` | `int` (Composite PK, FK) | شناسه مقاله |
| `Status` | `int (1 \| 2 \| 3)` | `1 = ToRead`، `2 = Reading`، `3 = Completed` (BR-04) |
| `UpdatedAt` | `string (ISO-8601)` | زمان آخرین تغییر وضعیت |

### ۱۳. `PaperComments`
| فیلد | نوع | توضیح |
| :--- | :--- | :--- |
| `Id` | `int` (PK) | شناسه دیدگاه |
| `PaperId` | `int` (FK → `Papers.Id`) | مقاله مرتبط |
| `UserId` | `int` (FK → `Users.Id`) | نویسنده دیدگاه |
| `Content` | `string` | متن دیدگاه علمی |
| `CreatedAt` | `string (ISO-8601)` | زمان ثبت دیدگاه |
