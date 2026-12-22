(function () {
    const ACCOUNTS_KEY = "charvtoons_accounts_v1";
    const SESSION_KEY = "charvtoons_session_v1";
    const DEFAULT_AVATAR = "sinfoto.png";

    function normalizeName(name) {
        return String(name || "").trim().toLowerCase().replace(/\s+/g, " ");
    }

    function getAccounts() {
        try {
            const raw = JSON.parse(localStorage.getItem(ACCOUNTS_KEY));
            return Array.isArray(raw) ? raw : [];
        } catch (e) {
            return [];
        }
    }

    function saveAccounts(accounts) {
        localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
    }

    function getSessionUsername() {
        return localStorage.getItem(SESSION_KEY) || null;
    }

    function setSessionUsername(username) {
        if (username) {
            localStorage.setItem(SESSION_KEY, username);
        } else {
            localStorage.removeItem(SESSION_KEY);
        }
    }

    function getCurrentUser() {
        const active = getSessionUsername();
        if (!active) return null;
        const accounts = getAccounts();
        return accounts.find(acc => normalizeName(acc.username) === normalizeName(active)) || null;
    }

    function isUsernameTaken(username, excludeId) {
        const norm = normalizeName(username);
        if (!norm) return false;
        return getAccounts().some(acc =>
            normalizeName(acc.username) === norm && acc.id !== excludeId
        );
    }

    function createAccount({ username, password, avatarDataUrl }) {
        const cleanName = String(username || "").trim().replace(/\s+/g, " ");
        if (!cleanName) {
            return { ok: false, error: "Escribe un nombre de usuario." };
        }
        if (!password || password.length < 3) {
            return { ok: false, error: "Escribe una contraseña (mínimo 3 caracteres)." };
        }
        if (isUsernameTaken(cleanName, null)) {
            return { ok: false, error: `El nombre "${cleanName}" ya está ocupado. Solo se liberará si borran esa cuenta.` };
        }

        const accounts = getAccounts();
        const newAcc = {
            id: "u_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7),
            username: cleanName,
            password: String(password),
            avatar: avatarDataUrl || DEFAULT_AVATAR,
            banner: "",
            createdAt: new Date().toISOString()
        };

        accounts.push(newAcc);
        saveAccounts(accounts);
        setSessionUsername(newAcc.username);
        return { ok: true, user: newAcc };
    }

    function loginAccount(username, password) {
        const norm = normalizeName(username);
        const accounts = getAccounts();
        const found = accounts.find(acc => normalizeName(acc.username) === norm);
        if (!found || found.password !== String(password)) {
            return { ok: false, error: "Nombre de usuario o contraseña incorrectos." };
        }
        setSessionUsername(found.username);
        return { ok: true, user: found };
    }

    function updateProfile({ username, avatarDataUrl, bannerDataUrl }) {
        const current = getCurrentUser();
        if (!current) {
            return { ok: false, error: "No hay sesión activa." };
        }

        const cleanName = String(username || "").trim().replace(/\s+/g, " ");
        if (!cleanName) {
            return { ok: false, error: "El nombre de usuario no puede estar vacío." };
        }
        if (isUsernameTaken(cleanName, current.id)) {
            return { ok: false, error: `El nombre "${cleanName}" ya está ocupado por otra cuenta.` };
        }

        const accounts = getAccounts();
        const idx = accounts.findIndex(acc => acc.id === current.id);
        if (idx === -1) return { ok: false, error: "Cuenta no encontrada." };

        accounts[idx].username = cleanName;
        if (avatarDataUrl !== undefined) {
            accounts[idx].avatar = avatarDataUrl || DEFAULT_AVATAR;
        }
        if (bannerDataUrl !== undefined) {
            accounts[idx].banner = bannerDataUrl || "";
        }

        saveAccounts(accounts);
        setSessionUsername(cleanName);
        return { ok: true, user: accounts[idx] };
    }

    function deleteCurrentAccount() {
        const current = getCurrentUser();
        if (!current) return { ok: false, error: "No hay sesión activa." };

        const accounts = getAccounts().filter(acc => acc.id !== current.id);
        saveAccounts(accounts);
        setSessionUsername(null);
        return { ok: true };
    }

    function logoutAccount() {
        setSessionUsername(null);
    }

    function fileToSquare400(file) {
        return new Promise((resolve, reject) => {
            if (!file) {
                resolve(DEFAULT_AVATAR);
                return;
            }
            const reader = new FileReader();
            reader.onload = () => {
                const img = new Image();
                img.onload = () => {
                    const size = 400;
                    const canvas = document.createElement("canvas");
                    canvas.width = size;
                    canvas.height = size;
                    const ctx = canvas.getContext("2d");

                    const scale = Math.max(size / img.width, size / img.height);
                    const sw = size / scale;
                    const sh = size / scale;
                    const sx = (img.width - sw) / 2;
                    const sy = (img.height - sh) / 2;

                    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, size, size);
                    resolve(canvas.toDataURL("image/jpeg", 0.85));
                };
                img.onerror = () => reject(new Error("No se pudo leer la imagen."));
                img.src = reader.result;
            };
            reader.onerror = () => reject(new Error("Error al abrir el archivo."));
            reader.readAsDataURL(file);
        });
    }

    function fileToBanner(file) {
        return new Promise((resolve, reject) => {
            if (!file) {
                resolve("");
                return;
            }
            const reader = new FileReader();
            reader.onload = () => {
                const img = new Image();
                img.onload = () => {
                    const targetW = 1100;
                    const targetH = 260;
                    const canvas = document.createElement("canvas");
                    canvas.width = targetW;
                    canvas.height = targetH;
                    const ctx = canvas.getContext("2d");

                    const scale = Math.max(targetW / img.width, targetH / img.height);
                    const sw = targetW / scale;
                    const sh = targetH / scale;
                    const sx = (img.width - sw) / 2;
                    const sy = (img.height - sh) / 2;

                    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetW, targetH);
                    resolve(canvas.toDataURL("image/jpeg", 0.82));
                };
                img.onerror = () => reject(new Error("No se pudo leer el banner."));
                img.src = reader.result;
            };
            reader.onerror = () => reject(new Error("Error al abrir el banner."));
            reader.readAsDataURL(file);
        });
    }

    function renderAuthSlot(containerId) {
        const el = document.getElementById(containerId);
        if (!el) return;
        const user = getCurrentUser();

        if (!user) {
            el.innerHTML = `
                <div class="auth-slot">
                    <a href="crearcuenta.html" class="auth-btn">Crear cuenta</a>
                    <a href="iniciarsesion.html" class="auth-btn alt">Iniciar sesión</a>
                </div>
            `;
        } else {
            const avatar = user.avatar || DEFAULT_AVATAR;
            el.innerHTML = `
                <a href="perfil.html" class="auth-profile-chip" title="Ir a mi perfil">
                    <img src="${avatar}" alt="${escapeAttr(user.username)}" onerror="this.src='${DEFAULT_AVATAR}'">
                    <span>${escapeHtml(user.username)}</span>
                </a>
            `;
        }
    }

    function escapeHtml(str) {
        return String(str).replace(/[&<>"']/g, m => ({
            "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
        }[m]));
    }

    function escapeAttr(str) {
        return escapeHtml(str);
    }

    window.CharvAuth = {
        DEFAULT_AVATAR,
        getCurrentUser,
        createAccount,
        loginAccount,
        updateProfile,
        deleteCurrentAccount,
        logoutAccount,
        fileToSquare400,
        fileToBanner,
        renderAuthSlot,
        escapeHtml
    };
})();