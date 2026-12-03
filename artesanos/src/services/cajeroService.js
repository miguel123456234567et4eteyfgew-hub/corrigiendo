import { apiRequest } from "./apiClient";

export const obtenerCatalogosCajero = () => apiRequest("/cajero/catalogos");

export const obtenerMiSedeCajero = () => apiRequest("/cajero/mi-sede");

export const obtenerOrdenesCajero = () => apiRequest("/cajero/ordenes");

export const obtenerVentas = () => apiRequest("/cajero/ventas");

export const registrarVenta = (venta) =>
    apiRequest("/cajero/ventas", {
        method: "POST",
        body: venta,
    });

export const actualizarEstadoVenta = (idventa, idestadoventa, estado_nombre) =>
    apiRequest(`/cajero/ventas/${encodeURIComponent(idventa)}/estado`, {
        method: "PUT",
        body: { idestadoventa, estado_nombre },
    });
