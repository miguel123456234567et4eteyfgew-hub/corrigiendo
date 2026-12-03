import { useCallback, useEffect, useMemo, useState } from "react";
import "material-symbols/outlined.css";
import "./Comandas.css";
import mascota from "../../assets/mascota.png";
import { obtenerCatalogosCocinero, obtenerComandas, actualizarEstadoPlato } from "../../services/cocineroService";
import { obtenerPlatos } from "../../services/menuService";
import { ESTADO_PLATO_IDS } from "../../services/catalogos";
import { obtenerUsuario } from "../../Utils/session";

const FILTROS = [
    { id: "all", etiqueta: "Todas" },
    { id: "pending", etiqueta: "Pendientes" },
    { id: "in-progress", etiqueta: "En preparación" },
    { id: "completed", etiqueta: "Listas" },
];

const BADGE_ORDEN = {
    pending: { clase: "pendiente", texto: "Pendiente", punto: true },
    "in-progress": { clase: "proceso", texto: "En preparación", ping: true },
    completed: { clase: "lista", texto: "Lista para servir" },
    cancelled: { clase: "cancelada", texto: "Orden cancelada" },
};

const BADGE_PLATO = {
    pending: { clase: "pendiente", texto: "Pendiente" },
    "in-progress": { clase: "proceso", texto: "En proceso" },
    ready: { clase: "lista", texto: "Preparado" },
    cancelled: { clase: "cancelada", texto: "Cancelado" },
};

const mapEstadoOrden = (texto = "") => {
    const s = String(texto).toLowerCase();
    if (s.includes("cancel") || s.includes("anul")) return "cancelled";
    if (
        s.includes("proceso") ||
        s.includes("horno") ||
        s.includes("barra") ||
        s.includes("en prep") ||
        s.includes("cocin")
    ) {
        return "in-progress";
    }
    if (
        s.includes("list") ||
        s.includes("entreg") ||
        s.includes("preparad") ||
        s.includes("complet") ||
        s.includes("factur")
    ) {
        return "completed";
    }
    return "pending";
};

const mapEstadoPlato = (texto = "") => {
    const s = String(texto).toLowerCase();
    if (s.includes("cancel") || s.includes("anul")) return "cancelled";
    if (
        s.includes("proceso") ||
        s.includes("horno") ||
        s.includes("barra") ||
        s.includes("en prep")
    ) {
        return "in-progress";
    }
    if (s.includes("preparad") || s.includes("list") || s.includes("termin")) return "ready";
    return "pending";
};

const esBarra = (tipo = "") => {
    const t = String(tipo).toLowerCase();
    return (
        t.includes("bebida") ||
        t.includes("limonada") ||
        t.includes("soda") ||
        t.includes("cerveza") ||
        t.includes("jugo")
    );
};

const Icono = ({ nombre, className = "" }) => (
    <span className={`material-symbols-outlined ${className}`} aria-hidden="true">
        {nombre}
    </span>
);

/* ---------- Modal cancelar plato ---------- */
const ModalCancelar = ({ plato, onCerrar, onConfirmar, enviando }) => {
    useEffect(() => {
        const alTeclear = (e) => e.key === "Escape" && onCerrar();
        window.addEventListener("keydown", alTeclear);
        return () => window.removeEventListener("keydown", alTeclear);
    }, [onCerrar]);

    return (
        <div className="com-overlay" onMouseDown={(e) => e.target === e.currentTarget && onCerrar()}>
            <div className="com-modal" role="dialog" aria-modal="true">
                <div className="com-modal__cabecera">
                    <div className="com-modal__icono">
                        <Icono nombre="warning" />
                    </div>
                    <div>
                        <h3>Cancelar plato</h3>
                        <p>Actualizará el estado del plato en la orden</p>
                    </div>
                </div>

                <p className="com-modal__texto">
                    ¿Estás seguro de cancelar <strong>“{plato.nombre}”</strong> de la orden #{plato.idorden}?
                </p>

                <div className="com-modal__acciones">
                    <button type="button" className="com-btn com-btn--texto" onClick={onCerrar} disabled={enviando}>
                        Mantener plato
                    </button>
                    <button
                        type="button"
                        className="com-btn com-btn--peligro"
                        onClick={() => onConfirmar(plato)}
                        disabled={enviando}
                    >
                        {enviando ? "Cancelando..." : "Confirmar cancelación"}
                    </button>
                </div>
            </div>
        </div>
    );
};

/* ---------- Plato ---------- */
const Plato = ({ plato, onCambiarEstado, onCancelar, ocupado, soloLectura = false }) => {
    const badge = BADGE_PLATO[plato.estado];
    const etiquetaProceso = plato.estacion === "barra" ? "En barra" : "En horno";

    return (
        <div className={`com-plato ${plato.estado === "cancelled" ? "com-plato--cancelado" : ""}`}>
            <div className="com-plato__fila">
                <div className="com-plato__info">
                    <span className="com-plato__cantidad">{plato.cantidad}x</span>
                    <div className="com-plato__texto">
                        <strong>{plato.nombre}</strong>
                        <span>{plato.detalle || "Sin observaciones"}</span>
                    </div>
                </div>
                <span className={`com-badge com-badge--${badge.clase}`}>{plato.estadoTexto || badge.texto}</span>
            </div>

            {!soloLectura && (
                <div className="com-plato__acciones">
                    <button
                        type="button"
                        disabled={ocupado}
                        className={`com-accion ${plato.estado === "pending" ? "com-accion--pendiente-activa" : "com-accion--pendiente"}`}
                        onClick={() => onCambiarEstado(plato, "pending")}
                    >
                        Pendiente
                    </button>
                    <button
                        type="button"
                        disabled={ocupado}
                        className={`com-accion ${plato.estado === "in-progress" ? "com-accion--proceso-activa" : "com-accion--proceso"}`}
                        onClick={() => onCambiarEstado(plato, "in-progress")}
                    >
                        {etiquetaProceso}
                    </button>
                    <button
                        type="button"
                        disabled={ocupado}
                        className={`com-accion ${plato.estado === "ready" ? "com-accion--lista-activa" : "com-accion--lista"}`}
                        onClick={() => onCambiarEstado(plato, "ready")}
                    >
                        Listo
                    </button>
                    <button
                        type="button"
                        disabled={ocupado || plato.estado === "cancelled"}
                        className="com-accion com-accion--cerrar"
                        onClick={() => onCancelar(plato)}
                        aria-label={`Cancelar ${plato.nombre}`}
                    >
                        <Icono nombre="close" />
                    </button>
                </div>
            )}
        </div>
    );
};

/* ---------- Tarjeta de orden ---------- */
const TarjetaOrden = ({ orden, onCambiarEstado, onCancelar, onCompletarOrden, ocupado, soloLectura = false }) => {
    const badge = BADGE_ORDEN[orden.estado];
    const tienePendientes = orden.platos.some((p) => p.estado !== "ready" && p.estado !== "cancelled");

    return (
        <article className="com-orden">
            <header className="com-orden__cabecera">
                <div>
                    <h3>Orden #{orden.id}</h3>
                    <span className="com-orden__llegada">
                        <Icono nombre="schedule" />
                        {orden.llegada}
                    </span>
                </div>
                <span
                    className={`com-badge com-badge--${badge.clase} com-badge--grande ${
                        orden.estado === "completed" ? "com-badge--sombra" : ""
                    }`}
                >
                    {badge.ping && <span className="com-ping" />}
                    {badge.punto && <span className="com-punto" />}
                    {orden.estadoTexto || badge.texto}
                </span>
            </header>

            <div className="com-orden__mesero">
                <span>
                    <Icono nombre="storefront" />
                    Sede: <strong>{orden.sede}</strong>
                </span>
            </div>

            <div className="com-platos">
                {orden.platos.map((p) => (
                    <Plato
                        key={`${orden.id}-${p.idmenuplato}`}
                        plato={p}
                        onCambiarEstado={onCambiarEstado}
                        onCancelar={onCancelar}
                        ocupado={ocupado}
                        soloLectura={soloLectura}
                    />
                ))}
            </div>

            {!soloLectura && tienePendientes ? (
                <button
                    type="button"
                    className="com-completar"
                    onClick={() => onCompletarOrden(orden)}
                    disabled={ocupado}
                >
                    <Icono nombre="done_all" />
                    Completar orden completa
                </button>
            ) : orden.estado === "completed" ? (
                <div className="com-sync" style={{ marginTop: "auto", paddingTop: "0.25rem" }}>
                    <span className="com-sync__punto" />
                    <span>Lista para cobrar en caja</span>
                </div>
            ) : null}
        </article>
    );
};

/* ---------- Página ---------- */
const Comandas = () => {
    const usuario = obtenerUsuario();
    const soloLectura = usuario?.rol === "admin";
    const [rows, setRows] = useState([]);
    const [platosMenu, setPlatosMenu] = useState([]);
    const [estadosPlatoCat, setEstadosPlatoCat] = useState([]);
    const [cargando, setCargando] = useState(true);
    const [actualizando, setActualizando] = useState(false);
    const [error, setError] = useState("");
    const [mensaje, setMensaje] = useState("");
    const [filtro, setFiltro] = useState("all");
    const [sedeFiltro, setSedeFiltro] = useState("ALL");
    const [cancelando, setCancelando] = useState(null);

    const cargar = useCallback(async () => {
        setCargando(true);
        setError("");
        try {
            const [cocinaRes, menuRes, catRes] = await Promise.all([
                obtenerComandas(),
                obtenerPlatos().catch(() => []),
                obtenerCatalogosCocinero().catch(() => null),
            ]);
            setRows(Array.isArray(cocinaRes) ? cocinaRes : []);
            setPlatosMenu(Array.isArray(menuRes) ? menuRes : []);
            if (catRes?.estadosPlato) {
                setEstadosPlatoCat(Array.isArray(catRes.estadosPlato) ? catRes.estadosPlato : []);
            }
        } catch (err) {
            setError(err.message || "No se pudo cargar la cola de cocina.");
        } finally {
            setCargando(false);
        }
    }, []);

    useEffect(() => {
        const timer = setTimeout(() => {
            cargar();
        }, 0);
        return () => clearTimeout(timer);
    }, [cargar]);

    const mapaPlatos = useMemo(() => {
        const map = new Map();
        platosMenu.forEach((p) => map.set(String(p._id), p));
        return map;
    }, [platosMenu]);

    const estadoPlatoIds = useMemo(() => {
        const ids = { ...ESTADO_PLATO_IDS };
        estadosPlatoCat.forEach((item) => {
            const k = mapEstadoPlato(item.nombre);
            if (!item.id) return;
            if (k === "pending") ids.pendiente = Number(item.id);
            if (k === "in-progress") ids.enProceso = Number(item.id);
            if (k === "ready") ids.preparado = Number(item.id);
            if (k === "cancelled") ids.cancelado = Number(item.id);
        });
        rows.forEach((r) => {
            const k = mapEstadoPlato(r.estado_ordenplato);
            if (!r.idestadoordenplato) return;
            if (k === "pending") ids.pendiente = Number(r.idestadoordenplato);
            if (k === "in-progress") ids.enProceso = Number(r.idestadoordenplato);
            if (k === "ready") ids.preparado = Number(r.idestadoordenplato);
            if (k === "cancelled") ids.cancelado = Number(r.idestadoordenplato);
        });
        return ids;
    }, [rows, estadosPlatoCat]);

    const ordenes = useMemo(() => {
        const map = new Map();
        rows.forEach((r) => {
            const key = String(r.idorden);
            if (!map.has(key)) {
                const fecha = r.fecha_orden ? String(r.fecha_orden).slice(0, 10) : "";
                const hora = r.hora_orden ? String(r.hora_orden).slice(0, 5) : "";
                map.set(key, {
                    id: r.idorden,
                    sede: r.nombre_sede || "Sede",
                    estadoTexto: r.estado_orden || "Pendiente",
                    estado: mapEstadoOrden(r.estado_orden),
                    llegada: [fecha, hora].filter(Boolean).join(" • ") || "Sin hora",
                    platos: [],
                });
            }
            const infoMenu = mapaPlatos.get(String(r.idmenuplato));
            map.get(key).platos.push({
                idorden: r.idorden,
                idmenuplato: r.idmenuplato,
                cantidad: Number(r.cantidad_ordenplat || 1),
                nombre: infoMenu?.nombre || `Plato #${r.idmenuplato}`,
                detalle: r.descripcion_ordenplat || "",
                estadoTexto: r.estado_ordenplato || "",
                estado: mapEstadoPlato(r.estado_ordenplato),
                estacion: esBarra(infoMenu?.tipo) ? "barra" : "horno",
            });
        });
        return Array.from(map.values());
    }, [rows, mapaPlatos]);

    const idParaClaveEstado = (clave) => {
        if (clave === "in-progress") return estadoPlatoIds.enProceso;
        if (clave === "ready") return estadoPlatoIds.preparado;
        if (clave === "cancelled") return estadoPlatoIds.cancelado;
        return estadoPlatoIds.pendiente;
    };

    const nombreParaClaveEstado = (clave) => {
        if (clave === "in-progress") return "En proceso";
        if (clave === "ready") return "Preparado";
        if (clave === "cancelled") return "Cancelado";
        return "Pendiente";
    };

    const cambiarEstadoPlato = async (plato, nuevaClave) => {
        setError("");
        setMensaje("");
        setActualizando(true);
        try {
            await actualizarEstadoPlato({
                idorden: plato.idorden,
                idmenuplato: plato.idmenuplato,
                idestadoordenplato: idParaClaveEstado(nuevaClave),
                estado_nombre: nombreParaClaveEstado(nuevaClave),
            });
            await cargar();
            if (nuevaClave === "ready") {
                setMensaje(`Plato "${plato.nombre}" de la Orden #${plato.idorden} marcado como preparado.`);
            } else if (nuevaClave === "cancelled") {
                setMensaje(`Plato "${plato.nombre}" de la Orden #${plato.idorden} cancelado.`);
            }
        } catch (err) {
            setError(err.message || "No se pudo actualizar el estado del plato.");
        } finally {
            setActualizando(false);
        }
    };

    const confirmarCancelacion = async (plato) => {
        await cambiarEstadoPlato(plato, "cancelled");
        setCancelando(null);
    };

    const completarOrden = async (orden) => {
        const pendientes = orden.platos.filter(
            (p) => p.estado !== "ready" && p.estado !== "cancelled"
        );
        if (!pendientes.length) return;

        setError("");
        setMensaje("");
        setActualizando(true);
        try {
            for (const plato of pendientes) {
                await actualizarEstadoPlato({
                    idorden: plato.idorden,
                    idmenuplato: plato.idmenuplato,
                    idestadoordenplato: estadoPlatoIds.preparado,
                    estado_nombre: "Preparado",
                });
            }
            await cargar();
            setMensaje(`Orden #${orden.id} completada y lista para facturar en caja.`);
        } catch (err) {
            setError(err.message || "No se pudo completar toda la orden.");
        } finally {
            setActualizando(false);
        }
    };

    const sedesDisponibles = useMemo(
        () => [...new Set(ordenes.map((o) => o.sede).filter(Boolean))].sort(),
        [ordenes]
    );

    const ordenesPorSede = useMemo(
        () => ordenes.filter((o) => sedeFiltro === "ALL" || o.sede === sedeFiltro),
        [ordenes, sedeFiltro]
    );

    const visibles = ordenesPorSede.filter((o) => filtro === "all" || o.estado === filtro);

    return (
        <section className="com-pagina">
            <div className="com-banner">
                <div className="com-banner__brillo com-banner__brillo--a" aria-hidden="true" />
                <div className="com-banner__brillo com-banner__brillo--b" aria-hidden="true" />

                <div className="com-banner__texto">
                    <h1>Comandas de cocina</h1>
                    <p>
                        {soloLectura
                            ? "Vista de supervisión (solo lectura): consulta el estado de las comandas por sede sin modificar platos ni estados."
                            : "Control de preparación de platos en horno y barra. Actualiza el estado de cada plato para completar la comanda y enviarla a caja."}
                    </p>
                </div>

                <div className="com-chef">
                    <div className="com-chef__imagen">
                        <img src={mascota} alt="Mascota chef laboyano" />
                    </div>
                    <div className="com-chef__texto">
                        <span>Chef Laboyano</span>
                        <em>«¡Cuidando cada segundo en el horno!»</em>
                    </div>
                </div>
            </div>

            {mensaje && (
                <div
                    role="status"
                    style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: "0.75rem",
                        padding: "0.75rem 1rem",
                        borderRadius: "0.75rem",
                        background: "var(--c-secondary-container)",
                        color: "var(--c-on-secondary-container)",
                        marginBottom: "1rem",
                        fontWeight: 600,
                    }}
                >
                    <span style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                        <Icono nombre="check_circle" />
                        {mensaje}
                    </span>
                    <button
                        type="button"
                        onClick={() => setMensaje("")}
                        aria-label="Cerrar notificación"
                        style={{ border: 0, background: "transparent", color: "inherit" }}
                    >
                        <Icono nombre="close" />
                    </button>
                </div>
            )}

            {error && (
                <div className="com-vacio" role="alert" style={{ marginBottom: "1rem" }}>
                    <p>{error}</p>
                    <button type="button" className="com-btn com-btn--peligro" onClick={cargar}>
                        Reintentar
                    </button>
                </div>
            )}

            <div className="com-barra">
                <div className="com-filtros" role="tablist" aria-label="Filtrar órdenes">
                    {FILTROS.map((f) => (
                        <button
                            key={f.id}
                            type="button"
                            role="tab"
                            aria-selected={filtro === f.id}
                            className={`com-filtro ${filtro === f.id ? "com-filtro--activo" : ""}`}
                            onClick={() => setFiltro(f.id)}
                        >
                            {f.etiqueta}
                            {f.id === "all" && ` (${ordenesPorSede.length})`}
                        </button>
                    ))}
                </div>

                <div className="com-barra__derecha">
                    {sedesDisponibles.length > 1 && (
                        <select
                            aria-label="Filtrar comandas por sede"
                            className="com-orden-por"
                            style={{ border: 0, cursor: "pointer" }}
                            value={sedeFiltro}
                            onChange={(e) => setSedeFiltro(e.target.value)}
                        >
                            <option value="ALL">Todas las sedes</option>
                            {sedesDisponibles.map((s) => (
                                <option key={s} value={s}>
                                    {s}
                                </option>
                            ))}
                        </select>
                    )}
                    <button
                        type="button"
                        className="com-filtro"
                        onClick={cargar}
                        disabled={cargando || actualizando}
                    >
                        <Icono nombre="refresh" />
                        Actualizar cola
                    </button>
                </div>
            </div>

            {cargando ? (
                <div className="com-vacio">
                    <h4>Cargando comandas...</h4>
                </div>
            ) : visibles.length === 0 ? (
                <div className="com-vacio">
                    <Icono nombre="receipt_long" />
                    <h4>No hay órdenes en este estado</h4>
                    <p>Cuando se registren órdenes aparecerán aquí.</p>
                </div>
            ) : (
                <div className="com-rejilla">
                    {visibles.map((o) => (
                        <TarjetaOrden
                            key={o.id}
                            orden={o}
                            onCambiarEstado={cambiarEstadoPlato}
                            onCancelar={setCancelando}
                            onCompletarOrden={completarOrden}
                            ocupado={actualizando}
                            soloLectura={soloLectura}
                        />
                    ))}
                </div>
            )}

            {!soloLectura && cancelando && (
                <ModalCancelar
                    plato={cancelando}
                    onCerrar={() => setCancelando(null)}
                    onConfirmar={confirmarCancelacion}
                    enviando={actualizando}
                />
            )}
        </section>
    );
};

export default Comandas;
