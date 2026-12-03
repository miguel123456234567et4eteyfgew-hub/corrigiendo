import { useCallback, useEffect, useState } from "react";
import "material-symbols/outlined.css";
import { actualizarPlato, crearPlato, obtenerPlatos } from "../../services/menuService";
import "./Menu.css";

const TIPOS_SUGERIDOS = [
    { valor: "Pizza", icono: "local_pizza", color: "primario" },
    { valor: "Calzones", icono: "lunch_dining", color: "terciario" },
    { valor: "Limonadas", icono: "local_bar", color: "secundario" },
    { valor: "Sodas", icono: "water_full", color: "secundario" },
    { valor: "Bebidas", icono: "sports_bar", color: "secundario" },
];

const cop = (n) => "$ " + Number(n || 0).toLocaleString("es-CO");

const infoCategoria = (tipo = "") => {
    const t = tipo.toLowerCase();
    if (t.includes("calzone")) return { icono: "lunch_dining", color: "terciario" };
    if (t.includes("limonada")) return { icono: "local_bar", color: "secundario" };
    if (t.includes("soda")) return { icono: "water_full", color: "secundario" };
    if (t.includes("bebida") || t.includes("cerveza")) return { icono: "sports_bar", color: "secundario" };
    return { icono: "local_pizza", color: "primario" };
};

const claseTipo = (tipo = "") => {
    const t = tipo.toLowerCase();
    if (t.includes("especial")) return "especial";
    if (t.includes("calzone")) return "calzones";
    if (t.includes("bebida") || t.includes("limonada") || t.includes("soda")) return "bebidas";
    return "tradicional";
};

const Icono = ({ nombre, className = "" }) => (
    <span className={`material-symbols-outlined ${className}`} aria-hidden="true">
        {nombre}
    </span>
);

const Modal = ({ onCerrar, children }) => {
    useEffect(() => {
        const alTeclear = (e) => e.key === "Escape" && onCerrar();
        window.addEventListener("keydown", alTeclear);
        return () => window.removeEventListener("keydown", alTeclear);
    }, [onCerrar]);

    return (
        <div className="men-overlay" onMouseDown={(e) => e.target === e.currentTarget && onCerrar()}>
            <div className="men-modal" role="dialog" aria-modal="true">
                {children}
            </div>
        </div>
    );
};

const ModalPlato = ({ plato, onCerrar, onGuardado }) => {
    const editando = Boolean(plato);
    const [nombre, setNombre] = useState(plato?.nombre ?? "");
    const [tipo, setTipo] = useState(plato?.tipo ?? "");
    const [precio, setPrecio] = useState(plato?.precio ?? "");
    const [imagen, setImagen] = useState(plato?.imagen ?? "");
    const [activo, setActivo] = useState(plato ? plato.estado === "activo" : true);
    const [guardando, setGuardando] = useState(false);
    const [error, setError] = useState("");

    const leerArchivoImagen = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
            if (typeof reader.result === "string") setImagen(reader.result);
        };
        reader.readAsDataURL(file);
    };

    const enviar = async (e) => {
        e.preventDefault();
        setError("");

        if (!nombre.trim() || !tipo.trim() || !precio || !imagen.trim()) {
            setError("Todos los campos (nombre, tipo, precio e imagen) son obligatorios.");
            return;
        }

        setGuardando(true);
        try {
            const payload = {
                nombre: nombre.trim(),
                tipo: tipo.trim(),
                precio: Number(precio),
                estado: activo ? "activo" : "inactivo",
                imagen: imagen.trim(),
            };

            if (editando) {
                await actualizarPlato(plato._id, payload);
            } else {
                await crearPlato(payload);
            }
            await onGuardado();
            onCerrar();
        } catch (err) {
            setError(err.message || "No se pudo guardar el plato.");
        } finally {
            setGuardando(false);
        }
    };

    return (
        <Modal onCerrar={onCerrar}>
            <div className="men-modal__cabecera">
                <div className="men-fila men-fila--gap">
                    <div className={`men-icono-caja ${editando ? "men-icono-caja--secundario" : ""}`}>
                        <Icono nombre={editando ? "edit_note" : "restaurant_menu"} />
                    </div>
                    <div>
                        <h2>{editando ? "Modificar plato" : "Registrar plato"}</h2>
                        <p>{editando ? "Actualizar precio, imagen o estado" : "Alta directa al catálogo oficial del menú"}</p>
                    </div>
                </div>
                <button type="button" className="men-btn-icono" onClick={onCerrar} aria-label="Cerrar">
                    <Icono nombre="close" />
                </button>
            </div>

            <form className="men-form" onSubmit={enviar}>
                <label className="men-campo">
                    <span className="men-campo__rotulo">
                        Nombre del plato {!editando && <small>* Requerido</small>}
                    </span>
                    <input
                        type="text"
                        value={nombre}
                        onChange={(e) => setNombre(e.target.value)}
                        placeholder="Ej. Pizza Laboyana con Queso de Capa"
                        required
                        autoFocus
                    />
                </label>

                <div className="men-form__dos">
                    <label className="men-campo">
                        <span className="men-campo__rotulo">
                            Tipo / categoría {!editando && <small>* Requerido</small>}
                        </span>
                        <input
                            type="text"
                            list="men-tipos-lista"
                            value={tipo}
                            onChange={(e) => setTipo(e.target.value)}
                            placeholder="Ej. Pizza, Bebidas, Calzones"
                            required
                        />
                        <datalist id="men-tipos-lista">
                            {TIPOS_SUGERIDOS.map((c) => (
                                <option key={c.valor} value={c.valor} />
                            ))}
                        </datalist>
                    </label>

                    <label className="men-campo">
                        <span className="men-campo__rotulo">
                            Precio COP {!editando && <small>* Requerido</small>}
                        </span>
                        <span className="men-campo__precio">
                            <b>$</b>
                            <input
                                type="number"
                                min="1"
                                step="100"
                                value={precio}
                                onChange={(e) => setPrecio(e.target.value)}
                                placeholder="35000"
                                required
                            />
                        </span>
                    </label>
                </div>

                <label className="men-campo">
                    <span className="men-campo__rotulo">
                        URL de fotografía o cargar archivo {!editando && <small>* Requerido</small>}
                    </span>
                    <input
                        type="text"
                        value={imagen}
                        onChange={(e) => setImagen(e.target.value)}
                        placeholder="https://ejemplo.com/plato.jpg"
                        required
                    />
                    <label className="men-btn-archivo" style={{ width: "fit-content", marginTop: "0.35rem" }}>
                        <Icono nombre="upload" />
                        Cargar desde dispositivo
                        <input type="file" accept="image/*" hidden onChange={leerArchivoImagen} />
                    </label>
                </label>

                <div className="men-interruptor-fila">
                    <div>
                        <strong>Estado en carta</strong>
                        <span>Si se desactiva, no aparecerá disponible para nuevas órdenes</span>
                    </div>
                    <label className="men-interruptor">
                        <input type="checkbox" checked={activo} onChange={(e) => setActivo(e.target.checked)} />
                        <span className="men-interruptor__pista" />
                    </label>
                </div>

                {error && (
                    <p style={{ color: "#b3261e", fontSize: "0.9rem" }} role="alert">
                        {error}
                    </p>
                )}

                <div className="men-modal__acciones">
                    <button type="button" className="men-btn men-btn--texto" onClick={onCerrar}>
                        Cancelar
                    </button>
                    <button
                        type="submit"
                        disabled={guardando}
                        className={`men-btn ${editando ? "men-btn--secundario" : "men-btn--primario"} men-btn--grande`}
                    >
                        {guardando ? "Guardando..." : editando ? "Actualizar plato" : "Guardar plato"}
                    </button>
                </div>
            </form>
        </Modal>
    );
};

const Menu = () => {
    const [platos, setPlatos] = useState([]);
    const [cargando, setCargando] = useState(true);
    const [error, setError] = useState("");
    const [busqueda, setBusqueda] = useState("");
    const [categoria, setCategoria] = useState("ALL");
    const [registrando, setRegistrando] = useState(false);
    const [editando, setEditando] = useState(null);
    const [cambiandoId, setCambiandoId] = useState(null);

    const cargarMenu = useCallback(async () => {
        setCargando(true);
        setError("");
        try {
            const data = await obtenerPlatos(false);
            setPlatos(Array.isArray(data) ? data : []);
        } catch (err) {
            setError(err.message || "No se pudo cargar el catálogo del menú.");
        } finally {
            setCargando(false);
        }
    }, []);

    useEffect(() => {
        const timer = setTimeout(() => {
            cargarMenu();
        }, 0);
        return () => clearTimeout(timer);
    }, [cargarMenu]);

    const alternarEstado = async (plato) => {
        const nuevoEstado = plato.estado === "activo" ? "inactivo" : "activo";
        setCambiandoId(plato._id);
        setError("");
        try {
            await actualizarPlato(plato._id, { estado: nuevoEstado });
            await cargarMenu();
        } catch (err) {
            setError(err.message || "No se pudo cambiar el estado del plato.");
        } finally {
            setCambiandoId(null);
        }
    };

    const tiposUnicos = Array.from(new Set(platos.map((p) => p.tipo).filter(Boolean)));
    const q = busqueda.trim().toLowerCase();
    const visibles = platos.filter(
        (p) =>
            (categoria === "ALL" || p.tipo === categoria) &&
            (p.nombre || "").toLowerCase().includes(q)
    );

    const conteo = (valor) => platos.filter((p) => p.tipo === valor).length;

    const restablecer = () => {
        setBusqueda("");
        setCategoria("ALL");
    };

    return (
        <section className="men-pagina">
            <div className="men-encabezado">
                <div>
                    <div className="men-encabezado__migas">
                        <span className="men-texto-terciario">Administración de carta</span>
                        <span className="men-sep">•</span>
                        <strong className="men-texto-secundario">Catálogo de platos</strong>
                    </div>
                    <h1>Catálogo y menú vigente</h1>
                    <p>Configura precios, imágenes y disponibilidad de cada plato registrado.</p>
                </div>
                <button
                    type="button"
                    className="men-btn men-btn--primario men-btn--registrar"
                    onClick={() => setRegistrando(true)}
                >
                    <Icono nombre="add_circle" />
                    Registrar plato
                </button>
            </div>

            {error && (
                <div className="men-nota men-nota--error" role="alert" style={{ marginBottom: "1rem" }}>
                    <Icono nombre="error" />
                    <p>{error}</p>
                </div>
            )}

            <div className="men-filtros">
                <div className="men-buscador">
                    <Icono nombre="search" />
                    <input
                        type="text"
                        value={busqueda}
                        onChange={(e) => setBusqueda(e.target.value)}
                        placeholder="Buscar plato por nombre..."
                        aria-label="Buscar platos"
                    />
                </div>
                <div className="men-categorias" role="tablist" aria-label="Filtrar por categoría">
                    <button
                        type="button"
                        role="tab"
                        aria-selected={categoria === "ALL"}
                        className={`men-pastilla ${categoria === "ALL" ? "men-pastilla--activa" : ""}`}
                        onClick={() => setCategoria("ALL")}
                    >
                        Todos ({platos.length})
                    </button>
                    {tiposUnicos.map((tipo) => (
                        <button
                            key={tipo}
                            type="button"
                            role="tab"
                            aria-selected={categoria === tipo}
                            className={`men-pastilla ${categoria === tipo ? "men-pastilla--activa" : ""}`}
                            onClick={() => setCategoria(tipo)}
                        >
                            {tipo} ({conteo(tipo)})
                        </button>
                    ))}
                </div>
            </div>

            <div className="men-listado">
                <div className="men-listado__cabecera">
                    <span className="men-fila">
                        <Icono nombre="verified" className="men-texto-secundario" />
                        <strong>Listado general del menú</strong>
                    </span>
                    <span className="men-listado__conteo">
                        Mostrando {visibles.length} de {platos.length} platos registrados
                    </span>
                </div>

                {cargando ? (
                    <div className="men-vacio">
                        <p>Cargando platos del menú...</p>
                    </div>
                ) : visibles.length === 0 ? (
                    <div className="men-vacio">
                        <div className="men-vacio__icono">
                            <Icono nombre="menu_book" />
                        </div>
                        <h3>No se encontraron platos</h3>
                        <p>
                            {platos.length === 0
                                ? "Aún no hay platos registrados en el menú."
                                : "Intenta con otro término de búsqueda o limpia los filtros de categoría."}
                        </p>
                        {platos.length > 0 && (
                            <button type="button" className="men-btn men-btn--suave" onClick={restablecer}>
                                Restablecer filtros
                            </button>
                        )}
                    </div>
                ) : (
                    <div className="men-tabla-envoltura">
                        <table className="men-tabla">
                            <thead>
                                <tr>
                                    <th>Plato</th>
                                    <th>Tipo / categoría</th>
                                    <th>Precio unitario</th>
                                    <th>Estado</th>
                                    <th className="men-derecha">Acciones</th>
                                </tr>
                            </thead>
                            <tbody>
                                {visibles.map((p) => {
                                    const cat = infoCategoria(p.tipo);
                                    const disponible = p.estado === "activo";
                                    return (
                                        <tr key={p._id}>
                                            <td>
                                                <div className="men-plato">
                                                    <div className={`men-plato__imagen men-texto-${cat.color}`}>
                                                        {p.imagen ? (
                                                            <img
                                                                src={p.imagen}
                                                                alt={p.nombre}
                                                                style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: "inherit" }}
                                                                onError={(e) => {
                                                                    e.currentTarget.style.display = "none";
                                                                }}
                                                            />
                                                        ) : (
                                                            <Icono nombre={cat.icono} />
                                                        )}
                                                    </div>
                                                    <div>
                                                        <strong>{p.nombre}</strong>
                                                        <span style={{ display: "block", fontSize: "0.75rem", opacity: 0.7 }}>
                                                            #{p._id}
                                                        </span>
                                                    </div>
                                                </div>
                                            </td>
                                            <td>
                                                <span className={`men-tipo men-tipo--${claseTipo(p.tipo)}`}>{p.tipo}</span>
                                            </td>
                                            <td>
                                                <span className="men-precio">{cop(p.precio)}</span>
                                                <span className="men-precio__moneda">COP</span>
                                            </td>
                                            <td>
                                                <span className={`men-estado ${disponible ? "men-estado--ok" : "men-estado--no"}`}>
                                                    <span className="men-estado__punto" />
                                                    {disponible ? "Activo" : "Inactivo"}
                                                </span>
                                            </td>
                                            <td className="men-derecha">
                                                <div className="men-acciones">
                                                    <button
                                                        type="button"
                                                        className="men-btn-accion men-btn-accion--editar"
                                                        onClick={() => setEditando(p)}
                                                    >
                                                        <Icono nombre="edit" />
                                                        Editar
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="men-btn-accion men-btn-accion--borrar"
                                                        disabled={cambiandoId === p._id}
                                                        onClick={() => alternarEstado(p)}
                                                    >
                                                        <Icono nombre={disponible ? "visibility_off" : "visibility"} />
                                                        <span className="men-solo-escritorio">
                                                            {disponible ? "Inactivar" : "Activar"}
                                                        </span>
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {registrando && <ModalPlato onCerrar={() => setRegistrando(false)} onGuardado={cargarMenu} />}
            {editando && <ModalPlato key={editando._id} plato={editando} onCerrar={() => setEditando(null)} onGuardado={cargarMenu} />}
        </section>
    );
};

export default Menu;
