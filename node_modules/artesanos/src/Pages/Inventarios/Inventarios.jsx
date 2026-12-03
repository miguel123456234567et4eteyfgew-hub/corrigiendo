import { useCallback, useEffect, useMemo, useState } from "react";
import "material-symbols/outlined.css";
import {
    actualizarInventarioProducto,
    obtenerCatalogosCocinero,
    obtenerMiSedeCocinero,
    obtenerProductos,
    obtenerUltimoInventario,
    registrarInventarioDiario,
} from "../../services/cocineroService";
import { obtenerAuditoriaInventario } from "../../services/adminService";
import {
    ESTADO_INVENTARIO_IDS,
    ESTADO_INV_PRODUCTO_IDS,
    TIPO_INVENTARIO_IDS,
} from "../../services/catalogos";
import { obtenerUsuario } from "../../Utils/session";
import "./Inventarios.css";

const ESTADOS_INV = {
    finalizado: { etiqueta: "Finalizado", clase: "ok" },
    pendiente: { etiqueta: "Pendiente", clase: "pendiente" },
    "en proceso": { etiqueta: "En proceso", clase: "pendiente" },
    cancelado: { etiqueta: "Cancelado", clase: "error" },
};

const ESTADO_INSUMO_ESTILO = (estadoTexto = "") => {
    const t = String(estadoTexto).toLowerCase();
    if (t.includes("revis")) return { etiqueta: estadoTexto || "Revisado", icono: "check", clase: "ok" };
    if (t.includes("observ")) return { etiqueta: estadoTexto || "Observado", icono: "trending_down", clase: "pendiente" };
    if (t.includes("inact")) return { etiqueta: estadoTexto || "Inactivo", icono: "block", clase: "error" };
    return { etiqueta: estadoTexto || "Pendiente revisión", icono: "pending", clase: "pendiente" };
};

const quitarTildes = (t = "") =>
    String(t)
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase();

const hoyISO = () => {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const Icono = ({ nombre, className = "" }) => (
    <span className={`material-symbols-outlined ${className}`} aria-hidden="true">
        {nombre}
    </span>
);

const OPCIONES_ESTADO_INV_PROD_DEFAULT = [
    { id: ESTADO_INV_PRODUCTO_IDS.pendienteRevision, nombre: "Pendiente revisión" },
    { id: ESTADO_INV_PRODUCTO_IDS.revisado, nombre: "Revisado" },
    { id: ESTADO_INV_PRODUCTO_IDS.observado, nombre: "Observado" },
    { id: ESTADO_INV_PRODUCTO_IDS.inactivo, nombre: "Inactivo" },
];

const OPCIONES_TIPO_INV_DEFAULT = [
    { id: TIPO_INVENTARIO_IDS.general, nombre: "General" },
    { id: TIPO_INVENTARIO_IDS.carnicus, nombre: "Carnicus" },
    { id: TIPO_INVENTARIO_IDS.pizzetas, nombre: "Pizzetas" },
];

const OPCIONES_ESTADO_INV_DEFAULT = [
    { id: ESTADO_INVENTARIO_IDS.pendiente, nombre: "Pendiente" },
    { id: ESTADO_INVENTARIO_IDS.enProceso, nombre: "En proceso" },
    { id: ESTADO_INVENTARIO_IDS.finalizado, nombre: "Finalizado" },
];

/* ---------- Modal: actualizar producto de inventario ---------- */
const ModalEditarProductoInv = ({ item, idinventario, estadosInvProdCat = [], onCerrar, onGuardado }) => {
    const opcionesEstado = estadosInvProdCat.length > 0 ? estadosInvProdCat : OPCIONES_ESTADO_INV_PROD_DEFAULT;
    const [cantidad, setCantidad] = useState(String(item.cantidad ?? 0));
    const [descripcion, setDescripcion] = useState(item.observacion || "");
    const [idestadoinvpro, setIdestadoinvpro] = useState(() => {
        const t = quitarTildes(item.estadoTexto || "");
        const exact = opcionesEstado.find((o) => quitarTildes(o.nombre) === t);
        if (exact) return String(exact.id);
        const partial = opcionesEstado.find(
            (o) =>
                (t.includes("revis") && quitarTildes(o.nombre).includes("revis")) ||
                (t.includes("observ") && quitarTildes(o.nombre).includes("observ")) ||
                (t.includes("inact") && quitarTildes(o.nombre).includes("inact")) ||
                (t.includes("pend") && quitarTildes(o.nombre).includes("pend"))
        );
        return String((partial || opcionesEstado[0])?.id || ESTADO_INV_PRODUCTO_IDS.pendienteRevision);
    });
    const [guardando, setGuardando] = useState(false);
    const [error, setError] = useState("");

    useEffect(() => {
        const esc = (e) => e.key === "Escape" && onCerrar();
        window.addEventListener("keydown", esc);
        return () => window.removeEventListener("keydown", esc);
    }, [onCerrar]);

    const enviar = async (e) => {
        e.preventDefault();
        setError("");
        setGuardando(true);
        try {
            const selected = opcionesEstado.find((o) => String(o.id) === String(idestadoinvpro));
            await actualizarInventarioProducto({
                idproducto: item.idproducto,
                idinventario,
                cantidad: Number(cantidad),
                descripcion: descripcion.trim() || "Actualizado en conteo",
                idestadoinvpro: Number(idestadoinvpro),
                estado_nombre: selected?.nombre || "",
            });
            await onGuardado();
            onCerrar();
        } catch (err) {
            setError(err.message || "No se pudo actualizar el producto en inventario.");
        } finally {
            setGuardando(false);
        }
    };

    return (
        <div
            style={{
                position: "fixed",
                inset: 0,
                background: "rgba(0,0,0,0.45)",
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
                    maxWidth: "480px",
                    width: "100%",
                    padding: "1.5rem",
                    boxShadow: "0 20px 50px rgba(0,0,0,0.2)",
                }}
            >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
                    <div>
                        <h3 style={{ margin: 0 }}>Actualizar insumo en inventario</h3>
                        <small style={{ color: "#666" }}>
                            {item.nombre} ({item.unidad})
                        </small>
                    </div>
                    <button type="button" className="inv-btn-icono" onClick={onCerrar} aria-label="Cerrar">
                        <Icono nombre="close" />
                    </button>
                </div>

                <form onSubmit={enviar} style={{ display: "grid", gap: "0.85rem" }}>
                    {error && (
                        <p role="alert" style={{ color: "#b3261e", margin: 0 }}>
                            {error}
                        </p>
                    )}

                    <label className="inv-campo">
                        <span className="inv-campo__rotulo">Cantidad física ({item.unidad}) *</span>
                        <input
                            type="number"
                            step="0.01"
                            min="0"
                            value={cantidad}
                            onChange={(e) => setCantidad(e.target.value)}
                            required
                        />
                    </label>

                    <label className="inv-campo">
                        <span className="inv-campo__rotulo">Estado del insumo *</span>
                        <select value={idestadoinvpro} onChange={(e) => setIdestadoinvpro(e.target.value)}>
                            {opcionesEstado.map((op) => (
                                <option key={op.id} value={op.id}>
                                    {op.nombre}
                                </option>
                            ))}
                        </select>
                    </label>

                    <label className="inv-campo">
                        <span className="inv-campo__rotulo">Observación *</span>
                        <textarea
                            rows={3}
                            value={descripcion}
                            onChange={(e) => setDescripcion(e.target.value)}
                            placeholder="Observaciones del conteo..."
                            required
                            style={{ padding: "0.65rem", borderRadius: "8px", border: "1px solid #d1d5db" }}
                        />
                    </label>

                    <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem", marginTop: "0.5rem" }}>
                        <button type="button" className="inv-btn inv-btn--suave" onClick={onCerrar} disabled={guardando}>
                            Cancelar
                        </button>
                        <button type="submit" className="inv-btn inv-btn--primario" disabled={guardando}>
                            {guardando ? "Guardando..." : "Guardar cambios"}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

/* ---------- Modal: registrar inventario diario ---------- */
const ModalRegistrarInventario = ({
    productos,
    miSede,
    tiposInvCat = [],
    estadosInvCat = [],
    estadosInvProdCat = [],
    onCerrar,
    onGuardado,
}) => {
    const opcionesTipo = tiposInvCat.length > 0 ? tiposInvCat : OPCIONES_TIPO_INV_DEFAULT;
    const opcionesEstadoInv = estadosInvCat.length > 0 ? estadosInvCat : OPCIONES_ESTADO_INV_DEFAULT;
    const opcionesEstadoProd = estadosInvProdCat.length > 0 ? estadosInvProdCat : OPCIONES_ESTADO_INV_PROD_DEFAULT;

    const [idtipoinventario, setIdtipoinventario] = useState(() =>
        String((opcionesTipo.find((t) => quitarTildes(t.nombre).includes("gener")) || opcionesTipo[0])?.id || TIPO_INVENTARIO_IDS.general)
    );
    const [idestadoinventario, setIdestadoinventario] = useState(() =>
        String((opcionesEstadoInv.find((e) => quitarTildes(e.nombre).includes("proc")) || opcionesEstadoInv[0])?.id || ESTADO_INVENTARIO_IDS.enProceso)
    );
    const [fechaInventario, setFechaInventario] = useState(hoyISO);
    const estadoProdDefault = String(
        (opcionesEstadoProd.find((e) => quitarTildes(e.nombre).includes("revis") && !quitarTildes(e.nombre).includes("pend")) || opcionesEstadoProd[0])?.id ||
        ESTADO_INV_PRODUCTO_IDS.revisado
    );
    const [detalles, setDetalles] = useState(() =>
        productos
            .filter((p) => String(p.estado_producto || "").toLowerCase() === "activo")
            .map((p) => ({
                idproducto: p.idproducto,
                nombre: p.nombre_producto,
                unidad: p.unidadmedida_producto,
                cantidad: "",
                descripcion: "",
                idestadoinvpro: estadoProdDefault,
            }))
    );
    const [guardando, setGuardando] = useState(false);
    const [error, setError] = useState("");

    useEffect(() => {
        const esc = (e) => e.key === "Escape" && onCerrar();
        window.addEventListener("keydown", esc);
        return () => window.removeEventListener("keydown", esc);
    }, [onCerrar]);

    const actualizarLinea = (idproducto, campo, valor) => {
        setDetalles((prev) =>
            prev.map((d) => (d.idproducto === idproducto ? { ...d, [campo]: valor } : d))
        );
    };

    const enviar = async (e) => {
        e.preventDefault();
        setError("");
        if (!miSede?.idsedetrab) {
            setError("No tienes una asignación de sede vigente para registrar inventario.");
            return;
        }
        const validos = detalles.filter((d) => d.cantidad !== "" && Number(d.cantidad) >= 0);
        if (validos.length === 0) {
            setError("Ingresa la cantidad física de al menos un insumo.");
            return;
        }

        setGuardando(true);
        try {
            const tipoSel = opcionesTipo.find((t) => String(t.id) === String(idtipoinventario));
            const estInvSel = opcionesEstadoInv.find((x) => String(x.id) === String(idestadoinventario));
            await registrarInventarioDiario({
                idtipoinventario: Number(idtipoinventario),
                tipo_nombre: tipoSel?.nombre || "",
                fecha_inventario: fechaInventario,
                idestadoinventario: Number(idestadoinventario),
                estado_nombre: estInvSel?.nombre || "",
                idsedetrab: Number(miSede.idsedetrab),
                detalles: validos.map((d) => {
                    const estProdSel = opcionesEstadoProd.find((x) => String(x.id) === String(d.idestadoinvpro));
                    return {
                        idproducto: d.idproducto,
                        cantidad: Number(d.cantidad),
                        descripcion: d.descripcion.trim() || "Conteo físico",
                        idestadoinvpro: Number(d.idestadoinvpro),
                        estado_nombre: estProdSel?.nombre || "",
                    };
                }),
            });
            await onGuardado();
            onCerrar();
        } catch (err) {
            setError(err.message || "No se pudo registrar el inventario diario.");
        } finally {
            setGuardando(false);
        }
    };

    return (
        <div
            style={{
                position: "fixed",
                inset: 0,
                background: "rgba(0,0,0,0.45)",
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
                    maxWidth: "760px",
                    width: "100%",
                    maxHeight: "90vh",
                    overflow: "auto",
                    padding: "1.5rem",
                    boxShadow: "0 20px 50px rgba(0,0,0,0.2)",
                }}
            >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
                    <div>
                        <h3 style={{ margin: 0 }}>Registrar inventario diario</h3>
                        <small style={{ color: "#666" }}>Sede: {miSede?.nombre_sede || "Sin asignación"}</small>
                    </div>
                    <button type="button" className="inv-btn-icono" onClick={onCerrar} aria-label="Cerrar">
                        <Icono nombre="close" />
                    </button>
                </div>

                <form onSubmit={enviar} style={{ display: "grid", gap: "1rem" }}>
                    {error && (
                        <p role="alert" style={{ color: "#b3261e", margin: 0 }}>
                            {error}
                        </p>
                    )}

                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: "0.75rem" }}>
                        <label className="inv-campo">
                            <span className="inv-campo__rotulo">Tipo de inventario</span>
                            <select value={idtipoinventario} onChange={(e) => setIdtipoinventario(e.target.value)}>
                                {opcionesTipo.map((op) => (
                                    <option key={op.id} value={op.id}>
                                        {op.nombre}
                                    </option>
                                ))}
                            </select>
                        </label>
                        <label className="inv-campo">
                            <span className="inv-campo__rotulo">Estado</span>
                            <select value={idestadoinventario} onChange={(e) => setIdestadoinventario(e.target.value)}>
                                {opcionesEstadoInv.map((op) => (
                                    <option key={op.id} value={op.id}>
                                        {op.nombre}
                                    </option>
                                ))}
                            </select>
                        </label>
                        <label className="inv-campo">
                            <span className="inv-campo__rotulo">Fecha</span>
                            <input
                                type="date"
                                value={fechaInventario}
                                onChange={(e) => setFechaInventario(e.target.value)}
                                required
                            />
                        </label>
                    </div>

                    <div className="inv-tabla-envoltura">
                        <table className="inv-tabla">
                            <thead>
                                <tr>
                                    <th>Insumo</th>
                                    <th>Cantidad</th>
                                    <th>Estado</th>
                                    <th>Observación</th>
                                </tr>
                            </thead>
                            <tbody>
                                {detalles.length === 0 ? (
                                    <tr>
                                        <td colSpan={4}>No hay insumos activos en el catálogo.</td>
                                    </tr>
                                ) : (
                                    detalles.map((d) => (
                                        <tr key={d.idproducto}>
                                            <td>
                                                <strong>{d.nombre}</strong>
                                                <div style={{ fontSize: "0.8rem", color: "#666" }}>{d.unidad}</div>
                                            </td>
                                            <td>
                                                <input
                                                    type="number"
                                                    step="0.01"
                                                    min="0"
                                                    placeholder="0"
                                                    value={d.cantidad}
                                                    onChange={(e) => actualizarLinea(d.idproducto, "cantidad", e.target.value)}
                                                    style={{ width: "90px", padding: "0.4rem", borderRadius: "6px", border: "1px solid #d1d5db" }}
                                                />
                                            </td>
                                            <td>
                                                <select
                                                    value={d.idestadoinvpro}
                                                    onChange={(e) => actualizarLinea(d.idproducto, "idestadoinvpro", e.target.value)}
                                                    style={{ padding: "0.4rem", borderRadius: "6px", border: "1px solid #d1d5db" }}
                                                >
                                                    {opcionesEstadoProd.map((op) => (
                                                        <option key={op.id} value={op.id}>
                                                            {op.nombre}
                                                        </option>
                                                    ))}
                                                </select>
                                            </td>
                                            <td>
                                                <input
                                                    type="text"
                                                    placeholder="Opcional..."
                                                    value={d.descripcion}
                                                    onChange={(e) => actualizarLinea(d.idproducto, "descripcion", e.target.value)}
                                                    style={{ width: "100%", padding: "0.4rem", borderRadius: "6px", border: "1px solid #d1d5db" }}
                                                />
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>

                    <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem" }}>
                        <button type="button" className="inv-btn inv-btn--suave" onClick={onCerrar} disabled={guardando}>
                            Cancelar
                        </button>
                        <button type="submit" className="inv-btn inv-btn--primario" disabled={guardando}>
                            {guardando ? "Registrando..." : "Registrar inventario"}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

/* ---------- Tarjeta de inventario por sede ---------- */
const TarjetaInventario = ({ inv, abierta, onAlternar, onEditarItem }) => {
    const estKey = String(inv.estadoNombre || "").toLowerCase();
    const est = ESTADOS_INV[estKey] || { etiqueta: inv.estadoNombre || "Registrado", clase: "pendiente" };

    return (
        <article className="inv-card">
            <div
                className="inv-card__resumen"
                onClick={onAlternar}
                role="button"
                tabIndex={0}
                aria-expanded={abierta}
                onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onAlternar())}
            >
                <div className="inv-card__identidad">
                    <div className={`inv-avatar inv-avatar--${est.clase === "ok" ? "primario" : "terciario"}`}>
                        <Icono nombre="warehouse" />
                    </div>
                    <div className="inv-card__textos">
                        <div className="inv-fila inv-fila--envolver">
                            <strong className="inv-card__titulo">{inv.sedeNombre}</strong>
                            <span className={`inv-estado inv-estado--${est.clase}`}>
                                <span />
                                {est.etiqueta}
                            </span>
                            <span className="inv-etiqueta">{inv.tipoNombre}</span>
                        </div>
                        <div className="inv-meta">
                            <span>
                                <Icono nombre="schedule" />
                                {inv.fecha}
                            </span>
                            <span>
                                <Icono nombre="inventory_2" />
                                {inv.items.length} insumo(s) registrado(s)
                            </span>
                        </div>
                    </div>
                </div>

                <div className="inv-card__acciones">
                    <span className="inv-acta">Inv #{inv.id}</span>
                    <span className="inv-btn-detalle">
                        {abierta ? "Ocultar detalle" : "Ver detalle completo"}
                        <Icono nombre="expand_more" className={abierta ? "inv-girado" : ""} />
                    </span>
                </div>
            </div>

            {abierta && (
                <div className="inv-detalle">
                    <div className="inv-tabla-envoltura">
                        <table className="inv-tabla">
                            <thead>
                                <tr>
                                    <th>Producto / insumo</th>
                                    <th className="inv-centro">Unidad</th>
                                    <th className="inv-derecha">Cantidad física</th>
                                    <th>Observación</th>
                                    <th className="inv-centro">Estado</th>
                                    <th className="inv-centro">Acción</th>
                                </tr>
                            </thead>
                            <tbody>
                                {inv.items.length === 0 ? (
                                    <tr>
                                        <td colSpan={6}>Este inventario no tiene productos asociados.</td>
                                    </tr>
                                ) : (
                                    inv.items.map((it) => {
                                        const e = ESTADO_INSUMO_ESTILO(it.estadoTexto);
                                        return (
                                            <tr key={`${inv.id}-${it.idproducto}`}>
                                                <td>
                                                    <div className="inv-fila inv-fila--gap">
                                                        <div className="inv-insumo-icono">
                                                            <Icono nombre="inventory" />
                                                        </div>
                                                        <div>
                                                            <strong>{it.nombre}</strong>
                                                            <span>ID #{it.idproducto}</span>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="inv-centro inv-unidad">{it.unidad}</td>
                                                <td className="inv-derecha">
                                                    <span className="inv-cantidad">{it.cantidad}</span>
                                                </td>
                                                <td className="inv-observacion">{it.observacion || "—"}</td>
                                                <td className="inv-centro">
                                                    <span className={`inv-chip inv-chip--${e.clase}`}>
                                                        <Icono nombre={e.icono} />
                                                        {e.etiqueta}
                                                    </span>
                                                </td>
                                                <td className="inv-centro">
                                                    <button
                                                        type="button"
                                                        className="inv-btn inv-btn--suave"
                                                        onClick={() => onEditarItem({ item: it, idinventario: inv.id })}
                                                    >
                                                        <Icono nombre="edit" />
                                                        Actualizar
                                                    </button>
                                                </td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}
        </article>
    );
};

/* ---------- Página ---------- */
const Inventarios = () => {
    const usuario = obtenerUsuario();
    const esAdmin = usuario?.rol === "admin";

    const [rows, setRows] = useState([]);
    const [productos, setProductos] = useState([]);
    const [miSede, setMiSede] = useState(null);
    const [catalogosInv, setCatalogosInv] = useState({
        tiposInventario: [],
        estadosInventario: [],
        estadosInvProducto: [],
    });
    const [auditoria, setAuditoria] = useState([]);
    const [cargando, setCargando] = useState(true);
    const [error, setError] = useState("");

    const [busqueda, setBusqueda] = useState("");
    const [sede, setSede] = useState("todas");
    const [tipo, setTipo] = useState("todos");
    const [estado, setEstado] = useState("todos");
    const [fecha, setFecha] = useState("");
    const [abiertas, setAbiertas] = useState([]);

    const [modalNuevo, setModalNuevo] = useState(false);
    const [editandoItem, setEditandoItem] = useState(null);

    const cargar = useCallback(async () => {
        setCargando(true);
        setError("");
        try {
            const [invRes, prodRes, sedeRes, audRes, catRes] = await Promise.all([
                obtenerUltimoInventario(),
                obtenerProductos().catch(() => []),
                obtenerMiSedeCocinero().catch(() => []),
                esAdmin ? obtenerAuditoriaInventario().catch(() => []) : Promise.resolve([]),
                obtenerCatalogosCocinero().catch(() => null),
            ]);
            setRows(Array.isArray(invRes) ? invRes : []);
            setProductos(Array.isArray(prodRes) ? prodRes : []);
            const asignaciones = Array.isArray(sedeRes) ? sedeRes : [];
            setMiSede(asignaciones[0] || null);
            setAuditoria(Array.isArray(audRes) ? audRes : []);
            if (catRes) {
                setCatalogosInv({
                    tiposInventario: Array.isArray(catRes.tiposInventario) ? catRes.tiposInventario : [],
                    estadosInventario: Array.isArray(catRes.estadosInventario) ? catRes.estadosInventario : [],
                    estadosInvProducto: Array.isArray(catRes.estadosInvProducto) ? catRes.estadosInvProducto : [],
                });
            }
        } catch (err) {
            setError(err.message || "No se pudo cargar la información de inventarios.");
        } finally {
            setCargando(false);
        }
    }, [esAdmin]);

    useEffect(() => {
        const timer = setTimeout(() => {
            cargar();
        }, 0);
        return () => clearTimeout(timer);
    }, [cargar]);

    const inventarios = useMemo(() => {
        const map = new Map();
        rows.forEach((r) => {
            const key = String(r.idinventario);
            if (!map.has(key)) {
                map.set(key, {
                    id: r.idinventario,
                    idsede: r.idsede,
                    sedeNombre: r.nombre_sede || `Sede #${r.idsede}`,
                    tipoNombre: r.tipo_inventario || "General",
                    estadoNombre: r.estado_inventario || "Pendiente",
                    fecha: r.fecha_inventario ? String(r.fecha_inventario).slice(0, 10) : "",
                    items: [],
                });
            }
            if (r.idproducto != null) {
                map.get(key).items.push({
                    idproducto: r.idproducto,
                    nombre: r.nombre_producto || `Producto #${r.idproducto}`,
                    unidad: r.unidadmedida_producto || "",
                    cantidad: r.cantidad_inventariopro ?? r.cantidad_Inventariopro ?? 0,
                    observacion: r.descripcion_inventariopro || "",
                    estadoTexto: r.estado_inventariopro || "Pendiente revisión",
                });
            }
        });
        return Array.from(map.values());
    }, [rows]);

    const sedesDisponibles = useMemo(
        () => [...new Set(inventarios.map((i) => i.sedeNombre).filter(Boolean))].sort(),
        [inventarios]
    );
    const tiposDisponibles = useMemo(
        () => [...new Set(inventarios.map((i) => i.tipoNombre).filter(Boolean))].sort(),
        [inventarios]
    );
    const estadosDisponibles = useMemo(
        () => [...new Set(inventarios.map((i) => i.estadoNombre).filter(Boolean))].sort(),
        [inventarios]
    );

    const q = quitarTildes(busqueda.trim());
    const visibles = inventarios.filter((inv) => {
        const texto = quitarTildes(
            [inv.sedeNombre, String(inv.id), inv.tipoNombre, ...inv.items.map((i) => i.nombre)].join(" ")
        );
        return (
            (!q || texto.includes(q)) &&
            (sede === "todas" || inv.sedeNombre === sede) &&
            (tipo === "todos" || inv.tipoNombre === tipo) &&
            (estado === "todos" || inv.estadoNombre === estado) &&
            (!fecha || inv.fecha === fecha)
        );
    });

    const totalInsumos = inventarios.reduce((s, inv) => s + inv.items.length, 0);
    const pendientesRevision = inventarios.reduce(
        (s, inv) =>
            s +
            inv.items.filter((it) => {
                const t = String(it.estadoTexto || "").toLowerCase();
                return t.includes("pend") || t.includes("observ");
            }).length,
        0
    );

    const alternar = (id) =>
        setAbiertas((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

    const restablecer = () => {
        setBusqueda("");
        setSede("todas");
        setTipo("todos");
        setEstado("todos");
        setFecha("");
    };

    return (
        <section className="inv-pagina">
            {/* Encabezado */}
            <div className="inv-encabezado" style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "1rem", flexWrap: "wrap" }}>
                <div>
                    <h1>Inventarios por sede</h1>
                    <p>
                        Consulta del último inventario registrado por sede, actualización de cantidades e
                        inspección de insumos.
                    </p>
                </div>
                <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                    <button type="button" className="inv-btn inv-btn--suave" onClick={cargar} disabled={cargando}>
                        <Icono nombre="refresh" />
                        Actualizar
                    </button>
                    {miSede?.idsedetrab && (
                        <button type="button" className="inv-btn inv-btn--primario" onClick={() => setModalNuevo(true)}>
                            <Icono nombre="add_circle" />
                            Registrar inventario
                        </button>
                    )}
                </div>
            </div>

            {error && (
                <div className="inv-vacio" role="alert" style={{ marginBottom: "1rem" }}>
                    <p>{error}</p>
                    <button type="button" className="inv-btn inv-btn--primario" onClick={cargar}>
                        Reintentar
                    </button>
                </div>
            )}

            {/* Indicadores */}
            <div className="inv-stats">
                <div className="inv-stat">
                    <div className="inv-stat__burbuja inv-stat__burbuja--primario" aria-hidden="true" />
                    <div className="inv-stat__arriba">
                        <span>Sedes con inventario</span>
                        <div className="inv-stat__icono">
                            <Icono nombre="storefront" />
                        </div>
                    </div>
                    <div className="inv-stat__valor">
                        <strong>{inventarios.length}</strong>
                    </div>
                    <p>Último cierre registrado por sede</p>
                </div>

                <div className="inv-stat">
                    <div className="inv-stat__burbuja inv-stat__burbuja--secundario" aria-hidden="true" />
                    <div className="inv-stat__arriba">
                        <span>Insumos registrados</span>
                        <div className="inv-stat__icono inv-stat__icono--ok">
                            <Icono nombre="check_circle" />
                        </div>
                    </div>
                    <div className="inv-stat__valor">
                        <strong className="inv-texto-secundario">{totalInsumos}</strong>
                    </div>
                    <p>Productos contabilizados en los últimos inventarios</p>
                </div>

                <div className="inv-stat">
                    <div className="inv-stat__burbuja inv-stat__burbuja--terciario" aria-hidden="true" />
                    <div className="inv-stat__arriba">
                        <span>Por revisar / observados</span>
                        <div className="inv-stat__icono inv-stat__icono--terciario">
                            <Icono nombre="pending_actions" />
                        </div>
                    </div>
                    <div className="inv-stat__valor">
                        <strong className="inv-texto-terciario">{pendientesRevision}</strong>
                    </div>
                    <p>Insumos con revisión pendiente u observación</p>
                </div>
            </div>

            {/* Filtros */}
            <div className="inv-filtros">
                <div className="inv-filtros__fila">
                    <div className="inv-buscador">
                        <Icono nombre="search" />
                        <input
                            type="text"
                            value={busqueda}
                            onChange={(e) => setBusqueda(e.target.value)}
                            placeholder="Buscar por insumo, sede o número de inventario..."
                            aria-label="Buscar inventarios"
                        />
                        {busqueda && (
                            <button
                                type="button"
                                className="inv-buscador__limpiar"
                                onClick={() => setBusqueda("")}
                                aria-label="Limpiar búsqueda"
                            >
                                <Icono nombre="close" />
                            </button>
                        )}
                    </div>
                    <div className="inv-fila inv-fila--gap-sm">
                        <span className="inv-rotulo">Mostrando:</span>
                        <span className="inv-chip inv-chip--contador">
                            {visibles.length} {visibles.length === 1 ? "inventario" : "inventarios"}
                        </span>
                    </div>
                </div>

                <div className="inv-filtros__selects">
                    <label className="inv-campo">
                        <span className="inv-campo__rotulo">
                            <Icono nombre="location_on" />
                            Sede
                        </span>
                        <select value={sede} onChange={(e) => setSede(e.target.value)}>
                            <option value="todas">Todas las sedes</option>
                            {sedesDisponibles.map((s) => (
                                <option key={s} value={s}>
                                    {s}
                                </option>
                            ))}
                        </select>
                    </label>
                    <label className="inv-campo">
                        <span className="inv-campo__rotulo">
                            <Icono nombre="category" />
                            Tipo de inventario
                        </span>
                        <select value={tipo} onChange={(e) => setTipo(e.target.value)}>
                            <option value="todos">Todos los tipos</option>
                            {tiposDisponibles.map((t) => (
                                <option key={t} value={t}>
                                    {t}
                                </option>
                            ))}
                        </select>
                    </label>
                    <label className="inv-campo">
                        <span className="inv-campo__rotulo">
                            <Icono nombre="verified" />
                            Estado general
                        </span>
                        <select value={estado} onChange={(e) => setEstado(e.target.value)}>
                            <option value="todos">Todos los estados</option>
                            {estadosDisponibles.map((est) => (
                                <option key={est} value={est}>
                                    {est}
                                </option>
                            ))}
                        </select>
                    </label>
                    <div className="inv-campo">
                        <span className="inv-campo__rotulo">
                            <Icono nombre="calendar_today" />
                            Fecha de conteo
                        </span>
                        <div className="inv-fila inv-fila--gap-sm">
                            <input
                                type="date"
                                value={fecha}
                                onChange={(e) => setFecha(e.target.value)}
                                aria-label="Fecha de conteo"
                            />
                            <button
                                type="button"
                                className="inv-btn-icono"
                                onClick={restablecer}
                                title="Limpiar filtros"
                                aria-label="Limpiar filtros"
                            >
                                <Icono nombre="restart_alt" />
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            {/* Listado */}
            <div className="inv-listado">
                <div className="inv-listado__cabecera">
                    <h2>
                        <span className="inv-punto" />
                        Último inventario por sede
                    </h2>
                    <div className="inv-fila inv-fila--gap-sm">
                        <button type="button" className="inv-enlace" onClick={() => setAbiertas([])}>
                            <Icono nombre="unfold_less" />
                            Contraer todos
                        </button>
                        <span className="inv-separador">|</span>
                        <button
                            type="button"
                            className="inv-enlace"
                            onClick={() => setAbiertas(inventarios.map((a) => a.id))}
                        >
                            <Icono nombre="unfold_more" />
                            Expandir todos
                        </button>
                    </div>
                </div>

                {cargando ? (
                    <div className="inv-vacio">
                        <h3>Cargando inventarios...</h3>
                    </div>
                ) : visibles.length === 0 ? (
                    <div className="inv-vacio">
                        <div className="inv-vacio__icono">
                            <Icono nombre="inventory_2" />
                        </div>
                        <h3>No se encontraron inventarios</h3>
                        <p>No hay registros que coincidan con los filtros seleccionados.</p>
                        <button type="button" className="inv-btn inv-btn--primario" onClick={restablecer}>
                            Restablecer filtros
                        </button>
                    </div>
                ) : (
                    <div className="inv-stream">
                        {visibles.map((inv) => (
                            <TarjetaInventario
                                key={inv.id}
                                inv={inv}
                                abierta={abiertas.includes(inv.id)}
                                onAlternar={() => alternar(inv.id)}
                                onEditarItem={setEditandoItem}
                            />
                        ))}
                    </div>
                )}
            </div>

            {esAdmin && auditoria.length > 0 && (
                <div className="inv-listado" style={{ marginTop: "2rem" }}>
                    <div className="inv-listado__cabecera">
                        <h2>
                            <span className="inv-punto" />
                            Auditoría reciente de movimientos de inventario
                        </h2>
                    </div>
                    <div className="inv-tabla-envoltura">
                        <table className="inv-tabla">
                            <thead>
                                <tr>
                                    <th>Evento</th>
                                    <th>Fecha</th>
                                    <th>Inventario</th>
                                    <th>Producto</th>
                                    <th>Responsable</th>
                                </tr>
                            </thead>
                            <tbody>
                                {auditoria.slice(0, 20).map((a) => (
                                    <tr key={a.id_auditoria}>
                                        <td>{a.operacion}</td>
                                        <td>{a.fecha_evento ? new Date(a.fecha_evento).toLocaleString("es-CO") : "—"}</td>
                                        <td>#{a.idinventario}</td>
                                        <td>#{a.idproducto}</td>
                                        <td>{a.usuario_bd || "Sistema"}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {editandoItem && (
                <ModalEditarProductoInv
                    item={editandoItem.item}
                    idinventario={editandoItem.idinventario}
                    estadosInvProdCat={catalogosInv.estadosInvProducto}
                    onCerrar={() => setEditandoItem(null)}
                    onGuardado={cargar}
                />
            )}

            {modalNuevo && (
                <ModalRegistrarInventario
                    productos={productos}
                    miSede={miSede}
                    tiposInvCat={catalogosInv.tiposInventario}
                    estadosInvCat={catalogosInv.estadosInventario}
                    estadosInvProdCat={catalogosInv.estadosInvProducto}
                    onCerrar={() => setModalNuevo(false)}
                    onGuardado={cargar}
                />
            )}
        </section>
    );
};

export default Inventarios;
