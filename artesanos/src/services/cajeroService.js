import { apiRequest } from "./apiClient";

export const obtenerMiSedeCajero = () => apiRequest("/cajero/mi-sede");

export const obtenerOrdenesCajero = () => apiRequest("/cajero/ordenes");

export const obtenerVentas = () => apiRequest("/cajero/ventas");

export const registrarVenta = (venta) =>
    apiRequest("/cajero/ventas", {
        method: "POST",
        body: venta,
    });

export const actualizarEstadoVenta = (idventa, idestadoventa) =>
    apiRequest(`/cajero/ventas/${encodeURIComponent(idventa)}/estado`, {
        method: "PUT",
        body: { idestadoventa },
    });
