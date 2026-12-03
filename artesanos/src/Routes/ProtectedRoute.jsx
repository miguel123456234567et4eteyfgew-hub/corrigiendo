import { Navigate, Outlet } from "react-router-dom";
import { obtenerUsuario } from "../Utils/session";
import { RUTA_INICIO } from "../Config/menu";

// Sin "roles": exige solo tener sesión.
// Con "roles": además exige que el rol del usuario esté en la lista.
const ProtectedRoute = ({ roles }) => {
    const usuario = obtenerUsuario();
    console.log("PROTECTED ROUTE:", { usuario, ruta: usuario && RUTA_INICIO[usuario.rol] });
    // Sin sesión (o con un rol desconocido): al login
    if (!usuario || !RUTA_INICIO[usuario.rol]) {
        return <Navigate to="/login" replace />;
    }

    // Con sesión pero sin permiso: a la página de inicio de su rol
    if (roles && !roles.includes(usuario.rol)) {
        return <Navigate to={RUTA_INICIO[usuario.rol]} replace />;
    }

    return <Outlet />;
};

export default ProtectedRoute;