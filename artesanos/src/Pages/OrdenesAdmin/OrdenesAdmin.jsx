import { useCallback, useEffect, useMemo, useState } from "react";
import mascota from "../../assets/mascota.png";
import { obtenerUsuario, iniciales } from "../../Utils/session";
import { formatearPesos } from "../../Utils/formato";
import { obtenerOrdenesMesero } from "../../services/meseroService";
import { obtenerComandas } from "../../services/cocineroService";
import { obtenerPlatos } from "../../services/menuService";
import { obtenerAsignacionesSede, obtenerSedes } from "../../services/adminService";
import "./OrdenesAdmin.css";

const ESTADOS = {
    PENDIENTE: { etiqueta: "Pendiente", filtro: "Pendientes", icono: "hourglass_top" },
    HORNO: { etiqueta: "En Proceso", filtro: "En Proceso", icono: "cyclone", gira: true },
    LISTA: { etiqueta: "Lista / Entregada", filtro: "Listas", icono: "check_circle" },
    CANCELADA: { etiqueta: "Orden Cancelada", filtro: "Canceladas", icono: "cancel" },
};

const RANGOS = [
    { clave: "todas", etiqueta: "Todas" },
    { clave: "hoy", etiqueta: "Hoy" },
    { clave: "ayer", etiqueta: "Ayer" },
    { clave: "semana", etiqueta: "Últimos 7 días" },
];

const pad = (n) => String(n).padStart(2, "0");
const aISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fechaDe = (diasAtras) => {
    const d = new Date();
    d.setDate(d.getDate() - diasAtras);
    return d;
};

const normalizar = (texto = "") =>
    String(texto)
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase();

const mapClaveEstado = (estadoStr = "") => {
    const s = normalizar(estadoStr);
    if (s.includes("cancel")) return "CANCELADA";
    if (s.includes("list") || s.includes("entreg") || s.includes("factur")) return "LISTA";
    if (s.includes("proceso") || s.includes("horno")) return "HORNO";
    return "PENDIENTE";
};

const TarjetaOrden = ({ orden, onInspeccionar }) => {
    const estado = ESTADOS[orden.estadoClave] || ESTADOS.PENDIENTE;
    const cancelada = orden.estadoClave === "CANCELADA";

    return (
        <article className="ord-card" data-estado={orden.estadoClave.toLowerCase()}>
            <div>
                <div className="ord-card__top">
                    <div className="ord-card__id">
                        <div className="ord-card__num">
                            <strong>#{orden.id}</strong>
                            <span className="ord-chip">
                                <span className={`material-symbols-outlined ${estado.gira ? "is-spin" : ""}`}>
                                    {estado.icono}
                                </span>
                                {orden.estadoTexto || estado.etiqueta}
                            </span>
                        </div>
                        <p className="ord-card__sede">
                            <span className="material-symbols-outlined">store</span>
                            {orden.sede}
                        </p>
                    </div>
                    <span className="ord-hora">
                        <span className="material-symbols-outlined">schedule</span>
                        {orden.hora}
                    </span>
                </div>

                <div className="ord-cliente">
                    <div className="ord-cliente__who">
                        <span className="ord-avatar">{iniciales(orden.cliente)}</span>
                        <strong>{orden.cliente}</strong>
                    </div>
                    <span className="material-symbols-outlined ord-cliente__icon">
                        {cancelada ? "person_off" : "person_outline"}
                    </span>
                </div>

                <div className="ord-mesero">
                    <div className="ord-mesero__who">
                        <span className="ord-avatar ord-avatar--green">{iniciales(orden.mesero)}</span>
                        <div>
                            <span>Mesero a cargo</span>
                            <strong>{orden.mesero}</strong>
                        </div>
                    </div>
                    <span className="material-symbols-outlined">concierge</span>
                </div>

                <div className="ord-items">
                    {cancelada && <span className="ord-items__titulo">Detalle anulado</span>}
                    {orden.items.length > 0 ? (
                        <ul className={cancelada ? "is-anulado" : ""}>
                            {orden.items.map((item) => (
                                <li key={`${orden.id}-${item.idmenuplato}`}>
                                    <span>
                                        {item.cantidad}x {item.nombre}
                                    </span>
                                    <b>{formatearPesos(item.subtotal)} COP</b>
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <ul className={cancelada ? "is-anulado" : ""}>
                            <li>
                                <span>{orden.itemsCount} plato(s) registrado(s)</span>
                                <b>{formatearPesos(orden.total)} COP</b>
                            </li>
                        </ul>
                    )}
                </div>
            </div>

            <div className="ord-card__pie">
                <button type="button" className="ord-inspeccionar" onClick={() => onInspeccionar(orden)}>
                    <span>Inspeccionar</span>
                    <span className="material-symbols-outlined">arrow_forward</span>
                </button>
            </div>
        </article>
    );
};

const ModalOrden = ({ orden, onCerrar }) => {
    const estado = ESTADOS[orden.estadoClave] || ESTADOS.PENDIENTE;

    useEffect(() => {
        const esc = (e) => e.key === "Escape" && onCerrar();
        document.addEventListener("keydown", esc);
        document.body.style.overflow = "hidden";
        return () => {
            document.removeEventListener("keydown", esc);
            document.body.style.overflow = "";
        };
    }, [onCerrar]);

    return (
        <div
            className="ord-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ord-modal-titulo"
            onMouseDown={(e) => e.target === e.currentTarget && onCerrar()}
        >
            <div className="ord-modal__box" data-estado={orden.estadoClave.toLowerCase()}>
                <header className="ord-modal__head">
                    <div className="ord-modal__title">
                        <div className="ord-modal__badge">#{orden.id}</div>
                        <div>
                            <div className="ord-modal__linea">
                                <h3 id="ord-modal-titulo">Orden #{orden.id}</h3>
                                <span className="ord-chip">{orden.estadoTexto || estado.etiqueta}</span>
                            </div>
                            <p>
                                Registrado a las {orden.hora} • {orden.fechaISO}
                            </p>
                        </div>
                    </div>
                    <button type="button" className="ord-icon-btn" aria-label="Cerrar" onClick={onCerrar}>
                        <span className="material-symbols-outlined">close</span>
                    </button>
                </header>

                <div className="ord-modal__body">
                    <div className="ord-modal__datos">
                        <div className="ord-dato">
                            <span className="material-symbols-outlined">storefront</span>
                            <div>
                                <span>Sede responsable</span>
                                <strong>{orden.sede}</strong>
                            </div>
                        </div>
                        <div className="ord-dato ord-dato--green">
                            <span className="material-symbols-outlined">badge</span>
                            <div>
                                <span>Mesero que tomó la orden</span>
                                <strong>{orden.mesero}</strong>
                            </div>
                        </div>
                    </div>

                    <div className="ord-modal__cliente">
                        <div>
                            <span>Cliente asignado</span>
                            <strong>{orden.cliente}</strong>
                        </div>
                        <span className="material-symbols-outlined">account_circle</span>
                    </div>

                    <div>
                        <h4 className="ord-modal__sub">Composición del pedido</h4>
                        {orden.items.length > 0 ? (
                            <ul className="ord-modal__items">
                                {orden.items.map((item) => (
                                    <li key={`${orden.id}-${item.idmenuplato}`}>
                                        <div>
                                            <strong>
                                                {item.cantidad}x {item.nombre}
                                            </strong>
                                            <span>
                                                {item.detalle ? `${item.detalle} • ` : ""}
                                                Estado plato: {item.estadoPlato}
                                            </span>
                                        </div>
                                        <b>{formatearPesos(item.subtotal)}</b>
                                    </li>
                                ))}
                            </ul>
                        ) : (
                            <p className="ord-texto-suave">
                                {orden.itemsCount} plato(s) registrado(s) en la orden.
                            </p>
                        )}
                    </div>
                </div>

                <footer className="ord-modal__pie">
                    <div className="ord-modal__total">
                        <span>Total de la orden</span>
                        <strong>{formatearPesos(orden.estadoClave === "CANCELADA" ? 0 : orden.total)} COP</strong>
                    </div>
                    <button type="button" className="ord-btn" onClick={onCerrar}>
                        Cerrar
                    </button>
                </footer>
            </div>
        </div>
    );
};

const OrdenesAdmin = () => {
    const usuario = obtenerUsuario();

    const [ordenesRaw, setOrdenesRaw] = useState([]);
    const [comandasRaw, setComandasRaw] = useState([]);
    const [platosMenu, setPlatosMenu] = useState([]);
    const [asignaciones, setAsignaciones] = useState([]);
    const [sedesCatalogo, setSedesCatalogo] = useState([]);
    const [cargando, setCargando] = useState(true);
    const [error, setError] = useState("");

    const [sede, setSede] = useState("ALL");
    const [rango, setRango] = useState("todas"); // todas | hoy | ayer | semana | fecha
    const [fecha, setFecha] = useState("");
    const [mesero, setMesero] = useState("ALL");
    const [estado, setEstado] = useState("ALL");
    const [busqueda, setBusqueda] = useState("");
    const [detalle, setDetalle] = useState(null);

    const cargar = useCallback(async () => {
        setCargando(true);
        setError("");
        try {
            const [ordRes, cocRes, menuRes, asigRes, sedesRes] = await Promise.all([
                obtenerOrdenesMesero(),
                obtenerComandas().catch(() => []),
                obtenerPlatos().catch(() => []),
                obtenerAsignacionesSede().catch(() => []),
                obtenerSedes().catch(() => []),
            ]);
            setOrdenesRaw(Array.isArray(ordRes) ? ordRes : []);
            setComandasRaw(Array.isArray(cocRes) ? cocRes : []);
            setPlatosMenu(Array.isArray(menuRes) ? menuRes : []);
            setAsignaciones(Array.isArray(asigRes) ? asigRes : []);
            setSedesCatalogo(Array.isArray(sedesRes) ? sedesRes : []);
        } catch (err) {
            setError(err.message || "No se pudo cargar el listado de órdenes.");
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

    const itemsPorOrden = useMemo(() => {
        const map = new Map();
        comandasRaw.forEach((row) => {
            const key = String(row.idorden);
            const plato = mapaPlatos.get(String(row.idmenuplato));
            const cantidad = Number(row.cantidad_ordenplat || 1);
            const precioUnit = Number(plato?.precio || 0);
            const item = {
                idmenuplato: row.idmenuplato,
                nombre: plato?.nombre || `Plato #${row.idmenuplato}`,
                cantidad,
                detalle: row.descripcion_ordenplat || "",
                estadoPlato: row.estado_ordenplato || "",
                subtotal: precioUnit * cantidad,
            };
            if (!map.has(key)) map.set(key, []);
            map.get(key).push(item);
        });
        return map;
    }, [comandasRaw, mapaPlatos]);

    const ordenes = useMemo(() => {
        return ordenesRaw.map((o) => {
            const items = itemsPorOrden.get(String(o.idorden)) || [];
            const totalView = Number(o.total_orden_calculado || 0);
            const totalItems = items.reduce((s, item) => s + Number(item.subtotal || 0), 0);
            return {
                id: o.idorden,
                fechaISO: o.fecha_orden ? String(o.fecha_orden).slice(0, 10) : "",
                hora: o.hora_orden ? String(o.hora_orden).slice(0, 5) : "--:--",
                estadoTexto: o.estado_orden || "Pendiente",
                estadoClave: mapClaveEstado(o.estado_orden),
                cliente: o.nombre_cliente || "Cliente",
                sede: o.nombre_sede || "Sin sede",
                mesero: o.nombre_mesero || "Sin mesero",
                total: totalView > 0 ? totalView : totalItems,
                itemsCount: Number(o.items_orden || items.length || 0),
                items,
            };
        });
    }, [ordenesRaw, itemsPorOrden]);

    const sedesDisponibles = useMemo(() => {
        const set = new Set([
            ...sedesCatalogo.map((s) => s.nombre_sede).filter(Boolean),
            ...asignaciones.map((a) => a.nombre_sede).filter(Boolean),
            ...ordenes.map((o) => o.sede).filter(Boolean),
        ]);
        return [...set].sort();
    }, [sedesCatalogo, asignaciones, ordenes]);

    const meserosDisponibles = useMemo(
        () => [...new Set(ordenes.map((o) => o.mesero).filter(Boolean))].sort(),
        [ordenes]
    );

    const hoyISO = aISO(new Date());
    const ayerISO = aISO(fechaDe(1));
    const semanaLimiteISO = aISO(fechaDe(6));

    const coincide = (o, { conEstado }) => {
        if (sede !== "ALL" && o.sede !== sede) return false;
        if (mesero !== "ALL" && o.mesero !== mesero) return false;
        if (conEstado && estado !== "ALL" && o.estadoClave !== estado) return false;

        if (rango === "hoy" && o.fechaISO !== hoyISO) return false;
        if (rango === "ayer" && o.fechaISO !== ayerISO) return false;
        if (rango === "semana" && (!o.fechaISO || o.fechaISO < semanaLimiteISO)) return false;
        if (rango === "fecha" && fecha && o.fechaISO !== fecha) return false;

        const q = normalizar(busqueda.trim().replace(/^#/, ""));
        if (q && !String(o.id).includes(q) && !normalizar(o.cliente).includes(q)) return false;

        return true;
    };

    const sinEstado = ordenes.filter((o) => coincide(o, { conEstado: false }));
    const visibles = sinEstado.filter((o) => estado === "ALL" || o.estadoClave === estado);

    const deHoy = ordenes.filter((o) => o.fechaISO === hoyISO && (sede === "ALL" || o.sede === sede));
    const canceladasHoy = deHoy.filter((o) => o.estadoClave === "CANCELADA").length;
    const listasHoy = deHoy.filter((o) => o.estadoClave === "LISTA").length;
    const pct = (n) => (deHoy.length ? Math.round((n / deHoy.length) * 100) : 0);

    const elegirRango = (clave) => {
        setRango(clave);
        setFecha("");
    };

    const elegirFecha = (valor) => {
        setFecha(valor);
        setRango(valor ? "fecha" : "todas");
    };

    const restablecer = () => {
        setSede("ALL");
        setMesero("ALL");
        setEstado("ALL");
        setBusqueda("");
        elegirRango("todas");
    };

    return (
        <div className="ord">
            <section className="ord-banner">
                <div className="ord-banner__content">
                    <div className="ord-banner__img">
                        <img src={mascota} alt="Mascota Chef Laboyano" />
                    </div>
                    <div>
                        <h2>Control de Órdenes &amp; Despacho</h2>
                        <p>
                            Supervisión operativa para <strong>{usuario?.nombre ?? "administración"}</strong> sobre las
                            órdenes registradas por sede y mesero.
                        </p>
                    </div>
                </div>
                <div className="ord-banner__glow" />
            </section>

            {error && (
                <div className="ord-vacio" role="alert" style={{ marginBottom: "1rem" }}>
                    <p>{error}</p>
                    <button type="button" className="ord-btn ord-btn--main" onClick={cargar}>
                        Reintentar
                    </button>
                </div>
            )}

            <section className="ord-kpis">
                <div className="ord-kpi">
                    <div className="ord-kpi__top">
                        <span>Órdenes de hoy</span>
                        <div className="ord-kpi__icon">
                            <span className="material-symbols-outlined">receipt_long</span>
                        </div>
                    </div>
                    <strong>{deHoy.length}</strong>
                    <div
                        className="ord-bar"
                        role="progressbar"
                        aria-label="Órdenes listas hoy"
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={pct(listasHoy)}
                        title={`${pct(listasHoy)}% listas hoy`}
                    >
                        <i style={{ width: `${pct(listasHoy)}%` }} />
                    </div>
                </div>

                <div className="ord-kpi ord-kpi--error">
                    <div className="ord-kpi__top">
                        <span>Canceladas hoy</span>
                        <div className="ord-kpi__icon">
                            <span className="material-symbols-outlined">cancel</span>
                        </div>
                    </div>
                    <strong>{canceladasHoy}</strong>
                    <div
                        className="ord-bar"
                        role="progressbar"
                        aria-label="Órdenes canceladas hoy"
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={pct(canceladasHoy)}
                        title={`${pct(canceladasHoy)}% canceladas hoy`}
                    >
                        <i style={{ width: `${pct(canceladasHoy)}%` }} />
                    </div>
                </div>
            </section>

            <section className="ord-filtros">
                <div className="ord-filtros__fila">
                    <div className="ord-sede">
                        <label htmlFor="ord-sede">
                            <span className="material-symbols-outlined">storefront</span>
                            Sede operativa:
                        </label>
                        <div className="ord-select">
                            <select id="ord-sede" value={sede} onChange={(e) => setSede(e.target.value)}>
                                <option value="ALL">Todas las sedes</option>
                                {sedesDisponibles.map((nombre) => (
                                    <option key={nombre} value={nombre}>
                                        {nombre}
                                    </option>
                                ))}
                            </select>
                            <span className="material-symbols-outlined">expand_more</span>
                        </div>
                    </div>

                    <div className="ord-buscar">
                        <span className="material-symbols-outlined ord-buscar__lupa">search</span>
                        <input
                            type="search"
                            placeholder="Buscar por # de orden o nombre de cliente..."
                            aria-label="Buscar orden"
                            value={busqueda}
                            onChange={(e) => setBusqueda(e.target.value)}
                        />
                        {busqueda && (
                            <button type="button" aria-label="Limpiar búsqueda" onClick={() => setBusqueda("")}>
                                <span className="material-symbols-outlined">close</span>
                            </button>
                        )}
                    </div>
                </div>

                <div className="ord-filtros__fila ord-filtros__fila--sec">
                    <div className="ord-filtros__grupo">
                        <div className="ord-rangos" role="group" aria-label="Rango de fechas">
                            {RANGOS.map((r) => (
                                <button
                                    key={r.clave}
                                    type="button"
                                    className={rango === r.clave ? "is-active" : ""}
                                    aria-pressed={rango === r.clave}
                                    onClick={() => elegirRango(r.clave)}
                                >
                                    {r.etiqueta}
                                </button>
                            ))}
                            <input
                                type="date"
                                className={rango === "fecha" ? "is-active" : ""}
                                aria-label="Seleccionar fecha específica"
                                title="Seleccionar fecha específica"
                                max={hoyISO}
                                value={fecha}
                                onChange={(e) => elegirFecha(e.target.value)}
                            />
                        </div>

                        <div className="ord-select ord-select--mesero">
                            <select
                                aria-label="Filtrar por mesero"
                                value={mesero}
                                onChange={(e) => setMesero(e.target.value)}
                            >
                                <option value="ALL">Todos los Meseros</option>
                                {meserosDisponibles.map((m) => (
                                    <option key={m} value={m}>
                                        Mesero: {m}
                                    </option>
                                ))}
                            </select>
                            <span className="material-symbols-outlined">badge</span>
                        </div>
                    </div>

                    <div className="ord-estados" role="group" aria-label="Estado de la orden">
                        <span className="ord-estados__label">Estado:</span>
                        <button
                            type="button"
                            className={`ord-pill ${estado === "ALL" ? "is-active" : ""}`}
                            aria-pressed={estado === "ALL"}
                            onClick={() => setEstado("ALL")}
                        >
                            Todos ({sinEstado.length})
                        </button>
                        {Object.entries(ESTADOS).map(([clave, e]) => (
                            <button
                                key={clave}
                                type="button"
                                data-estado={clave.toLowerCase()}
                                className={`ord-pill ${estado === clave ? "is-active" : ""}`}
                                aria-pressed={estado === clave}
                                onClick={() => setEstado(clave)}
                            >
                                <i />
                                {e.filtro}
                            </button>
                        ))}
                    </div>
                </div>
            </section>

            <section className="ord-lista">
                <div className="ord-lista__head">
                    <h3>Listado de Órdenes</h3>
                    <span className="ord-count" role="status">
                        {visibles.length} orden{visibles.length === 1 ? "" : "es"} encontrada
                        {visibles.length === 1 ? "" : "s"}
                    </span>
                </div>

                {cargando ? (
                    <div className="ord-vacio">
                        <h4>Cargando órdenes...</h4>
                    </div>
                ) : visibles.length > 0 ? (
                    <div className="ord-grid">
                        {visibles.map((o) => (
                            <TarjetaOrden key={o.id} orden={o} onInspeccionar={setDetalle} />
                        ))}
                    </div>
                ) : (
                    <div className="ord-vacio">
                        <div className="ord-vacio__icon">
                            <span className="material-symbols-outlined">filter_alt_off</span>
                        </div>
                        <h4>No se encontraron órdenes</h4>
                        <p>No hay coincidencias con los filtros seleccionados.</p>
                        <button type="button" className="ord-btn ord-btn--main" onClick={restablecer}>
                            Restablecer todos los filtros
                        </button>
                    </div>
                )}
            </section>

            {detalle && <ModalOrden orden={detalle} onCerrar={() => setDetalle(null)} />}
        </div>
    );
};

export default OrdenesAdmin;
