import { cerrarSesion, obtenerToken } from "../Utils/session";

const BASE_URL = (import.meta.env.VITE_API_URL || "/api").replace(/\/$/, "");

export async function apiRequest(path, options = {}) {
    const { method = "GET", body, headers = {}, skipAuth = false } = options;
    const token = skipAuth ? null : obtenerToken();

    const config = {
        method,
        cache: "no-store",
        headers: {
            "Content-Type": "application/json",
            ...headers,
        },
    };

    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }

    if (body !== undefined) {
        config.body = JSON.stringify(body);
    }


    const respuesta = await fetch(`${BASE_URL}${path}`, config);
    const texto = await respuesta.text();
    let data = null;

    if (texto) {
        try {
            data = JSON.parse(texto);
        } catch {
            data = { mensaje: texto };
        }
    }

    if (!respuesta.ok) {
        if (respuesta.status === 401 && !skipAuth) {
            cerrarSesion();
            if (window.location.pathname !== "/login") {
                window.location.replace("/login");
            }
        }
        const mensaje = data?.error || data?.mensaje || `Error HTTP ${respuesta.status}`;
        const err = new Error(mensaje);
        err.status = respuesta.status;
        err.data = data;
        throw err;
    }

    return data;
}
