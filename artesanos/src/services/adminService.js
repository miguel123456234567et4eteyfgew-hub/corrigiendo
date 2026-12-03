import { apiRequest } from "./apiClient";

export const obtenerUsuarios = () => apiRequest("/admin/usuarios");

export const obtenerCatalogosAdmin = () => apiRequest("/admin/catalogos");

export const registrarUsuario = (payload) =>
    apiRequest("/admin/usuarios", {
        method: "POST",
        body: payload,
    });

export const actualizarUsuario = (idusuario, payload) =>
    apiRequest(`/admin/usuarios/${encodeURIComponent(idusuario)}`, {
        method: "PUT",
        body: payload,
    });

export const inhabilitarUsuario = (idusuario) =>
    apiRequest(`/admin/usuarios/${encodeURIComponent(idusuario)}/inhabilitar`, {
        method: "PUT",
    });

export const obtenerSedes = () => apiRequest("/admin/sedes");

export const crearSede = (payload) =>
    apiRequest("/admin/sedes", {
        method: "POST",
        body: payload,
    });

export const actualizarSede = (idsede, payload) =>
    apiRequest(`/admin/sedes/${encodeURIComponent(idsede)}`, {
        method: "PUT",
        body: payload,
    });

export const obtenerAsignacionesSede = () => apiRequest("/admin/sedes/asignaciones");

export const asignarSedeTrabajador = (payload) =>
    apiRequest("/admin/sedes/asignaciones", {
        method: "POST",
        body: payload,
    });

export const finalizarAsignacionSede = (idsedetrab, fechafin) =>
    apiRequest(`/admin/sedes/asignaciones/${encodeURIComponent(idsedetrab)}/finalizar`, {
        method: "PUT",
        body: { fechafin },
    });

export const eliminarSede = (idsede) =>
    apiRequest(`/admin/sedes/${encodeURIComponent(idsede)}`, {
        method: "DELETE",
    });

export const obtenerReporteVentasMes = ({ anio, mes, idsede }) => {
    const params = new URLSearchParams({ anio: String(anio), mes: String(mes) });
    if (idsede) params.set("idsede", String(idsede));
    return apiRequest(`/admin/reportes/ventas-mes?${params.toString()}`);
};

export const obtenerRankingPlatos = ({ inicio, fin, idsede }) => {
    const params = new URLSearchParams({ inicio, fin });
    if (idsede) params.set("idsede", String(idsede));
    return apiRequest(`/admin/reportes/ranking-platos?${params.toString()}`);
};

export const obtenerRankingClientes = ({ inicio, fin, idsede, limite = 10 }) => {
    const params = new URLSearchParams({ inicio, fin, limite: String(limite) });
    if (idsede) params.set("idsede", String(idsede));
    return apiRequest(`/admin/reportes/ranking-clientes?${params.toString()}`);
};

export const obtenerAuditoriaVentas = () => apiRequest("/admin/auditoria/ventas");

export const obtenerAuditoriaInventario = () => apiRequest("/admin/auditoria/inventario");
