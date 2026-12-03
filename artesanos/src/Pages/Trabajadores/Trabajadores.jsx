import { useCallback, useEffect, useState } from "react";
import "material-symbols/outlined.css";
import {
    actualizarUsuario,
    asignarSedeTrabajador,
    finalizarAsignacionSede,
    inhabilitarUsuario,
    obtenerAsignacionesSede,
    obtenerCatalogosAdmin,
    obtenerSedes,
    obtenerUsuarios,
    registrarUsuario,
} from "../../services/adminService";
import { CARGO_IDS, ESTADO_TRABAJADOR_IDS, ROL_IDS } from "../../services/catalogos";
import { formatearCedula, formatearTelefono } from "../../Utils/formato";
import "./Trabajadores.css";

const ROLES_CATALOGO = [
    { valor: "Cocinero", label: "Cocineros", opcion: "Cocinero", icono: "outdoor_grill", idRol: ROL_IDS.cocinero, idCargo: CARGO_IDS.cocinero },
    { valor: "Mesero", label: "Meseros", opcion: "Mesero", icono: "room_service", idRol: ROL_IDS.mesero, idCargo: CARGO_IDS.mesero },
    { valor: "Cajero", label: "Cajeros", opcion: "Cajero", icono: "point_of_sale", idRol: ROL_IDS.cajero, idCargo: CARGO_IDS.cajero },
    { valor: "Administrador", label: "Administradores", opcion: "Administrador", icono: "manage_accounts", idRol: ROL_IDS.administrador, idCargo: CARGO_IDS.administrador },
];

const ESTADOS_LABORALES = ["Activo", "Renunció", "Inactivo", "Despedido"];

const normalizarRolUI = (rol = "") => {
    const r = rol.toLowerCase();
    if (r === "cocina" || r === "cocinero") return "Cocinero";
    if (r === "administrador") return "Administrador";
    if (r === "cajero") return "Cajero";
    if (r === "mesero") return "Mesero";
    return rol || "Colaborador";
};

const iniciales = (nombre = "") =>
    nombre
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((p) => p[0]?.toUpperCase() ?? "")
        .join("") || "?";

const infoRol = (rol) =>
    ROLES_CATALOGO.find((r) => r.valor.toLowerCase() === String(rol).toLowerCase()) || ROLES_CATALOGO[0];

const normalizarClaveCatalogo = (valor = "") =>
    String(valor || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .trim()
        .toLowerCase();

const claveEstado = (estado = "") => {
    const e = normalizarClaveCatalogo(estado);
    if (e.includes("renunc")) return "renuncio";
    if (e.includes("desped")) return "despedido";
    if (e.includes("inact")) return "inactivo";
    return "activo";
};

const dividirNombreCompleto = (nombreCompleto = "") => {
    const partes = String(nombreCompleto || "").trim().split(/\s+/).filter(Boolean);
    if (partes.length === 0) return { pNombre: "", sNombre: "", pApellido: "", sApellido: "" };
    if (partes.length === 1) return { pNombre: partes[0], sNombre: "", pApellido: "", sApellido: "" };
    if (partes.length === 2) return { pNombre: partes[0], sNombre: "", pApellido: partes[1], sApellido: "" };
    if (partes.length === 3) return { pNombre: partes[0], sNombre: "", pApellido: partes[1], sApellido: partes[2] };
    return {
        pNombre: partes[0],
        sNombre: partes[1],
        pApellido: partes[2],
        sApellido: partes.slice(3).join(" "),
    };
};

const fechaCorta = (iso) => {
    if (!iso) return "Indefinido";
    const limpio = String(iso).slice(0, 10);
    return limpio.split("-").reverse().join("/");
};

const sedeActual = (t) => t.historial.find((h) => h.activa) || null;

const Icono = ({ nombre, className = "" }) => (
    <span className={`material-symbols-outlined ${className}`} aria-hidden="true">
        {nombre}
    </span>
);

const BadgeEstado = ({ estado }) => (
    <span className={`tra-estado tra-estado--${claveEstado(estado)}`}>
        <span className="tra-estado__punto" />
        {estado || "Activo"}
    </span>
);

const Modal = ({ onCerrar, ancho, children }) => {
    useEffect(() => {
        const alTeclear = (e) => e.key === "Escape" && onCerrar();
        window.addEventListener("keydown", alTeclear);
        return () => window.removeEventListener("keydown", alTeclear);
    }, [onCerrar]);

    return (
        <div className="tra-overlay" onMouseDown={(e) => e.target === e.currentTarget && onCerrar()}>
            <div className={`tra-modal tra-modal--${ancho}`} role="dialog" aria-modal="true">
                {children}
            </div>
        </div>
    );
};

const Dato = ({ rotulo, children }) => (
    <div className="tra-dato">
        <span className="tra-dato__rotulo">{rotulo}</span>
        <div className="tra-dato__valor">{children}</div>
    </div>
);

const ModalNuevoTrabajador = ({ onCerrar, onCreado, rolesCatalogo, cargosCatalogo }) => {
    const [form, setForm] = useState({
        idcedula: "",
        primer_nombre: "",
        segundo_nombre: "",
        primer_apellido: "",
        segundo_apellido: "",
        correo: "",
        telefono: "",
        rolClave: "mesero",
        nombre_usuario: "",
        contrasenia: "",
    });
    const [guardando, setGuardando] = useState(false);
    const [error, setError] = useState("");

    const cambiar = (e) => {
        setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
        setError("");
    };

    const enviar = async (e) => {
        e.preventDefault();
        setError("");
        setGuardando(true);

        try {
            const rolOption = ROLES_CATALOGO.find((r) => r.valor.toLowerCase() === form.rolClave);
            const rolMatch = rolesCatalogo[form.rolClave] ?? ROL_IDS[form.rolClave] ?? ROL_IDS.mesero;
            const cargoMatch = cargosCatalogo[form.rolClave] ?? CARGO_IDS[form.rolClave] ?? CARGO_IDS.mesero;

            await registrarUsuario({
                idcedula: form.idcedula.trim(),
                idcargotrab: cargoMatch,
                correo: form.correo.trim(),
                idestadotrab: ESTADO_TRABAJADOR_IDS.activo,
                primer_nombre: form.primer_nombre.trim(),
                segundo_nombre: form.segundo_nombre.trim(),
                primer_apellido: form.primer_apellido.trim(),
                segundo_apellido: form.segundo_apellido.trim(),
                telefono: form.telefono.replace(/\D/g, ""),
                nombre_usuario: form.nombre_usuario.trim(),
                contrasenia: form.contrasenia,
                idrolusuario: rolMatch,
                rol_nombre: rolOption?.opcion || form.rolClave,
                cargo_nombre: rolOption?.opcion || form.rolClave,
                estado_nombre: "Activo",
            });

            await onCreado();
            onCerrar();
        } catch (err) {
            setError(err.message || "No se pudo registrar el colaborador.");
        } finally {
            setGuardando(false);
        }
    };

    return (
        <Modal onCerrar={onCerrar} ancho="lg">
            <div className="tra-modal__cabecera tra-modal__cabecera--gestion">
                <div className="tra-modal__persona">
                    <div className="tra-avatar-grande">
                        <Icono nombre="person_add" />
                    </div>
                    <div className="tra-modal__textos">
                        <h2>Registrar nuevo colaborador</h2>
                        <p style={{ margin: 0, opacity: 0.85 }}>Alta de trabajador y credenciales de acceso</p>
                    </div>
                </div>
                <button type="button" className="tra-btn-icono" onClick={onCerrar} aria-label="Cerrar">
                    <Icono nombre="close" />
                </button>
            </div>

            <div className="tra-modal__cuerpo">
                <form className="tra-form" onSubmit={enviar}>
                    <div className="tra-form__rejilla">
                        <label className="tra-campo">
                            <span>Cédula *</span>
                            <input name="idcedula" type="text" value={form.idcedula} onChange={cambiar} placeholder="Ej. 1083928123" required autoFocus />
                        </label>
                        <label className="tra-campo">
                            <span>Rol / Cargo *</span>
                            <select name="rolClave" value={form.rolClave} onChange={cambiar} className="tra-input">
                                <option value="mesero">Mesero</option>
                                <option value="cajero">Cajero</option>
                                <option value="cocinero">Cocinero</option>
                                <option value="administrador">Administrador</option>
                            </select>
                        </label>
                        <label className="tra-campo">
                            <span>Primer nombre *</span>
                            <input name="primer_nombre" type="text" value={form.primer_nombre} onChange={cambiar} required />
                        </label>
                        <label className="tra-campo">
                            <span>Segundo nombre</span>
                            <input name="segundo_nombre" type="text" value={form.segundo_nombre} onChange={cambiar} />
                        </label>
                        <label className="tra-campo">
                            <span>Primer apellido *</span>
                            <input name="primer_apellido" type="text" value={form.primer_apellido} onChange={cambiar} required />
                        </label>
                        <label className="tra-campo">
                            <span>Segundo apellido</span>
                            <input name="segundo_apellido" type="text" value={form.segundo_apellido} onChange={cambiar} />
                        </label>
                        <label className="tra-campo">
                            <span>Correo electrónico *</span>
                            <input name="correo" type="email" value={form.correo} onChange={cambiar} required />
                        </label>
                        <label className="tra-campo">
                            <span>Teléfono *</span>
                            <input name="telefono" type="tel" value={form.telefono} onChange={cambiar} placeholder="3101234567" required />
                        </label>
                        <label className="tra-campo">
                            <span>Nombre de usuario *</span>
                            <input name="nombre_usuario" type="text" value={form.nombre_usuario} onChange={cambiar} required />
                        </label>
                        <label className="tra-campo">
                            <span>Contraseña inicial *</span>
                            <input name="contrasenia" type="password" minLength={6} value={form.contrasenia} onChange={cambiar} required />
                        </label>
                    </div>

                    {error && (
                        <div className="tra-aviso" role="alert">
                            <Icono nombre="error" />
                            <span>{error}</span>
                        </div>
                    )}

                    <div className="tra-modal__acciones">
                        <button type="button" className="tra-btn tra-btn--suave" onClick={onCerrar}>
                            Cancelar
                        </button>
                        <button type="submit" className="tra-btn tra-btn--primario tra-btn--grande" disabled={guardando}>
                            <Icono nombre="person_add" />
                            {guardando ? "Registrando..." : "Registrar colaborador"}
                        </button>
                    </div>
                </form>
            </div>
        </Modal>
    );
};

const ModalConsulta = ({ t, onCerrar, onGestionar }) => {
    const rol = infoRol(t.rol);
    const vigente = sedeActual(t);

    return (
        <Modal onCerrar={onCerrar} ancho="md">
            <div className="tra-modal__cabecera tra-modal__cabecera--consulta">
                <div className="tra-modal__persona">
                    <div className="tra-avatar-grande">{iniciales(t.nombreCompleto)}</div>
                    <div className="tra-modal__textos">
                        <div className="tra-fila tra-fila--envolver">
                            <span className="tra-chip tra-chip--primario">Ficha de consulta</span>
                            <BadgeEstado estado={t.estado} />
                        </div>
                        <h2>{t.nombreCompleto}</h2>
                        <div className="tra-modal__sub">
                            <span>{formatearCedula(t.cedula)}</span>
                            <span>•</span>
                            <strong>@{t.username}</strong>
                        </div>
                    </div>
                </div>
                <button type="button" className="tra-btn-icono" onClick={onCerrar} aria-label="Cerrar ficha">
                    <Icono nombre="close" />
                </button>
            </div>

            <div className="tra-modal__cuerpo">
                <section>
                    <h3 className="tra-seccion"><Icono nombre="person" />1. Información del trabajador</h3>
                    <div className="tra-datos">
                        <Dato rotulo="Nombre completo">{t.nombreCompleto}</Dato>
                        <Dato rotulo="Cédula de ciudadanía">{formatearCedula(t.cedula)}</Dato>
                        <Dato rotulo="Cargo / rol">
                            <Icono nombre={rol.icono} className="tra-texto-primario" />
                            {t.rolDetalle}
                        </Dato>
                        <Dato rotulo="Estado laboral"><BadgeEstado estado={t.estado} /></Dato>
                    </div>
                </section>

                <section>
                    <h3 className="tra-seccion"><Icono nombre="account_box" />2. Usuario, contacto y sede actual</h3>
                    <div className="tra-datos">
                        <Dato rotulo="Usuario en sistema">
                            <Icono nombre="alternate_email" className="tra-texto-primario" />
                            <span className="tra-texto-primario">{t.username}</span>
                        </Dato>
                        <Dato rotulo="Correo registrado">{t.email || "—"}</Dato>
                        <Dato rotulo="Teléfono">{t.telefono ? formatearTelefono(t.telefono) : "—"}</Dato>
                        <Dato rotulo="Acceso a software">
                            <span className={`tra-acceso ${t.cuenta ? "tra-acceso--ok" : "tra-acceso--no"}`}>
                                <Icono nombre={t.cuenta ? "check_circle" : "block"} />
                                {t.cuenta ? "Habilitada" : "Inhabilitada"}
                            </span>
                        </Dato>
                        <Dato rotulo="Sede asignada actual">
                            <Icono nombre="store" className={vigente ? "tra-texto-secundario" : ""} />
                            {vigente ? (
                                <span>{vigente.sede} <small>({fechaCorta(vigente.inicio)})</small></span>
                            ) : (
                                <span>Sin asignación activa</span>
                            )}
                        </Dato>
                    </div>
                </section>

                <section className="tra-bloque">
                    <div className="tra-bloque__cabecera">
                        <h3 className="tra-seccion"><Icono nombre="history" />3. Historial de sedes asignadas</h3>
                        <span className="tra-texto-suave">Vigencias registradas</span>
                    </div>
                    {t.historial.length === 0 ? (
                        <p className="tra-texto-suave">Este colaborador no tiene asignaciones de sede registradas.</p>
                    ) : (
                        <div className="tra-pila">
                            {t.historial.map((h) => (
                                <div key={h.idsedetrab} className={`tra-historial ${h.activa ? "tra-historial--activa" : ""}`}>
                                    <div className="tra-fila tra-fila--gap">
                                        <Icono nombre="storefront" className={h.activa ? "tra-texto-secundario" : ""} />
                                        <div>
                                            <strong>{h.sede}</strong>
                                            <span className="tra-texto-suave">
                                                Vigencia: {fechaCorta(h.inicio)} hasta {h.fin ? fechaCorta(h.fin) : "indefinido (actual)"}
                                            </span>
                                        </div>
                                    </div>
                                    <span className={`tra-chip ${h.activa ? "tra-chip--ok" : "tra-chip--neutro"}`}>
                                        {h.activa ? "Asignación vigente" : "Finalizada"}
                                    </span>
                                </div>
                            ))}
                        </div>
                    )}
                </section>
            </div>

            <div className="tra-modal__pie">
                <span className="tra-modal__nota">
                    <Icono nombre="verified" className="tra-texto-secundario" />
                    Información consultada desde el sistema central
                </span>
                <div className="tra-fila tra-fila--gap">
                    <button type="button" className="tra-btn tra-btn--suave" onClick={onCerrar}>Cerrar ficha</button>
                    <button type="button" className="tra-btn tra-btn--primario" onClick={onGestionar}>
                        <Icono nombre="tune" />
                        Ir a gestionar
                    </button>
                </div>
            </div>
        </Modal>
    );
};

const PanelSedes = ({ t, sedesDisponibles, onRecargar }) => {
    const vigente = sedeActual(t);
    const hoy = new Date().toISOString().slice(0, 10);
    const [mostrandoFin, setMostrandoFin] = useState(false);
    const [fechaFin, setFechaFin] = useState(hoy);
    const [idsedeNueva, setIdsedeNueva] = useState(sedesDisponibles[0]?.idsede ? String(sedesDisponibles[0].idsede) : "");
    const [fechaInicioNueva, setFechaInicioNueva] = useState(hoy);
    const [procesando, setProcesando] = useState(false);
    const [mensaje, setMensaje] = useState(null);

    const sedeSeleccionada = idsedeNueva || (sedesDisponibles[0]?.idsede ? String(sedesDisponibles[0].idsede) : "");

    const finalizar = async () => {
        if (!vigente || !fechaFin) return;
        setProcesando(true);
        setMensaje(null);
        try {
            await finalizarAsignacionSede(vigente.idsedetrab, fechaFin);
            setMostrandoFin(false);
            setMensaje({ tipo: "ok", texto: "Asignación de sede finalizada correctamente." });
            await onRecargar();
        } catch (err) {
            setMensaje({ tipo: "error", texto: err.message || "No se pudo finalizar la asignación." });
        } finally {
            setProcesando(false);
        }
    };

    const asignar = async (e) => {
        e.preventDefault();
        if (!sedeSeleccionada) return;
        setProcesando(true);
        setMensaje(null);
        try {
            await asignarSedeTrabajador({
                idcedula: t.cedula,
                idsede: Number(sedeSeleccionada),
                fechainicio: fechaInicioNueva || hoy,
            });
            setMensaje({ tipo: "ok", texto: "Colaborador asignado a la sede correctamente." });
            await onRecargar();
        } catch (err) {
            setMensaje({ tipo: "error", texto: err.message || "No se pudo asignar la sede." });
        } finally {
            setProcesando(false);
        }
    };

    return (
        <div className="tra-pila tra-pila--grande">
            {mensaje && (
                <div className="tra-aviso" role={mensaje.tipo === "error" ? "alert" : "status"}>
                    <Icono nombre={mensaje.tipo === "ok" ? "check_circle" : "error"} />
                    <span>{mensaje.texto}</span>
                </div>
            )}

            {vigente ? (
                <div className="tra-vigente">
                    <div className="tra-vigente__cabecera">
                        <div className="tra-fila tra-fila--gap">
                            <div className="tra-icono-caja tra-icono-caja--ok tra-icono-caja--grande">
                                <Icono nombre="store" />
                            </div>
                            <div>
                                <div className="tra-fila tra-fila--envolver">
                                    <strong className="tra-vigente__titulo">{vigente.sede}</strong>
                                    <span className="tra-chip tra-chip--ok">● Sede vigente activa</span>
                                </div>
                                <span className="tra-texto-suave">
                                    Inicio: <b>{fechaCorta(vigente.inicio)}</b> • Fin:{" "}
                                    <b className="tra-texto-secundario">
                                        {vigente.fin ? fechaCorta(vigente.fin) : "Indefinida / en curso"}
                                    </b>
                                </span>
                            </div>
                        </div>
                        <button
                            type="button"
                            className="tra-btn tra-btn--error-suave"
                            onClick={() => setMostrandoFin((v) => !v)}
                        >
                            <Icono nombre="event_busy" />
                            Finalizar asignación
                        </button>
                    </div>

                    {mostrandoFin && (
                        <div className="tra-subpanel tra-subpanel--error">
                            <div className="tra-bloque__cabecera">
                                <strong className="tra-seccion tra-texto-error">
                                    <Icono nombre="event_available" />
                                    Registrar fecha de fin de asignación
                                </strong>
                                <button type="button" className="tra-enlace tra-enlace--neutro" onClick={() => setMostrandoFin(false)}>
                                    Cancelar
                                </button>
                            </div>
                            <div className="tra-form__rejilla tra-form__rejilla--fin">
                                <label className="tra-campo">
                                    <span>Fecha de cierre en sede *</span>
                                    <input
                                        type="date"
                                        className="tra-input"
                                        value={fechaFin}
                                        onChange={(e) => setFechaFin(e.target.value)}
                                        required
                                    />
                                </label>
                                <div className="tra-fila tra-fila--gap">
                                    <button type="button" className="tra-btn tra-btn--suave" onClick={() => setFechaFin(hoy)}>
                                        Hoy
                                    </button>
                                    <button
                                        type="button"
                                        className="tra-btn tra-btn--error tra-btn--flex"
                                        disabled={procesando}
                                        onClick={finalizar}
                                    >
                                        <Icono nombre="done_all" />
                                        {procesando ? "Procesando..." : "Confirmar finalización"}
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            ) : (
                <div className="tra-sin-sede">
                    <Icono nombre="location_off" />
                    <div>
                        <strong>Sin asignación activa</strong>
                        <span className="tra-texto-suave">Registra una nueva asignación para vincular una sede.</span>
                    </div>
                </div>
            )}

            <form className="tra-bloque tra-pila" onSubmit={asignar}>
                <div className="tra-bloque__cabecera">
                    <h3 className="tra-seccion"><Icono nombre="add_location_alt" />Registrar nueva asignación de sede</h3>
                </div>
                <div className="tra-form__rejilla">
                    <label className="tra-campo">
                        <span>{sedesDisponibles.length ? "Sede de destino *" : "Código de sede *"}</span>
                        {sedesDisponibles.length > 0 ? (
                            <select
                                className="tra-input"
                                value={sedeSeleccionada}
                                onChange={(e) => setIdsedeNueva(e.target.value)}
                                required
                            >
                                {sedesDisponibles.map((s) => (
                                    <option key={s.idsede} value={s.idsede}>
                                        {s.nombre_sede}
                                        {s.estado_sede === "Inactivo" ? " (Inactiva)" : ""}
                                    </option>
                                ))}
                            </select>
                        ) : (
                            <input
                                type="number"
                                className="tra-input"
                                value={idsedeNueva}
                                onChange={(e) => setIdsedeNueva(e.target.value)}
                                placeholder="ID de sede"
                                required
                            />
                        )}
                    </label>
                    <label className="tra-campo">
                        <span>Fecha de inicio *</span>
                        <input
                            type="date"
                            className="tra-input"
                            value={fechaInicioNueva}
                            onChange={(e) => setFechaInicioNueva(e.target.value)}
                            required
                        />
                    </label>
                </div>
                <div className="tra-modal__acciones">
                    <button type="submit" className="tra-btn tra-btn--secundario tra-btn--grande" disabled={procesando}>
                        <Icono nombre="check" />
                        {procesando ? "Asignando..." : "Asignar a sede"}
                    </button>
                </div>
            </form>

            <div className="tra-pila">
                <h3 className="tra-seccion tra-seccion--grande">
                    <Icono nombre="history" className="tra-texto-terciario" />
                    Historial de sedes y vigencias
                </h3>
                {t.historial.length === 0 ? (
                    <p className="tra-texto-suave">Sin registros históricos de asignación.</p>
                ) : (
                    t.historial.map((h) => (
                        <div key={h.idsedetrab} className={`tra-historial tra-historial--grande ${h.activa ? "tra-historial--activa" : ""}`}>
                            <div className="tra-fila tra-fila--gap">
                                <div className={`tra-icono-caja ${h.activa ? "tra-icono-caja--ok" : ""}`}>
                                    <Icono nombre={h.activa ? "store" : "storefront"} />
                                </div>
                                <div>
                                    <div className="tra-fila tra-fila--envolver">
                                        <strong>{h.sede}</strong>
                                        <span className={`tra-chip ${h.activa ? "tra-chip--ok" : "tra-chip--neutro"}`}>
                                            {h.activa ? "Asignación vigente" : "Finalizada"}
                                        </span>
                                    </div>
                                    <span className="tra-texto-suave">
                                        Vigencia: {fechaCorta(h.inicio)} hasta {h.fin ? fechaCorta(h.fin) : "presente (indefinido)"}
                                    </span>
                                </div>
                            </div>
                        </div>
                    ))
                )}
            </div>
        </div>
    );
};

const PanelSeguridad = ({ t, onRecargar }) => {
    const [procesando, setProcesando] = useState(false);
    const [mensaje, setMensaje] = useState(null);

    const inhabilitar = async () => {
        setProcesando(true);
        setMensaje(null);
        try {
            await inhabilitarUsuario(t.idusuario);
            setMensaje({ tipo: "ok", texto: "La cuenta de usuario fue inhabilitada correctamente." });
            await onRecargar();
        } catch (err) {
            setMensaje({ tipo: "error", texto: err.message || "No se pudo inhabilitar la cuenta." });
        } finally {
            setProcesando(false);
        }
    };

    return (
        <div className="tra-bloque tra-bloque--grande tra-pila tra-pila--grande">
            <div className="tra-fila tra-fila--gap tra-fila--arriba">
                <div className={`tra-icono-caja tra-icono-caja--xl ${t.cuenta ? "tra-icono-caja--ok" : "tra-icono-caja--error"}`}>
                    <Icono nombre={t.cuenta ? "lock_open" : "lock"} />
                </div>
                <div className="tra-seguridad__texto">
                    <div className="tra-fila tra-fila--envolver">
                        <h3>Estado de acceso al software</h3>
                        <span className={`tra-chip ${t.cuenta ? "tra-chip--ok" : "tra-chip--error"}`}>
                            {t.cuenta ? "Cuenta habilitada (acceso activo)" : "Cuenta inhabilitada"}
                        </span>
                    </div>
                    <p>
                        Inhabilitar la cuenta impide que el colaborador inicie sesión en la plataforma,
                        conservando intacto su historial operativo y asignaciones de sede.
                    </p>
                </div>
            </div>

            <div className="tra-datos tra-datos--dos">
                <Dato rotulo="Usuario del sistema">
                    <Icono nombre="person" className="tra-texto-primario" />
                    <span className="tra-texto-primario">{t.username}</span>
                </Dato>
                <Dato rotulo="Correo vinculado">{t.email || "—"}</Dato>
            </div>

            {mensaje && (
                <div className="tra-aviso" role={mensaje.tipo === "error" ? "alert" : "status"}>
                    <Icono nombre={mensaje.tipo === "ok" ? "check_circle" : "error"} />
                    <span>{mensaje.texto}</span>
                </div>
            )}

            {t.cuenta && (
                <div className="tra-centrado">
                    <button type="button" className="tra-btn tra-btn--grande tra-btn--error" disabled={procesando} onClick={inhabilitar}>
                        <Icono nombre="block" />
                        {procesando ? "Procesando..." : "Inhabilitar cuenta de usuario"}
                    </button>
                </div>
            )}
        </div>
    );
};

const estadoLaboralTexto = (estadoTexto = "") => {
    const clave = claveEstado(estadoTexto);
    if (clave === "renuncio") return "Renunció";
    if (clave === "inactivo") return "Inactivo";
    if (clave === "despedido") return "Despedido";
    return "Activo";
};

const estadoLaboralId = (estadoTexto = "", estadosCatalogo = {}) => {
    const clave = claveEstado(estadoTexto);
    return estadosCatalogo[clave] ?? ESTADO_TRABAJADOR_IDS[clave] ?? ESTADO_TRABAJADOR_IDS.activo;
};

const buildFormEditar = (t) => {
    const rolInicialClave = ROLES_CATALOGO.some((r) => r.valor.toLowerCase() === String(t.rol).toLowerCase())
        ? String(t.rol).toLowerCase()
        : "mesero";

    return {
        primer_nombre: t.primerNombre || "",
        segundo_nombre: t.segundoNombre || "",
        primer_apellido: t.primerApellido || "",
        segundo_apellido: t.segundoApellido || "",
        correo: t.email || "",
        telefono: t.telefono || "",
        nombre_usuario: t.username || "",
        rolClave: rolInicialClave,
        estado: estadoLaboralTexto(t.estado),
    };
};

const PanelEditarTrabajador = ({ t, rolesCatalogo, cargosCatalogo, estadosCatalogo, onRecargar, onGuardadoExitoso }) => {
    const [form, setForm] = useState(() => buildFormEditar(t));
    const [guardando, setGuardando] = useState(false);
    const [mensaje, setMensaje] = useState(null);

    const cambiar = (e) => {
        setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
        setMensaje(null);
    };

    const guardar = async (e) => {
        e.preventDefault();
        if (!form.primer_nombre.trim() || !form.primer_apellido.trim() || !form.correo.trim()) {
            setMensaje({ tipo: "error", texto: "Primer nombre, primer apellido y correo son obligatorios." });
            return;
        }
        const telefonoDigitos = form.telefono.replace(/\D/g, "");
        if (telefonoDigitos && !/^[0-9]{10}$/.test(telefonoDigitos)) {
            setMensaje({ tipo: "error", texto: "El teléfono debe tener exactamente 10 dígitos numéricos (o déjalo vacío para conservar el actual)." });
            return;
        }

        setGuardando(true);
        setMensaje(null);
        try {
            const rolOption = ROLES_CATALOGO.find((r) => r.valor.toLowerCase() === form.rolClave);
            const rolMatch = rolesCatalogo[form.rolClave] ?? t.idrolusuario ?? ROL_IDS[form.rolClave] ?? ROL_IDS.mesero;
            const cargoMatch = cargosCatalogo[form.rolClave] ?? t.idcargotrab ?? CARGO_IDS[form.rolClave] ?? CARGO_IDS.mesero;
            const estadoMatch = estadoLaboralId(form.estado, estadosCatalogo);

            await actualizarUsuario(t.idusuario, {
                idcargotrab: cargoMatch,
                correo: form.correo.trim(),
                idestadotrab: estadoMatch,
                primer_nombre: form.primer_nombre.trim(),
                segundo_nombre: form.segundo_nombre.trim(),
                primer_apellido: form.primer_apellido.trim(),
                segundo_apellido: form.segundo_apellido.trim(),
                telefono: telefonoDigitos,
                nombre_usuario: form.nombre_usuario.trim(),
                idrolusuario: rolMatch,
                rol_nombre: rolOption?.opcion || form.rolClave,
                cargo_nombre: rolOption?.opcion || form.rolClave,
                estado_nombre: form.estado,
            });

            await onRecargar();
            if (onGuardadoExitoso) {
                onGuardadoExitoso(`Información de ${form.primer_nombre.trim()} ${form.primer_apellido.trim()} actualizada correctamente.`);
            } else {
                setMensaje({ tipo: "ok", texto: "Información del trabajador actualizada correctamente." });
            }
        } catch (err) {
            setMensaje({ tipo: "error", texto: err.message || "No se pudo actualizar la información." });
        } finally {
            setGuardando(false);
        }
    };

    return (
        <form className="tra-form" onSubmit={guardar}>
            {mensaje && (
                <div
                    className="tra-aviso"
                    role={mensaje.tipo === "error" ? "alert" : "status"}
                    style={
                        mensaje.tipo === "ok"
                            ? { background: "rgba(196, 235, 168, 0.55)", color: "#2d4c1e" }
                            : undefined
                    }
                >
                    <Icono nombre={mensaje.tipo === "ok" ? "check_circle" : "error"} />
                    <span>{mensaje.texto}</span>
                </div>
            )}

            <div className="tra-form__rejilla">
                <label className="tra-campo">
                    <span>Cédula de ciudadanía</span>
                    <input type="text" value={t.cedula} disabled />
                </label>
                <label className="tra-campo">
                    <span>Rol / Cargo *</span>
                    <select name="rolClave" value={form.rolClave} onChange={cambiar} className="tra-input">
                        <option value="mesero">Mesero</option>
                        <option value="cajero">Cajero</option>
                        <option value="cocinero">Cocinero</option>
                        <option value="administrador">Administrador</option>
                    </select>
                </label>
                <label className="tra-campo">
                    <span>Primer nombre *</span>
                    <input name="primer_nombre" type="text" value={form.primer_nombre} onChange={cambiar} required />
                </label>
                <label className="tra-campo">
                    <span>Segundo nombre</span>
                    <input name="segundo_nombre" type="text" value={form.segundo_nombre} onChange={cambiar} />
                </label>
                <label className="tra-campo">
                    <span>Primer apellido *</span>
                    <input name="primer_apellido" type="text" value={form.primer_apellido} onChange={cambiar} required />
                </label>
                <label className="tra-campo">
                    <span>Segundo apellido</span>
                    <input name="segundo_apellido" type="text" value={form.segundo_apellido} onChange={cambiar} />
                </label>
                <label className="tra-campo">
                    <span>Correo electrónico *</span>
                    <input name="correo" type="email" value={form.correo} onChange={cambiar} required />
                </label>
                <label className="tra-campo">
                    <span>Teléfono</span>
                    <input name="telefono" type="tel" value={form.telefono} onChange={cambiar} placeholder="3101234567" />
                </label>
                <label className="tra-campo">
                    <span>Nombre de usuario *</span>
                    <input name="nombre_usuario" type="text" value={form.nombre_usuario} onChange={cambiar} required />
                </label>
            </div>

            <div className="tra-bloque tra-pila">
                <span className="tra-campo__rotulo">Estado laboral del trabajador</span>
                <div className="tra-estados">
                    {ESTADOS_LABORALES.map((est) => {
                        const marcado = form.estado === est;
                        const clave = claveEstado(est);
                        return (
                            <label
                                key={est}
                                className={`tra-radio ${marcado ? `tra-radio--marcado tra-radio--${clave}` : ""}`}
                            >
                                <input
                                    type="radio"
                                    name="estado"
                                    value={est}
                                    checked={marcado}
                                    onChange={cambiar}
                                />
                                <div>
                                    <strong>{est}</strong>
                                    <span>{est === "Activo" ? "Laborando" : "Novedad"}</span>
                                </div>
                            </label>
                        );
                    })}
                </div>
            </div>

            <div className="tra-modal__acciones">
                <button type="submit" className="tra-btn tra-btn--primario tra-btn--grande" disabled={guardando}>
                    <Icono nombre="save" />
                    {guardando ? "Guardando..." : "Guardar cambios"}
                </button>
            </div>
        </form>
    );
};

const PESTANAS = [
    { id: "sedes", icono: "store", etiqueta: "1. Asignación de sedes & fechas" },
    { id: "editar", icono: "edit", etiqueta: "2. Actualizar información" },
    { id: "seguridad", icono: "lock_person", etiqueta: "3. Acceso & estado de cuenta" },
];

const ModalGestionar = ({
    t,
    sedesDisponibles,
    rolesCatalogo,
    cargosCatalogo,
    estadosCatalogo,
    tabInicial = "sedes",
    onCerrar,
    onRecargar,
    onGuardadoExitoso,
}) => {
    const [pestana, setPestana] = useState(tabInicial);

    return (
        <Modal onCerrar={onCerrar} ancho="lg">
            <div className="tra-modal__cabecera tra-modal__cabecera--gestion">
                <div className="tra-modal__persona">
                    <div className="tra-avatar-grande">{iniciales(t.nombreCompleto)}</div>
                    <div className="tra-modal__textos">
                        <div className="tra-fila tra-fila--envolver">
                            <span className="tra-chip tra-chip--ok">Gestión de colaborador</span>
                            <h2>{t.nombreCompleto}</h2>
                            <span className="tra-chip tra-chip--rol">{t.rol}</span>
                        </div>
                        <div className="tra-modal__sub">
                            <span>{formatearCedula(t.cedula)}</span>
                            <span>•</span>
                            <span className="tra-fila">
                                <Icono nombre="account_circle" className="tra-texto-primario" />@{t.username}
                            </span>
                            <span>•</span>
                            <BadgeEstado estado={t.estado} />
                        </div>
                    </div>
                </div>
                <button type="button" className="tra-btn-icono" onClick={onCerrar} aria-label="Cerrar modal de gestión">
                    <Icono nombre="close" />
                </button>
            </div>

            <div className="tra-pestanas" role="tablist">
                {PESTANAS.map((p) => (
                    <button
                        key={p.id}
                        type="button"
                        role="tab"
                        aria-selected={pestana === p.id}
                        className={`tra-pestana ${pestana === p.id ? "tra-pestana--activa" : ""}`}
                        onClick={() => setPestana(p.id)}
                    >
                        <Icono nombre={p.icono} />
                        {p.etiqueta}
                    </button>
                ))}
            </div>

            <div className="tra-modal__cuerpo">
                {pestana === "sedes" && <PanelSedes t={t} sedesDisponibles={sedesDisponibles} onRecargar={onRecargar} />}
                {pestana === "editar" && (
                    <PanelEditarTrabajador
                        key={`${t.idusuario}-${t.nombreCompleto}-${t.username}-${t.email}-${t.telefono}-${t.estado}-${t.rol}`}
                        t={t}
                        rolesCatalogo={rolesCatalogo}
                        cargosCatalogo={cargosCatalogo}
                        estadosCatalogo={estadosCatalogo}
                        onRecargar={onRecargar}
                        onGuardadoExitoso={onGuardadoExitoso}
                    />
                )}
                {pestana === "seguridad" && <PanelSeguridad t={t} onRecargar={onRecargar} />}
            </div>

            <div className="tra-modal__pie">
                <span className="tra-modal__nota">Artesanos Pizza Laboyana • Gestión de talento humano</span>
                <button type="button" className="tra-btn tra-btn--suave" onClick={onCerrar}>Cerrar panel</button>
            </div>
        </Modal>
    );
};

const Trabajadores = () => {
    const [trabajadores, setTrabajadores] = useState([]);
    const [sedesDisponibles, setSedesDisponibles] = useState([]);
    const [rolesCatalogo, setRolesCatalogo] = useState({});
    const [cargosCatalogo, setCargosCatalogo] = useState({});
    const [estadosCatalogo, setEstadosCatalogo] = useState({});
    const [cargando, setCargando] = useState(true);
    const [error, setError] = useState("");
    const [avisoExito, setAvisoExito] = useState("");
    const [busqueda, setBusqueda] = useState("");
    const [sede, setSede] = useState("ALL");
    const [rol, setRol] = useState("ALL");
    const [estado, setEstado] = useState("ALL");
    const [consultando, setConsultando] = useState(null);
    const [gestionandoState, setGestionandoState] = useState(null);
    const [creando, setCreando] = useState(false);

    const cargarDatos = useCallback(async () => {
        setCargando(true);
        setError("");
        try {
            const [usuariosRes, asignacionesRes, sedesRes, catalogosRes] = await Promise.all([
                obtenerUsuarios(),
                obtenerAsignacionesSede(),
                obtenerSedes().catch(() => []),
                obtenerCatalogosAdmin().catch(() => null),
            ]);

            const asignaciones = Array.isArray(asignacionesRes) ? asignacionesRes : [];
            const usuarios = Array.isArray(usuariosRes) ? usuariosRes : [];
            const sedesCatalogo = Array.isArray(sedesRes) ? sedesRes : [];

            const mapaSedes = new Map();
            sedesCatalogo.forEach((s) => {
                const idNum = Number(s.idsede);
                if (Number.isFinite(idNum) && idNum > 0 && !mapaSedes.has(idNum)) {
                    mapaSedes.set(idNum, {
                        idsede: idNum,
                        nombre_sede: s.nombre_sede,
                        estado_sede: s.estado_sede || "Activo",
                    });
                }
            });

            const historialPorCedula = new Map();

            asignaciones.forEach((a) => {
                const idNum = Number(a.idsede);
                if (Number.isFinite(idNum) && idNum > 0 && !mapaSedes.has(idNum)) {
                    mapaSedes.set(idNum, {
                        idsede: idNum,
                        nombre_sede: a.nombre_sede,
                        estado_sede: a.estado_sede || "Activo",
                    });
                }
                const lista = historialPorCedula.get(a.idcedula) || [];
                lista.push({
                    idsedetrab: a.idsedetrab,
                    idsede: idNum,
                    sede: a.nombre_sede,
                    inicio: a.fechainicio_sedetrab,
                    fin: a.fechafin_sedetrab,
                    activa: a.situacion_asignacion === "Vigente",
                });
                historialPorCedula.set(a.idcedula, lista);
            });

            const mapaRoles = {};
            const mapaCargos = {};
            const mapaEstados = {};

            if (catalogosRes) {
                (catalogosRes.roles || []).forEach((item) => {
                    const clave = normalizarRolUI(item.nombre).toLowerCase();
                    if (item.id) mapaRoles[clave] = item.id;
                });
                (catalogosRes.cargos || []).forEach((item) => {
                    const clave = normalizarRolUI(item.nombre).toLowerCase();
                    if (item.id) mapaCargos[clave] = item.id;
                });
                (catalogosRes.estadosTrabajador || []).forEach((item) => {
                    const clave = claveEstado(item.nombre);
                    if (item.id) mapaEstados[clave] = item.id;
                });
            }

            const normalizados = usuarios.map((u) => {
                const rolLimpio = normalizarRolUI(u.rol_usuario);
                const rolKey = rolLimpio.toLowerCase();
                if (u.idrolusuario && !mapaRoles[rolKey]) mapaRoles[rolKey] = u.idrolusuario;
                if (u.idcargotrab && !mapaCargos[rolKey]) mapaCargos[rolKey] = u.idcargotrab;
                if (u.idestadotrab && u.estado_trabajador) {
                    const estKey = claveEstado(u.estado_trabajador);
                    if (!mapaEstados[estKey]) mapaEstados[estKey] = u.idestadotrab;
                }

                const partesNombre = dividirNombreCompleto(u.nombre_completo_trab);
                const primerNombre = u.primer_nombre_trab || partesNombre.pNombre;
                const segundoNombre = u.segundo_nombre_trab ?? partesNombre.sNombre;
                const primerApellido = u.primer_apellido_trab || partesNombre.pApellido;
                const segundoApellido = u.segundo_apellido_trab ?? partesNombre.sApellido;

                const estadoUsuarioStr = String(u.estado_usuario ?? "Activo").trim().toLowerCase();
                const cuentaActiva =
                    u.estado_usuario === true ||
                    estadoUsuarioStr === "activo" ||
                    estadoUsuarioStr === "habilitado" ||
                    estadoUsuarioStr === "habilitada";

                return {
                    id: u.idusuario,
                    idusuario: u.idusuario,
                    cedula: u.idcedula,
                    username: u.nombre_usuario,
                    primerNombre,
                    segundoNombre,
                    primerApellido,
                    segundoApellido,
                    telefono: u.telefono_trabajador || u.telefono || "",
                    idrolusuario: u.idrolusuario,
                    idcargotrab: u.idcargotrab,
                    idestadotrab: u.idestadotrab,
                    nombreCompleto:
                        u.nombre_completo_trab ||
                        [primerNombre, segundoNombre, primerApellido, segundoApellido]
                            .filter(Boolean)
                            .join(" "),
                    rol: rolLimpio,
                    rolDetalle: u.cargo_trabajador || rolLimpio,
                    email: u.correo_trabajador,
                    estado: estadoLaboralTexto(u.estado_trabajador || "Activo"),
                    cuenta: cuentaActiva,
                    historial: historialPorCedula.get(u.idcedula) || [],
                };
            });

            setSedesDisponibles(Array.from(mapaSedes.values()));
            setRolesCatalogo(mapaRoles);
            setCargosCatalogo(mapaCargos);
            setEstadosCatalogo(mapaEstados);
            setTrabajadores(normalizados);
        } catch (err) {
            setError(err.message || "No se pudo cargar la lista de trabajadores.");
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

    const gestionando = gestionandoState
        ? trabajadores.find((t) => t.idusuario === gestionandoState.idusuario) || null
        : null;

    const q = busqueda.trim().toLowerCase();
    const visibles = trabajadores.filter((t) => {
        const vigente = sedeActual(t);
        const texto =
            !q ||
            t.nombreCompleto.toLowerCase().includes(q) ||
            String(t.cedula).toLowerCase().includes(q) ||
            t.rol.toLowerCase().includes(q) ||
            t.username.toLowerCase().includes(q) ||
            (t.email || "").toLowerCase().includes(q);
        const porSede = sede === "ALL" || vigente?.sede === sede;
        const porRol = rol === "ALL" || t.rol === rol;
        const porEstado = estado === "ALL" || t.estado === estado;
        return texto && porSede && porRol && porEstado;
    });

    const operativos = trabajadores.filter((t) => t.estado === "Activo").length;
    const novedades = trabajadores.length - operativos;

    const abrirGestion = (e, t, tab = "sedes") => {
        e.stopPropagation();
        setGestionandoState({ idusuario: t.idusuario, tab });
    };

    return (
        <section className="tra-pagina">
            <div className="tra-encabezado">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "1rem", flexWrap: "wrap" }}>
                    <div>
                        <h1>Plantilla de trabajadores</h1>
                        <p>
                            Personal registrado, asignaciones de sede con vigencias temporales y estado de acceso al sistema.
                        </p>
                    </div>
                    <button type="button" className="tra-btn tra-btn--primario tra-btn--grande" onClick={() => setCreando(true)}>
                        <Icono nombre="person_add" />
                        Nuevo colaborador
                    </button>
                </div>

                <div className="tra-metricas">
                    <div className="tra-metrica">
                        <div className="tra-metrica__icono tra-metrica__icono--ok"><Icono nombre="badge" /></div>
                        <div>
                            <span>Personal activo</span>
                            <strong>{operativos} operativos</strong>
                        </div>
                    </div>
                    <div className="tra-metrica">
                        <div className="tra-metrica__icono tra-metrica__icono--error"><Icono nombre="person_off" /></div>
                        <div>
                            <span>Novedades / inactivos</span>
                            <strong>{novedades} {novedades === 1 ? "registro" : "registros"}</strong>
                        </div>
                    </div>
                </div>
            </div>

            {error && (
                <div className="tra-aviso" role="alert" style={{ marginBottom: "1rem" }}>
                    <Icono nombre="error" />
                    <span>{error}</span>
                </div>
            )}

            {avisoExito && (
                <div
                    className="tra-aviso"
                    role="status"
                    style={{ marginBottom: "1rem", background: "rgba(196, 235, 168, 0.55)", color: "#2d4c1e" }}
                >
                    <Icono nombre="check_circle" />
                    <span>{avisoExito}</span>
                </div>
            )}

            <div className="tra-filtros">
                <div className="tra-filtros__izquierda">
                    <div className="tra-buscador">
                        <Icono nombre="search" />
                        <input
                            type="text"
                            value={busqueda}
                            onChange={(e) => setBusqueda(e.target.value)}
                            placeholder="Buscar por nombre, cédula, rol o usuario..."
                            aria-label="Buscar trabajadores"
                        />
                    </div>
                    <div className="tra-select">
                        <select value={sede} onChange={(e) => setSede(e.target.value)} aria-label="Filtrar por sede">
                            <option value="ALL">Todas las sedes</option>
                            {sedesDisponibles.map((s) => (
                                <option key={s.idsede} value={s.nombre_sede}>{s.nombre_sede}</option>
                            ))}
                        </select>
                        <Icono nombre="expand_more" />
                    </div>
                    <div className="tra-select">
                        <select value={rol} onChange={(e) => setRol(e.target.value)} aria-label="Filtrar por rol">
                            <option value="ALL">Todos los roles</option>
                            {ROLES_CATALOGO.map((r) => (
                                <option key={r.valor} value={r.valor}>{r.label}</option>
                            ))}
                        </select>
                        <Icono nombre="expand_more" />
                    </div>
                </div>

                <div className="tra-tabs" role="tablist" aria-label="Filtrar por estado laboral">
                    {[{ valor: "ALL", etiqueta: "Todos" }, ...ESTADOS_LABORALES.map((e) => ({ valor: e, etiqueta: e }))].map((e) => (
                        <button
                            key={e.valor}
                            type="button"
                            role="tab"
                            aria-selected={estado === e.valor}
                            className={`tra-tab ${estado === e.valor ? "tra-tab--activa" : ""}`}
                            onClick={() => setEstado(e.valor)}
                        >
                            {e.etiqueta}
                        </button>
                    ))}
                </div>
            </div>

            <div className="tra-listado">
                {cargando ? (
                    <div className="tra-vacio">
                        <p>Cargando plantilla de trabajadores...</p>
                    </div>
                ) : visibles.length === 0 ? (
                    <div className="tra-vacio">
                        <Icono nombre="person_search" />
                        <h3>No se encontraron trabajadores</h3>
                        <p>
                            {trabajadores.length === 0
                                ? "Aún no hay colaboradores registrados en el sistema."
                                : "Prueba cambiando la búsqueda o los filtros."}
                        </p>
                    </div>
                ) : (
                    <>
                        <div className="tra-tabla-envoltura">
                            <table className="tra-tabla">
                                <thead>
                                    <tr>
                                        <th>Colaborador &amp; cédula</th>
                                        <th>Cargo &amp; especialidad</th>
                                        <th>Sede asignada actual</th>
                                        <th>Correo</th>
                                        <th className="tra-centro">Estado laboral</th>
                                        <th className="tra-centro">Acceso sistema</th>
                                        <th className="tra-derecha">Acciones</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {visibles.map((t) => {
                                        const r = infoRol(t.rol);
                                        const vigente = sedeActual(t);
                                        const ultima = t.historial[0];
                                        const baja = t.estado !== "Activo";
                                        return (
                                            <tr key={t.id} className={baja ? "tra-fila-baja" : ""} onClick={() => setConsultando(t)}>
                                                <td>
                                                    <div className="tra-persona">
                                                        <div className={`tra-avatar tra-avatar--${t.rol.toLowerCase()}`}>{iniciales(t.nombreCompleto)}</div>
                                                        <div>
                                                            <div className="tra-persona__nombre">
                                                                <span className={baja ? "tra-tachado" : ""}>{t.nombreCompleto}</span>
                                                            </div>
                                                            <div className="tra-persona__datos">
                                                                <Icono nombre="pin" />
                                                                {formatearCedula(t.cedula)} <span className="tra-sep">•</span>
                                                                <strong>@{t.username}</strong>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td>
                                                    <span className="tra-cargo">
                                                        <Icono nombre={baja ? "person_off" : r.icono} className={baja ? "" : "tra-texto-primario"} />
                                                        {t.rolDetalle}
                                                    </span>
                                                </td>
                                                <td>
                                                    <div className="tra-sede">
                                                        <strong>
                                                            <Icono nombre={vigente ? "store" : "location_off"} className={vigente ? "tra-texto-secundario" : ""} />
                                                            {vigente ? vigente.sede : "Sin asignación activa"}
                                                        </strong>
                                                        <span className={vigente ? "" : "tra-texto-error"}>
                                                            {vigente
                                                                ? `Desde: ${fechaCorta(vigente.inicio)}`
                                                                : ultima?.fin
                                                                    ? `Fin: ${fechaCorta(ultima.fin)}`
                                                                    : "Sin historial"}
                                                        </span>
                                                    </div>
                                                </td>
                                                <td>
                                                    <div className="tra-contacto">
                                                        <span className="tra-contacto__correo">
                                                            <Icono nombre="mail" />
                                                            {t.email || "—"}
                                                        </span>
                                                    </div>
                                                </td>
                                                <td className="tra-centro"><BadgeEstado estado={t.estado} /></td>
                                                <td className="tra-centro">
                                                    <span className={`tra-acceso ${t.cuenta ? "tra-acceso--texto-ok" : "tra-acceso--texto-no"}`}>
                                                        <Icono nombre={t.cuenta ? "check_circle" : "block"} />
                                                        {t.cuenta ? "Habilitada" : "Inhabilitada"}
                                                    </span>
                                                </td>
                                                <td className="tra-derecha">
                                                    <div className="tra-fila" style={{ justifyContent: "flex-end", gap: "0.5rem" }}>
                                                        <button
                                                            type="button"
                                                            className="tra-btn tra-btn--suave"
                                                            onClick={(e) => abrirGestion(e, t, "editar")}
                                                        >
                                                            <Icono nombre="edit" />
                                                            Editar
                                                        </button>
                                                        <button
                                                            type="button"
                                                            className="tra-btn-gestionar"
                                                            onClick={(e) => abrirGestion(e, t, "sedes")}
                                                        >
                                                            <Icono nombre="tune" />
                                                            Gestionar
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>

                        <div className="tra-tarjetas">
                            {visibles.map((t) => {
                                const vigente = sedeActual(t);
                                const baja = t.estado !== "Activo";
                                return (
                                    <article key={t.id} className="tra-tarjeta" onClick={() => setConsultando(t)}>
                                        <div className="tra-tarjeta__arriba">
                                            <div className="tra-persona">
                                                <div className={`tra-avatar tra-avatar--${t.rol.toLowerCase()}`}>{iniciales(t.nombreCompleto)}</div>
                                                <div>
                                                    <strong className={`tra-persona__nombre ${baja ? "tra-tachado" : ""}`}>{t.nombreCompleto}</strong>
                                                    <div className="tra-persona__datos">
                                                        {formatearCedula(t.cedula)} <span className="tra-sep">•</span> <strong>@{t.username}</strong>
                                                    </div>
                                                </div>
                                            </div>
                                            <BadgeEstado estado={t.estado} />
                                        </div>

                                        <div className="tra-tarjeta__info">
                                            <span><Icono nombre="work" className="tra-texto-primario" />{t.rolDetalle}</span>
                                            <span><Icono nombre="store" className="tra-texto-secundario" />{vigente ? vigente.sede : "Sin asignación activa"}</span>
                                            <span><Icono nombre="mail" className="tra-texto-primario" />{t.email || "—"}</span>
                                        </div>

                                        <div className="tra-tarjeta__pie">
                                            <span className={`tra-acceso ${t.cuenta ? "tra-acceso--texto-ok" : "tra-acceso--texto-no"}`}>
                                                <Icono nombre={t.cuenta ? "check_circle" : "block"} />
                                                {t.cuenta ? "Cuenta habilitada" : "Cuenta inhabilitada"}
                                            </span>
                                            <div className="tra-fila tra-fila--gap">
                                                <button
                                                    type="button"
                                                    className="tra-btn tra-btn--suave"
                                                    onClick={(e) => abrirGestion(e, t, "editar")}
                                                >
                                                    <Icono nombre="edit" />
                                                    Editar
                                                </button>
                                                <button
                                                    type="button"
                                                    className="tra-btn-gestionar"
                                                    onClick={(e) => abrirGestion(e, t, "sedes")}
                                                >
                                                    <Icono nombre="tune" />
                                                    Gestionar
                                                </button>
                                            </div>
                                        </div>
                                    </article>
                                );
                            })}
                        </div>
                    </>
                )}
            </div>

            {consultando && (
                <ModalConsulta
                    t={consultando}
                    onCerrar={() => setConsultando(null)}
                    onGestionar={() => {
                        setGestionandoState({ idusuario: consultando.idusuario, tab: "sedes" });
                        setConsultando(null);
                    }}
                />
            )}
            {gestionando && (
                <ModalGestionar
                    key={`${gestionando.idusuario}-${gestionandoState.tab}`}
                    t={gestionando}
                    sedesDisponibles={sedesDisponibles}
                    rolesCatalogo={rolesCatalogo}
                    cargosCatalogo={cargosCatalogo}
                    estadosCatalogo={estadosCatalogo}
                    tabInicial={gestionandoState.tab}
                    onCerrar={() => setGestionandoState(null)}
                    onRecargar={cargarDatos}
                    onGuardadoExitoso={(msg) => {
                        setGestionandoState(null);
                        setAvisoExito(msg);
                    }}
                />
            )}
            {creando && (
                <ModalNuevoTrabajador
                    onCerrar={() => setCreando(false)}
                    onCreado={cargarDatos}
                    rolesCatalogo={rolesCatalogo}
                    cargosCatalogo={cargosCatalogo}
                />
            )}
        </section>
    );
};

export default Trabajadores;
