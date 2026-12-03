import { apiRequest } from "./apiClient";

export const obtenerCatalogosMesero = () => apiRequest("/mesero/catalogos");

export const obtenerMiSedeMesero = () => apiRequest("/mesero/mi-sede");

export const obtenerClientes = () => apiRequest("/mesero/clientes");

export const registrarCliente = (cliente) =>
    apiRequest("/mesero/clientes", {
        method: "POST",
        body: cliente,
    });

export const eliminarCliente = (idcliente) =>
    apiRequest(`/mesero/clientes/${encodeURIComponent(idcliente)}`, {
        method: "DELETE",
    });

export const obtenerOrdenesMesero = () => apiRequest("/mesero/ordenes");

export const registrarOrden = (orden) =>
    apiRequest("/mesero/ordenes", {
        method: "POST",
        body: orden,
    });
