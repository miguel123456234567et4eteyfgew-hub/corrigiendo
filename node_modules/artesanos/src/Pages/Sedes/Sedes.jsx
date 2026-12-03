import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
    actualizarSede,
    crearSede,
    eliminarSede,
    obtenerAsignacionesSede,
    obtenerSedes,
} from "../../services/adminService";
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
    const [guardando, setGuardando] = useState(false);
    const [cambiandoId, setCambiandoId] = useState(null);
    const [nombreForm, setNombreForm] = useState("");
    const [estadoForm, setEstadoForm] = useState("Activo");
    const [errorModal, setErrorModal] = useState("");
    const [toast, setToast] = useState(null);

    const cerrarModal = useCallback(() => {
        setModal(null);
        setErrorModal("");
    }, []);
    const avisar = (titulo, mensaje) => setToast({ titulo, mensaje });

    const cargarSedes = useCallback(async () => {
        setCargando(true);
        setError("");
        try {
            const [sedesRes, asignacionesRes] = await Promise.allSettled([
                obtenerSedes(),
                obtenerAsignacionesSede(),
            ]);

            if (sedesRes.status === "rejected" && asignacionesRes.status === "rejected") {
                throw new Error(
                    sedesRes.reason?.message ||
                        asignacionesRes.reason?.message ||
                        "No se pudo consultar la información de sedes."
                );
            }

            if (sedesRes.status === "rejected") {
                setError(
                    sedesRes.reason?.message ||
                        "No se pudo consultar el catálogo completo de sedes."
                );
            } else if (asignacionesRes.status === "rejected") {
                setError(
                    asignacionesRes.reason?.message ||
                        "No se pudieron consultar las asignaciones de personal por sede."
                );
            }

            const catalogo =
                sedesRes.status === "fulfilled" && Array.isArray(sedesRes.value)
                    ? sedesRes.value
                    : [];
            const lista =
                asignacionesRes.status === "fulfilled" && Array.isArray(asignacionesRes.value)
                    ? asignacionesRes.value
                    : [];
            const agrupado = new Map();

            catalogo.forEach((s) => {
                const idNum = Number(s.idsede);
                if (!Number.isFinite(idNum) || idNum <= 0) return;
                agrupado.set(idNum, {
                    id: idNum,
                    nombre: s.nombre_sede,
                    estado: s.estado_sede || "Activo",
                    trabajadores: 0,
                    asignacionesTotales: 0,
                });
            });

            lista.forEach((a) => {
                const idNum = Number(a.idsede);
                if (!Number.isFinite(idNum) || idNum <= 0) return;
                if (!agrupado.has(idNum)) {
                    agrupado.set(idNum, {
                        id: idNum,
                        nombre: a.nombre_sede,
                        estado: a.estado_sede || "Activo",
                        trabajadores: 0,
                        asignacionesTotales: 0,
                    });
                }
                const entry = agrupado.get(idNum);
                entry.asignacionesTotales += 1;
                if (a.situacion_asignacion === "Vigente") {
                    entry.trabajadores += 1;
                }
            });

            setSedes(Array.from(agrupado.values()).sort((a, b) => a.id - b.id));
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

    const abrirModalCrear = () => {
        setNombreForm("");
        setEstadoForm("Activo");
        setErrorModal("");
        setModal({ tipo: "crear" });
    };

    const abrirModalEditar = (sede) => {
        setMenuId(null);
        setNombreForm(sede.nombre || "");
        setEstadoForm(sede.estado === "Inactivo" ? "Inactivo" : "Activo");
        setErrorModal("");
        setModal({ tipo: "editar", sede });
    };

    const confirmarCrear = async (e) => {
        e.preventDefault();
        const nombreLimpio = nombreForm.trim();
        if (nombreLimpio.length < 2) {
            setErrorModal("Ingresa un nombre válido de al menos 2 caracteres.");
            return;
        }
        setGuardando(true);
        setErrorModal("");
        try {
            await crearSede({ nombre_sede: nombreLimpio, estado_sede: estadoForm });
            cerrarModal();
            avisar("Sede registrada", `"${nombreLimpio}" fue creada correctamente.`);
            await cargarSedes();
        } catch (err) {
            setErrorModal(err.message || "No se pudo crear la sede.");
        } finally {
            setGuardando(false);
        }
    };

    const confirmarEditar = async (e) => {
        e.preventDefault();
        const nombreLimpio = nombreForm.trim();
        if (nombreLimpio.length < 2) {
            setErrorModal("Ingresa un nombre válido de al menos 2 caracteres.");
            return;
        }
        setGuardando(true);
        setErrorModal("");
        try {
            await actualizarSede(modal.sede.id, {
                nombre_sede: nombreLimpio,
                estado_sede: estadoForm,
            });
            cerrarModal();
            avisar(
                "Sede actualizada",
                `"${nombreLimpio}" ahora figura con estado ${estadoForm}.`
            );
            await cargarSedes();
        } catch (err) {
            setErrorModal(err.message || "No se pudo actualizar la sede.");
        } finally {
            setGuardando(false);
        }
    };

    const alternarEstadoSede = async (sede) => {
        setMenuId(null);
        const nuevoEstado = sede.estado === "Activo" ? "Inactivo" : "Activo";
        setCambiandoId(sede.id);
        setError("");
        try {
            await actualizarSede(sede.id, {
                nombre_sede: sede.nombre,
                estado_sede: nuevoEstado,
            });
            avisar(
                nuevoEstado === "Inactivo" ? "Sede inactivada" : "Sede activada",
                `"${sede.nombre}" pasó a estar ${nuevoEstado.toLowerCase()}.`
            );
            await cargarSedes();
        } catch (err) {
            setError(err.message || "No se pudo cambiar el estado de la sede.");
        } finally {
            setCambiandoId(null);
        }
    };

    const pedirEliminar = (sede) => {
        setMenuId(null);
        setModal({ tipo: sede.trabajadores > 0 ? "bloqueada" : "eliminar", sede });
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
                        Consulta, registra, actualiza y administra las sucursales y su estado operativo en{" "}
                        <strong>Artesanos Pizza Laboyana</strong>.
                    </p>
                </div>

                <div className="sed-top__acciones">
                    <button type="button" className="sed-btn sed-btn--soft" onClick={() => navigate("/trabajadores")}>
                        <span className="material-symbols-outlined">groups</span>
                        Asignar personal
                    </button>
                    <button type="button" className="sed-nueva" onClick={abrirModalCrear}>
                        <span className="material-symbols-outlined">add</span>
                        Nueva sede
                    </button>
                </div>
            </header>

            <div className="sed-banner">
                <div className="sed-banner__icon">
                    <span className="material-symbols-outlined">info</span>
                </div>
                <p>
                    <strong>Regla de integridad:</strong> solo es posible eliminar sedes que no tengan trabajadores
                    vigentes asignados en este momento.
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
                            <p>Sucursales registradas y colaboradores asignados actualmente</p>
                        </div>
                    </div>
                    <span className="sed-count">
                        {sedes.length} Sede{sedes.length === 1 ? "" : "s"}
                    </span>
                </header>

                {cargando ? (
                    <p className="sed-vacio">Cargando sedes desde el servidor...</p>
                ) : sedes.length === 0 ? (
                    <p className="sed-vacio">No hay sedes registradas en este momento.</p>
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
                                                disabled={cambiandoId === sede.id}
                                                onClick={() => setMenuId(menuId === sede.id ? null : sede.id)}
                                            >
                                                <span className="material-symbols-outlined">more_vert</span>
                                            </button>

                                            {menuId === sede.id && (
                                                <div className="sed-menu__lista">
                                                    <button type="button" onClick={() => abrirModalEditar(sede)}>
                                                        <span className="material-symbols-outlined">edit</span>
                                                        Editar sede
                                                    </button>
                                                    <button type="button" onClick={() => alternarEstadoSede(sede)}>
                                                        <span className="material-symbols-outlined">
                                                            {activa ? "visibility_off" : "visibility"}
                                                        </span>
                                                        {activa ? "Pasar a inactiva" : "Activar sede"}
                                                    </button>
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

            {(modal?.tipo === "crear" || modal?.tipo === "editar") && (
                <Modal
                    onCerrar={cerrarModal}
                    ancho="md"
                    etiqueta={modal.tipo === "editar" ? "sed-editar-titulo" : "sed-crear-titulo"}
                >
                    <header className="sed-modal__head">
                        <div className="sed-modal__title">
                            <div className="sed-modal__icon">
                                <span className="material-symbols-outlined">
                                    {modal.tipo === "editar" ? "edit_location_alt" : "add_business"}
                                </span>
                            </div>
                            <div>
                                <h3 id={modal.tipo === "editar" ? "sed-editar-titulo" : "sed-crear-titulo"}>
                                    {modal.tipo === "editar" ? "Actualizar sede" : "Registrar nueva sede"}
                                </h3>
                                <p>
                                    {modal.tipo === "editar"
                                        ? "Modifica el nombre o estado operativo de la sucursal"
                                        : "Agrega una sucursal operativa al sistema"}
                                </p>
                            </div>
                        </div>
                        <button
                            type="button"
                            className="sed-icon-btn"
                            aria-label="Cerrar"
                            onClick={cerrarModal}
                        >
                            <span className="material-symbols-outlined">close</span>
                        </button>
                    </header>

                    <form
                        className="sed-modal__form"
                        onSubmit={modal.tipo === "editar" ? confirmarEditar : confirmarCrear}
                    >
                        <div className="sed-field">
                            <label htmlFor="sed-nombre">Nombre de la sede *</label>
                            <input
                                id="sed-nombre"
                                type="text"
                                className="sed-input"
                                value={nombreForm}
                                onChange={(e) => setNombreForm(e.target.value)}
                                placeholder="Ej: Sede Centro Comercial"
                                maxLength={100}
                                autoFocus
                                required
                            />
                            <p className="sed-help">
                                Usa un nombre único que permita identificar la sucursal en reportes y asignaciones.
                            </p>
                        </div>

                        <div className="sed-field">
                            <label htmlFor="sed-estado">Estado operativo</label>
                            <select
                                id="sed-estado"
                                className="sed-input"
                                value={estadoForm}
                                onChange={(e) => setEstadoForm(e.target.value)}
                            >
                                <option value="Activo">Activo</option>
                                <option value="Inactivo">Inactivo</option>
                            </select>
                        </div>

                        {errorModal && (
                            <p className="sed-error" role="alert">
                                {errorModal}
                            </p>
                        )}

                        <div className="sed-modal__actions">
                            <button type="button" className="sed-btn sed-btn--ghost" onClick={cerrarModal}>
                                Cancelar
                            </button>
                            <button type="submit" className="sed-btn sed-btn--main" disabled={guardando}>
                                <span className="material-symbols-outlined">check</span>
                                {guardando
                                    ? "Guardando..."
                                    : modal.tipo === "editar"
                                    ? "Guardar cambios"
                                    : "Crear sede"}
                            </button>
                        </div>
                    </form>
                </Modal>
            )}

            {modal?.tipo === "bloqueada" && (
                <Modal onCerrar={cerrarModal} ancho="md" etiqueta="sed-bloq-titulo">
                    <div className="sed-aviso">
                        <div className="sed-aviso__icon sed-aviso__icon--error">
                            <span className="material-symbols-outlined">shield_lock</span>
                        </div>
                        <h3 id="sed-bloq-titulo">No se puede eliminar la sede</h3>
                        <p>
                            La sede <strong>{modal.sede.nombre}</strong> tiene{" "}
                            <strong>{textoTrabajadores(modal.sede.trabajadores)}</strong> en este momento.
                            Finaliza sus asignaciones primero para poder eliminarla.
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
