
const client = window.supabaseClient;

document.addEventListener("DOMContentLoaded", async () => {
  const box = document.getElementById("accountBox");
  if (!box || !client) return;

  const status = document.getElementById("authStatus");
  const userInfo = document.getElementById("userInfo");
  const loginForm = document.getElementById("loginForm");
  const registerForm = document.getElementById("registerForm");
  const resetButton = document.getElementById("resetPassword");
  const logoutButton = document.getElementById("logoutButton");
  const showRegister = document.getElementById("showRegister");
  const showLogin = document.getElementById("showLogin");

  function message(text, error = false) {
    status.textContent = text;
    status.style.color = error ? "#a93632" : "#405b43";
  }

  function showForm(form) {
    loginForm.hidden = form !== "login";
    registerForm.hidden = form !== "register";
  }

  function updateAccount(user) {
    if (user) {
      userInfo.hidden = false;
      userInfo.textContent = "Вы вошли как: " + user.email;
      logoutButton.hidden = false;
      loginForm.hidden = true;
      registerForm.hidden = true;
      message("Вы успешно вошли в аккаунт.");
    } else {
      userInfo.hidden = true;
      logoutButton.hidden = true;
      userInfo.textContent = "";
      showForm("login");
      message("Войдите или создайте новый аккаунт.");
    }
  }

  showRegister.addEventListener("click", () => {
    showForm("register");
    message("Заполните данные для регистрации.");
  });

  showLogin.addEventListener("click", () => {
    showForm("login");
    message("Введите электронную почту и пароль.");
  });

  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const email = document.getElementById("loginEmail").value.trim();
    const password = document.getElementById("loginPassword").value;

    const { data, error } = await client.auth.signInWithPassword({
      email,
      password
    });

    if (error) {
      message("Не удалось войти: " + error.message, true);
      return;
    }

    updateAccount(data.user);
  });

  registerForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const email = document.getElementById("registerEmail").value.trim();
    const password = document.getElementById("registerPassword").value;
    const repeated = document.getElementById("repeatPassword").value;

    if (password.length < 8) {
      message("Пароль должен содержать не менее 8 символов.", true);
      return;
    }

    if (password !== repeated) {
      message("Пароли не совпадают.", true);
      return;
    }

    const { data, error } = await client.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: window.location.origin +
          window.location.pathname
      }
    });

    if (error) {
      message("Не удалось зарегистрироваться: " + error.message, true);
      return;
    }

    if (data.session) {
      updateAccount(data.user);
    } else {
      message("Регистрация выполнена. Проверьте почту и подтвердите адрес.");
      registerForm.reset();
    }
  });

  resetButton.addEventListener("click", async () => {
    const email = document.getElementById("loginEmail").value.trim();

    if (!email) {
      message("Сначала введите электронную почту.", true);
      return;
    }

    const { error } = await client.auth.resetPasswordForEmail(email, {
      redirectTo: window.location.origin + window.location.pathname
    });

    if (error) {
      message("Не удалось отправить письмо: " + error.message, true);
    } else {
      message("Если адрес зарегистрирован, письмо для восстановления отправлено.");
    }
  });

  logoutButton.addEventListener("click", async () => {
    const { error } = await client.auth.signOut();

    if (error) {
      message("Не удалось выйти: " + error.message, true);
      return;
    }

    updateAccount(null);
  });

  const { data, error } = await client.auth.getSession();

  if (error) {
    message("Не удалось проверить аккаунт: " + error.message, true);
  } else {
    updateAccount(data.session?.user ?? null);
  }

  client.auth.onAuthStateChange((_event, session) => {
    updateAccount(session?.user ?? null);
  });
});
