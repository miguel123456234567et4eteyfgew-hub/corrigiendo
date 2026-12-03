import { useCallback, useEffect, useMemo, useState } from "react";
import "material-symbols/outlined.css";
import mascota from "../../assets/mascota.png";
import { obtenerOrdenesCajero, obtenerVentas } from "../../services/cajeroService";
import { obtenerAuditoriaVentas, obtenerSedes } from "../../services/adminService";
import { formatearPesos } from "../../Utils/formato";
import "./VentasAdmin.css";

const pad = (n) => String(n).padStart(2, "0");
const aISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fechaDe = (diasAtras) => {
    const d = new Date();
    d.setDate(d.getDate() - diasAtras);
    return d;
};

const clavePago = (texto = "") => {
    const t = String(texto).toLowerCase();
    if (t.includes("transfer") || t.includes("nequi") || t.includes("davi")) return "transferencia";
    if (t.includes("data") || t.includes("tarj")) return "datafono";
    return "efectivo";
};

const claveEstado = (texto = "") => {
    const t = String(texto).toLowerCase();
    if (t.includes("cancel") || t.includes("anul")) return "cancelada";
    if (t.includes("pend")) return "pendiente";
    return "pagada";
};

const ModalAuditoriaVenta = ({ venta, registros, onCerrar }) => {
    useEffect(() => {
        const esc = (e) => e.key === "Escape" && onCerrar();
        document.addEventListener("keydown", esc);
        return () => document.removeEventListener("keydown", esc);
    }, [onCerrar]);

    return (
        <div
            style={{
                position: "fixed",
                inset: 0,
                background: "rgba(0,0,0,0.5)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                padding: "1rem",
                zIndex: 1000,
            }}
            role="dialog"
            aria-modal="true"
            onMouseDown={(e) => e.target === e.currentTarget && onCerrar()}
        >
            <div
                style={{
                    background: "#fff",
                    borderRadius: "16px",
                    maxWidth: "640px",
                    width: "100%",
                    maxHeight: "85vh",
                    overflow: "auto",
                    padding: "1.5rem",
                    boxShadow: "0 20px 50px rgba(0,0,0,0.2)",
                }}
            >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
                    <div>
                        <h3 style={{ margin: 0 }}>Auditoría de Venta #V-{venta.idventa}</h3>
                        <small style={{ color: "#666" }}>
                            Orden #{venta.idorden} • {venta.cliente} • {venta.nombre_sede}
                        </small>
                    </div>
                    <button type="button" className="apv-audit-btn" onClick={onCerrar} aria-label="Cerrar">
                        <span className="material-symbols-outlined">close</span>
                    </button>
                </div>

                {registros.length === 0 ? (
                    <p style={{ color: "#666" }}>No se encontraron eventos registrados para esta venta.</p>
                ) : (
                    <div style={{ display: "grid", gap: "0.75rem" }}>
                        {registros.map((r) => (
                            <div
                                key={r.id_auditoria}
                                style={{
                                    border: "1px solid #e5e7eb",
                                    borderRadius: "10px",
                                    padding: "0.85rem",
                                    background: "#fafafa",
                                }}
                            >
                                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "0.35rem" }}>
                                    <strong>Evento: {r.operacion}</strong>
                                    <span style={{ fontSize: "0.85rem", color: "#555" }}>
                                        {r.fecha_evento ? new Date(r.fecha_evento).toLocaleString("es-CO") : ""}
                                    </span>
                                </div>
                                <div style={{ fontSize: "0.85rem", color: "#444" }}>
                                    <div>Responsable registrado: {r.usuario_bd || "Sistema"}</div>
                                    {r.datos_nuevos && (
                                        <div>
                                            Total nuevo: {formatearPesos(r.datos_nuevos.total_venta ?? venta.total_venta)} COP
                                        </div>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
};

const VentasAdmin = () => {
    const [ventasRaw, setVentasRaw] = useState([]);
    const [ordenesRaw, setOrdenesRaw] = useState([]);
    const [auditoriaRaw, setAuditoriaRaw] = useState([]);
    const [sedesCatalogo, setSedesCatalogo] = useState([]);
    const [cargando, setCargando] = useState(true);
    const [error, setError] = useState("");

    const [sedeActiva, setSedeActiva] = useState("all");
    const [busqueda, setBusqueda] = useState("");
    const [periodoActivo, setPeriodoActivo] = useState("all"); // all | today | yesterday | week | custom
    const [fechaEspecifica, setFechaEspecifica] = useState("");
    const [filtroPago, setFiltroPago] = useState("all");
    const [filtroEstado, setFiltroEstado] = useState("all");
    const [ventaAuditoria, setVentaAuditoria] = useState(null);

    const cargarVentas = useCallback(async () => {
        setCargando(true);
        setError("");
        try {
            const [vntRes, ordRes, audRes, sedesRes] = await Promise.all([
                obtenerVentas(),
                obtenerOrdenesCajero().catch(() => []),
                obtenerAuditoriaVentas().catch(() => []),
                obtenerSedes().catch(() => []),
            ]);
            setVentasRaw(Array.isArray(vntRes) ? vntRes : []);
            setOrdenesRaw(Array.isArray(ordRes) ? ordRes : []);
            setAuditoriaRaw(Array.isArray(audRes) ? audRes : []);
            setSedesCatalogo(Array.isArray(sedesRes) ? sedesRes : []);
        } catch (err) {
            setError(err.message || "Error al cargar el registro de ventas.");
        } finally {
            setCargando(false);
        }
    }, []);

    useEffect(() => {
        const timer = setTimeout(() => {
            cargarVentas();
        }, 0);
        return () => clearTimeout(timer);
    }, [cargarVentas]);

    const ordenesPorId = useMemo(() => {
        const map = new Map();
        ordenesRaw.forEach((o) => map.set(String(o.idorden), o));
        return map;
    }, [ordenesRaw]);

    const ventas = useMemo(() => {
        return ventasRaw.map((v) => {
            const ord = ordenesPorId.get(String(v.idorden));
            const fechaISO = v.fecha_venta ? String(v.fecha_venta).slice(0, 10) : "";
            const horaTexto = v.hora_venta ? String(v.hora_venta).slice(0, 5) : "--:--";
            return {
                ...v,
                factura: `V-${v.idventa}`,
                cliente: ord?.nombre_cliente || `Orden #${v.idorden}`,
                mesero: ord?.nombre_mesero || "",
                fechaISO,
                fechaTexto: [fechaISO, horaTexto].filter(Boolean).join(" • "),
                metodoClave: clavePago(v.metodopago_venta),
                estadoClave: claveEstado(v.estado_venta),
            };
        });
    }, [ventasRaw, ordenesPorId]);

    const sedesDisponibles = useMemo(
        () =>
            [
                ...new Set([
                    ...sedesCatalogo.map((s) => s.nombre_sede).filter(Boolean),
                    ...ventas.map((v) => v.nombre_sede).filter(Boolean),
                    ...ordenesRaw.map((o) => o.nombre_sede).filter(Boolean),
                ]),
            ].sort(),
        [sedesCatalogo, ventas, ordenesRaw]
    );

    const ordenesFacturadasSet = useMemo(
        () => new Set(ventasRaw.map((v) => String(v.idorden))),
        [ventasRaw]
    );

    const esComandaConfirmada = (o) => {
        if (o?.comanda_confirmada === true) return true;
        if (o?.comanda_confirmada === false) return false;
        const s = String(o?.estado_orden || "").toLowerCase();
        if (s.includes("proc") || s.includes("horno") || s.includes("barra") || s.includes("en prep") || s.includes("pend")) {
            return false;
        }
        return s.includes("list") || s.includes("entreg") || s.includes("preparad") || s.includes("complet");
    };

    const ordenesPendientesFacturar = useMemo(() => {
        const termino = busqueda.toLowerCase().trim().replace(/^#/, "");
        return ordenesRaw.filter((o) => {
            if (ordenesFacturadasSet.has(String(o.idorden))) return false;
            const est = String(o.estado_orden || "").toLowerCase();
            if (est.includes("cancel") || est.includes("anul")) return false;
            if (!esComandaConfirmada(o)) return false;
            if (sedeActiva !== "all" && o.nombre_sede !== sedeActiva) return false;
            if (
                termino &&
                !String(o.idorden).includes(termino) &&
                !String(o.nombre_cliente || "").toLowerCase().includes(termino)
            ) {
                return false;
            }
            return Number(o.total_orden_calculado || 0) > 0 || Number(o.items_orden || 0) > 0;
        });
    }, [ordenesRaw, ordenesFacturadasSet, sedeActiva, busqueda]);

    const hoyISO = aISO(new Date());
    const ayerISO = aISO(fechaDe(1));
    const semanaISO = aISO(fechaDe(6));

    const ventasFiltradas = useMemo(() => {
        const termino = busqueda.toLowerCase().trim().replace(/^#/, "");

        return ventas.filter((v) => {
            if (sedeActiva !== "all" && v.nombre_sede !== sedeActiva) return false;
            if (periodoActivo === "today" && v.fechaISO !== hoyISO) return false;
            if (periodoActivo === "yesterday" && v.fechaISO !== ayerISO) return false;
            if (periodoActivo === "week" && (!v.fechaISO || v.fechaISO < semanaISO)) return false;
            if (periodoActivo === "custom" && fechaEspecifica && v.fechaISO !== fechaEspecifica) return false;
            if (filtroPago !== "all" && v.metodoClave !== filtroPago) return false;
            if (filtroEstado !== "all" && v.estadoClave !== filtroEstado) return false;

            if (
                termino &&
                !v.factura.toLowerCase().includes(termino) &&
                !String(v.idorden).includes(termino) &&
                !v.cliente.toLowerCase().includes(termino)
            ) {
                return false;
            }
            return true;
        });
    }, [ventas, sedeActiva, periodoActivo, fechaEspecifica, filtroPago, filtroEstado, busqueda, hoyISO, ayerISO, semanaISO]);

    const resumenKPI = useMemo(() => {
        let totalRecaudado = 0;
        let pagadas = 0;
        let pendientes = 0;
        let canceladas = 0;

        ventasFiltradas.forEach((v) => {
            if (v.estadoClave === "pagada") {
                totalRecaudado += Number(v.total_venta || 0);
                pagadas += 1;
            } else if (v.estadoClave === "pendiente") {
                pendientes += 1;
            } else if (v.estadoClave === "cancelada") {
                canceladas += 1;
            }
        });

        return {
            totalRecaudado,
            totalComprobantes: ventasFiltradas.length,
            pagadas,
            pendientes,
            canceladas,
        };
    }, [ventasFiltradas]);

    const getIconoPago = (clave) => {
        if (clave === "transferencia") return "phone_android";
        if (clave === "datafono") return "credit_card";
        return "attach_money";
    };

    const getClasePago = (clave) => {
        if (clave === "transferencia") return "badge-payment-nequi";
        if (clave === "efectivo") return "badge-payment-efectivo";
        return "badge-payment-tarjeta";
    };

    const getInfoEstado = (v) => {
        if (v.estadoClave === "pagada") return { texto: v.estado_venta || "Pagada", icono: "check_circle", clase: "status-cobrada" };
        if (v.estadoClave === "cancelada") return { texto: v.estado_venta || "Cancelada", icono: "cancel", clase: "status-anulada" };
        return { texto: v.estado_venta || "Pendiente", icono: "pending", clase: "status-revision" };
    };

    const eventosVentaSeleccionada = useMemo(() => {
        if (!ventaAuditoria) return [];
        return auditoriaRaw.filter((a) => Number(a.idventa) === Number(ventaAuditoria.idventa));
    }, [auditoriaRaw, ventaAuditoria]);

    return (
        <main className="apv-main">
            <div className="apv-container">
                <div className="apv-header-card">
                    <div className="apv-header-text">
                        <h1 className="apv-title">Registro &amp; Auditoría de Ventas</h1>
                        <p className="apv-subtitle">
                            Supervisión directa de cobros, métodos de pago y trazabilidad de auditoría por sede.
                        </p>
                    </div>
                </div>

                {error && (
                    <div className="apv-empty-state" role="alert" style={{ color: "#b3261e", marginBottom: "1rem" }}>
                        <p>{error}</p>
                        <button type="button" className="apv-protocol-btn" onClick={cargarVentas}>
                            Reintentar
                        </button>
                    </div>
                )}

                <div className="apv-sede-bar">
                    <div className="apv-sede-group">
                        <button
                            type="button"
                            className={`apv-sede-pill ${sedeActiva === "all" ? "active" : ""}`}
                            onClick={() => setSedeActiva("all")}
                        >
                            <span className="material-symbols-outlined icon-16">storefront</span>
                            <span>Todas las Sedes</span>
                        </button>
                        {sedesDisponibles.map((sedeNombre) => (
                            <button
                                key={sedeNombre}
                                type="button"
                                className={`apv-sede-pill ${sedeActiva === sedeNombre ? "active" : ""}`}
                                onClick={() => setSedeActiva(sedeNombre)}
                            >
                                <span className="material-symbols-outlined icon-16">location_on</span>
                                <span>{sedeNombre}</span>
                            </button>
                        ))}
                    </div>
                </div>

                <div className="apv-kpi-grid">
                    <div className="apv-kpi-card">
                        <div className="apv-kpi-decor" />
                        <div className="apv-kpi-top">
                            <span className="apv-kpi-label">Total Recaudado</span>
                            <div className="apv-kpi-icon primary">
                                <span className="material-symbols-outlined icon-20">payments</span>
                            </div>
                        </div>
                        <div className="apv-kpi-body">
                            <p className="apv-kpi-value primary">
                                {formatearPesos(resumenKPI.totalRecaudado)} COP
                            </p>
                        </div>
                        <p className="apv-kpi-foot">Calculado sobre ventas pagadas filtradas</p>
                    </div>

                    <div className="apv-kpi-card">
                        <div className="apv-kpi-top">
                            <span className="apv-kpi-label">Comprobantes Emitidos</span>
                            <div className="apv-kpi-icon secondary">
                                <span className="material-symbols-outlined icon-20">receipt</span>
                            </div>
                        </div>
                        <div className="apv-kpi-body">
                            <p className="apv-kpi-value">{resumenKPI.totalComprobantes}</p>
                            <div className="apv-kpi-breakdown">
                                <span className="apv-dot bg-secondary" />
                                <span>
                                    {resumenKPI.pagadas} Pagadas • {resumenKPI.pendientes} Pendientes •{" "}
                                    {resumenKPI.canceladas} Canceladas
                                </span>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="apv-tip-banner">
                    <div className="apv-mascot-box">
                        <div className="apv-mascot-frame">
                            <img src={mascota} alt="Chef Artesano Laboyano" className="apv-mascot-img" />
                        </div>
                        <span className="apv-mascot-badge">Guía Diaria</span>
                    </div>

                    <div className="apv-tip-content">
                        <div className="apv-tip-tags">
                            <span className="apv-tip-pill">Auditoría de Ventas</span>
                            <span className="apv-tip-sub">Control de comprobantes por sede</span>
                        </div>
                        <h3 className="apv-tip-quote">
                            &ldquo;Cada venta registrada y cada cambio de estado queda respaldado en la auditoría.&rdquo;
                        </h3>
                        <p className="apv-tip-desc">
                            Usa el botón de auditoría en cada fila para revisar el historial de cambios de la venta.
                        </p>
                    </div>
                </div>

                <div className="apv-filters-card">
                    <div className="apv-filters-top">
                        <div className="apv-search-wrap">
                            <span className="material-symbols-outlined apv-search-icon">search</span>
                            <input
                                type="text"
                                className="apv-search-input"
                                placeholder="Buscar por N° Venta, Orden # o Cliente..."
                                value={busqueda}
                                onChange={(e) => setBusqueda(e.target.value)}
                            />
                        </div>

                        <div className="apv-period-group">
                            <span className="apv-period-label">Período:</span>
                            <button
                                type="button"
                                className={`apv-period-btn ${periodoActivo === "all" ? "active" : ""}`}
                                onClick={() => setPeriodoActivo("all")}
                            >
                                Todas
                            </button>
                            <button
                                type="button"
                                className={`apv-period-btn ${periodoActivo === "today" ? "active" : ""}`}
                                onClick={() => setPeriodoActivo("today")}
                            >
                                Hoy
                            </button>
                            <button
                                type="button"
                                className={`apv-period-btn ${periodoActivo === "yesterday" ? "active" : ""}`}
                                onClick={() => setPeriodoActivo("yesterday")}
                            >
                                Ayer
                            </button>
                            <button
                                type="button"
                                className={`apv-period-btn ${periodoActivo === "week" ? "active" : ""}`}
                                onClick={() => setPeriodoActivo("week")}
                            >
                                Últimos 7 días
                            </button>
                            <input
                                type="date"
                                className="apv-period-btn"
                                value={fechaEspecifica}
                                max={hoyISO}
                                onChange={(e) => {
                                    setFechaEspecifica(e.target.value);
                                    setPeriodoActivo(e.target.value ? "custom" : "all");
                                }}
                                aria-label="Filtrar por fecha específica"
                            />
                        </div>
                    </div>

                    <div className="apv-selects-grid">
                        <div className="apv-field">
                            <label className="apv-field-label" htmlFor="filter-payment">
                                Método de Pago
                            </label>
                            <select
                                id="filter-payment"
                                className="apv-select"
                                value={filtroPago}
                                onChange={(e) => setFiltroPago(e.target.value)}
                            >
                                <option value="all">Todos los Métodos</option>
                                <option value="efectivo">Efectivo</option>
                                <option value="transferencia">Transferencia</option>
                                <option value="datafono">Datáfono</option>
                            </select>
                        </div>

                        <div className="apv-field">
                            <label className="apv-field-label" htmlFor="filter-status">
                                Estado de Transacción
                            </label>
                            <select
                                id="filter-status"
                                className="apv-select"
                                value={filtroEstado}
                                onChange={(e) => setFiltroEstado(e.target.value)}
                            >
                                <option value="all">Todos los Estados</option>
                                <option value="pagada">Pagada</option>
                                <option value="pendiente">Pendiente</option>
                                <option value="cancelada">Cancelada</option>
                            </select>
                        </div>
                    </div>
                </div>

                <div className="apv-table-card">
                    <div className="apv-table-topbar">
                        <div className="apv-table-title-group">
                            <span className="apv-table-title">Listado Detallado de Ventas</span>
                            <span className="apv-count-badge">
                                Mostrando {ventasFiltradas.length} transacci
                                {ventasFiltradas.length === 1 ? "ón" : "ones"}
                            </span>
                        </div>

                        <button type="button" className="apv-protocol-btn" onClick={cargarVentas} disabled={cargando}>
                            <span className="material-symbols-outlined icon-16">refresh</span>
                            <span>Actualizar</span>
                        </button>
                    </div>

                    {cargando ? (
                        <div className="apv-empty-state">Cargando transacciones de ventas...</div>
                    ) : ventasFiltradas.length === 0 ? (
                        <div className="apv-empty-state">
                            No se encontraron transacciones con los filtros aplicados.
                        </div>
                    ) : (
                        <div className="apv-table-responsive">
                            <table className="apv-table">
                                <thead>
                                    <tr>
                                        <th>N° Venta</th>
                                        <th>Orden</th>
                                        <th>Sede</th>
                                        <th>Cliente</th>
                                        <th>Fecha &amp; Hora</th>
                                        <th>Método Pago</th>
                                        <th className="text-right">Monto Total</th>
                                        <th className="text-center">Estado</th>
                                        <th className="text-center">Auditoría</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {ventasFiltradas.map((venta) => {
                                        const infoEstado = getInfoEstado(venta);
                                        return (
                                            <tr key={venta.idventa} className="apv-sale-row">
                                                <td data-label="N° Venta">
                                                    <span className="apv-invoice-code">#{venta.factura}</span>
                                                </td>
                                                <td data-label="Orden">
                                                    <span className="apv-order-chip">Orden #{venta.idorden}</span>
                                                </td>
                                                <td data-label="Sede">
                                                    <div className="apv-sede-cell">
                                                        <span className="apv-dot bg-secondary" />
                                                        <span className="apv-sede-name">{venta.nombre_sede}</span>
                                                    </div>
                                                </td>
                                                <td data-label="Cliente">
                                                    <span className="apv-client-name">{venta.cliente}</span>
                                                </td>
                                                <td data-label="Fecha & Hora">
                                                    <span className="apv-date-text">{venta.fechaTexto}</span>
                                                </td>
                                                <td data-label="Método Pago">
                                                    <span className={`apv-payment-badge ${getClasePago(venta.metodoClave)}`}>
                                                        <span className="material-symbols-outlined icon-16">
                                                            {getIconoPago(venta.metodoClave)}
                                                        </span>
                                                        <span>{venta.metodopago_venta}</span>
                                                    </span>
                                                </td>
                                                <td data-label="Monto Total" className="text-right">
                                                    <span className="apv-amount-text">
                                                        {formatearPesos(venta.total_venta)} COP
                                                    </span>
                                                </td>
                                                <td data-label="Estado" className="text-center">
                                                    <span className={`apv-status-badge ${infoEstado.clase}`}>
                                                        <span className="material-symbols-outlined icon-14">
                                                            {infoEstado.icono}
                                                        </span>
                                                        <span>{infoEstado.texto}</span>
                                                    </span>
                                                </td>
                                                <td data-label="Auditoría" className="text-center">
                                                    <button
                                                        type="button"
                                                        className="apv-audit-btn"
                                                        title="Ver Detalle Auditoría"
                                                        onClick={() => setVentaAuditoria(venta)}
                                                    >
                                                        <span className="material-symbols-outlined icon-20">visibility</span>
                                                    </button>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>

                {ordenesPendientesFacturar.length > 0 && (
                    <div className="apv-table-card">
                        <div className="apv-table-topbar">
                            <div className="apv-table-title-group">
                                <span className="apv-table-title">Comandas confirmadas pendientes por facturar en caja</span>
                                <span className="apv-count-badge">
                                    {ordenesPendientesFacturar.length} orden{ordenesPendientesFacturar.length === 1 ? "" : "es"} • Total estimado:{" "}
                                    {formatearPesos(
                                        ordenesPendientesFacturar.reduce((acc, o) => acc + Number(o.total_orden_calculado || 0), 0)
                                    )}{" "}
                                    COP
                                </span>
                            </div>
                        </div>

                        <div className="apv-table-responsive">
                            <table className="apv-table">
                                <thead>
                                    <tr>
                                        <th>Orden</th>
                                        <th>Sede</th>
                                        <th>Cliente</th>
                                        <th>Mesero</th>
                                        <th>Fecha &amp; Hora</th>
                                        <th className="text-right">Total Orden</th>
                                        <th className="text-center">Estado</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {ordenesPendientesFacturar.map((ord) => (
                                        <tr key={`pend-${ord.idorden}`} className="apv-sale-row">
                                            <td data-label="Orden">
                                                <span className="apv-order-chip">Orden #{ord.idorden}</span>
                                            </td>
                                            <td data-label="Sede">
                                                <div className="apv-sede-cell">
                                                    <span className="apv-dot bg-primary" />
                                                    <span className="apv-sede-name">{ord.nombre_sede}</span>
                                                </div>
                                            </td>
                                            <td data-label="Cliente">
                                                <span className="apv-client-name">{ord.nombre_cliente}</span>
                                            </td>
                                            <td data-label="Mesero">
                                                <span className="apv-date-text">{ord.nombre_mesero || "—"}</span>
                                            </td>
                                            <td data-label="Fecha & Hora">
                                                <span className="apv-date-text">
                                                    {[ord.fecha_orden ? String(ord.fecha_orden).slice(0, 10) : "", ord.hora_orden ? String(ord.hora_orden).slice(0, 5) : ""]
                                                        .filter(Boolean)
                                                        .join(" • ")}
                                                </span>
                                            </td>
                                            <td data-label="Total Orden" className="text-right">
                                                <span className="apv-amount-text">
                                                    {formatearPesos(ord.total_orden_calculado)} COP
                                                </span>
                                            </td>
                                            <td data-label="Estado" className="text-center">
                                                <span className="apv-status-badge status-revision">
                                                    <span className="material-symbols-outlined icon-14">pending</span>
                                                    <span>{ord.estado_orden || "Por cobrar"}</span>
                                                </span>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}
            </div>

            {ventaAuditoria && (
                <ModalAuditoriaVenta
                    venta={ventaAuditoria}
                    registros={eventosVentaSeleccionada}
                    onCerrar={() => setVentaAuditoria(null)}
                />
            )}
        </main>
    );
};

export default VentasAdmin;