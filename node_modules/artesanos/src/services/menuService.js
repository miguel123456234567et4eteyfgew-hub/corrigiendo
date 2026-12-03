import { apiRequest } from "./apiClient";

export const obtenerPlatos = (soloActivos = false) =>
    apiRequest(soloActivos ? "/menu?soloActivos=true" : "/menu");

export const crearPlato = (plato) =>
    apiRequest("/menu", {
        method: "POST",
        body: plato,
    });

export const actualizarPlato = (id, updates) =>
    apiRequest(`/menu/${encodeURIComponent(id)}`, {
        method: "PUT",
        body: updates,
    });
