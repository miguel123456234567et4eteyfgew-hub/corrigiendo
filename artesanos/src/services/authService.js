import { apiRequest } from "./apiClient";

export async function iniciarSesion(usuario, contrasenia) {
  return apiRequest("/auth/login", {
    method: "POST",
    body: { usuario, contrasenia },
    skipAuth: true,
  });
}

export const obtenerPerfil = () => apiRequest("/auth/perfil");

export const cambiarContrasenia = (nuevaContrasenia) =>
    apiRequest("/auth/cambiar-contrasenia", {
        method: "PUT",
        body: { nuevaContrasenia },
    });
