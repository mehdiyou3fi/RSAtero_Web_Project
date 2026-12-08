/* ==========================================================================
   RSAtero Authentication & Role Guard Service (FR-01, FR-02, BR-08, NFR-01)
   ========================================================================== */
(function (global) {
  'use strict';

  const RSAtero = (global.RSAtero = global.RSAtero || {});

  const AuthService = {
    getCurrentUser() {
      const session = RSAtero.ApiClient.getSession();
      if (!session || !session.userId) return null;
      const db = RSAtero.Store.getDb();
      if (!db) return null;
      const user = db.Users.find((u) => u.Id === session.userId);
      if (!user) return null;
      // BR-08: بررسی زنده فعال بودن حساب کاربری در هر درخواست
      if (!user.IsActive) {
        RSAtero.ApiClient.clearSession();
        return null;
      }
      const role = RSAtero.Store.getUserRole(user.Id);
      return { ...user, Role: role };
    },

    register({ fullName, email, password }) {
      const db = RSAtero.Store.getDb();
      const trimmedName = String(fullName || '').trim();
      const trimmedEmail = String(email || '').trim();
      const normEmail = trimmedEmail.toUpperCase();

      if (trimmedName.length < 3) {
        throw new Error('نام و نام خانوادگی باید حداقل ۳ کاراکتر باشد.');
      }
      if (!RSAtero.Validators.isValidEmail(trimmedEmail)) {
        throw new Error('فرمت آدرس ایمیل معتبر نیست.');
      }
      const passErr = RSAtero.Validators.validatePassword(password);
      if (passErr) throw new Error(passErr);

      // UC-01 Exception 2a: ایمیل تکراری
      if (db.Users.some((u) => u.NormalizedEmail === normEmail)) {
        throw new Error('این ایمیل قبلاً در سامانه ثبت شده است.');
      }

      const newId = db.Users.length ? Math.max(...db.Users.map((u) => u.Id)) + 1 : 1;
      const newUser = {
        Id: newId,
        FullName: trimmedName,
        Email: trimmedEmail,
        NormalizedEmail: normEmail,
        PasswordHash: `PBKDF2$RSAtero$${password}`,
        IsActive: true,
        SecurityStamp: 'sec-stamp-' + Date.now().toString(36),
        CreatedAt: new Date().toISOString()
      };
      db.Users.push(newUser);
      db.UserRoles.push({ UserId: newId, RoleId: 1 }); // FR-01: نقش پیش‌فرض Researcher
      RSAtero.Store.saveDb(db);

      RSAtero.ApiClient.setSession({
        userId: newUser.Id,
        role: 'Researcher',
        loggedInAt: new Date().toISOString()
      });

      return { ...newUser, Role: 'Researcher' };
    },

    login({ email, password }) {
      const db = RSAtero.Store.getDb();
      const normEmail = String(email || '').trim().toUpperCase();
      const user = db.Users.find((u) => u.NormalizedEmail === normEmail);
      if (!user) {
        throw new Error('ایمیل یا رمز عبور نادرست است.');
      }
      // BR-08 & UC-01 Exception 5a: حساب غیرفعال
      if (!user.IsActive) {
        throw new Error('حساب کاربری شما غیرفعال شده است.');
      }
      const expectedHash = `PBKDF2$RSAtero$${password}`;
      if (user.PasswordHash !== expectedHash) {
        throw new Error('ایمیل یا رمز عبور نادرست است.');
      }

      const role = RSAtero.Store.getUserRole(user.Id);
      RSAtero.ApiClient.setSession({
        userId: user.Id,
        role,
        loggedInAt: new Date().toISOString()
      });

      return { ...user, Role: role };
    },

    logout() {
      RSAtero.ApiClient.clearSession();
      window.location.href = 'index.html';
    },

    /**
     * محافظ مسیر بر اساس نقش مجاز (Researcher یا Admin)
     */
    requireRole(allowedRole) {
      const user = this.getCurrentUser();
      if (!user) {
        window.location.href = 'index.html';
        return null;
      }
      if (allowedRole && user.Role !== allowedRole) {
        window.location.href = user.Role === 'Admin' ? 'admin-users.html' : 'dashboard.html';
        return null;
      }
      return user;
    },

    getHomeUrl(role) {
      return role === 'Admin' ? 'admin-users.html' : 'dashboard.html';
    }
  };

  RSAtero.AuthService = AuthService;
})(window);
