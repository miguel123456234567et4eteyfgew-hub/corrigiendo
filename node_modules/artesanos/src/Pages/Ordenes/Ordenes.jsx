import { useCallback, useEffect, useMemo, useState } from "react";
import "material-symbols/outlined.css";
import {
    obtenerCatalogosMesero,
    obtenerClientes,
    obtenerMiSedeMesero,
    obtenerOrdenesMesero,
    registrarCliente,
    registrarOrden,
} from "../../services/meseroService";
import { obtenerPlatos } from "../../services/menuService";
import { ESTADO_ORDEN_IDS, ESTADO_PLATO_IDS } from "../../services/catalogos";
import { obtenerUsuario } from "../../Utils/session";
import { formatearPesos } from "../../Utils/formato";
import "./Ordenes.css";

const cop = (n) => `${formatearPesos(n)} COP`;

const mapEstadoOrden = (estadoStr = "") => {
    const s = String(estadoStr).trim().toLowerCase();
    if (s.includes("cancel")) return { etiqueta: estadoStr || "Cancelada", clase: "cancelada", icono: "block" };
    if (s.includes("factur")) return { etiqueta: estadoStr || "Facturada", clase: "facturada", icono: "receipt" };
    if (s.includes("lista") || s.includes("entreg")) return { etiqueta: estadoStr || "Lista", clase: "lista", icono: "check" };
    if (s.includes("proceso") || s.includes("horno")) return { etiqueta: estadoStr || "En proceso", clase: "horno", icono: "local_fire_department" };
    return { etiqueta: estadoStr || "Pendiente", clase: "pendiente", icono: "schedule" };
};

const iconoTipoPlato = (tipo = "") => {
    const t = String(tipo).toLowerCase();
    if (t.includes("pizza")) return "local_pizza";
    if (t.includes("cerveza")) return "sports_bar";
    if (t.includes("soda") || t.includes("bebida") || t.includes("limonada")) return "local_bar";
    return "restaurant_menu";
};

const formatearFechaHoraOrden = (fecha, hora) => {
    const f = fecha ? String(fecha).slice(0, 10) : "";
    const h = hora ? String(hora).slice(0, 5) : "";
    return [f, h].filter(Boolean).join(" • ") || "Sin fecha";
};

const Icono = ({ nombre, className = "" }) => (
    <span className={`material-symbols-outlined ${className}`} aria-hidden="true">
        {nombre}
    </span>
);

const esOrdenMia = (orden, usuario, miSede) => {
    const cedulaOrden = String(orden.cedula_mesero || orden.idcedula || "").trim();
    const cedulaUsuario = String(usuario?.idcedula || "").trim();
    if (cedulaOrden && cedulaUsuario && cedulaOrden === cedulaUsuario) return true;
    if (miSede?.idsedetrab && orden.idsedetrab && Number(orden.idsedetrab) === Number(miSede.idsedetrab)) return true;
    const nombreOrden = String(orden.nombre_mesero || "").trim().toLowerCase();
    const nombreUsuario = String(usuario?.nombre || usuario?.nombre_completo || "").trim().toLowerCase();
    return Boolean(nombreOrden && nombreUsuario && nombreOrden === nombreUsuario);
};

/* ---------- Tarjeta de orden ---------- */
const TarjetaOrden = ({ orden, usuario, miSede, mapaPlatos }) => {
    const estado = mapEstadoOrden(orden.estado_orden);
    const esMia = esOrdenMia(orden, usuario, miSede);
    const platosOrden = Array.isArray(orden.platos) ? orden.platos : [];

    return (
        <article className="ord-orden">
            <div className="ord-orden__principal">
                <header className="ord-orden__cabecera">
                    <div>
                        <span className="ord-orden__codigo">ORD-{orden.idorden}</span>
                        <span className="ord-orden__tipo">{orden.nombre_sede || "Sede"}</span>
                    </div>
                    <div className="ord-orden__estado">
                        <span className={`ord-estado ord-estado--${estado.clase}`}>
                            <Icono nombre={estado.icono} />
                            {estado.etiqueta}
                        </span>
                        <span className="ord-texto-suave">
                            {formatearFechaHoraOrden(orden.fecha_orden, orden.hora_orden)}
                        </span>
                    </div>
                </header>

                <dl className="ord-datos">
                    <div>
                        <dt>Comensal:</dt>
                        <dd>{orden.nombre_cliente || "Sin cliente"}</dd>
                    </div>
                    <div>
                        <dt>Platos:</dt>
                        <dd>{Number(orden.items_orden || platosOrden.length || 0)} ítem(s)</dd>
                    </div>
                    <div className="ord-datos__mesero">
                        <dt>Mesero a cargo:</dt>
                        <dd className={esMia ? "ord-texto-secundario" : ""}>
                            {orden.nombre_mesero || "Mesero"}
                            {esMia ? " (Tú)" : " (Compañero)"}
                        </dd>
                    </div>
                </dl>

                {platosOrden.length > 0 && (
                    <div className="ord-pila ord-pila--corta">
                        <span className="ord-rotulo">Detalle de platos</span>
                        <div className="ord-detalle">
                            {platosOrden.slice(0, 4).map((p, idx) => {
                                const info = mapaPlatos.get(String(p.idmenuplato));
                                return (
                                    <div key={`${orden.idorden}-${p.idmenuplato}-${idx}`} className="ord-detalle__fila">
                                        <div>
                                            <strong>
                                                {p.cantidad}x {info?.nombre || `Plato #${p.idmenuplato}`}
                                            </strong>
                                            {p.descripcion && <em>{p.descripcion}</em>}
                                        </div>
                                        <span>{p.estado_plato || "Pendiente"}</span>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                )}

                <div className="ord-pila ord-pila--corta">
                    <span className="ord-rotulo">Resumen económico</span>
                    <div className="ord-detalle">
                        <div className="ord-detalle__fila">
                            <strong>Total de la orden</strong>
                            <span>{cop(orden.total_orden_calculado)}</span>
                        </div>
                    </div>
                </div>
            </div>

            <footer className="ord-orden__pie">
                <div className="ord-bloqueo">
                    <Icono nombre={esMia ? "receipt_long" : "groups"} />
                    {esMia
                        ? `Tomada por ti en ${orden.nombre_sede || "tu sede"}`
                        : `Compañero en ${orden.nombre_sede || "tu sede"} • Solo lectura`}
                </div>
            </footer>
        </article>
    );
};

/* ---------- Vista: tomar y registrar orden ---------- */
const VistaCrear = ({ clientes, platosMenu, miSede, estadoOrdenId, estadoPlatoId, onOrdenCreada, onClienteCreado }) => {
    const [categoria, setCategoria] = useState("all");
    const [clienteId, setClienteId] = useState("");
    const [borrador, setBorrador] = useState([]);
    const [enviando, setEnviando] = useState(false);
    const [error, setError] = useState("");
    const [nuevoCliAbierto, setNuevoCliAbierto] = useState(false);
    const [cliForm, setCliForm] = useState({ primer_nombre: "", primer_apellido: "", telefono: "" });
    const [guardandoCli, setGuardandoCli] = useState(false);

    const clientesActivos = useMemo(
        () => clientes.filter((c) => String(c.estado_cliente || "Activo").toLowerCase() === "activo"),
        [clientes]
    );

    const clienteSeleccionadoId = clientesActivos.some(
        (c) => String(c.idcliente) === String(clienteId)
    )
        ? clienteId
        : clientesActivos[0]
          ? String(clientesActivos[0].idcliente)
          : "";

    const categorias = useMemo(() => {
        const tipos = [...new Set(platosMenu.map((p) => p.tipo).filter(Boolean))];
        return [{ id: "all", etiqueta: "Todos" }, ...tipos.map((t) => ({ id: t, etiqueta: t }))];
    }, [platosMenu]);

    const platosVisibles = useMemo(
        () => platosMenu.filter((p) => categoria === "all" || p.tipo === categoria),
        [platosMenu, categoria]
    );

    const agregarPlato = (plato) => {
        setError("");
        setBorrador((prev) => {
            const existe = prev.find((item) => item.idmenuplato === plato._id);
            if (existe) {
                return prev.map((item) =>
                    item.idmenuplato === plato._id
                        ? { ...item, cantidad: item.cantidad + 1 }
                        : item
                );
            }
            return [
                ...prev,
                {
                    idmenuplato: plato._id,
                    nombre: plato.nombre,
                    precio: Number(plato.precio || 0),
                    cantidad: 1,
                    nota: "",
                },
            ];
        });
    };

    const cambiarCantidad = (idmenuplato, delta) => {
        setBorrador((prev) =>
            prev
                .map((item) =>
                    item.idmenuplato === idmenuplato
                        ? { ...item, cantidad: item.cantidad + delta }
                        : item
                )
                .filter((item) => item.cantidad > 0)
        );
    };

    const quitarPlato = (idmenuplato) => {
        setBorrador((prev) => prev.filter((item) => item.idmenuplato !== idmenuplato));
    };

    const cambiarNota = (idmenuplato, nota) => {
        setBorrador((prev) =>
            prev.map((item) =>
                item.idmenuplato === idmenuplato ? { ...item, nota } : item
            )
        );
    };

    const totalComanda = borrador.reduce((sum, i) => sum + i.precio * i.cantidad, 0);

    const confirmarOrden = async () => {
        setError("");
        if (!miSede?.idsedetrab) {
            setError("No tienes una asignación de sede vigente para registrar órdenes.");
            return;
        }
        if (!clienteSeleccionadoId) {
            setError("Selecciona un cliente antes de registrar la comanda.");
            return;
        }
        if (borrador.length === 0) {
            setError("Agrega al menos un plato a la comanda.");
            return;
        }

        setEnviando(true);
        try {
            const res = await registrarOrden({
                idcliente: Number(clienteSeleccionadoId),
                idsedetrab: Number(miSede.idsedetrab),
                idestadoorden: estadoOrdenId || ESTADO_ORDEN_IDS.pendiente,
                estado_orden_nombre: "Pendiente",
                estado_plato_nombre: "Pendiente",
                platos: borrador.map((item) => ({
                    idmenuplato: item.idmenuplato,
                    cantidad: item.cantidad,
                    preciounitario: item.precio,
                    descripcion: item.nota.trim(),
                    idestadoordenplato: estadoPlatoId || ESTADO_PLATO_IDS.pendiente,
                    estado_nombre: "Pendiente",
                })),
            });
            setBorrador([]);
            await onOrdenCreada(res?.idorden);
        } catch (err) {
            setError(err.message || "No se pudo registrar la orden.");
        } finally {
            setEnviando(false);
        }
    };

    return (
        <div className="ord-crear">
            <div className="ord-crear__izquierda">
                <div className="ord-tarjeta">
                    <div className="ord-fila ord-fila--entre">
                        <div className="ord-fila ord-fila--gap">
                            <span className="ord-crear__codigo">Nueva comanda</span>
                            <span className="ord-estado ord-estado--pendiente">
                                <span className="ord-punto" />
                                Estado inicial: Pendiente
                            </span>
                        </div>
                        <div className="ord-fecha">
                            <Icono nombre="storefront" className="ord-texto-secundario" />
                            <div>
                                <span className="ord-rotulo">Sede asignada</span>
                                <strong>{miSede?.nombre_sede || "Sin asignación vigente"}</strong>
                            </div>
                        </div>
                    </div>

                    <div className="ord-campo">
                        <div className="ord-fila ord-fila--entre">
                            <label htmlFor="ord-cliente" className="ord-etiqueta-icono">
                                <Icono nombre="person" />
                                Cliente *
                            </label>
                            <button
                                type="button"
                                className="ord-enlace"
                                onClick={() => setNuevoCliAbierto((v) => !v)}
                            >
                                <Icono nombre={nuevoCliAbierto ? "close" : "person_add"} />
                                {nuevoCliAbierto ? "Cancelar" : "Nuevo cliente rápido"}
                            </button>
                        </div>

                        {nuevoCliAbierto && (
                            <div className="ord-caja" style={{ marginBottom: "0.5rem" }}>
                                <span className="ord-caja__titulo">Registrar cliente rápido</span>
                                <div className="ord-fila ord-fila--gap ord-fila--envolver">
                                    <input
                                        type="text"
                                        placeholder="Primer nombre *"
                                        value={cliForm.primer_nombre}
                                        onChange={(e) => setCliForm((p) => ({ ...p, primer_nombre: e.target.value }))}
                                        style={{ flex: "1 1 130px" }}
                                    />
                                    <input
                                        type="text"
                                        placeholder="Primer apellido *"
                                        value={cliForm.primer_apellido}
                                        onChange={(e) => setCliForm((p) => ({ ...p, primer_apellido: e.target.value }))}
                                        style={{ flex: "1 1 130px" }}
                                    />
                                    <input
                                        type="tel"
                                        placeholder="Teléfono (10 dígitos) *"
                                        value={cliForm.telefono}
                                        onChange={(e) => setCliForm((p) => ({ ...p, telefono: e.target.value }))}
                                        style={{ flex: "1 1 140px" }}
                                    />
                                    <button
                                        type="button"
                                        className="ord-btn ord-btn--secundario"
                                        disabled={guardandoCli}
                                        onClick={async () => {
                                            setError("");
                                            if (!cliForm.primer_nombre.trim() || !cliForm.primer_apellido.trim() || !cliForm.telefono.trim()) {
                                                setError("Completa nombre, apellido y teléfono del cliente.");
                                                return;
                                            }
                                            setGuardandoCli(true);
                                            try {
                                                const nuevo = await registrarCliente({
                                                    primer_nombre: cliForm.primer_nombre.trim(),
                                                    primer_apellido: cliForm.primer_apellido.trim(),
                                                    telefono: cliForm.telefono.replace(/\D/g, ""),
                                                });
                                                await onClienteCreado();
                                                if (nuevo?.idcliente) setClienteId(String(nuevo.idcliente));
                                                setCliForm({ primer_nombre: "", primer_apellido: "", telefono: "" });
                                                setNuevoCliAbierto(false);
                                            } catch (errCli) {
                                                setError(errCli.message || "No se pudo registrar el cliente.");
                                            } finally {
                                                setGuardandoCli(false);
                                            }
                                        }}
                                    >
                                        {guardandoCli ? "Guardando..." : "Guardar cliente"}
                                    </button>
                                </div>
                            </div>
                        )}

                        <select
                            id="ord-cliente"
                            className="ord-select"
                            value={clienteSeleccionadoId}
                            onChange={(e) => setClienteId(e.target.value)}
                            disabled={clientesActivos.length === 0}
                        >
                            {clientesActivos.length === 0 ? (
                                <option value="">No hay clientes activos registrados</option>
                            ) : (
                                clientesActivos.map((c) => (
                                    <option key={c.idcliente} value={c.idcliente}>
                                        {c.nombre_completo_cli} ({c.telefono_cliente})
                                    </option>
                                ))
                            )}
                        </select>
                    </div>
                    {!miSede?.idsedetrab && (
                        <div className="ord-alerta" style={{ borderRadius: "0.75rem" }} role="alert">
                            <Icono nombre="warning" className="ord-alerta__icono" />
                            <div>
                                <p style={{ margin: 0, fontWeight: 600 }}>
                                    No tienes una asignación de sede vigente. Solicita al administrador asignarte una sede en Trabajadores para poder registrar órdenes.
                                </p>
                            </div>
                        </div>
                    )}
                </div>

                <div className="ord-categorias" role="tablist" aria-label="Categorías del menú">
                    {categorias.map((c) => (
                        <button
                            key={c.id}
                            type="button"
                            role="tab"
                            aria-selected={categoria === c.id}
                            className={`ord-pastilla ${categoria === c.id ? "ord-pastilla--activa" : ""}`}
                            onClick={() => setCategoria(c.id)}
                        >
                            {c.etiqueta}
                        </button>
                    ))}
                </div>

                {platosVisibles.length === 0 ? (
                    <div className="ord-vacio">
                        <Icono nombre="restaurant_menu" />
                        <h4>Sin platos disponibles</h4>
                        <p>No hay platos activos en el menú para esta categoría.</p>
                    </div>
                ) : (
                    <div className="ord-platos">
                        {platosVisibles.map((p) => (
                            <div key={p._id} className="ord-plato">
                                <div className="ord-plato__cuerpo">
                                    <div className="ord-plato__imagen">
                                        {p.imagen ? (
                                            <img
                                                src={p.imagen}
                                                alt={p.nombre}
                                                style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: "inherit" }}
                                            />
                                        ) : (
                                            <Icono nombre={iconoTipoPlato(p.tipo)} />
                                        )}
                                    </div>
                                    <h4>{p.nombre}</h4>
                                </div>
                                <div className="ord-plato__pie">
                                    <span className="ord-plato__precio">{cop(p.precio)}</span>
                                    <button
                                        type="button"
                                        className="ord-btn ord-btn--primario ord-btn--chico"
                                        onClick={() => agregarPlato(p)}
                                    >
                                        <Icono nombre="add" />
                                        Agregar
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            <aside className="ord-comanda">
                <div className="ord-comanda__cabecera">
                    <Icono nombre="receipt_long" className="ord-texto-primario" />
                    <h3>Comanda actual</h3>
                </div>

                {error && (
                    <p role="alert" style={{ color: "#b3261e", fontSize: "0.9rem", margin: "0 0 0.75rem" }}>
                        {error}
                    </p>
                )}

                <div className="ord-pila">
                    {borrador.length === 0 ? (
                        <p className="ord-texto-suave">Selecciona platos del menú para armar la comanda.</p>
                    ) : (
                        borrador.map((item) => (
                            <div key={item.idmenuplato} className="ord-linea">
                                <div className="ord-linea__arriba">
                                    <div className="ord-linea__nombre">
                                        <strong>{item.nombre}</strong>
                                        <span className="ord-texto-primario">{cop(item.precio)} c/u</span>
                                    </div>
                                    <button
                                        type="button"
                                        className="ord-btn-icono ord-btn-icono--peligro"
                                        aria-label={`Quitar ${item.nombre}`}
                                        onClick={() => quitarPlato(item.idmenuplato)}
                                    >
                                        <Icono nombre="close" />
                                    </button>
                                </div>
                                <div className="ord-linea__arriba">
                                    <div className="ord-stepper">
                                        <button
                                            type="button"
                                            aria-label="Quitar uno"
                                            onClick={() => cambiarCantidad(item.idmenuplato, -1)}
                                        >
                                            -
                                        </button>
                                        <span>{item.cantidad}</span>
                                        <button
                                            type="button"
                                            aria-label="Agregar uno"
                                            onClick={() => cambiarCantidad(item.idmenuplato, 1)}
                                        >
                                            +
                                        </button>
                                    </div>
                                    <strong>{cop(item.precio * item.cantidad)}</strong>
                                </div>
                                <input
                                    type="text"
                                    className="ord-nota"
                                    value={item.nota}
                                    onChange={(e) => cambiarNota(item.idmenuplato, e.target.value)}
                                    placeholder="Nota de preparación (ej: sin cebolla)..."
                                />
                            </div>
                        ))
                    )}
                </div>

                {borrador.length > 0 && (
                    <div className="ord-detalle__fila" style={{ marginBottom: "0.75rem" }}>
                        <strong>Total estimado</strong>
                        <strong>{cop(totalComanda)}</strong>
                    </div>
                )}

                <button
                    type="button"
                    className="ord-btn ord-btn--primario ord-btn--bloque"
                    onClick={confirmarOrden}
                    disabled={enviando || borrador.length === 0 || !miSede?.idsedetrab}
                >
                    <Icono nombre="send" />
                    {enviando ? "Registrando comanda..." : "Confirmar y registrar comanda"}
                </button>
            </aside>
        </div>
    );
};

/* ---------- Vista: listado de órdenes ---------- */
const VistaLista = ({ ordenes, usuario, miSede, platosMenu, cargando }) => {
    const [filtro, setFiltro] = useState("sede");
    const [busqueda, setBusqueda] = useState("");

    const mapaPlatos = useMemo(() => {
        const map = new Map();
        platosMenu.forEach((p) => map.set(String(p._id), p));
        return map;
    }, [platosMenu]);

    const ordenesMiSede = useMemo(() => {
        if (!miSede?.idsede && !miSede?.nombre_sede) return ordenes;
        return ordenes.filter((o) => {
            if (miSede?.idsede && o.idsede !== null && o.idsede !== undefined) {
                return Number(o.idsede) === Number(miSede.idsede);
            }
            if (miSede?.nombre_sede && o.nombre_sede) {
                return String(o.nombre_sede).trim().toLowerCase() === String(miSede.nombre_sede).trim().toLowerCase();
            }
            return true;
        });
    }, [ordenes, miSede]);

    const mias = useMemo(
        () => ordenesMiSede.filter((o) => esOrdenMia(o, usuario, miSede)),
        [ordenesMiSede, usuario, miSede]
    );

    const companeros = useMemo(
        () => ordenesMiSede.filter((o) => !esOrdenMia(o, usuario, miSede)),
        [ordenesMiSede, usuario, miSede]
    );

    const base = filtro === "mine" ? mias : filtro === "companeros" ? companeros : ordenesMiSede;
    const q = busqueda.trim().toLowerCase();
    const visibles = base.filter(
        (o) =>
            String(o.idorden).includes(q) ||
            (o.nombre_cliente || "").toLowerCase().includes(q) ||
            (o.nombre_mesero || "").toLowerCase().includes(q) ||
            (o.nombre_sede || "").toLowerCase().includes(q)
    );

    const primerNombre = usuario?.nombre?.split(" ")[0] || "Mis órdenes";

    return (
        <>
            <div className="ord-barra">
                <div className="ord-fila ord-fila--gap ord-fila--envolver">
                    <button
                        type="button"
                        className={`ord-filtro ${filtro === "sede" ? "ord-filtro--activo" : ""}`}
                        onClick={() => setFiltro("sede")}
                    >
                        <Icono nombre="storefront" />
                        {miSede?.nombre_sede ? `Mi sede: ${miSede.nombre_sede}` : "Todas en mi sede"}
                        <span className="ord-filtro__contador">{ordenesMiSede.length}</span>
                    </button>
                    <button
                        type="button"
                        className={`ord-filtro ${filtro === "mine" ? "ord-filtro--activo" : ""}`}
                        onClick={() => setFiltro("mine")}
                    >
                        <Icono nombre="badge" />
                        Mis órdenes ({primerNombre})
                        <span className="ord-filtro__contador">{mias.length}</span>
                    </button>
                    <button
                        type="button"
                        className={`ord-filtro ${filtro === "companeros" ? "ord-filtro--activo" : ""}`}
                        onClick={() => setFiltro("companeros")}
                    >
                        <Icono nombre="groups" />
                        De compañeros
                        <span className="ord-filtro__contador">{companeros.length}</span>
                    </button>
                </div>

                <div className="ord-buscador">
                    <Icono nombre="search" />
                    <input
                        type="text"
                        value={busqueda}
                        onChange={(e) => setBusqueda(e.target.value)}
                        placeholder="Buscar cliente, mesero o # de orden..."
                        aria-label="Buscar órdenes"
                    />
                </div>
            </div>

            {cargando ? (
                <div className="ord-vacio">
                    <h4>Cargando órdenes...</h4>
                </div>
            ) : visibles.length === 0 ? (
                <div className="ord-vacio">
                    <Icono nombre="receipt_long" />
                    <h4>No se encontraron órdenes</h4>
                    <p>Prueba cambiando los filtros o toma una nueva orden.</p>
                </div>
            ) : (
                <div className="ord-rejilla">
                    {visibles.map((o) => (
                        <TarjetaOrden key={o.idorden} orden={o} usuario={usuario} miSede={miSede} mapaPlatos={mapaPlatos} />
                    ))}
                </div>
            )}
        </>
    );
};

/* ---------- Página ---------- */
const Ordenes = () => {
    const usuario = obtenerUsuario();
    const [vista, setVista] = useState("list");
    const [ordenes, setOrdenes] = useState([]);
    const [clientes, setClientes] = useState([]);
    const [platosMenu, setPlatosMenu] = useState([]);
    const [miSede, setMiSede] = useState(null);
    const [catalogos, setCatalogos] = useState({ estadosOrden: [], estadosPlato: [] });
    const [cargando, setCargando] = useState(true);
    const [error, setError] = useState("");
    const [mensaje, setMensaje] = useState("");

    const cargarTodo = useCallback(async () => {
        setCargando(true);
        setError("");
        try {
            const [ordRes, cliRes, menuRes, sedeRes, catRes] = await Promise.all([
                obtenerOrdenesMesero(),
                obtenerClientes(),
                obtenerPlatos(true),
                obtenerMiSedeMesero().catch(() => []),
                obtenerCatalogosMesero().catch(() => null),
            ]);
            setOrdenes(Array.isArray(ordRes) ? ordRes : []);
            setClientes(Array.isArray(cliRes) ? cliRes : []);
            setPlatosMenu(Array.isArray(menuRes) ? menuRes : []);
            const asignaciones = Array.isArray(sedeRes) ? sedeRes : [];
            setMiSede(asignaciones[0] || null);
            if (catRes) {
                setCatalogos({
                    estadosOrden: Array.isArray(catRes.estadosOrden) ? catRes.estadosOrden : [],
                    estadosPlato: Array.isArray(catRes.estadosPlato) ? catRes.estadosPlato : [],
                });
            }
        } catch (err) {
            setError(err.message || "No se pudo cargar la terminal de mesero.");
        } finally {
            setCargando(false);
        }
    }, []);

    const estadoOrdenPendienteId = useMemo(() => {
        const match = catalogos.estadosOrden.find((e) =>
            String(e.nombre || "").toLowerCase().includes("pend")
        );
        return match?.id ?? catalogos.estadosOrden[0]?.id ?? ESTADO_ORDEN_IDS.pendiente;
    }, [catalogos.estadosOrden]);

    const estadoPlatoPendienteId = useMemo(() => {
        const match = catalogos.estadosPlato.find((e) =>
            String(e.nombre || "").toLowerCase().includes("pend")
        );
        return match?.id ?? catalogos.estadosPlato[0]?.id ?? ESTADO_PLATO_IDS.pendiente;
    }, [catalogos.estadosPlato]);

    useEffect(() => {
        const timer = setTimeout(() => {
            cargarTodo();
        }, 0);
        return () => clearTimeout(timer);
    }, [cargarTodo]);

    const activas = ordenes.filter((o) => {
        const s = String(o.estado_orden || "").toLowerCase();
        return !s.includes("cancel") && !s.includes("entreg") && !s.includes("factur");
    }).length;

    const manejarOrdenCreada = async (idorden) => {
        setMensaje(idorden ? `Orden #${idorden} registrada y enviada a cocina.` : "Orden registrada correctamente.");
        await cargarTodo();
        setVista("list");
    };

    return (
        <section className="ord-pagina">
            <div className="ord-cabecera">
                <div className="ord-cabecera__interior">
                    <div className="ord-fila ord-fila--gap">
                        <div className="ord-cabecera__icono">
                            <Icono nombre="restaurant" />
                        </div>
                        <h1>Terminal Mesero</h1>
                    </div>

                    <div className="ord-tabs" role="tablist">
                        <button
                            type="button"
                            role="tab"
                            aria-selected={vista === "create"}
                            className={`ord-tab ${vista === "create" ? "ord-tab--activa" : ""}`}
                            onClick={() => {
                                setMensaje("");
                                setVista("create");
                            }}
                        >
                            <Icono nombre="add_circle" />
                            Tomar y registrar orden
                        </button>
                        <button
                            type="button"
                            role="tab"
                            aria-selected={vista === "list"}
                            className={`ord-tab ${vista === "list" ? "ord-tab--activa" : ""}`}
                            onClick={() => setVista("list")}
                        >
                            <Icono nombre="receipt_long" />
                            Órdenes registradas
                            <span className="ord-tab__contador">{activas}</span>
                        </button>
                    </div>
                </div>
            </div>

            <div className="ord-contenido">
                {mensaje && (
                    <div className="ord-tarjeta" style={{ marginBottom: "1rem", borderColor: "#2e7d32" }} role="status">
                        <strong>{mensaje}</strong>
                    </div>
                )}

                {error && (
                    <div className="ord-vacio" role="alert" style={{ marginBottom: "1rem" }}>
                        <p>{error}</p>
                        <button type="button" className="ord-btn ord-btn--primario" onClick={cargarTodo}>
                            Reintentar
                        </button>
                    </div>
                )}

                {vista === "create" ? (
                    <VistaCrear
                        clientes={clientes}
                        platosMenu={platosMenu}
                        miSede={miSede}
                        estadoOrdenId={estadoOrdenPendienteId}
                        estadoPlatoId={estadoPlatoPendienteId}
                        onOrdenCreada={manejarOrdenCreada}
                        onClienteCreado={cargarTodo}
                    />
                ) : (
                    <VistaLista
                        ordenes={ordenes}
                        usuario={usuario}
                        miSede={miSede}
                        platosMenu={platosMenu}
                        cargando={cargando}
                    />
                )}
            </div>
        </section>
    );
};

export default Ordenes;
