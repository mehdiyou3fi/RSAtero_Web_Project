/* ==========================================================================
   RSAtero Domain Store & Business Rules Engine
   Strict enforcement of BR-01 through BR-10 and FR-01 through FR-18
   ========================================================================== */
(function (global) {
  'use strict';

  const RSAtero = (global.RSAtero = global.RSAtero || {});

  const STATUS_MAP = {
    1: { code: 1, key: 'ToRead', label: 'در صف مطالعه', badgeClass: 'rs-badge-toread' },
    2: { code: 2, key: 'Reading', label: 'در حال مطالعه', badgeClass: 'rs-badge-reading' },
    3: { code: 3, key: 'Completed', label: 'تکمیل‌شده', badgeClass: 'rs-badge-completed' }
  };

  function nextId(collection, startAt = 1) {
    if (!collection || collection.length === 0) return startAt;
    return Math.max(...collection.map((item) => Number(item.Id) || 0)) + 1;
  }

  function nowIso() {
    return new Date().toISOString();
  }

  function requireActiveUser(db, userId) {
    const user = db.Users.find((u) => u.Id === userId);
    if (!user) throw new Error('کاربر در سامانه یافت نشد.');
    if (!user.IsActive) {
      throw new Error('حساب کاربری شما غیرفعال شده است و امکان انجام این عملیات وجود ندارد.');
    }
    return user;
  }

  function getUserRoleName(db, userId) {
    const ur = db.UserRoles.find((r) => r.UserId === userId);
    if (!ur) return 'Researcher';
    const role = db.Roles.find((r) => r.Id === ur.RoleId);
    return role ? role.Name : 'Researcher';
  }

  function isOwner(paper, userId) {
    return paper && paper.OwnerId === userId;
  }

  function hasActiveShare(db, paperId, userId) {
    return db.PaperShares.some((s) => s.PaperId === paperId && s.SharedWithUserId === userId);
  }

  function canAccessPaper(db, paperId, userId) {
    const paper = db.Papers.find((p) => p.Id === paperId);
    if (!paper) return { allowed: false, role: null, paper: null };
    if (paper.OwnerId === userId) return { allowed: true, role: 'Owner', paper };
    if (hasActiveShare(db, paperId, userId)) return { allowed: true, role: 'Recipient', paper };
    return { allowed: false, role: null, paper };
  }

  const Store = {
    STATUS_MAP,

    async ready() {
      return RSAtero.ApiClient.initDatabase();
    },

    getDb() {
      return RSAtero.ApiClient.readDatabase();
    },

    saveDb(db) {
      return RSAtero.ApiClient.writeDatabase(db);
    },

    getUserRole(userId) {
      const db = this.getDb();
      return getUserRoleName(db, userId);
    },

    getStatusInfo(statusCode) {
      return STATUS_MAP[Number(statusCode)] || STATUS_MAP[1];
    },

    getPaperTags(paperId) {
      const db = this.getDb();
      const tagIds = db.PaperTags.filter((pt) => pt.PaperId === paperId).map((pt) => pt.TagId);
      return db.Tags.filter((t) => tagIds.includes(t.Id));
    },

    getUserPaperStatus(userId, paperId) {
      const db = this.getDb();
      const rec = db.UserPaperStatuses.find((s) => s.UserId === userId && s.PaperId === paperId);
      return rec ? rec.Status : 1;
    },

    getCategoryById(categoryId) {
      const db = this.getDb();
      return db.Categories.find((c) => c.Id === categoryId) || null;
    },

    getUserById(userId) {
      const db = this.getDb();
      return db.Users.find((u) => u.Id === userId) || null;
    },

    getPaperAccess(paperId, userId) {
      const db = this.getDb();
      return canAccessPaper(db, paperId, userId);
    },

    /* ---------------- FR-03 & FR-04: افزودن و ویرایش مقاله (BR-06, BR-10, BR-04) ---------------- */
    createPaper(currentUserId, payload) {
      const db = this.getDb();
      requireActiveUser(db, currentUserId);
      if (getUserRoleName(db, currentUserId) !== 'Researcher') {
        throw new Error('ثبت مقاله فقط برای نقش پژوهشگر مجاز است.');
      }

      const category = db.Categories.find((c) => c.Id === Number(payload.CategoryId) && c.IsActive);
      if (!category) {
        throw new Error('دسته‌بندی انتخاب‌شده معتبر یا فعال نیست.');
      }

      const normTitle = RSAtero.Validators.normalizeText(payload.Title);
      const normDoi = RSAtero.Validators.normalizeDOI(payload.DOI);
      const pubYear = Number(payload.PublicationYear);

      // BR-06: کنترل عدم تکرار مقاله در کتابخانه همین مالک
      const duplicate = db.Papers.find((p) => {
        if (p.OwnerId !== currentUserId) return false;
        if (normDoi !== null) {
          return p.NormalizedDOI === normDoi;
        }
        return p.NormalizedDOI === null && p.NormalizedTitle === normTitle && p.PublicationYear === pubYear;
      });
      if (duplicate) {
        throw new Error(
          normDoi
            ? 'مقاله‌ای با این شناسه DOI پیش‌تر در کتابخانه شخصی شما ثبت شده است.'
            : 'مقاله‌ای با همین عنوان و سال انتشار پیش‌تر در کتابخانه شخصی شما ثبت شده است.'
        );
      }

      const newPaperId = nextId(db.Papers, 101);
      const safeFileName = (payload.PdfFileName || `paper-${newPaperId}.pdf`).replace(/[^a-zA-Z0-9._-]/g, '_');
      const paper = {
        Id: newPaperId,
        OwnerId: currentUserId,
        CategoryId: category.Id,
        Title: String(payload.Title).trim(),
        NormalizedTitle: normTitle,
        Authors: String(payload.Authors).trim(),
        PublicationYear: pubYear,
        DOI: normDoi ? String(payload.DOI).trim() : null,
        NormalizedDOI: normDoi,
        Venue: String(payload.Venue || '').trim(),
        Abstract: String(payload.Abstract || '').trim(),
        PdfFilePath: `/secure-storage/papers/${newPaperId}-${safeFileName}`,
        FileSizeInBytes: Number(payload.FileSizeInBytes) || 1048576,
        CreatedAt: nowIso()
      };

      db.Papers.push(paper);

      // ثبت برچسب‌های شخصی مالک (BR-10)
      this._syncPaperTags(db, currentUserId, newPaperId, payload.Tags || []);

      // ثبت وضعیت مطالعه اولیه ToRead (1) برای مالک (BR-04)
      db.UserPaperStatuses.push({
        UserId: currentUserId,
        PaperId: newPaperId,
        Status: 1,
        UpdatedAt: nowIso()
      });

      this.saveDb(db);
      return paper;
    },

    updatePaper(currentUserId, paperId, payload) {
      const db = this.getDb();
      requireActiveUser(db, currentUserId);
      const paper = db.Papers.find((p) => p.Id === Number(paperId));
      if (!paper) throw new Error('مقاله مورد نظر یافت نشد.');
      if (!isOwner(paper, currentUserId)) {
        throw new Error('فقط مالک مقاله مجاز به ویرایش آن است.');
      }

      const categoryId = Number(payload.CategoryId);
      const category = db.Categories.find((c) => c.Id === categoryId);
      if (!category || (!category.IsActive && categoryId !== paper.CategoryId)) {
        throw new Error('دسته‌بندی انتخاب‌شده فعال نیست.');
      }

      const normTitle = RSAtero.Validators.normalizeText(payload.Title);
      const normDoi = RSAtero.Validators.normalizeDOI(payload.DOI);
      const pubYear = Number(payload.PublicationYear);

      // BR-06: عدم تداخل با سایر مقالات همین مالک
      const duplicate = db.Papers.find((p) => {
        if (p.OwnerId !== currentUserId || p.Id === paper.Id) return false;
        if (normDoi !== null) return p.NormalizedDOI === normDoi;
        return p.NormalizedDOI === null && p.NormalizedTitle === normTitle && p.PublicationYear === pubYear;
      });
      if (duplicate) {
        throw new Error('مقاله دیگری با این شناسه DOI یا عنوان و سال انتشار در کتابخانه شما وجود دارد.');
      }

      paper.Title = String(payload.Title).trim();
      paper.NormalizedTitle = normTitle;
      paper.Authors = String(payload.Authors).trim();
      paper.PublicationYear = pubYear;
      paper.DOI = normDoi ? String(payload.DOI).trim() : null;
      paper.NormalizedDOI = normDoi;
      paper.Venue = String(payload.Venue || '').trim();
      paper.Abstract = String(payload.Abstract || '').trim();
      paper.CategoryId = categoryId;

      if (payload.PdfFileName && payload.FileSizeInBytes) {
        const safeFileName = payload.PdfFileName.replace(/[^a-zA-Z0-9._-]/g, '_');
        paper.PdfFilePath = `/secure-storage/papers/${paper.Id}-${safeFileName}`;
        paper.FileSizeInBytes = Number(payload.FileSizeInBytes);
      }

      this._syncPaperTags(db, currentUserId, paper.Id, payload.Tags || []);
      this.saveDb(db);
      return paper;
    },

    _syncPaperTags(db, ownerId, paperId, tagNames) {
      db.PaperTags = db.PaperTags.filter((pt) => pt.PaperId !== paperId);
      const uniqueNames = [];
      const seen = new Set();
      (tagNames || []).forEach((raw) => {
        const trimmed = String(raw || '').trim();
        const norm = RSAtero.Validators.normalizeText(trimmed);
        if (trimmed && !seen.has(norm)) {
          seen.add(norm);
          uniqueNames.push({ name: trimmed, norm });
        }
      });

      uniqueNames.forEach(({ name, norm }) => {
        let tag = db.Tags.find((t) => t.OwnerId === ownerId && t.NormalizedName === norm);
        if (!tag) {
          tag = {
            Id: nextId(db.Tags, 1),
            OwnerId: ownerId,
            Name: name,
            NormalizedName: norm
          };
          db.Tags.push(tag);
        }
        db.PaperTags.push({ PaperId: paperId, TagId: tag.Id });
      });
    },

    /* ---------------- FR-05: حذف آبشاری دو مرحله‌ای مقاله توسط مالک (BR-03) ---------------- */
    deletePaper(currentUserId, paperId) {
      const db = this.getDb();
      requireActiveUser(db, currentUserId);
      const paper = db.Papers.find((p) => p.Id === Number(paperId));
      if (!paper) throw new Error('مقاله مورد نظر یافت نشد.');
      if (!isOwner(paper, currentUserId)) {
        throw new Error('فقط مالک مقاله مجاز به حذف آن است.');
      }

      const summaryIds = db.PaperSummaries.filter((s) => s.PaperId === paper.Id).map((s) => s.Id);
      // مرحله ۱: حذف رکوردهای وابسته در تراکنش
      db.SummaryAttachments = db.SummaryAttachments.filter((a) => !summaryIds.includes(a.SummaryId));
      db.PaperSummaries = db.PaperSummaries.filter((s) => s.PaperId !== paper.Id);
      db.PaperShares = db.PaperShares.filter((sh) => sh.PaperId !== paper.Id);
      db.PaperComments = db.PaperComments.filter((c) => c.PaperId !== paper.Id);
      db.PersonalNotes = db.PersonalNotes.filter((n) => n.PaperId !== paper.Id);
      db.UserPaperStatuses = db.UserPaperStatuses.filter((st) => st.PaperId !== paper.Id);
      db.PaperTags = db.PaperTags.filter((pt) => pt.PaperId !== paper.Id);
      db.Papers = db.Papers.filter((p) => p.Id !== paper.Id);

      // مرحله ۲: ثبت Commit و شبیه‌سازی پاک‌سازی فایل‌های فیزیکی
      this.saveDb(db);
      return true;
    },

    /* ---------------- FR-08: تغییر مستقل وضعیت مطالعه (BR-04) ---------------- */
    updateReadingStatus(currentUserId, paperId, newStatus) {
      const db = this.getDb();
      requireActiveUser(db, currentUserId);
      const access = canAccessPaper(db, Number(paperId), currentUserId);
      if (!access.allowed) {
        throw new Error('دسترسی شما به این مقاله وجود ندارد یا اشتراک آن لغو شده است.');
      }
      const statusCode = Number(newStatus);
      if (![1, 2, 3].includes(statusCode)) {
        throw new Error('وضعیت مطالعه انتخاب‌شده نامعتبر است.');
      }

      const existing = db.UserPaperStatuses.find(
        (s) => s.UserId === currentUserId && s.PaperId === Number(paperId)
      );
      if (existing) {
        existing.Status = statusCode;
        existing.UpdatedAt = nowIso();
      } else {
        db.UserPaperStatuses.push({
          UserId: currentUserId,
          PaperId: Number(paperId),
          Status: statusCode,
          UpdatedAt: nowIso()
        });
      }

      this.saveDb(db);
      return statusCode;
    },

    /* ---------------- FR-09: مدیریت خلاصه مقاله و ضمیمه‌ها توسط مالک (BR-09) ---------------- */
    saveSummary(currentUserId, paperId, content) {
      const db = this.getDb();
      requireActiveUser(db, currentUserId);
      const paper = db.Papers.find((p) => p.Id === Number(paperId));
      if (!paper || !isOwner(paper, currentUserId)) {
        throw new Error('فقط مالک مقاله مجاز به نگارش یا ویرایش خلاصه است.');
      }
      const trimmed = String(content || '').trim();
      if (!trimmed) throw new Error('متن خلاصه مقاله نمی‌تواند خالی باشد.');

      let summary = db.PaperSummaries.find((s) => s.PaperId === paper.Id);
      if (summary) {
        summary.Content = trimmed;
        summary.UpdatedAt = nowIso();
      } else {
        summary = {
          Id: nextId(db.PaperSummaries, 201),
          PaperId: paper.Id,
          Content: trimmed,
          CreatedAt: nowIso(),
          UpdatedAt: nowIso()
        };
        db.PaperSummaries.push(summary);
      }

      this.saveDb(db);
      return summary;
    },

    deleteSummary(currentUserId, paperId) {
      const db = this.getDb();
      requireActiveUser(db, currentUserId);
      const paper = db.Papers.find((p) => p.Id === Number(paperId));
      if (!paper || !isOwner(paper, currentUserId)) {
        throw new Error('فقط مالک مقاله مجاز به حذف خلاصه است.');
      }
      const summary = db.PaperSummaries.find((s) => s.PaperId === paper.Id);
      if (!summary) return false;
      db.SummaryAttachments = db.SummaryAttachments.filter((a) => a.SummaryId !== summary.Id);
      db.PaperSummaries = db.PaperSummaries.filter((s) => s.Id !== summary.Id);
      this.saveDb(db);
      return true;
    },

    addSummaryAttachment(currentUserId, paperId, fileMeta) {
      const db = this.getDb();
      requireActiveUser(db, currentUserId);
      const paper = db.Papers.find((p) => p.Id === Number(paperId));
      if (!paper || !isOwner(paper, currentUserId)) {
        throw new Error('فقط مالک مقاله مجاز به افزودن ضمیمه به خلاصه است.');
      }
      const summary = db.PaperSummaries.find((s) => s.PaperId === paper.Id);
      if (!summary) {
        throw new Error('ابتدا متن خلاصه مقاله را ثبت کنید و سپس فایل ضمیمه بیفزایید.');
      }

      const att = {
        Id: nextId(db.SummaryAttachments, 301),
        SummaryId: summary.Id,
        OriginalFileName: fileMeta.OriginalFileName,
        StoredFilePath: `/secure-storage/attachments/att-${Date.now()}-${fileMeta.OriginalFileName.replace(/[^a-zA-Z0-9._-]/g, '_')}`,
        ContentType: fileMeta.ContentType || 'application/octet-stream',
        FileSizeInBytes: Number(fileMeta.FileSizeInBytes) || 102400,
        UploadedAt: nowIso()
      };
      db.SummaryAttachments.push(att);
      this.saveDb(db);
      return att;
    },

    deleteSummaryAttachment(currentUserId, attachmentId) {
      const db = this.getDb();
      requireActiveUser(db, currentUserId);
      const att = db.SummaryAttachments.find((a) => a.Id === Number(attachmentId));
      if (!att) throw new Error('فایل ضمیمه یافت نشد.');
      const summary = db.PaperSummaries.find((s) => s.Id === att.SummaryId);
      const paper = summary ? db.Papers.find((p) => p.Id === summary.PaperId) : null;
      if (!paper || !isOwner(paper, currentUserId)) {
        throw new Error('فقط مالک مقاله مجاز به حذف ضمیمه خلاصه است.');
      }
      db.SummaryAttachments = db.SummaryAttachments.filter((a) => a.Id !== att.Id);
      this.saveDb(db);
      return true;
    },

    /* ---------------- FR-10: یادداشت‌های شخصی خصوصی (BR-01, BR-07) ---------------- */
    getMyPersonalNotes(currentUserId, paperId = null) {
      const db = this.getDb();
      // BR-01: تمام کوئری‌های یادداشت شخصی صرفاً با UserId == CurrentUserId فیلتر می‌شوند
      return db.PersonalNotes
        .filter((n) => n.UserId === currentUserId && (paperId ? n.PaperId === Number(paperId) : true))
        .sort((a, b) => new Date(b.UpdatedAt) - new Date(a.UpdatedAt));
    },

    createPersonalNote(currentUserId, paperId, content) {
      const db = this.getDb();
      requireActiveUser(db, currentUserId);
      const access = canAccessPaper(db, Number(paperId), currentUserId);
      if (!access.allowed) {
        throw new Error('برای ثبت یادداشت روی این مقاله باید مالک یا دارای اشتراک فعال باشید.');
      }
      const trimmed = String(content || '').trim();
      if (!trimmed) throw new Error('متن یادداشت شخصی نمی‌تواند خالی باشد.');

      const note = {
        Id: nextId(db.PersonalNotes, 401),
        PaperId: Number(paperId),
        UserId: currentUserId,
        Content: trimmed,
        CreatedAt: nowIso(),
        UpdatedAt: nowIso()
      };
      db.PersonalNotes.push(note);
      this.saveDb(db);
      return note;
    },

    updatePersonalNote(currentUserId, noteId, content) {
      const db = this.getDb();
      requireActiveUser(db, currentUserId);
      const note = db.PersonalNotes.find((n) => n.Id === Number(noteId));
      if (!note || note.UserId !== currentUserId) {
        throw new Error('دسترسی به یادداشت شخصی کاربران دیگر مجاز نیست.');
      }
      const trimmed = String(content || '').trim();
      if (!trimmed) throw new Error('متن یادداشت نمی‌تواند خالی باشد.');

      note.Content = trimmed;
      note.UpdatedAt = nowIso();
      this.saveDb(db);
      return note;
    },

    deletePersonalNote(currentUserId, noteId) {
      const db = this.getDb();
      requireActiveUser(db, currentUserId);
      const note = db.PersonalNotes.find((n) => n.Id === Number(noteId));
      if (!note || note.UserId !== currentUserId) {
        throw new Error('فقط نویسنده یادداشت مجاز به حذف آن است.');
      }
      db.PersonalNotes = db.PersonalNotes.filter((n) => n.Id !== note.Id);
      this.saveDb(db);
      return true;
    },

    /* ---------------- FR-11 & FR-12: اشتراک‌گذاری و لغو اشتراک (BR-02, BR-05, BR-07, BR-08) ---------------- */
    sharePaper(currentUserId, paperId, targetEmail) {
      const db = this.getDb();
      requireActiveUser(db, currentUserId);
      const paper = db.Papers.find((p) => p.Id === Number(paperId));
      if (!paper || !isOwner(paper, currentUserId)) {
        throw new Error('فقط مالک مقاله مجاز به اشتراک‌گذاری آن است.');
      }

      const normEmail = String(targetEmail || '').trim().toUpperCase();
      const targetUser = db.Users.find((u) => u.NormalizedEmail === normEmail);
      if (!targetUser) {
        throw new Error('پژوهشگری با این ایمیل در سامانه یافت نشد.');
      }
      if (getUserRoleName(db, targetUser.Id) !== 'Researcher') {
        throw new Error('اشتراک‌گذاری مقاله تنها با کاربران دارای نقش پژوهشگر امکان‌پذیر است.');
      }
      if (targetUser.Id === currentUserId) {
        throw new Error('امکان اشتراک‌گذاری مقاله با خودتان وجود ندارد.');
      }
      if (!targetUser.IsActive) {
        throw new Error('حساب کاربری پژوهشگر مقصد غیرفعال است و امکان ثبت اشتراک جدید وجود ندارد.');
      }
      if (hasActiveShare(db, paper.Id, targetUser.Id)) {
        throw new Error('این مقاله پیش‌تر با این پژوهشگر به اشتراک گذاشته شده است.');
      }

      const share = {
        Id: nextId(db.PaperShares, 501),
        PaperId: paper.Id,
        SharedWithUserId: targetUser.Id,
        SharedAt: nowIso()
      };
      db.PaperShares.push(share);

      // UC-08: اگر دریافت‌کننده قبلاً رکورد وضعیت مطالعه نداشته باشد، ToRead (1) ایجاد می‌شود
      const hasStatus = db.UserPaperStatuses.some(
        (s) => s.UserId === targetUser.Id && s.PaperId === paper.Id
      );
      if (!hasStatus) {
        db.UserPaperStatuses.push({
          UserId: targetUser.Id,
          PaperId: paper.Id,
          Status: 1,
          UpdatedAt: nowIso()
        });
      }

      this.saveDb(db);
      return { share, targetUser };
    },

    revokeShare(currentUserId, shareId) {
      const db = this.getDb();
      requireActiveUser(db, currentUserId);
      const share = db.PaperShares.find((s) => s.Id === Number(shareId));
      if (!share) throw new Error('رکورد اشتراک یافت نشد.');
      const paper = db.Papers.find((p) => p.Id === share.PaperId);
      if (!paper || !isOwner(paper, currentUserId)) {
        throw new Error('فقط مالک مقاله مجاز به لغو اشتراک است.');
      }

      // BR-07: حذف رکورد از PaperShares؛ دیدگاه‌ها، یادداشت‌های شخصی و وضعیت مطالعه حفظ می‌شوند
      db.PaperShares = db.PaperShares.filter((s) => s.Id !== share.Id);
      this.saveDb(db);
      return true;
    },

    /* ---------------- FR-14 & FR-15: ثبت و حذف دیدگاه‌ها (BR-02, BR-07) ---------------- */
    addComment(currentUserId, paperId, content) {
      const db = this.getDb();
      requireActiveUser(db, currentUserId);
      const access = canAccessPaper(db, Number(paperId), currentUserId);
      if (!access.allowed) {
        throw new Error('شما دسترسی فعال به این مقاله ندارید.');
      }
      const trimmed = String(content || '').trim();
      if (!trimmed) throw new Error('متن دیدگاه نمی‌تواند خالی باشد.');

      const comment = {
        Id: nextId(db.PaperComments, 601),
        PaperId: Number(paperId),
        UserId: currentUserId,
        Content: trimmed,
        CreatedAt: nowIso()
      };
      db.PaperComments.push(comment);
      this.saveDb(db);
      return comment;
    },

    deleteComment(currentUserId, commentId) {
      const db = this.getDb();
      requireActiveUser(db, currentUserId);
      const comment = db.PaperComments.find((c) => c.Id === Number(commentId));
      if (!comment) throw new Error('دیدگاه مورد نظر یافت نشد.');
      const paper = db.Papers.find((p) => p.Id === comment.PaperId);
      const access = canAccessPaper(db, comment.PaperId, currentUserId);

      // FR-15: مالک مقاله یا نویسنده دیدگاه (در زمان داشتن دسترسی فعال به مقاله)
      const canDelete =
        (paper && paper.OwnerId === currentUserId) ||
        (comment.UserId === currentUserId && access.allowed);

      if (!canDelete) {
        throw new Error('مجوز حذف این دیدگاه را ندارید.');
      }
      db.PaperComments = db.PaperComments.filter((c) => c.Id !== comment.Id);
      this.saveDb(db);
      return true;
    },

    /* ---------------- FR-16: مدیریت حساب کاربران توسط مدیر سیستم (BR-08) ---------------- */
    toggleUserActive(adminUserId, targetUserId) {
      const db = this.getDb();
      requireActiveUser(db, adminUserId);
      if (getUserRoleName(db, adminUserId) !== 'Admin') {
        throw new Error('خطای 403 Forbidden: این عملیات فقط برای مدیر سیستم مجاز است.');
      }
      if (adminUserId === Number(targetUserId)) {
        throw new Error('مدیر سیستم نمی‌تواند حساب کاربری خودش را غیرفعال کند.');
      }
      const target = db.Users.find((u) => u.Id === Number(targetUserId));
      if (!target) throw new Error('کاربر مورد نظر یافت نشد.');

      target.IsActive = !target.IsActive;
      target.SecurityStamp = 'sec-stamp-' + Date.now().toString(36);
      this.saveDb(db);
      return target;
    },

    /* ---------------- FR-18: مدیریت دسته‌بندی‌ها توسط مدیر سیستم (BR-10) ---------------- */
    createCategory(adminUserId, { Name, Description }) {
      const db = this.getDb();
      requireActiveUser(db, adminUserId);
      if (getUserRoleName(db, adminUserId) !== 'Admin') {
        throw new Error('فقط مدیر سیستم مجاز به مدیریت دسته‌بندی‌هاست.');
      }
      const trimmedName = String(Name || '').trim();
      if (!trimmedName) throw new Error('عنوان دسته‌بندی الزامی است.');
      const norm = RSAtero.Validators.normalizeText(trimmedName);
      if (db.Categories.some((c) => RSAtero.Validators.normalizeText(c.Name) === norm)) {
        throw new Error('دسته‌بندی با این عنوان پیش‌تر ثبت شده است.');
      }

      const category = {
        Id: nextId(db.Categories, 1),
        Name: trimmedName,
        Description: String(Description || '').trim(),
        IsActive: true,
        CreatedAt: nowIso()
      };
      db.Categories.push(category);
      this.saveDb(db);
      return category;
    },

    updateCategory(adminUserId, categoryId, { Name, Description }) {
      const db = this.getDb();
      requireActiveUser(db, adminUserId);
      if (getUserRoleName(db, adminUserId) !== 'Admin') {
        throw new Error('فقط مدیر سیستم مجاز به ویرایش دسته‌بندی است.');
      }
      const cat = db.Categories.find((c) => c.Id === Number(categoryId));
      if (!cat) throw new Error('دسته‌بندی یافت نشد.');
      const trimmedName = String(Name || '').trim();
      if (!trimmedName) throw new Error('عنوان دسته‌بندی الزامی است.');
      const norm = RSAtero.Validators.normalizeText(trimmedName);
      if (db.Categories.some((c) => c.Id !== cat.Id && RSAtero.Validators.normalizeText(c.Name) === norm)) {
        throw new Error('دسته‌بندی دیگری با این عنوان وجود دارد.');
      }
      cat.Name = trimmedName;
      cat.Description = String(Description || '').trim();
      this.saveDb(db);
      return cat;
    },

    toggleCategoryActive(adminUserId, categoryId) {
      const db = this.getDb();
      requireActiveUser(db, adminUserId);
      if (getUserRoleName(db, adminUserId) !== 'Admin') {
        throw new Error('خطای 403 Forbidden: فقط مدیر سیستم مجاز به تغییر وضعیت دسته‌بندی است.');
      }
      const cat = db.Categories.find((c) => c.Id === Number(categoryId));
      if (!cat) throw new Error('دسته‌بندی یافت نشد.');
      cat.IsActive = !cat.IsActive;
      this.saveDb(db);
      return cat;
    },

    /* ---------------- FR-17: چهار گزارش مدیریتی بدون JOIN Fan-out و بدون PersonalNotes ---------------- */
    getAdminReports(adminUserId, { startDate, endDate, categoryId } = {}) {
      const db = this.getDb();
      requireActiveUser(db, adminUserId);
      if (getUserRoleName(db, adminUserId) !== 'Admin') {
        throw new Error('خطای 403 Forbidden: مشاهده گزارش‌های مدیریتی فقط برای مدیر سیستم مجاز است.');
      }

      const startTs = startDate ? new Date(startDate + 'T00:00:00Z').getTime() : null;
      const endTs = endDate ? new Date(endDate + 'T23:59:59Z').getTime() : null;
      if (startTs && endTs && startTs > endTs) {
        throw new Error('تاریخ شروع نمی‌تواند بزرگ‌تر از تاریخ پایان باشد.');
      }

      const inRange = (iso) => {
        if (!iso) return false;
        const ts = new Date(iso).getTime();
        if (startTs && ts < startTs) return false;
        if (endTs && ts > endTs) return false;
        return true;
      };

      // ۱. گزارش کاربران فعال (شمارش مجزا در Papers، PaperSummaries و PaperComments)
      const activeUsersReport = db.Users
        .filter((u) => getUserRoleName(db, u.Id) === 'Researcher')
        .map((u) => {
          const userPapers = db.Papers.filter((p) => p.OwnerId === u.Id && inRange(p.CreatedAt));
          const ownedPaperIds = new Set(db.Papers.filter((p) => p.OwnerId === u.Id).map((p) => p.Id));
          const userSummaries = db.PaperSummaries.filter(
            (s) => ownedPaperIds.has(s.PaperId) && inRange(s.CreatedAt)
          );
          const userComments = db.PaperComments.filter((c) => c.UserId === u.Id && inRange(c.CreatedAt));
          const totalActivity = userPapers.length + userSummaries.length + userComments.length;
          const allDates = [
            ...userPapers.map((x) => x.CreatedAt),
            ...userSummaries.map((x) => x.CreatedAt),
            ...userComments.map((x) => x.CreatedAt)
          ];
          const lastActivity = allDates.length
            ? allDates.sort((a, b) => new Date(b) - new Date(a))[0]
            : null;
          return {
            UserId: u.Id,
            FullName: u.FullName,
            Email: u.Email,
            IsActive: u.IsActive,
            PapersCount: userPapers.length,
            SummariesCount: userSummaries.length,
            CommentsCount: userComments.length,
            TotalActivity: totalActivity,
            LastActivity: lastActivity
          };
        })
        .filter((row) => row.TotalActivity > 0)
        .sort((a, b) => b.TotalActivity - a.TotalActivity || new Date(b.LastActivity) - new Date(a.LastActivity));

      // ۲. گزارش مقالات پراشتراک (CTE مستقل برای PaperShares و PaperComments)
      const shareCounts = {};
      db.PaperShares.forEach((sh) => {
        if (inRange(sh.SharedAt)) {
          shareCounts[sh.PaperId] = (shareCounts[sh.PaperId] || 0) + 1;
        }
      });
      const commentCounts = {};
      db.PaperComments.forEach((c) => {
        commentCounts[c.PaperId] = (commentCounts[c.PaperId] || 0) + 1;
      });
      const mostSharedReport = db.Papers
        .filter((p) => (shareCounts[p.Id] || 0) > 0)
        .map((p) => {
          const owner = db.Users.find((u) => u.Id === p.OwnerId);
          const cat = db.Categories.find((c) => c.Id === p.CategoryId);
          return {
            PaperId: p.Id,
            Title: p.Title,
            OwnerName: owner ? owner.FullName : '—',
            CategoryName: cat ? cat.Name : '—',
            PublicationYear: p.PublicationYear,
            ActiveSharesCount: shareCounts[p.Id] || 0,
            CommentsCount: commentCounts[p.Id] || 0
          };
        })
        .sort((a, b) => b.ActiveSharesCount - a.ActiveSharesCount || b.CommentsCount - a.CommentsCount);

      // ۳. گزارش حجم داده‌ها و فضای مصرفی (دو زیرکوئری مجزا برای Papers و SummaryAttachments)
      const storageReport = db.Users
        .filter((u) => getUserRoleName(db, u.Id) === 'Researcher')
        .map((u) => {
          const ownedPapers = db.Papers.filter((p) => p.OwnerId === u.Id);
          const ownedPaperIds = new Set(ownedPapers.map((p) => p.Id));
          const pdfBytes = ownedPapers.reduce((acc, p) => acc + (Number(p.FileSizeInBytes) || 0), 0);
          const ownedSummaryIds = new Set(
            db.PaperSummaries.filter((s) => ownedPaperIds.has(s.PaperId)).map((s) => s.Id)
          );
          const ownedAttachments = db.SummaryAttachments.filter((a) => ownedSummaryIds.has(a.SummaryId));
          const attBytes = ownedAttachments.reduce((acc, a) => acc + (Number(a.FileSizeInBytes) || 0), 0);
          return {
            UserId: u.Id,
            FullName: u.FullName,
            Email: u.Email,
            PapersCount: ownedPapers.length,
            PdfBytes: pdfBytes,
            AttachmentsCount: ownedAttachments.length,
            AttachmentsBytes: attBytes,
            TotalBytes: pdfBytes + attBytes
          };
        })
        .sort((a, b) => b.TotalBytes - a.TotalBytes);

      // ۴. گزارش توزیع وضعیت مطالعه (روی رکوردهای UserPaperStatuses، نه تعداد مقالات یکتا)
      const targetCategories = categoryId
        ? db.Categories.filter((c) => c.Id === Number(categoryId))
        : db.Categories;

      const statusDistReport = targetCategories
        .map((cat) => {
          const catPaperIds = new Set(db.Papers.filter((p) => p.CategoryId === cat.Id).map((p) => p.Id));
          const records = db.UserPaperStatuses.filter(
            (st) => catPaperIds.has(st.PaperId) && inRange(st.UpdatedAt)
          );
          const total = records.length;
          const toRead = records.filter((r) => r.Status === 1).length;
          const reading = records.filter((r) => r.Status === 2).length;
          const completed = records.filter((r) => r.Status === 3).length;
          return {
            CategoryId: cat.Id,
            CategoryName: cat.Name,
            TotalRecords: total,
            ToReadCount: toRead,
            ToReadPct: total ? Number(((toRead / total) * 100).toFixed(1)) : 0,
            ReadingCount: reading,
            ReadingPct: total ? Number(((reading / total) * 100).toFixed(1)) : 0,
            CompletedCount: completed,
            CompletedPct: total ? Number(((completed / total) * 100).toFixed(1)) : 0
          };
        })
        .filter((row) => row.TotalRecords > 0 || categoryId)
        .sort((a, b) => b.CompletedPct - a.CompletedPct);

      return {
        activeUsersReport,
        mostSharedReport,
        storageReport,
        statusDistReport
      };
    }
  };

  RSAtero.Store = Store;
})(window);
