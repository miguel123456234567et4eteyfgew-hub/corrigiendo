import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import mascota from "../../assets/mascota.png";
import { obtenerUsuario } from "../../Utils/session";
import { ETIQUETA_ROL, RUTA_INICIO } from "../../Config/menu";
import { formatearCedula } from "../../Utils/formato";
import { cambiarContrasenia, obtenerPerfil } from "../../services/authService";
import "./Configuracion.css";

const Tarjeta = ({ icono, tono, titulo, descripcion, accion, compacta, children }) => (
    <section className={`cfg-card ${compacta ? "cfg-card--compacta" : ""}`}>
        <header className="cfg-card__head">
            <div className="cfg-card__title">
                <div className={`cfg-card__icon cfg-card__icon--${tono}`}>
                    <span className="material-symbols-outlined">{icono}</span>
                </div>
                <div>
                    <h2>{titulo}</h2>
                    <p>{descripcion}</p>
                </div>
            </div>
            {accion}
        </header>
        {children}
    </section>
);

const ClaveInput = ({ id, valor, onCambio, placeholder, autoComplete }) => {
    const [ver, setVer] = useState(false);
    return (
        <div className="cfg-input-wrap">
            <input
                id={id}
                type={ver ? "text" : "password"}
                className="cfg-input cfg-input--sm cfg-input--right"
                placeholder={placeholder}
                autoComplete={autoComplete}
                value={valor}
                onChange={(e) => onCambio(e.target.value)}
            />
            <button
                type="button"
                className="cfg-eye"
                aria-label="Ver u ocultar contraseña"
                onClick={() => setVer((v) => !v)}
            >
                <span className="material-symbols-outlined">{ver ? "visibility_off" : "visibility"}</span>
            </button>
        </div>
    );
};

const Configuracion = () => {
    const usuario = obtenerUsuario();
    const [perfil, setPerfil] = useState(null);
    const [claveNueva, setClaveNueva] = useState("");
    const [confirmarClave, setConfirmarClave] = useState("");
    const [guardandoClave, setGuardandoClave] = useState(false);
    const [avisoClave, setAvisoClave] = useState(null);

    useEffect(() => {
        let activo = true;
        obtenerPerfil()
            .then((data) => {
                if (activo) setPerfil(data);
            })
            .catch(() => {
                // Usa los datos de sesión si no está disponible la consulta extendida
            });
        return () => {
            activo = false;
        };
    }, []);

    if (!usuario) return null;

    const rol = ETIQUETA_ROL[usuario.rol] ?? perfil?.rol_usuario ?? usuario.rol;
    const rutaInicio = RUTA_INICIO[usuario.rol] || "/inicio";
    const nombres =
        [perfil?.primer_nombre_trab, perfil?.segundo_nombre_trab].filter(Boolean).join(" ") ||
        perfil?.nombre_completo ||
        usuario.nombre;
    const apellidos =
        [perfil?.primer_apellido_trab, perfil?.segundo_apellido_trab].filter(Boolean).join(" ") || "—";

    const cambiarClave = async (e) => {
        e.preventDefault();
        setAvisoClave(null);

        if (claveNueva.length < 6) {
            setAvisoClave({
                tipo: "error",
                texto: "La nueva contraseña debe tener al menos 6 caracteres.",
            });
            return;
        }
        if (claveNueva !== confirmarClave) {
            setAvisoClave({ tipo: "error", texto: "Las contraseñas no coinciden." });
            return;
        }

        setGuardandoClave(true);
        try {
            const resp = await cambiarContrasenia(claveNueva);
            setClaveNueva("");
            setConfirmarClave("");
            setAvisoClave({
                tipo: "ok",
                texto: resp?.mensaje || "Contraseña actualizada correctamente.",
            });
        } catch (err) {
            setAvisoClave({
                tipo: "error",
                texto: err.message || "No se pudo actualizar la contraseña.",
            });
        } finally {
            setGuardandoClave(false);
        }
    };

    return (
        <div className="cfg">
            <div className="cfg-top">
                <div className="cfg-top__text">
                    <nav className="cfg-crumbs" aria-label="Ruta de navegación">
                        <Link to={rutaInicio}>Sistema interno</Link>
                        <span aria-hidden="true">/</span>
                        <Link to="/perfil">Perfil</Link>
                        <span aria-hidden="true">/</span>
                        <span className="cfg-crumbs__actual" aria-current="page">
                            Configuración
                        </span>
                    </nav>

                    <h1>
                        Configuración de cuenta
                        <span className="cfg-pill">Seguridad y datos</span>
                    </h1>
                    <p>
                        Consulta tu información registrada y actualiza tu contraseña de acceso al sistema de{" "}
                        <strong>Artesanos Pizza Laboyana</strong>.
                    </p>
                </div>

                <Link to={rutaInicio} className="cfg-back">
                    <span className="material-symbols-outlined">arrow_back</span>
                    <span>Volver al panel</span>
                </Link>
            </div>

            <div className="cfg-grid">
                <div className="cfg-col">
                    <Tarjeta
                        icono="person"
                        tono="orange"
                        titulo="Datos de identificación personal"
                        descripcion="Información base del colaborador registrada en el sistema"
                        accion={<span className="cfg-note-pill">Solo lectura</span>}
                    >
                        <div className="cfg-fields">
                            <div className="cfg-field">
                                <label htmlFor="cedula">
                                    <span>Documento de identidad</span>
                                    <em>Identificador único</em>
                                </label>
                                <div className="cfg-input-wrap">
                                    <span className="material-symbols-outlined cfg-icon-left">badge</span>
                                    <input
                                        id="cedula"
                                        type="text"
                                        className="cfg-input cfg-input--left cfg-input--readonly"
                                        value={formatearCedula(perfil?.idcedula || usuario.idcedula)}
                                        readOnly
                                    />
                                </div>
                            </div>

                            <div className="cfg-field">
                                <label htmlFor="cargo">
                                    <span>Cargo / Rol</span>
                                </label>
                                <div className="cfg-input-wrap">
                                    <span className="material-symbols-outlined cfg-icon-left cfg-icon-left--brand">
                                        work
                                    </span>
                                    <input
                                        id="cargo"
                                        type="text"
                                        className="cfg-input cfg-input--left cfg-input--cargo"
                                        value={perfil?.cargo_trabajador || rol}
                                        disabled
                                    />
                                </div>
                            </div>

                            <div className="cfg-field">
                                <label htmlFor="nombres">
                                    <span>Nombres registrados</span>
                                </label>
                                <input
                                    id="nombres"
                                    type="text"
                                    className="cfg-input cfg-input--readonly"
                                    value={nombres}
                                    readOnly
                                />
                            </div>

                            <div className="cfg-field">
                                <label htmlFor="apellidos">
                                    <span>Apellidos registrados</span>
                                </label>
                                <input
                                    id="apellidos"
                                    type="text"
                                    className="cfg-input cfg-input--readonly"
                                    value={apellidos}
                                    readOnly
                                />
                            </div>
                        </div>
                    </Tarjeta>

                    <Tarjeta
                        icono="mail"
                        tono="amber"
                        titulo="Información de contacto y sede"
                        descripcion="Para actualizar datos personales o sede asignada comunícate con Administración"
                    >
                        <div className="cfg-fields">
                            <div className="cfg-field">
                                <label htmlFor="correo">
                                    <span>Correo electrónico registrado</span>
                                </label>
                                <div className="cfg-input-wrap">
                                    <span className="material-symbols-outlined cfg-icon-left">alternate_email</span>
                                    <input
                                        id="correo"
                                        type="text"
                                        className="cfg-input cfg-input--left cfg-input--readonly"
                                        value={perfil?.correo_trabajador || "No disponible"}
                                        readOnly
                                    />
                                </div>
                            </div>
                            <div className="cfg-field">
                                <label htmlFor="sede">
                                    <span>Sede asignada vigente</span>
                                </label>
                                <div className="cfg-input-wrap">
                                    <span className="material-symbols-outlined cfg-icon-left">store</span>
                                    <input
                                        id="sede"
                                        type="text"
                                        className="cfg-input cfg-input--left cfg-input--readonly"
                                        value={perfil?.sede_actual || "Sin asignación vigente"}
                                        readOnly
                                    />
                                </div>
                            </div>
                        </div>
                    </Tarjeta>
                </div>

                <div className="cfg-col">
                    <Tarjeta
                        compacta
                        icono="lock"
                        tono="red"
                        titulo="Credenciales de acceso"
                        descripcion="Actualiza tu contraseña de ingreso"
                    >
                        <form className="cfg-stack" onSubmit={cambiarClave}>
                            <div className="cfg-field">
                                <label htmlFor="usuario">
                                    <span>Usuario de sistema</span>
                                </label>
                                <div className="cfg-input-wrap">
                                    <span className="cfg-at">@</span>
                                    <input
                                        id="usuario"
                                        type="text"
                                        className="cfg-input cfg-input--sm cfg-input--at cfg-input--readonly"
                                        value={perfil?.nombre_usuario || usuario.nombre_usuario || usuario.usuario || ""}
                                        readOnly
                                    />
                                </div>
                            </div>

                            <div className="cfg-field cfg-field--sep">
                                <label htmlFor="claveNueva">
                                    <span>Nueva contraseña</span>
                                </label>
                                <ClaveInput
                                    id="claveNueva"
                                    valor={claveNueva}
                                    onCambio={setClaveNueva}
                                    placeholder="Mínimo 6 caracteres"
                                    autoComplete="new-password"
                                />
                            </div>

                            <div className="cfg-field">
                                <label htmlFor="confirmarClave">
                                    <span>Confirmar nueva contraseña</span>
                                </label>
                                <ClaveInput
                                    id="confirmarClave"
                                    valor={confirmarClave}
                                    onCambio={setConfirmarClave}
                                    placeholder="Repite tu nueva contraseña"
                                    autoComplete="new-password"
                                />
                            </div>

                            {avisoClave && (
                                <p
                                    className={`cfg-aviso cfg-aviso--${avisoClave.tipo}`}
                                    role={avisoClave.tipo === "error" ? "alert" : "status"}
                                >
                                    <span className="material-symbols-outlined">
                                        {avisoClave.tipo === "ok" ? "check_circle" : "error"}
                                    </span>
                                    {avisoClave.texto}
                                </p>
                            )}

                            <button type="submit" className="cfg-btn" disabled={guardandoClave}>
                                <span className="material-symbols-outlined">key</span>
                                {guardandoClave ? "Actualizando..." : "Cambiar contraseña"}
                            </button>
                        </form>
                    </Tarjeta>

                    <aside className="cfg-tip">
                        <img src={mascota} alt="Mascota Artesanos Pizza" />
                        <div>
                            <span className="cfg-tip__tag">Seguridad de acceso</span>
                            <h3>Protege tu cuenta</h3>
                            <p>
                                Usa una contraseña segura y distinta para acceder a las terminales operativas
                                del restaurante.
                            </p>
                        </div>
                    </aside>

                    <div className="cfg-save">
                        <Link to={rutaInicio} className="cfg-cancel">
                            Volver al panel principal
                        </Link>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Configuracion;
