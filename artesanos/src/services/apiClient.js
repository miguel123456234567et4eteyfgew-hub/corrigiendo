import { cerrarSesion, obtenerToken } from "../Utils/session";

const BASE_URL = (import.meta.env.VITE_API_URL || "/api").replace(/\/$/, "");

export async function apiRequest(path, options = {}) {
    const { method = "GET", body, headers = {}, skipAuth = false } = options;
    const token = skipAuth ? null : obtenerToken();

    const config = {
        method,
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

    if (respuesta.status === 401 && !skipAuth) {
        console.error("401 DETECTADO EN:", `${BASE_URL}${path}`, {
            tokenEnviado: token,
            respuestaBackend: data,
        });
        // cerrarSesion();
        // if (window.location.pathname !== "/login") {
        //     window.location.replace("/login");
        // }
    }

    return data;
}
