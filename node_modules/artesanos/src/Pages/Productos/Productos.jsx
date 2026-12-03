import { useCallback, useEffect, useMemo, useState } from "react";
import "material-symbols/outlined.css";
import { obtenerProductos } from "../../services/cocineroService";
import { formatearPesos } from "../../Utils/formato";
import "./Productos.css";

const estiloTipo = (valor = "") => {
    const v = String(valor).toLowerCase();
    if (v.includes("láct") || v.includes("lact") || v.includes("ques")) {
        return { icono: "bakery_dining", clase: "lacteos" };
    }
    if (v.includes("harina") || v.includes("masa")) {
        return { icono: "grain", clase: "harinas" };
    }
    if (v.includes("empaq") || v.includes("desech")) {
        return { icono: "package_2", clase: "empaques" };
    }
    if (v.includes("condim") || v.includes("salsa")) {
        return { icono: "soup_kitchen", clase: "condimentos" };
    }
    return { icono: "eco", clase: "materia" };
};

const Icono = ({ nombre, className = "" }) => (
    <span className={`material-symbols-outlined ${className}`} aria-hidden="true">
        {nombre}
    </span>
);

/* ---------- Página ---------- */
const Productos = () => {
    const [productos, setProductos] = useState([]);
    const [cargando, setCargando] = useState(true);
    const [error, setError] = useState("");
    const [busqueda, setBusqueda] = useState("");
    const [tipo, setTipo] = useState("all");
    const [estado, setEstado] = useState("all");

    const cargar = useCallback(async () => {
        setCargando(true);
        setError("");
        try {
            const data = await obtenerProductos();
            setProductos(Array.isArray(data) ? data : []);
        } catch (err) {
            setError(err.message || "No se pudo cargar el catálogo de insumos.");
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

    const tiposDisponibles = useMemo(
        () => [...new Set(productos.map((p) => p.tipo_producto).filter(Boolean))].sort(),
        [productos]
    );

    const q = busqueda.trim().toLowerCase();
    const visibles = useMemo(
        () =>
            productos.filter((p) => {
                const nombre = String(p.nombre_producto || "").toLowerCase();
                const desc = String(p.descripcion_producto || "").toLowerCase();
                const tp = String(p.tipo_producto || "").toLowerCase();
                const idStr = String(p.idproducto || "");
                const coincideTexto =
                    !q || nombre.includes(q) || desc.includes(q) || tp.includes(q) || idStr.includes(q);
                const coincideTipo = tipo === "all" || p.tipo_producto === tipo;
                const coincideEstado =
                    estado === "all" ||
                    String(p.estado_producto || "").toLowerCase() === estado.toLowerCase();
                return coincideTexto && coincideTipo && coincideEstado;
            }),
        [productos, q, tipo, estado]
    );

    const activos = productos.filter(
        (p) => String(p.estado_producto || "").toLowerCase() === "activo"
    ).length;
    const inactivos = productos.length - activos;
    const hayFiltros = Boolean(q || tipo !== "all" || estado !== "all");

    const restablecer = () => {
        setBusqueda("");
        setTipo("all");
        setEstado("all");
    };

    return (
        <section className="pro-pagina">
            {/* Encabezado */}
            <div className="pro-encabezado">
                <div className="pro-encabezado__texto">
                    <h1>Catálogo de productos e insumos</h1>
                    <p>
                        Consulta de materias primas, insumos culinarios, empaques y suministros registrados en el
                        catálogo de compras.
                    </p>
                </div>
                <button type="button" className="pro-btn pro-btn--primario" onClick={cargar} disabled={cargando}>
                    <Icono nombre="refresh" />
                    Actualizar catálogo
                </button>
            </div>

            {error && (
                <div className="pro-vacio" role="alert" style={{ marginBottom: "1rem" }}>
                    <p>{error}</p>
                    <button type="button" className="pro-btn pro-btn--primario" onClick={cargar}>
                        Reintentar
                    </button>
                </div>
            )}

            {/* Métricas */}
            <div className="pro-metricas">
                <div className="pro-metrica">
                    <div className="pro-metrica__icono">
                        <Icono nombre="inventory_2" />
                    </div>
                    <div>
                        <strong>{productos.length}</strong>
                        <span>Insumos registrados</span>
                    </div>
                </div>
                <div className="pro-metrica">
                    <div className="pro-metrica__icono pro-metrica__icono--neutro">
                        <Icono nombre="pause_circle" />
                    </div>
                    <div>
                        <strong>{inactivos}</strong>
                        <span>Inactivos</span>
                    </div>
                </div>
            </div>

            {/* Búsqueda y filtros */}
            <div className="pro-panel">
                <div className="pro-panel__fila">
                    <div className="pro-buscador">
                        <Icono nombre="search" />
                        <input
                            type="text"
                            value={busqueda}
                            onChange={(e) => setBusqueda(e.target.value)}
                            placeholder="Buscar por nombre, tipo o código..."
                            aria-label="Buscar productos"
                        />
                        {busqueda && (
                            <button
                                type="button"
                                className="pro-buscador__limpiar"
                                onClick={() => setBusqueda("")}
                                aria-label="Limpiar búsqueda"
                            >
                                <Icono nombre="close" />
                            </button>
                        )}
                    </div>
                    <div className="pro-fila pro-fila--gap">
                        <span className="pro-contador">
                            <Icono nombre="filter_list" />
                            Mostrando {visibles.length} de {productos.length} productos
                        </span>
                        <button type="button" className="pro-enlace" onClick={restablecer}>
                            Limpiar filtros
                        </button>
                    </div>
                </div>

                <div className="pro-grupo">
                    <span className="pro-grupo__rotulo">Tipo:</span>
                    <button
                        type="button"
                        className={`pro-chip ${tipo === "all" ? "pro-chip--tipo" : ""}`}
                        onClick={() => setTipo("all")}
                    >
                        Todos
                    </button>
                    {tiposDisponibles.map((t) => (
                        <button
                            key={t}
                            type="button"
                            className={`pro-chip ${tipo === t ? "pro-chip--tipo" : ""}`}
                            onClick={() => setTipo(t)}
                        >
                            {t}
                        </button>
                    ))}
                </div>

                <div className="pro-grupo">
                    <span className="pro-grupo__rotulo">Estado:</span>
                    {[
                        { valor: "all", etiqueta: "Todos" },
                        { valor: "Activo", etiqueta: `Activos (${activos})` },
                        { valor: "Inactivo", etiqueta: `Inactivos (${inactivos})` },
                    ].map((e) => (
                        <button
                            key={e.valor}
                            type="button"
                            className={`pro-chip pro-chip--chico ${estado === e.valor ? "pro-chip--estado" : ""}`}
                            onClick={() => setEstado(e.valor)}
                        >
                            {e.etiqueta}
                        </button>
                    ))}
                </div>
            </div>

            {/* Tarjetas */}
            {cargando ? (
                <div className="pro-vacio">
                    <h3>Cargando productos...</h3>
                </div>
            ) : visibles.length === 0 ? (
                <div className="pro-vacio">
                    <div className="pro-vacio__icono">
                        <Icono nombre="search_off" />
                    </div>
                    <h3>No se encontraron insumos</h3>
                    <p>No hay productos registrados que coincidan con los filtros aplicados.</p>
                    {hayFiltros && (
                        <button type="button" className="pro-btn pro-btn--primario" onClick={restablecer}>
                            Restablecer filtros
                        </button>
                    )}
                </div>
            ) : (
                <div className="pro-rejilla">
                    {visibles.map((p) => {
                        const t = estiloTipo(p.tipo_producto);
                        const activo = String(p.estado_producto || "").toLowerCase() === "activo";
                        return (
                            <article key={p.idproducto} className={`pro-card ${activo ? "" : "pro-card--inactivo"}`}>
                                <div className="pro-card__cuerpo">
                                    <div className="pro-card__badges">
                                        <span className={`pro-tag pro-tag--${t.clase}`}>
                                            <Icono nombre={t.icono} />
                                            {p.tipo_producto}
                                        </span>
                                        <span className={`pro-estado ${activo ? "pro-estado--ok" : "pro-estado--no"}`}>
                                            <span />
                                            {p.estado_producto}
                                        </span>
                                    </div>

                                    <div>
                                        <span className="pro-sku">ID #{p.idproducto}</span>
                                        <h2>{p.nombre_producto}</h2>
                                    </div>

                                    <p className="pro-card__desc">{p.descripcion_producto || "Sin descripción"}</p>

                                    <div className="pro-specs">
                                        <div>
                                            <span>Unidad de medida</span>
                                            <strong>
                                                <Icono nombre="scale" />
                                                {p.unidadmedida_producto}
                                            </strong>
                                        </div>
                                        <div>
                                            <span>Precio de compra</span>
                                            <strong className="pro-texto-primario">
                                                {formatearPesos(p.preciocompra_producto)}{" "}
                                                <small>COP/{p.unidadmedida_producto}</small>
                                            </strong>
                                        </div>
                                    </div>
                                </div>
                            </article>
                        );
                    })}
                </div>
            )}
        </section>
    );
};

export default Productos;
