const CLAVE_USUARIO = "usuario";
const CLAVE_TOKEN = "token";

export const normalizarRol = (rol = "") => {
    const r = String(rol).trim().toLowerCase();
    if (r === "administrador" || r === "admin") return "admin";
    if (r === "mesero") return "mesero";
    if (r === "cajero") return "cajero";
    if (r === "cocinero" || r === "cocina") return "cocinero";
    return r;
};

export const obtenerUsuario = () => {
    try {
        const raw =
            localStorage.getItem(CLAVE_USUARIO) ||
            sessionStorage.getItem(CLAVE_USUARIO);
        if (!raw) return null;

        const u = JSON.parse(raw);
        const rol = normalizarRol(u.rol ?? u.rol_usuario);

        return {
            ...u,
            id: u.id ?? u.idusuario,
            nombre: u.nombre ?? u.nombre_completo ?? u.nombre_usuario,
            usuario: u.usuario ?? u.nombre_usuario,
            rol,
        };
    } catch {
        return null;
    }
};

export const obtenerToken = () => {
    return (
        localStorage.getItem(CLAVE_TOKEN) ||
        sessionStorage.getItem(CLAVE_TOKEN) ||
        obtenerUsuario()?.token ||
        null
    );
};

export const guardarToken = (token, recordar = true) => {
    if (!token) return;
    const storage = recordar ? localStorage : sessionStorage;
    const otro = recordar ? sessionStorage : localStorage;
    otro.removeItem(CLAVE_TOKEN);
    storage.setItem(CLAVE_TOKEN, token);
};

export const guardarUsuario = (datos, recordar = true) => {
    const u = datos?.usuario && typeof datos.usuario === "object" ? datos.usuario : datos;
    const token = datos?.token || u?.token;
    const rol = normalizarRol(u?.rol ?? u?.rol_usuario);

    const normalizado = {
        ...u,
        id: u?.id ?? u?.idusuario,
        nombre: u?.nombre ?? u?.nombre_completo ?? u?.nombre_usuario,
        usuario: u?.usuario ?? u?.nombre_usuario,
        rol,
    };

    const storage = recordar ? localStorage : sessionStorage;
    const otro = recordar ? sessionStorage : localStorage;

    otro.removeItem(CLAVE_USUARIO);
    storage.setItem(CLAVE_USUARIO, JSON.stringify(normalizado));

    if (token) {
        guardarToken(token, recordar);
    }
};

export const cerrarSesion = () => {
    localStorage.removeItem(CLAVE_USUARIO);
    localStorage.removeItem(CLAVE_TOKEN);
    sessionStorage.removeItem(CLAVE_USUARIO);
    sessionStorage.removeItem(CLAVE_TOKEN);
};

export const iniciales = (nombre = "") =>
    nombre
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((p) => p[0]?.toUpperCase() ?? "")
        .join("") || "?";


export const guardarSesion = (datos, tokenORecordar = true, recordarParam = true) => {
    if (typeof tokenORecordar === "string") {
        return guardarUsuario({ ...(datos || {}), token: tokenORecordar }, Boolean(recordarParam));
    }
    return guardarUsuario(datos, Boolean(tokenORecordar));
};