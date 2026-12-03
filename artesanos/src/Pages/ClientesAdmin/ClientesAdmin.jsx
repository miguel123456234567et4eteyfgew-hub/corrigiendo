import { useState, useEffect, useMemo } from "react";
import "material-symbols/outlined.css";
import { obtenerClientes } from "../../services/meseroService";
import { formatearTelefono } from "../../Utils/formato";
import "./ClientesAdmin.css";

const obtenerIniciales = (nombreCompleto = "") => {
    const partes = nombreCompleto.trim().split(/\s+/);
    if (!partes[0]) return "??";
    if (partes.length === 1) return partes[0].substring(0, 2).toUpperCase();
    return (partes[0][0] + partes[1][0]).toUpperCase();
};

const ClientesAdmin = () => {
    const [clientes, setClientes] = useState([]);
    const [cargando, setCargando] = useState(true);
    const [error, setError] = useState("");
    const [busqueda, setBusqueda] = useState("");
    const [filtroEstado, setFiltroEstado] = useState("all");

    useEffect(() => {
        let activo = true;

        obtenerClientes()
            .then((data) => {
                if (activo) {
                    setError("");
                    setClientes(Array.isArray(data) ? data : []);
                }
            })
            .catch((err) => {
                if (activo) setError(err.message || "No se pudo cargar el listado de clientes.");
            })
            .finally(() => {
                if (activo) setCargando(false);
            });

        return () => {
            activo = false;
        };
    }, []);

    const contadores = useMemo(() => {
        const total = clientes.length;
        const activos = clientes.filter((c) => c.estado_cliente?.toLowerCase() === "activo").length;
        const inactivos = total - activos;
        return { total, activos, inactivos };
    }, [clientes]);

    const clientesFiltrados = useMemo(() => {
        const termino = busqueda.toLowerCase().trim();
        const telefonoBuscado = termino.replace(/\s+/g, "");

        return clientes.filter((cliente) => {
            const estadoCliente = cliente.estado_cliente?.toLowerCase();
            const coincideEstado = filtroEstado === "all" || estadoCliente === filtroEstado;
            const nombre = cliente.nombre_completo_cli || "";
            const telefono = String(cliente.telefono_cliente || "");

            const coincideTexto =
                !termino ||
                nombre.toLowerCase().includes(termino) ||
                telefono.replace(/\s+/g, "").includes(telefonoBuscado);

            return coincideEstado && coincideTexto;
        });
    }, [clientes, filtroEstado, busqueda]);

    return (
        <main className="apl-main">
            <div className="apl-container">
                <div className="apl-page-header">
                    <h1 className="apl-page-title">Directorio de Clientes</h1>
                    <p className="apl-page-subtitle">
                        Consulta el listado general de clientes registrados en el sistema, total de órdenes y estado actual.
                    </p>
                </div>

                {error && (
                    <div className="apl-empty-state" role="alert" style={{ color: "#b3261e", marginBottom: "1rem" }}>
                        {error}
                    </div>
                )}

                <div className="apl-metrics-grid">
                    <div className="apl-metric-card">
                        <div className="apl-metric-icon active">
                            <span className="material-symbols-outlined">verified</span>
                        </div>
                        <div>
                            <span className="apl-metric-label">Comensales Activos</span>
                            <span className="apl-metric-value">{contadores.activos} clientes</span>
                        </div>
                        <span className="material-symbols-outlined apl-metric-watermark">local_pizza</span>
                    </div>

                    <div className="apl-metric-card">
                        <div className="apl-metric-icon inactive">
                            <span className="material-symbols-outlined">person_off</span>
                        </div>
                        <div>
                            <span className="apl-metric-label">Comensales Inactivos</span>
                            <span className="apl-metric-value">{contadores.inactivos} clientes</span>
                        </div>
                        <span className="material-symbols-outlined apl-metric-watermark">history_toggle_off</span>
                    </div>
                </div>

                <div className="apl-toolbar">
                    <div className="apl-search-box">
                        <span className="material-symbols-outlined apl-search-icon">search</span>
                        <input
                            type="text"
                            className="apl-search-input"
                            placeholder="Buscar por nombre, apellido o teléfono celular..."
                            value={busqueda}
                            onChange={(e) => setBusqueda(e.target.value)}
                        />
                        {busqueda && (
                            <button
                                type="button"
                                className="apl-clear-search"
                                title="Limpiar búsqueda"
                                onClick={() => setBusqueda("")}
                            >
                                <span className="material-symbols-outlined icon-18">close</span>
                            </button>
                        )}
                    </div>

                    <div className="apl-filter-tabs">
                        <button
                            type="button"
                            className={`apl-tab ${filtroEstado === "all" ? "active" : ""}`}
                            onClick={() => setFiltroEstado("all")}
                        >
                            <span>Todos</span>
                            <span className="apl-tab-badge">{contadores.total}</span>
                        </button>

                        <button
                            type="button"
                            className={`apl-tab ${filtroEstado === "activo" ? "active" : ""}`}
                            onClick={() => setFiltroEstado("activo")}
                        >
                            <span className="apl-dot bg-secondary" />
                            <span>Activos</span>
                            <span className="apl-tab-badge">{contadores.activos}</span>
                        </button>

                        <button
                            type="button"
                            className={`apl-tab ${filtroEstado === "inactivo" ? "active" : ""}`}
                            onClick={() => setFiltroEstado("inactivo")}
                        >
                            <span className="apl-dot bg-outline" />
                            <span>Inactivos</span>
                            <span className="apl-tab-badge">{contadores.inactivos}</span>
                        </button>
                    </div>
                </div>

                {cargando ? (
                    <div className="apl-empty-state">Cargando clientes...</div>
                ) : clientesFiltrados.length === 0 ? (
                    <div className="apl-empty-state">
                        No se encontraron clientes registrados con los criterios seleccionados.
                    </div>
                ) : (
                    <div className="apl-table-card">
                        <table className="apl-table">
                            <thead>
                                <tr>
                                    <th>Comensal / Cliente</th>
                                    <th>Teléfono Celular</th>
                                    <th className="text-center">Órdenes registradas</th>
                                    <th className="text-center">Última orden</th>
                                    <th className="text-center">Estado</th>
                                </tr>
                            </thead>
                            <tbody>
                                {clientesFiltrados.map((cliente) => {
                                    const esActivo = cliente.estado_cliente?.toLowerCase() === "activo";
                                    const nombre = cliente.nombre_completo_cli;
                                    const telefono = cliente.telefono_cliente;
                                    return (
                                        <tr
                                            key={cliente.idcliente}
                                            className={`apl-table-row ${!esActivo ? "row-inactive" : ""}`}
                                        >
                                            <td data-label="Comensal / Cliente">
                                                <div className="apl-client-cell">
                                                    <div className={`apl-client-avatar ${esActivo ? "avatar-primary-fixed" : "avatar-neutral"}`}>
                                                        {obtenerIniciales(nombre)}
                                                    </div>
                                                    <div className="apl-client-info">
                                                        <span className="apl-client-name">{nombre}</span>
                                                    </div>
                                                </div>
                                            </td>
                                            <td data-label="Teléfono Celular">
                                                <a href={`tel:${telefono}`} className="apl-phone-link">
                                                    <span className={`material-symbols-outlined icon-18 ${esActivo ? "text-primary" : "text-outline"}`}>
                                                        phone_iphone
                                                    </span>
                                                    <span className={!esActivo ? "text-muted" : ""}>{formatearTelefono(telefono)}</span>
                                                </a>
                                            </td>
                                            <td data-label="Órdenes registradas" className="text-center">
                                                <strong>{Number(cliente.total_ordenes || 0)}</strong>
                                            </td>
                                            <td data-label="Última orden" className="text-center">
                                                <span>
                                                    {cliente.ultima_orden_fecha
                                                        ? String(cliente.ultima_orden_fecha).slice(0, 10)
                                                        : "Sin órdenes"}
                                                </span>
                                            </td>
                                            <td data-label="Estado" className="text-center">
                                                <span className={`apl-status-badge ${esActivo ? "status-active" : "status-inactive"}`}>
                                                    <span className={`apl-dot ${esActivo ? "bg-secondary" : "bg-outline"}`} />
                                                    <span>{cliente.estado_cliente}</span>
                                                </span>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </main>
    );
};

export default ClientesAdmin;