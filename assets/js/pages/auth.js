/* ==========================================================================
   Page 1 Controller: Authentication (Login & Registration) — FR-01, FR-02, BR-08
   ========================================================================== */
(async function () {
  'use strict';

  await window.RSAtero.Store.ready();

  const current = window.RSAtero.AuthService.getCurrentUser();
  if (current) {
    window.location.href = window.RSAtero.AuthService.getHomeUrl(current.Role);
    return;
  }

  const themeBtn = document.getElementById('auth-theme-btn');
  if (themeBtn && window.RSAtero.Theme) {
    window.RSAtero.Theme.bindToggle(themeBtn);
  }

  // فعال‌سازی دکمه‌های نمایش/مخفی‌کردن رمز عبور برای هر سه فیلد با حفظ مقدار و مکان مکان‌نما
  function initPasswordToggles() {
    document.querySelectorAll('[data-password-toggle]').forEach((btn) => {
      const targetId = btn.getAttribute('data-password-toggle');
      const input = document.getElementById(targetId);
      if (!input) return;

      const syncIcon = (visible) => {
        btn.innerHTML = window.RSAtero.Icons.get(visible ? 'eyeOff' : 'eye', 'w-4 h-4');
        btn.setAttribute('aria-pressed', String(visible));
        const label = visible ? 'مخفی کردن رمز عبور' : 'نمایش رمز عبور';
        btn.setAttribute('aria-label', label);
        btn.setAttribute('title', label);
      };

      syncIcon(false);

      btn.addEventListener('click', () => {
        const start = input.selectionStart;
        const end = input.selectionEnd;
        const nextVisible = input.type === 'password';
        input.type = nextVisible ? 'text' : 'password';
        syncIcon(nextVisible);
        input.focus();
        if (typeof start === 'number' && typeof end === 'number') {
          try {
            input.setSelectionRange(start, end);
          } catch (_) {}
        }
      });
    });
  }

  initPasswordToggles();

  const tabLogin = document.getElementById('tab-login');
  const tabRegister = document.getElementById('tab-register');
  const loginForm = document.getElementById('login-form');
  const registerForm = document.getElementById('register-form');
  const alertBox = document.getElementById('auth-alert');
  const headingEl = document.getElementById('auth-page-heading');
  const subtitleEl = document.getElementById('auth-page-subtitle');

  function showAlert(message, type = 'error') {
    alertBox.classList.remove('hidden', 'rs-callout-danger', 'rs-callout-info');
    alertBox.classList.add(type === 'success' ? 'rs-callout-info' : 'rs-callout-danger');
    alertBox.textContent = message;
  }

  function hideAlert() {
    alertBox.classList.add('hidden');
  }

  function setFieldError(id, msg) {
    const input = document.getElementById(id);
    const err = document.getElementById(`${id}-error`);
    if (input) input.classList.toggle('is-invalid', Boolean(msg));
    if (err) {
      err.textContent = msg || '';
      err.classList.toggle('hidden', !msg);
    }
  }

  function switchTab(mode) {
    hideAlert();
    const isLogin = mode === 'login';
    loginForm.classList.toggle('hidden', !isLogin);
    registerForm.classList.toggle('hidden', isLogin);

    if (headingEl) headingEl.textContent = isLogin ? 'ورود به حساب کاربری' : 'ایجاد حساب پژوهشگر';
    if (subtitleEl) {
      subtitleEl.textContent = isLogin
        ? 'برای مدیریت مقالات، خلاصه‌ها و یادداشت‌های پژوهشی وارد شوید'
        : 'مشخصات خود را وارد کنید تا فضای کاری پژوهشی شما آماده شود';
    }

    tabLogin.setAttribute('aria-selected', String(isLogin));
    tabRegister.setAttribute('aria-selected', String(!isLogin));
    tabLogin.classList.toggle('is-active', isLogin);
    tabRegister.classList.toggle('is-active', !isLogin);
  }

  tabLogin.addEventListener('click', () => switchTab('login'));
  tabRegister.addEventListener('click', () => switchTab('register'));

  // پر کردن سریع فیلدهای ورود از دیتابیس نمونه برای تست سریع (پژوهشگر و ادمین)
  function fillDemoCredentials(targetRoleName, labelFa) {
    const db = window.RSAtero.Store.getDb();
    if (!db) return;
    const roleObj = db.Roles.find((r) => r.Name === targetRoleName);
    if (!roleObj) return;
    const user = db.Users.find(
      (u) => u.IsActive && db.UserRoles.some((ur) => ur.UserId === u.Id && ur.RoleId === roleObj.Id)
    );
    if (!user) return;
    const plainPw = String(user.PasswordHash || '').replace('PBKDF2$RSAtero$', '');
    switchTab('login');
    document.getElementById('login-email').value = user.Email;
    document.getElementById('login-password').value = plainPw;
    setFieldError('login-email', null);
    setFieldError('login-password', null);
    hideAlert();
    window.RSAtero.Toast.info(`اطلاعات نمونه ${labelFa} (${user.FullName}) در فیلدها قرار گرفت.`);
  }

  document.getElementById('quick-fill-researcher')?.addEventListener('click', () => {
    fillDemoCredentials('Researcher', 'پژوهشگر');
  });

  document.getElementById('quick-fill-admin')?.addEventListener('click', () => {
    fillDemoCredentials('Admin', 'مدیر سیستم');
  });

  // فرم ورود
  loginForm.addEventListener('submit', (e) => {
    e.preventDefault();
    hideAlert();
    const email = document.getElementById('login-email').value.trim();
    const password = document.getElementById('login-password').value;

    let valid = true;
    if (!window.RSAtero.Validators.isValidEmail(email)) {
      setFieldError('login-email', 'لطفاً یک آدرس ایمیل معتبر وارد کنید.');
      valid = false;
    } else {
      setFieldError('login-email', null);
    }

    if (!password) {
      setFieldError('login-password', 'وارد کردن رمز عبور الزامی است.');
      valid = false;
    } else {
      setFieldError('login-password', null);
    }

    if (!valid) return;

    try {
      const user = window.RSAtero.AuthService.login({ email, password });
      window.RSAtero.Toast.success(`خوش آمدید، ${user.FullName}`);
      setTimeout(() => {
        window.location.href = window.RSAtero.AuthService.getHomeUrl(user.Role);
      }, 280);
    } catch (err) {
      showAlert(err.message, 'error');
      window.RSAtero.Toast.error(err.message);
    }
  });

  // فرم ثبت‌نام پژوهشگر جدید
  registerForm.addEventListener('submit', (e) => {
    e.preventDefault();
    hideAlert();
    const fullName = document.getElementById('reg-fullname').value.trim();
    const email = document.getElementById('reg-email').value.trim();
    const password = document.getElementById('reg-password').value;
    const confirm = document.getElementById('reg-confirm').value;

    let valid = true;
    if (fullName.length < 3) {
      setFieldError('reg-fullname', 'نام و نام خانوادگی باید حداقل ۳ کاراکتر باشد.');
      valid = false;
    } else {
      setFieldError('reg-fullname', null);
    }

    if (!window.RSAtero.Validators.isValidEmail(email)) {
      setFieldError('reg-email', 'فرمت آدرس ایمیل معتبر نیست.');
      valid = false;
    } else {
      setFieldError('reg-email', null);
    }

    const passErr = window.RSAtero.Validators.validatePassword(password);
    if (passErr) {
      setFieldError('reg-password', passErr);
      valid = false;
    } else {
      setFieldError('reg-password', null);
    }

    if (password !== confirm) {
      setFieldError('reg-confirm', 'تکرار رمز عبور با رمز عبور واردشده مطابقت ندارد.');
      valid = false;
    } else {
      setFieldError('reg-confirm', null);
    }

    if (!valid) return;

    try {
      const user = window.RSAtero.AuthService.register({ fullName, email, password });
      window.RSAtero.Toast.success('حساب پژوهشگر با موفقیت ایجاد شد.');
      setTimeout(() => {
        window.location.href = window.RSAtero.AuthService.getHomeUrl(user.Role);
      }, 320);
    } catch (err) {
      showAlert(err.message, 'error');
      window.RSAtero.Toast.error(err.message);
    }
  });
})();
