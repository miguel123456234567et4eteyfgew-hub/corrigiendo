import { apiRequest } from "./apiClient";

export const obtenerCatalogosCocinero = () => apiRequest("/cocinero/catalogos");

export const obtenerMiSedeCocinero = () => apiRequest("/cocinero/mi-sede");

export const obtenerComandas = () => apiRequest("/cocinero/cocina");

export const actualizarEstadoPlato = (payload) =>
    apiRequest("/cocinero/cocina/plato", {
        method: "PUT",
        body: payload,
    });

export const obtenerProductos = () => apiRequest("/cocinero/productos");

export const obtenerUltimoInventario = () => apiRequest("/cocinero/inventario/ultimo");

export const registrarInventarioDiario = (payload) =>
    apiRequest("/cocinero/inventario", {
        method: "POST",
        body: payload,
    });

export const actualizarInventarioProducto = (payload) =>
    apiRequest("/cocinero/inventario/producto", {
        method: "PUT",
        body: payload,
    });
