import { Routes, Route, Navigate } from "react-router-dom";
import Login from "../Pages/Login/Login";
import Registro from "../Pages/Register/Register";
import Credenciales from "../Pages/Register/Credenciales";
import RecuperarClave from "../Pages/Recover/RecuperarClave";
import VerificarCodigo from "../Pages/Recover/VerificarCodigo";
import Home from "../Pages/Home/Home";
import ProtectedRoute from "./ProtectedRoute";
import Perfil from "../Pages/Perfil/Perfil";
import Configuracion from "../Pages/Configuracion/Configuracion";
import Clientes from "../Pages/Clientes/Clientes";
import Ordenes from "../Pages/Ordenes/Ordenes";
import Inicio from "../Pages/Inicio/Inicio";
import Comandas from "../Pages/Comandas/Comandas";
import Ventas from "../Pages/Ventas/Ventas";
import Sedes from "../Pages/Sedes/Sedes";
import Trabajadores from "../Pages/Trabajadores/Trabajadores";
import Menu from "../Pages/Menu/Menu";
import PublicRoute from "./PublicRoute";
import OrdenesAdmin from "../Pages/OrdenesAdmin/OrdenesAdmin";
import Reportes from "../Pages/Reportes/Reportes";
import ClientesAdmin from "../Pages/ClientesAdmin/ClientesAdmin";
import VentasAdmin from "../Pages/VentasAdmin/VentasAdmin";
import Productos from "../Pages/Productos/Productos";
import Inventarios from "../Pages/Inventarios/Inventarios";
import Proveedores from "../Pages/Proveedores/Proveedores";
const SinEndpointDisponible = ({ titulo }) => (
    <section style={{ padding: "2rem", maxWidth: "720px", margin: "0 auto" }}>
        <h1>{titulo}</h1>
        <p style={{ color: "#555" }}>
            Este módulo aún no cuenta con un endpoint habilitado en la API del backend para consultar o
            registrar pedidos a proveedores.
        </p>
    </section>
);
const NoEncontrada = () => <h1 style={{ padding: "2rem" }}>404 - Página no encontrada</h1>;

const AppRouter = () => {
    return (
        <Routes>
            {/* Públicas */}
            <Route element={<PublicRoute />}>
                <Route path="/" element={<Navigate to="/login" replace />} />
                <Route path="/login" element={<Login />} />
                <Route path="/registro" element={<Registro />} />
                <Route path="/registro/credenciales" element={<Credenciales />} />
                <Route path="/recuperar" element={<RecuperarClave />} />
                <Route path="/recuperar/verificar" element={<VerificarCodigo />} />
            </Route>
            {/* Privadas: requieren sesión y comparten Header + Footer */}
            <Route element={<ProtectedRoute />}>
                <Route element={<Home />}>
                    {/* Cualquier rol */}
                    <Route path="/perfil" element={<Perfil />} />
                    <Route path="/configuracion" element={<Configuracion />} />

                    {/* todos los roles */}
                    <Route element={<ProtectedRoute roles={["admin", "cajero", "mesero", "cocinero"]} />}>
                        <Route path="/inicio" element={<Inicio />} />
                    </Route>

                    {/* Solo admin */}
                    <Route element={<ProtectedRoute roles={["admin"]} />}>
                        <Route path="/trabajadores" element={<Trabajadores />} />
                        <Route path="/sedes" element={<Sedes />} />
                        <Route path="/menu" element={<Menu />} />
                        <Route path="/ventas/admin" element={<VentasAdmin />} />
                        <Route path="/clientes/admin" element={<ClientesAdmin />} />
                        <Route path="/productos" element={<Productos />} />
                        <Route path="/proveedores" element={<Proveedores />} />
                        <Route path="/pedidos-proveedores" element={<SinEndpointDisponible titulo="Pedidos a proveedores" />} />
                        <Route path="/reportes" element={<Reportes />} />
                        <Route path="/comandas/admin" element={<Comandas />} />
                        <Route path="/ordenes/admin" element={<OrdenesAdmin />} />
                        <Route path="/inventarios/admin" element={<Inventarios />} />
                    </Route>

                    {/* cajero */}
                    <Route element={<ProtectedRoute roles={["cajero"]} />}>
                        <Route path="/ventas" element={<Ventas />} />
                    </Route>

                    {/*  mesero */}
                    <Route element={<ProtectedRoute roles={["mesero"]} />}>
                        <Route path="/ordenes" element={<Ordenes />} />
                        <Route path="/clientes" element={<Clientes />} />
                    </Route>

                    {/* Solo cocinero */}
                    <Route element={<ProtectedRoute roles={["cocinero"]} />}>
                        <Route path="/inventarios" element={<Inventarios />} />
                        <Route path="/comandas" element={<Comandas />} />
                    </Route>


                </Route>
            </Route>

            {/* Cualquier otra ruta */}
            <Route path="*" element={<NoEncontrada />} />
        </Routes>
    );
};

export default AppRouter;
