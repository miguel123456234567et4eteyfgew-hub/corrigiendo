import { useCallback, useEffect, useState } from "react";
import "material-symbols/outlined.css";
import { obtenerClientes, registrarCliente, eliminarCliente } from "../../services/meseroService";
import { formatearTelefono } from "../../Utils/formato";
import "./Clientes.css";

const soloDigitos = (t = "") => String(t).replace(/\D+/g, "");
const iniciales = (n = "", a = "") => ((n[0] || "") + (a[0] || "")).toUpperCase() || "?";

const dividirDosPartes = (texto = "") => {
    const partes = texto.trim().split(/\s+/).filter(Boolean);
    return {
        primero: partes[0] || "",
        segundo: partes.slice(1).join(" "),
    };
};

const Icono = ({ nombre, className = "" }) => (
    <span className={`material-symbols-outlined ${className}`} aria-hidden="true">
        {nombre}
    </span>
);

/* ---------- Modal base ---------- */
const Modal = ({ onCerrar, ancho = "lg", children }) => {
    useEffect(() => {
        const alTeclear = (e) => e.key === "Escape" && onCerrar();
        window.addEventListener("keydown", alTeclear);
        return () => window.removeEventListener("keydown", alTeclear);
    }, [onCerrar]);

    return (
        <div className="cli-overlay" onMouseDown={(e) => e.target === e.currentTarget && onCerrar()}>
            <div className={`cli-modal cli-modal--${ancho}`} role="dialog" aria-modal="true">
                {children}
            </div>
        </div>
    );
};

/* ---------- Modal crear cliente ---------- */
const ModalCliente = ({ onCerrar, onGuardado }) => {
    const [nombres, setNombres] = useState("");
    const [apellidos, setApellidos] = useState("");
    const [telefono, setTelefono] = useState("");
    const [guardando, setGuardando] = useState(false);
    const [error, setError] = useState("");

    const enviar = async (e) => {
        e.preventDefault();
        setError("");

        const { primero: primer_nombre, segundo: segundo_nombre } = dividirDosPartes(nombres);
        const { primero: primer_apellido, segundo: segundo_apellido } = dividirDosPartes(apellidos);
        const telLimpio = soloDigitos(telefono).slice(0, 10);

        if (!primer_nombre || !primer_apellido) {
            setError("Debes ingresar al menos el primer nombre y el primer apellido.");
            return;
        }
        if (telLimpio.length < 7 || telLimpio.length > 10) {
            setError("Ingresa un teléfono válido entre 7 y 10 dígitos.");
            return;
        }

        setGuardando(true);
        try {
            await registrarCliente({
                primer_nombre,
                segundo_nombre,
                primer_apellido,
                segundo_apellido,
                telefono: telLimpio,
            });
            await onGuardado();
            onCerrar();
        } catch (err) {
            setError(err.message || "No se pudo registrar el cliente.");
        } finally {
            setGuardando(false);
        }
    };

    return (
        <Modal onCerrar={onCerrar}>
            <div className="cli-modal__cabecera">
                <div className="cli-modal__titulo">
                    <div className="cli-icono-caja">
                        <Icono nombre="person_add" />
                    </div>
                    <div>
                        <h3>Nuevo cliente</h3>
                        <p>Registro de información de contacto</p>
                    </div>
                </div>
                <button type="button" className="cli-btn-icono" onClick={onCerrar} aria-label="Cerrar">
                    <Icono nombre="close" />
                </button>
            </div>

            <form className="cli-form" onSubmit={enviar}>
                {error && (
                    <p className="cli-texto-error" role="alert" style={{ margin: 0 }}>
                        {error}
                    </p>
                )}

                <label className="cli-campo">
                    <span className="cli-campo__etiqueta">Nombres <b>*</b></span>
                    <span className="cli-campo__entrada">
                        <Icono nombre="badge" />
                        <input
                            name="nombres"
                            type="text"
                            value={nombres}
                            onChange={(e) => setNombres(e.target.value)}
                            placeholder="Ej. Carlos Alberto"
                            required
                            autoFocus
                        />
                    </span>
                </label>

                <label className="cli-campo">
                    <span className="cli-campo__etiqueta">Apellidos <b>*</b></span>
                    <span className="cli-campo__entrada">
                        <Icono nombre="person" />
                        <input
                            name="apellidos"
                            type="text"
                            value={apellidos}
                            onChange={(e) => setApellidos(e.target.value)}
                            placeholder="Ej. Méndez Triana"
                            required
                        />
                    </span>
                </label>

                <label className="cli-campo">
                    <span className="cli-campo__etiqueta">Teléfono celular <b>*</b></span>
                    <span className="cli-campo__entrada">
                        <Icono nombre="phone_iphone" />
                        <input
                            name="telefono"
                            type="tel"
                            value={telefono}
                            onChange={(e) => setTelefono(e.target.value)}
                            placeholder="Ej. 3124567890"
                            maxLength={14}
                            required
                        />
                    </span>
                    <small className="cli-campo__ayuda">Máximo 10 dígitos numéricos para contacto del cliente.</small>
                </label>

                <div className="cli-modal__acciones">
                    <button type="button" className="cli-btn cli-btn--texto" onClick={onCerrar} disabled={guardando}>
                        Cancelar
                    </button>
                    <button type="submit" className="cli-btn cli-btn--primario" disabled={guardando}>
                        {guardando ? "Guardando..." : "Guardar cliente"}
                    </button>
                </div>
            </form>
        </Modal>
    );
};

/* ---------- Modal eliminar ---------- */
const ModalEliminar = ({ cliente, onCerrar, onEliminado }) => {
    const [eliminando, setEliminando] = useState(false);
    const [error, setError] = useState("");
    const tieneOrdenes = Number(cliente.total_ordenes || 0) > 0;

    const confirmar = async () => {
        if (tieneOrdenes) return;
        setError("");
        setEliminando(true);
        try {
            await eliminarCliente(cliente.idcliente);
            await onEliminado();
            onCerrar();
        } catch (err) {
            setError(err.message || "No se pudo eliminar el cliente.");
        } finally {
            setEliminando(false);
        }
    };

    return (
        <Modal onCerrar={onCerrar} ancho="md">
            <div className="cli-modal__cabecera">
                <div className="cli-modal__titulo">
                    <div className="cli-icono-caja cli-icono-caja--error">
                        <Icono nombre="delete" />
                    </div>
                    <div>
                        <h3>¿Eliminar cliente creado por error?</h3>
                        <p className="cli-texto-error">Acción de borrado seguro</p>
                    </div>
                </div>
                <button type="button" className="cli-btn-icono" onClick={onCerrar} aria-label="Cerrar">
                    <Icono nombre="close" />
                </button>
            </div>

            <div className="cli-vista-previa">
                <p className="cli-vista-previa__rotulo">Cliente seleccionado</p>
                <p className="cli-vista-previa__nombre">{cliente.nombre_completo_cli}</p>
                <p className="cli-vista-previa__tel">
                    <Icono nombre="phone_iphone" />
                    {formatearTelefono(cliente.telefono_cliente)}
                </p>
            </div>

            {tieneOrdenes ? (
                <p className="cli-aviso cli-texto-error">
                    Este cliente ya tiene {cliente.total_ordenes} orden(es) asociada(s), por lo que no puede
                    eliminarse del sistema.
                </p>
            ) : (
                <p className="cli-aviso">
                    Esta acción solo debe realizarse si el registro fue creado por error o duplicado y no cuenta
                    con órdenes registradas.
                </p>
            )}

            {error && (
                <p className="cli-texto-error" role="alert">
                    {error}
                </p>
            )}

            <div className="cli-modal__acciones">
                <button type="button" className="cli-btn cli-btn--texto" onClick={onCerrar} disabled={eliminando}>
                    Cancelar
                </button>
                {!tieneOrdenes && (
                    <button
                        type="button"
                        className="cli-btn cli-btn--peligro"
                        onClick={confirmar}
                        disabled={eliminando}
                    >
                        <Icono nombre="delete" />
                        {eliminando ? "Eliminando..." : "Sí, eliminar registro"}
                    </button>
                )}
            </div>
        </Modal>
    );
};

/* ---------- Fragmentos repetidos ---------- */
const Telefono = ({ telefono }) => {
    const digitos = soloDigitos(telefono);
    return (
        <div className="cli-telefono">
            <Icono nombre="phone_in_talk" className="cli-texto-secundario" />
            <a href={`tel:${digitos}`}>{formatearTelefono(telefono)}</a>
            {digitos && (
                <a
                    href={`https://wa.me/57${digitos}`}
                    target="_blank"
                    rel="noreferrer"
                    title="Enviar WhatsApp"
                    className="cli-telefono__wa"
                >
                    <Icono nombre="chat" />
                </a>
            )}
        </div>
    );
};

const Acciones = ({ cliente, onEliminar }) => {
    const tieneOrdenes = Number(cliente.total_ordenes || 0) > 0;
    return (
        <div className="cli-acciones">
            <button
                type="button"
                className="cli-btn-accion cli-btn-accion--eliminar"
                onClick={() => onEliminar(cliente)}
                title={tieneOrdenes ? "Tiene órdenes registradas" : "Eliminar cliente sin órdenes"}
            >
                <Icono nombre="delete" />
                Eliminar
            </button>
        </div>
    );
};

/* ---------- Página ---------- */
const Clientes = () => {
    const [clientes, setClientes] = useState([]);
    const [cargando, setCargando] = useState(true);
    const [error, setError] = useState("");
    const [busqueda, setBusqueda] = useState("");
    const [modalCrear, setModalCrear] = useState(false);
    const [eliminando, setEliminando] = useState(null);

    const cargar = useCallback(async () => {
        setCargando(true);
        setError("");
        try {
            const data = await obtenerClientes();
            setClientes(Array.isArray(data) ? data : []);
        } catch (err) {
            setError(err.message || "No se pudo cargar el directorio de clientes.");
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

    const termino = busqueda.trim().toLowerCase();
    const terminoDigitos = soloDigitos(busqueda);
    const filtrados = clientes.filter((c) => {
        const nombre = (c.nombre_completo_cli || "").toLowerCase();
        const tel = soloDigitos(c.telefono_cliente);
        return (
            !termino ||
            nombre.includes(termino) ||
            (terminoDigitos && tel.includes(terminoDigitos))
        );
    });

    return (
        <section className="cli-pagina">
            <div className="cli-encabezado">
                <div className="cli-encabezado__texto">
                    <div className="cli-encabezado__titulo">
                        <h1>Directorio y registro de clientes</h1>
                    </div>
                    <p>Registra nuevos clientes y consulta sus datos de contacto e historial de órdenes.</p>
                </div>

                <button type="button" className="cli-btn cli-btn--primario cli-btn--grande" onClick={() => setModalCrear(true)}>
                    <Icono nombre="person_add" />
                    Registrar cliente
                </button>
            </div>

            {error && (
                <div className="cli-vacio" role="alert" style={{ marginBottom: "1rem" }}>
                    <p className="cli-texto-error">{error}</p>
                    <button type="button" className="cli-btn cli-btn--primario" onClick={cargar}>
                        Reintentar
                    </button>
                </div>
            )}

            <div className="cli-busqueda">
                <div className="cli-busqueda__caja">
                    <Icono nombre="search" className="cli-busqueda__lupa" />
                    <input
                        type="text"
                        value={busqueda}
                        onChange={(e) => setBusqueda(e.target.value)}
                        placeholder="Buscar por nombre, apellido o teléfono..."
                        aria-label="Buscar clientes"
                    />
                    {busqueda && (
                        <button type="button" className="cli-busqueda__limpiar" onClick={() => setBusqueda("")} aria-label="Limpiar búsqueda">
                            <Icono nombre="cancel" />
                        </button>
                    )}
                </div>
                <button type="button" className="cli-btn cli-btn--texto" onClick={cargar} disabled={cargando}>
                    <Icono nombre="refresh" />
                    Actualizar
                </button>
            </div>

            <p className="cli-contador">
                Mostrando <strong>{filtrados.length}</strong> {filtrados.length === 1 ? "comensal" : "comensales"} en el sistema
            </p>

            <div className="cli-listado">
                {cargando ? (
                    <div className="cli-vacio">
                        <h3>Cargando clientes...</h3>
                    </div>
                ) : filtrados.length === 0 ? (
                    <div className="cli-vacio">
                        <div className="cli-vacio__icono">
                            <Icono nombre="person_search" />
                        </div>
                        <h3>No se encontraron clientes</h3>
                        <p>No hay resultados que coincidan con la búsqueda. Puedes registrar un nuevo cliente rápidamente.</p>
                        <button type="button" className="cli-btn cli-btn--primario" onClick={() => setModalCrear(true)}>
                            <Icono nombre="person_add" />
                            Registrar nuevo cliente
                        </button>
                    </div>
                ) : (
                    <>
                        <div className="cli-tabla-envoltura">
                            <table className="cli-tabla">
                                <thead>
                                    <tr>
                                        <th>Comensal / cliente</th>
                                        <th>Teléfono celular</th>
                                        <th>Órdenes</th>
                                        <th>Estado</th>
                                        <th className="cli-tabla__derecha">Acciones</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {filtrados.map((c) => (
                                        <tr key={c.idcliente}>
                                            <td>
                                                <div className="cli-persona">
                                                    <div className="cli-avatar">
                                                        {iniciales(c.primer_nombre_cli, c.primer_apellido_cli)}
                                                    </div>
                                                    <span className="cli-persona__nombre">{c.nombre_completo_cli}</span>
                                                </div>
                                            </td>
                                            <td><Telefono telefono={c.telefono_cliente} /></td>
                                            <td>{Number(c.total_ordenes || 0)}</td>
                                            <td>{c.estado_cliente}</td>
                                            <td className="cli-tabla__derecha">
                                                <Acciones cliente={c} onEliminar={setEliminando} />
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        <div className="cli-tarjetas">
                            {filtrados.map((c) => (
                                <article key={c.idcliente} className="cli-tarjeta">
                                    <div className="cli-persona">
                                        <div className="cli-avatar">
                                            {iniciales(c.primer_nombre_cli, c.primer_apellido_cli)}
                                        </div>
                                        <div>
                                            <h4 className="cli-persona__nombre">{c.nombre_completo_cli}</h4>
                                            <small>{Number(c.total_ordenes || 0)} orden(es) • {c.estado_cliente}</small>
                                        </div>
                                    </div>
                                    <Telefono telefono={c.telefono_cliente} />
                                    <Acciones cliente={c} onEliminar={setEliminando} />
                                </article>
                            ))}
                        </div>
                    </>
                )}
            </div>

            {modalCrear && <ModalCliente onCerrar={() => setModalCrear(false)} onGuardado={cargar} />}
            {eliminando && (
                <ModalEliminar
                    cliente={eliminando}
                    onCerrar={() => setEliminando(null)}
                    onEliminado={cargar}
                />
            )}
        </section>
    );
};

export default Clientes;