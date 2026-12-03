import { useCallback, useEffect, useMemo, useState } from "react";
import mascota from "../../assets/mascota.png";
import { obtenerUsuario } from "../../Utils/session";
import { formatearPesos } from "../../Utils/formato";
import {
    actualizarEstadoVenta,
    obtenerMiSedeCajero,
    obtenerOrdenesCajero,
    obtenerVentas,
    registrarVenta,
} from "../../services/cajeroService";
import { ESTADO_VENTA_IDS, METODO_PAGO_IDS } from "../../services/catalogos";
import "./Ventas.css";

const MESES = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];

const METODOS = {
    efectivo: {
        id: METODO_PAGO_IDS.efectivo,
        nombre: "Efectivo",
        corto: "Efectivo",
        icono: "payments",
    },
    transferencia: {
        id: METODO_PAGO_IDS.transferencia,
        nombre: "Transferencia",
        corto: "Transferencia",
        icono: "phone_android",
    },
    datafono: {
        id: METODO_PAGO_IDS.datafono,
        nombre: "Datáfono",
        corto: "Datáfono",
        icono: "credit_card",
    },
};

const pad = (n) => String(n).padStart(2, "0");
const horaActual = () => {
    const d = new Date();
    return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
const fechaHora = () => {
    const d = new Date();
    return `${d.getDate()} ${MESES[d.getMonth()]} - ${horaActual()}`;
};
const numeroFactura = (n) => `V-${String(n)}`;

const claveMetodo = (texto = "") => {
    const t = String(texto).toLowerCase();
    if (t.includes("transfer") || t.includes("nequi") || t.includes("davi")) return "transferencia";
    if (t.includes("data") || t.includes("tarj")) return "datafono";
    return "efectivo";
};

const claveEstadoVenta = (texto = "") => {
    const t = String(texto).toLowerCase();
    if (t.includes("cancel") || t.includes("anul")) return "anulada";
    if (t.includes("pend")) return "pendiente";
    return "cobrada";
};

/* ---------- Piezas reutilizables ---------- */

const MetodoChip = ({ metodoNombre }) => {
    const clave = claveMetodo(metodoNombre);
    const info = METODOS[clave] || METODOS.efectivo;
    return (
        <span className={`vnt-chip vnt-chip--${clave === "datafono" ? "tarjeta" : clave}`}>
            <span className="material-symbols-outlined">{info.icono}</span>
            {metodoNombre || info.corto}
        </span>
    );
};

const EstadoChip = ({ estadoNombre }) => {
    const clave = claveEstadoVenta(estadoNombre);
    return (
        <span className={`vnt-chip vnt-chip--${clave === "anulada" ? "anulada" : "cobrada"}`}>
            {estadoNombre || (clave === "anulada" ? "Cancelada" : "Pagada")}
        </span>
    );
};

const ModalCorregir = ({ venta, estadoIds, onCerrar, onGuardar }) => {
    const [estadoId, setEstadoId] = useState(String(venta.idestadoventa || ESTADO_VENTA_IDS.pagada));
    const [guardando, setGuardando] = useState(false);
    const [error, setError] = useState("");

    useEffect(() => {
        const esc = (e) => e.key === "Escape" && onCerrar();
        document.addEventListener("keydown", esc);
        document.body.style.overflow = "hidden";
        return () => {
            document.removeEventListener("keydown", esc);
            document.body.style.overflow = "";
        };
    }, [onCerrar]);

    const guardar = async (e) => {
        e.preventDefault();
        setError("");
        setGuardando(true);
        try {
            await onGuardar(venta.idventa, Number(estadoId));
            onCerrar();
        } catch (err) {
            setError(err.message || "No se pudo actualizar el estado de la venta.");
        } finally {
            setGuardando(false);
        }
    };

    return (
        <div
            className="vnt-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="vnt-modal-titulo"
            onMouseDown={(e) => e.target === e.currentTarget && onCerrar()}
        >
            <div className="vnt-modal__box">
                <header className="vnt-modal__head">
                    <div className="vnt-modal__title">
                        <span className="material-symbols-outlined">edit_note</span>
                        <div>
                            <h3 id="vnt-modal-titulo">Actualizar estado de venta</h3>
                            <span>Comprobante #{numeroFactura(venta.idventa)}</span>
                        </div>
                    </div>
                    <button type="button" className="vnt-icon-btn" aria-label="Cerrar" onClick={onCerrar}>
                        <span className="material-symbols-outlined">close</span>
                    </button>
                </header>

                <div className="vnt-modal__info">
                    <div>
                        <strong>{venta.cliente}</strong>
                        <span>
                            Orden #{venta.idorden} • {venta.metodopago_venta}
                        </span>
                    </div>
                    <b>{formatearPesos(venta.total_venta)} COP</b>
                </div>

                <form className="vnt-modal__form" onSubmit={guardar}>
                    {error && (
                        <p role="alert" style={{ color: "#b3261e", margin: 0 }}>
                            {error}
                        </p>
                    )}

                    <fieldset className="vnt-field vnt-status">
                        <legend>Estado de la venta</legend>
                        <label className="vnt-radio">
                            <input
                                type="radio"
                                name="estado"
                                value={String(estadoIds.pagada)}
                                checked={estadoId === String(estadoIds.pagada)}
                                onChange={(e) => setEstadoId(e.target.value)}
                            />
                            <span>
                                <strong>Pagada</strong>
                                <em>Venta válida en caja</em>
                            </span>
                        </label>
                        <label className="vnt-radio">
                            <input
                                type="radio"
                                name="estado"
                                value={String(estadoIds.pendiente)}
                                checked={estadoId === String(estadoIds.pendiente)}
                                onChange={(e) => setEstadoId(e.target.value)}
                            />
                            <span>
                                <strong>Pendiente</strong>
                                <em>Por confirmar pago</em>
                            </span>
                        </label>
                        <label className="vnt-radio vnt-radio--danger">
                            <input
                                type="radio"
                                name="estado"
                                value={String(estadoIds.cancelada)}
                                checked={estadoId === String(estadoIds.cancelada)}
                                onChange={(e) => setEstadoId(e.target.value)}
                            />
                            <span>
                                <strong>Cancelada</strong>
                                <em>Anular comprobante</em>
                            </span>
                        </label>
                    </fieldset>

                    <div className="vnt-modal__actions">
                        <button type="button" className="vnt-btn vnt-btn--light" onClick={onCerrar} disabled={guardando}>
                            Cancelar
                        </button>
                        <button type="submit" className="vnt-btn vnt-btn--main" disabled={guardando}>
                            <span className="material-symbols-outlined">save</span>
                            {guardando ? "Guardando..." : "Guardar estado"}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

/* ---------- Página ---------- */

const Ventas = () => {
    const usuario = obtenerUsuario();

    const [ahora, setAhora] = useState(fechaHora);
    const [ordenesAll, setOrdenesAll] = useState([]);
    const [ventas, setVentas] = useState([]);
    const [miSede, setMiSede] = useState(null);
    const [cargando, setCargando] = useState(true);
    const [error, setError] = useState("");

    const [ordenId, setOrdenId] = useState("");
    const [metodoClave, setMetodoClave] = useState("efectivo");
    const [registrando, setRegistrando] = useState(false);
    const [editando, setEditando] = useState(null);
    const [aviso, setAviso] = useState(null);

    useEffect(() => {
        const id = setInterval(() => setAhora(fechaHora()), 30000);
        return () => clearInterval(id);
    }, []);

    useEffect(() => {
        if (!aviso) return;
        const id = setTimeout(() => setAviso(null), 5000);
        return () => clearTimeout(id);
    }, [aviso]);

    const cargarDatos = useCallback(async () => {
        setCargando(true);
        setError("");
        try {
            const [ordRes, vntRes, sedeRes] = await Promise.all([
                obtenerOrdenesCajero(),
                obtenerVentas(),
                obtenerMiSedeCajero().catch(() => []),
            ]);
            setOrdenesAll(Array.isArray(ordRes) ? ordRes : []);
            setVentas(Array.isArray(vntRes) ? vntRes : []);
            const asignaciones = Array.isArray(sedeRes) ? sedeRes : [];
            setMiSede(asignaciones[0] || null);
        } catch (err) {
            setError(err.message || "No se pudo cargar la información de caja.");
        } finally {
            setCargando(false);
        }
    }, []);

    useEffect(() => {
        const timer = setTimeout(() => {
            cargarDatos();
        }, 0);
        return () => clearTimeout(timer);
    }, [cargarDatos]);

    const ordenesPorId = useMemo(() => {
        const map = new Map();
        ordenesAll.forEach((o) => map.set(String(o.idorden), o));
        return map;
    }, [ordenesAll]);

    const ordenesFacturadasSet = useMemo(
        () => new Set(ventas.map((v) => String(v.idorden))),
        [ventas]
    );

    const ordenesPendientes = useMemo(() => {
        return ordenesAll.filter((o) => {
            if (ordenesFacturadasSet.has(String(o.idorden))) return false;
            const estado = String(o.estado_orden || "").toLowerCase();
            if (estado.includes("cancel")) return false;
            if (miSede?.idsede && Number(o.idsede) !== Number(miSede.idsede)) return false;
            return Number(o.total_orden_calculado || 0) > 0;
        });
    }, [ordenesAll, ordenesFacturadasSet, miSede]);

    const ordenSeleccionadaId = ordenesPendientes.some(
        (o) => String(o.idorden) === String(ordenId)
    )
        ? ordenId
        : ordenesPendientes[0]
          ? String(ordenesPendientes[0].idorden)
          : "";

    const metodoIds = useMemo(() => {
        const ids = { ...METODO_PAGO_IDS };
        ventas.forEach((v) => {
            const k = claveMetodo(v.metodopago_venta);
            if (v.idmetodopagoventa) ids[k] = Number(v.idmetodopagoventa);
        });
        return ids;
    }, [ventas]);

    const estadoIds = useMemo(() => {
        const ids = { ...ESTADO_VENTA_IDS };
        ventas.forEach((v) => {
            const k = claveEstadoVenta(v.estado_venta);
            if (v.idestadoventa && k === "cobrada") ids.pagada = Number(v.idestadoventa);
            if (v.idestadoventa && k === "pendiente") ids.pendiente = Number(v.idestadoventa);
            if (v.idestadoventa && k === "anulada") ids.cancelada = Number(v.idestadoventa);
        });
        return ids;
    }, [ventas]);

    const ordenSeleccionada =
        ordenesPendientes.find((o) => String(o.idorden) === String(ordenSeleccionadaId)) ?? null;
    const total = Number(ordenSeleccionada?.total_orden_calculado || 0);
    const puedeCobrar = Boolean(ordenSeleccionada) && !registrando;

    const ventasEnriquecidas = useMemo(() => {
        return ventas.map((v) => {
            const ord = ordenesPorId.get(String(v.idorden));
            return {
                ...v,
                cliente: ord?.nombre_cliente || `Orden #${v.idorden}`,
                fechaTexto: v.fecha_venta ? String(v.fecha_venta).slice(0, 10) : "",
                horaTexto: v.hora_venta ? String(v.hora_venta).slice(0, 5) : "--:--",
            };
        });
    }, [ventas, ordenesPorId]);

    const hoyISO = useMemo(() => {
        const d = new Date();
        return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    }, []);

    const ventasPagadasHoy = useMemo(
        () =>
            ventasEnriquecidas.filter(
                (v) =>
                    claveEstadoVenta(v.estado_venta) === "cobrada" &&
                    (!v.fechaTexto || v.fechaTexto === hoyISO)
            ),
        [ventasEnriquecidas, hoyISO]
    );

    const totalTurno = ventasPagadasHoy.reduce((s, v) => s + Number(v.total_venta || 0), 0);
    const cantidadTurno = ventasPagadasHoy.length;

    const cobrar = async (e) => {
        e.preventDefault();
        if (!ordenSeleccionada || !puedeCobrar) return;

        setRegistrando(true);
        try {
            const idsedetrab = Number(miSede?.idsedetrab || ordenSeleccionada.idsedetrab);
            const res = await registrarVenta({
                idorden: Number(ordenSeleccionada.idorden),
                idestadoventa: estadoIds.pagada,
                idmetodopagoventa: metodoIds[metodoClave] || METODO_PAGO_IDS.efectivo,
                idsedetrab,
            });
            await cargarDatos();
            setAviso({
                tipo: "ok",
                texto: res?.idventa
                    ? `Venta #${numeroFactura(res.idventa)} registrada con éxito.`
                    : "Venta registrada con éxito.",
            });
        } catch (err) {
            setAviso({ tipo: "error", texto: err.message || "No se pudo registrar la venta." });
        } finally {
            setRegistrando(false);
        }
    };

    const guardarCorreccion = async (idventa, nuevoEstadoId) => {
        await actualizarEstadoVenta(idventa, nuevoEstadoId);
        await cargarDatos();
        setAviso({ tipo: "ok", texto: "Estado de venta actualizado correctamente." });
    };

    return (
        <div className="vnt">
            {aviso && (
                <div className={`vnt-aviso vnt-aviso--${aviso.tipo}`} role="status">
                    <span className="material-symbols-outlined">
                        {aviso.tipo === "error" ? "error" : "check_circle"}
                    </span>
                    <p>{aviso.texto}</p>
                    <button type="button" aria-label="Cerrar aviso" onClick={() => setAviso(null)}>
                        <span className="material-symbols-outlined">close</span>
                    </button>
                </div>
            )}

            <header className="vnt-top">
                <div className="vnt-top__text">
                    <h1>Gestión de Ventas y Facturación</h1>
                    <p>
                        Registra el cobro de órdenes activas, selecciona método de pago y consulta las ventas
                        registradas en el sistema.
                    </p>
                </div>

                <div className="vnt-clock">
                    <span className="material-symbols-outlined">schedule</span>
                    <div>
                        <span>Fecha y hora</span>
                        <strong>{ahora}</strong>
                    </div>
                </div>
            </header>

            {error && (
                <div className="vnt-card" role="alert" style={{ marginBottom: "1rem" }}>
                    <p style={{ color: "#b3261e", margin: "0 0 0.75rem" }}>{error}</p>
                    <button type="button" className="vnt-btn vnt-btn--main" onClick={cargarDatos}>
                        Reintentar
                    </button>
                </div>
            )}

            <div className="vnt-grid">
                {/* ===== Columna izquierda: registrar venta ===== */}
                <section className="vnt-col">
                    <form className="vnt-card" onSubmit={cobrar}>
                        <div className="vnt-card__title">
                            <span className="material-symbols-outlined">receipt_long</span>
                            <h2>Registrar venta de orden</h2>
                        </div>

                        <div className="vnt-note">
                            <span className="material-symbols-outlined">info</span>
                            <p>
                                Cada orden genera una sola venta. Solo se listan órdenes sin venta registrada
                                {miSede?.nombre_sede ? ` en ${miSede.nombre_sede}` : ""}.
                            </p>
                        </div>

                        <div className="vnt-field">
                            <label htmlFor="orden">Seleccionar orden pendiente de cobro</label>
                            <div className="vnt-select">
                                <select
                                    id="orden"
                                    className="vnt-input vnt-input--lg"
                                    value={ordenSeleccionadaId}
                                    onChange={(e) => setOrdenId(e.target.value)}
                                    disabled={!ordenesPendientes.length || cargando}
                                >
                                    {!ordenesPendientes.length && (
                                        <option value="">Sin órdenes pendientes de facturar</option>
                                    )}
                                    {ordenesPendientes.map((o) => (
                                        <option key={o.idorden} value={o.idorden}>
                                            Orden #{o.idorden} • {o.nombre_cliente} (
                                            {formatearPesos(o.total_orden_calculado)})
                                        </option>
                                    ))}
                                </select>
                                <span className="material-symbols-outlined">arrow_drop_down</span>
                            </div>
                        </div>

                        <div className="vnt-orden">
                            {ordenSeleccionada ? (
                                <>
                                    <div className="vnt-orden__head">
                                        <div>
                                            <strong>{ordenSeleccionada.nombre_cliente}</strong>
                                            <span>
                                                {ordenSeleccionada.nombre_sede} • Mesero:{" "}
                                                {ordenSeleccionada.nombre_mesero}
                                            </span>
                                        </div>
                                        <span className="vnt-chip vnt-chip--pendiente">
                                            {ordenSeleccionada.estado_orden}
                                        </span>
                                    </div>

                                    <ul className="vnt-items">
                                        <li>
                                            <span>
                                                <b>{ordenSeleccionada.items_orden}</b> plato(s) en la orden
                                            </span>
                                            <strong>{formatearPesos(total)}</strong>
                                        </li>
                                    </ul>

                                    <div className="vnt-totales">
                                        <div>
                                            <span>Subtotal alimentos</span>
                                            <span>{formatearPesos(total)} COP</span>
                                        </div>
                                        <div className="vnt-totales__final">
                                            <span>Total a cobrar</span>
                                            <strong>{formatearPesos(total)} COP</strong>
                                        </div>
                                    </div>
                                </>
                            ) : (
                                <p className="vnt-vacio">
                                    {cargando
                                        ? "Cargando órdenes..."
                                        : "No hay órdenes pendientes de cobro en este momento."}
                                </p>
                            )}
                        </div>

                        <div className="vnt-field">
                            <span className="vnt-label">Método de pago</span>
                            <div className="vnt-metodos" role="radiogroup" aria-label="Método de pago">
                                {Object.entries(METODOS).map(([clave, m]) => (
                                    <button
                                        key={clave}
                                        type="button"
                                        role="radio"
                                        aria-checked={metodoClave === clave}
                                        className={`vnt-metodo ${metodoClave === clave ? "is-active" : ""}`}
                                        onClick={() => setMetodoClave(clave)}
                                    >
                                        <span className="material-symbols-outlined">{m.icono}</span>
                                        <span>{m.nombre}</span>
                                    </button>
                                ))}
                            </div>
                        </div>

                        <button type="submit" className="vnt-cobrar" disabled={!puedeCobrar}>
                            <span className="material-symbols-outlined">check_circle</span>
                            <span>{registrando ? "Registrando venta..." : "Cobrar y registrar venta"}</span>
                        </button>
                    </form>

                    <aside className="vnt-tip">
                        <div className="vnt-tip__img">
                            <img src={mascota} alt="Chef Laboyano - Mascota de Artesanos Pizza" />
                        </div>
                        <div>
                            <span>
                                Consejo de {usuario?.nombre?.split(" ")[0] ?? "tu equipo"} &amp; Chef Laboyano
                            </span>
                            <p>
                                Verifica siempre el comprobante de transferencia o datáfono antes de confirmar el
                                cobro de la orden.
                            </p>
                        </div>
                    </aside>
                </section>

                {/* ===== Columna derecha: métricas e historial ===== */}
                <section className="vnt-col">
                    <div className="vnt-metricas">
                        <div className="vnt-metrica">
                            <div className="vnt-metrica__top">
                                <span>Total facturado hoy</span>
                                <span className="material-symbols-outlined">account_balance_wallet</span>
                            </div>
                            <strong className="is-primary">{formatearPesos(totalTurno)}</strong>
                            <em>{miSede?.nombre_sede || "Todas las sedes"}</em>
                        </div>
                        <div className="vnt-metrica">
                            <div className="vnt-metrica__top">
                                <span>Ventas pagadas hoy</span>
                                <span className="material-symbols-outlined is-green">task_alt</span>
                            </div>
                            <strong>{cantidadTurno}</strong>
                        </div>
                    </div>

                    <div className="vnt-card vnt-card--tabla">
                        <header className="vnt-tabla__head">
                            <div className="vnt-card__title">
                                <span className="material-symbols-outlined">history</span>
                                <h3>Historial de ventas</h3>
                            </div>
                            <button
                                type="button"
                                className="vnt-corregir"
                                onClick={cargarDatos}
                                disabled={cargando}
                            >
                                <span className="material-symbols-outlined">refresh</span>
                                Actualizar
                            </button>
                        </header>

                        <div className="vnt-scroll">
                            <table className="vnt-tabla">
                                <thead>
                                    <tr>
                                        <th>N° Venta</th>
                                        <th>Orden &amp; Cliente</th>
                                        <th>Fecha / Hora</th>
                                        <th>Total</th>
                                        <th>Método</th>
                                        <th>Estado</th>
                                        <th className="is-right">Acción</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {cargando ? (
                                        <tr>
                                            <td colSpan={7} className="is-muted">
                                                Cargando ventas...
                                            </td>
                                        </tr>
                                    ) : ventasEnriquecidas.length === 0 ? (
                                        <tr>
                                            <td colSpan={7} className="is-muted">
                                                No hay ventas registradas todavía.
                                            </td>
                                        </tr>
                                    ) : (
                                        ventasEnriquecidas.map((v) => {
                                            const anulada = claveEstadoVenta(v.estado_venta) === "anulada";
                                            return (
                                                <tr key={v.idventa} className={anulada ? "is-anulada" : ""}>
                                                    <td className="vnt-tabla__num">#{numeroFactura(v.idventa)}</td>
                                                    <td>
                                                        <div className="vnt-tabla__cliente">
                                                            <strong>{v.cliente}</strong>
                                                            <span>
                                                                Orden #{v.idorden} • {v.nombre_sede}
                                                            </span>
                                                        </div>
                                                    </td>
                                                    <td className="is-muted">
                                                        {v.fechaTexto} {v.horaTexto}
                                                    </td>
                                                    <td className="vnt-tabla__total">
                                                        {formatearPesos(v.total_venta)}
                                                    </td>
                                                    <td>
                                                        <MetodoChip metodoNombre={v.metodopago_venta} />
                                                    </td>
                                                    <td>
                                                        <EstadoChip estadoNombre={v.estado_venta} />
                                                    </td>
                                                    <td className="is-right">
                                                        <button
                                                            type="button"
                                                            className="vnt-corregir"
                                                            title="Actualizar estado de venta"
                                                            onClick={() => setEditando(v)}
                                                        >
                                                            <span className="material-symbols-outlined">edit</span>
                                                            Estado
                                                        </button>
                                                    </td>
                                                </tr>
                                            );
                                        })
                                    )}
                                </tbody>
                            </table>
                        </div>

                        <footer className="vnt-tabla__foot">
                            <span>Mostrando {ventasEnriquecidas.length} venta(s) registrada(s)</span>
                            <button type="button" onClick={() => window.print()}>
                                <span className="material-symbols-outlined">print</span>
                                Imprimir comprobantes
                            </button>
                        </footer>
                    </div>
                </section>
            </div>

            {editando && (
                <ModalCorregir
                    venta={editando}
                    estadoIds={estadoIds}
                    onCerrar={() => setEditando(null)}
                    onGuardar={guardarCorreccion}
                />
            )}
        </div>
    );
};

export default Ventas;
