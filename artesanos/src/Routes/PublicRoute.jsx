import { Navigate, Outlet } from "react-router-dom";
import { obtenerUsuario } from "../Utils/session";
import { RUTA_INICIO } from "../Config/menu";

// Para páginas que solo debe ver quien NO ha iniciado sesión (login, registro, recuperar clave).
// Si ya hay una sesión válida, lo manda a la página de inicio de su rol.
const PublicRoute = () => {
    const usuario = obtenerUsuario();

    // Solo redirige con un rol conocido; así no choca con ProtectedRoute
    // (que manda al login a quien tenga un rol desconocido) y no se forma un ciclo.
    if (usuario && RUTA_INICIO[usuario.rol]) {
        return <Navigate to={RUTA_INICIO[usuario.rol]} replace />;
    }

    return <Outlet />;
};

export default PublicRoute;
