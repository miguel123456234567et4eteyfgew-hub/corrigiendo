import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { eliminarSede, obtenerAsignacionesSede } from "../../services/adminService";
import "./Sedes.css";

const textoTrabajadores = (n) =>
    n === 0
        ? "0 colaboradores vigentes"
        : `${n} colaborador${n === 1 ? "" : "es"} vigente${n === 1 ? "" : "s"}`;

const Modal = ({ onCerrar, ancho = "lg", etiqueta, children }) => {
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
            className="sed-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby={etiqueta}
            onMouseDown={(e) => e.target === e.currentTarget && onCerrar()}
        >
            <div className={`sed-modal__box sed-modal__box--${ancho}`}>{children}</div>
        </div>
    );
};

const Sedes = () => {
    const navigate = useNavigate();

    const [sedes, setSedes] = useState([]);
    const [cargando, setCargando] = useState(true);
    const [error, setError] = useState("");
    const [modal, setModal] = useState(null);
    const [menuId, setMenuId] = useState(null);
    const [eliminando, setEliminando] = useState(false);
    const [toast, setToast] = useState(null);

    const cerrarModal = useCallback(() => setModal(null), []);
    const avisar = (titulo, mensaje) => setToast({ titulo, mensaje });

    const cargarSedes = useCallback(async () => {
        setCargando(true);
        setError("");
        try {
            const asignaciones = await obtenerAsignacionesSede();
            const lista = Array.isArray(asignaciones) ? asignaciones : [];
            const agrupado = new Map();

            lista.forEach((a) => {
                if (!agrupado.has(a.idsede)) {
                    agrupado.set(a.idsede, {
                        id: a.idsede,
                        nombre: a.nombre_sede,
                        estado: a.estado_sede || "Activo",
                        trabajadores: 0,
                        asignacionesTotales: 0,
                    });
                }
                const entry = agrupado.get(a.idsede);
                entry.asignacionesTotales += 1;
                if (a.situacion_asignacion === "Vigente") {
                    entry.trabajadores += 1;
                }
            });

            setSedes(Array.from(agrupado.values()));
        } catch (err) {
            setError(err.message || "No se pudo consultar la información de sedes.");
        } finally {
            setCargando(false);
        }
    }, []);

    useEffect(() => {
        const timer = setTimeout(() => {
            cargarSedes();
        }, 0);
        return () => clearTimeout(timer);
    }, [cargarSedes]);

    useEffect(() => {
        if (menuId === null) return;
        const fuera = (e) => !e.target.closest(".sed-menu") && setMenuId(null);
        const esc = (e) => e.key === "Escape" && setMenuId(null);
        document.addEventListener("mousedown", fuera);
        document.addEventListener("keydown", esc);
        return () => {
            document.removeEventListener("mousedown", fuera);
            document.removeEventListener("keydown", esc);
        };
    }, [menuId]);

    useEffect(() => {
        if (!toast) return;
        const id = setTimeout(() => setToast(null), 3500);
        return () => clearTimeout(id);
    }, [toast]);

    const pedirEliminar = (sede) => {
        setMenuId(null);
        setModal({ tipo: sede.asignacionesTotales > 0 ? "bloqueada" : "eliminar", sede });
    };

    const confirmarEliminar = async () => {
        const { sede } = modal;
        setEliminando(true);
        setError("");
        try {
            await eliminarSede(sede.id);
            cerrarModal();
            avisar("Sede eliminada", `"${sede.nombre}" fue removida correctamente.`);
            await cargarSedes();
        } catch (err) {
            cerrarModal();
            setError(err.message || "No se pudo eliminar la sede.");
        } finally {
            setEliminando(false);
        }
    };

    const verTrabajadores = () => {
        cerrarModal();
        navigate("/trabajadores");
    };

    return (
        <div className="sed">
            <header className="sed-top">
                <div className="sed-top__text">
                    <div className="sed-top__title">
                        <h1>Gestión de Sedes</h1>
                    </div>
                    <p>
                        Consulta las sucursales con personal asignado y su estado operativo en{" "}
                        <strong>Artesanos Pizza Laboyana</strong>.
                    </p>
                </div>

                <button type="button" className="sed-nueva" onClick={() => navigate("/trabajadores")}>
                    <span className="material-symbols-outlined">groups</span>
                    Asignar personal
                </button>
            </header>

            <div className="sed-banner">
                <div className="sed-banner__icon">
                    <span className="material-symbols-outlined">info</span>
                </div>
                <p>
                    <strong>Regla de integridad:</strong> solo es posible eliminar sedes sin asignaciones de
                    trabajadores registradas.
                </p>
            </div>

            {error && (
                <div className="sed-banner" role="alert" style={{ borderColor: "#b3261e", color: "#b3261e" }}>
                    <div className="sed-banner__icon">
                        <span className="material-symbols-outlined">error</span>
                    </div>
                    <p>{error}</p>
                </div>
            )}

            <section className="sed-card">
                <header className="sed-card__head">
                    <div className="sed-card__title">
                        <div className="sed-card__icon">
                            <span className="material-symbols-outlined">storefront</span>
                        </div>
                        <div>
                            <h2>Listado de sedes</h2>
                            <p>Sedes activas e historial de asignaciones de personal</p>
                        </div>
                    </div>
                    <span className="sed-count">
                        {sedes.length} Sede{sedes.length === 1 ? "" : "s"}
                    </span>
                </header>

                {cargando ? (
                    <p className="sed-vacio">Cargando sedes desde el servidor...</p>
                ) : sedes.length === 0 ? (
                    <p className="sed-vacio">No hay sedes con asignaciones registradas en este momento.</p>
                ) : (
                    <ul className="sed-lista">
                        {sedes.map((sede) => {
                            const activa = sede.estado === "Activo";
                            return (
                                <li key={sede.id} className="sed-item">
                                    <div className="sed-item__info">
                                        <div className="sed-item__icon">
                                            <span className="material-symbols-outlined">storefront</span>
                                        </div>
                                        <div>
                                            <h3>{sede.nombre}</h3>
                                            <p>
                                                <span className="material-symbols-outlined">
                                                    {sede.trabajadores > 0 ? "groups" : "person_off"}
                                                </span>
                                                {textoTrabajadores(sede.trabajadores)}
                                            </p>
                                        </div>
                                    </div>

                                    <div className="sed-item__acciones">
                                        <span className={`sed-estado ${activa ? "is-on" : "is-off"}`}>
                                            <i />
                                            {sede.estado}
                                        </span>

                                        <div className="sed-menu">
                                            <button
                                                type="button"
                                                className="sed-icon-btn"
                                                title="Opciones de sede"
                                                aria-label={`Opciones de ${sede.nombre}`}
                                                aria-expanded={menuId === sede.id}
                                                aria-haspopup="true"
                                                onClick={() => setMenuId(menuId === sede.id ? null : sede.id)}
                                            >
                                                <span className="material-symbols-outlined">more_vert</span>
                                            </button>

                                            {menuId === sede.id && (
                                                <div className="sed-menu__lista">
                                                    <button type="button" onClick={() => navigate("/trabajadores")}>
                                                        <span className="material-symbols-outlined">groups</span>
                                                        Ver colaboradores
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="is-danger"
                                                        onClick={() => pedirEliminar(sede)}
                                                    >
                                                        <span className="material-symbols-outlined">delete</span>
                                                        Eliminar sede
                                                    </button>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </li>
                            );
                        })}
                    </ul>
                )}
            </section>

            {modal?.tipo === "bloqueada" && (
                <Modal onCerrar={cerrarModal} ancho="md" etiqueta="sed-bloq-titulo">
                    <div className="sed-aviso">
                        <div className="sed-aviso__icon sed-aviso__icon--error">
                            <span className="material-symbols-outlined">shield_lock</span>
                        </div>
                        <h3 id="sed-bloq-titulo">No se puede eliminar la sede</h3>
                        <p>
                            La sede <strong>{modal.sede.nombre}</strong> tiene asignaciones de colaboradores registradas en el historial.
                        </p>
                    </div>
                    <footer className="sed-aviso__pie">
                        <button type="button" className="sed-btn sed-btn--ghost" onClick={cerrarModal}>
                            Entendido
                        </button>
                        <button type="button" className="sed-btn sed-btn--soft" onClick={verTrabajadores}>
                            <span className="material-symbols-outlined">groups</span>
                            Ver trabajadores
                        </button>
                    </footer>
                </Modal>
            )}

            {modal?.tipo === "eliminar" && (
                <Modal onCerrar={cerrarModal} ancho="md" etiqueta="sed-elim-titulo">
                    <div className="sed-aviso">
                        <div className="sed-aviso__icon sed-aviso__icon--error">
                            <span className="material-symbols-outlined">delete_forever</span>
                        </div>
                        <h3 id="sed-elim-titulo">¿Eliminar sede?</h3>
                        <p>
                            Vas a remover <strong>{modal.sede.nombre}</strong> de forma permanente.
                        </p>
                    </div>
                    <footer className="sed-aviso__pie sed-aviso__pie--fila">
                        <button type="button" className="sed-btn sed-btn--ghost" onClick={cerrarModal}>
                            Cancelar
                        </button>
                        <button type="button" className="sed-btn sed-btn--danger" disabled={eliminando} onClick={confirmarEliminar}>
                            <span className="material-symbols-outlined">delete</span>
                            {eliminando ? "Eliminando..." : "Eliminar definitivamente"}
                        </button>
                    </footer>
                </Modal>
            )}

            {toast && (
                <div className="sed-toast" role="status">
                    <div className="sed-toast__icon">
                        <span className="material-symbols-outlined">check_circle</span>
                    </div>
                    <div>
                        <h4>{toast.titulo}</h4>
                        <p>{toast.mensaje}</p>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Sedes;
