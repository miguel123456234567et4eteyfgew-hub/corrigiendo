import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { obtenerUsuario, iniciales } from "../../Utils/session";
import { ETIQUETA_ROL, RUTA_INICIO } from "../../Config/menu";
import { formatearCedula } from "../../Utils/formato";
import { obtenerPerfil } from "../../services/authService";
import "./Perfil.css";

const Seccion = ({ icono, titulo, descripcion, children }) => (
    <section className="prf-card">
        <header className="prf-card__head">
            <div className="prf-card__icon">
                <span className="material-symbols-outlined">{icono}</span>
            </div>
            <div>
                <h3>{titulo}</h3>
                <p>{descripcion}</p>
            </div>
        </header>
        {children}
    </section>
);

const Dato = ({ label, valor, nota, icono, mono, ancho }) => (
    <div className={`prf-dato ${ancho ? "prf-dato--ancho" : ""}`}>
        <span className="prf-dato__label">{label}</span>
        <span className={`prf-dato__valor ${mono ? "is-mono" : ""}`}>
            {icono && <span className="material-symbols-outlined">{icono}</span>}
            <span>{valor || "—"}</span>
        </span>
        {nota && <span className="prf-dato__nota">{nota}</span>}
    </div>
);

const Credencial = ({ icono, label, valor, mono, clave }) => (
    <div className="prf-cred">
        <div className="prf-cred__icon">
            <span className="material-symbols-outlined">{icono}</span>
        </div>
        <div className="prf-cred__text">
            <span className="prf-dato__label">{label}</span>
            <p className={`${mono ? "is-mono" : ""} ${clave ? "is-clave" : ""}`}>{valor || "—"}</p>
        </div>
    </div>
);

const Perfil = () => {
    const usuario = obtenerUsuario();
    const [perfil, setPerfil] = useState(null);
    const [cargando, setCargando] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        let activo = true;
        obtenerPerfil()
            .then((data) => {
                if (activo) setPerfil(data);
            })
            .catch((err) => {
                if (activo) setError(err.message || "No se pudo cargar el perfil completo.");
            })
            .finally(() => {
                if (activo) setCargando(false);
            });
        return () => {
            activo = false;
        };
    }, []);

    if (!usuario) return null;

    const rol = ETIQUETA_ROL[usuario.rol] ?? perfil?.rol_usuario ?? usuario.rol;
    const nombreCompleto = perfil?.nombre_completo || usuario.nombre;
    const nombres =
        [perfil?.primer_nombre_trab, perfil?.segundo_nombre_trab].filter(Boolean).join(" ") ||
        nombreCompleto;
    const apellidos = [perfil?.primer_apellido_trab, perfil?.segundo_apellido_trab]
        .filter(Boolean)
        .join(" ");
    const usuarioRed = `@${perfil?.nombre_usuario || usuario.nombre_usuario || usuario.usuario || ""}`;
    const rutaInicio = RUTA_INICIO[usuario.rol] || "/inicio";

    return (
        <div className="prf">
            <div className="prf-top">
                <div className="prf-top__text">
                    <nav className="prf-crumbs" aria-label="Ruta de navegación">
                        <Link to={rutaInicio}>
                            <span className="material-symbols-outlined">home</span>
                            <span>Inicio</span>
                        </Link>
                        <span aria-hidden="true">/</span>
                        <span className="prf-crumbs__actual" aria-current="page">
                            Perfil de colaborador
                        </span>
                    </nav>
                    <h1>Mi perfil de colaborador</h1>
                    <p>Consulta tu información registrada en el sistema.</p>
                </div>

                <Link to={rutaInicio} className="prf-back">
                    <span className="material-symbols-outlined">arrow_back</span>
                    <span>Volver al panel</span>
                </Link>
            </div>

            {error && (
                <p className="prf-dato__nota" role="alert" style={{ marginBottom: "1rem", color: "#b3261e" }}>
                    {error}
                </p>
            )}

            <section className="prf-hero">
                <div className="prf-hero__glow prf-hero__glow--orange" />
                <div className="prf-hero__glow prf-hero__glow--green" />

                <div className="prf-hero__content">
                    <div className="prf-hero__avatar-wrap">
                        <div className="prf-hero__avatar" aria-hidden="true">
                            {iniciales(nombreCompleto)}
                        </div>
                        <span className="prf-hero__verified" title="Colaborador activo">
                            <span className="material-symbols-outlined">verified</span>
                        </span>
                    </div>

                    <div className="prf-hero__info">
                        <span className="prf-chip">{rol}</span>
                        <h2>{nombreCompleto}</h2>
                        <p>
                            <span className="material-symbols-outlined">store</span>
                            {cargando
                                ? "Consultando sede..."
                                : perfil?.sede_actual || "Sin sede asignada actualmente"}
                        </p>
                    </div>
                </div>
            </section>

            <Seccion
                icono="person"
                titulo="Datos de identificación y contacto"
                descripcion="Información personal registrada para el colaborador"
            >
                <div className="prf-grid">
                    <Dato
                        label="Documento de identidad"
                        valor={formatearCedula(perfil?.idcedula || usuario.idcedula)}
                        mono
                    />
                    <Dato
                        label="Nombres"
                        valor={nombres}
                        nota={perfil?.primer_nombre_trab ? "Primer y segundo nombre" : "Nombre registrado"}
                    />
                    <Dato
                        label="Apellidos"
                        valor={apellidos || "—"}
                        nota="Primer y segundo apellido"
                    />
                    <Dato
                        label="Cargo asignado"
                        valor={perfil?.cargo_trabajador || rol}
                        icono="work"
                    />
                    <Dato
                        label="Correo electrónico"
                        valor={perfil?.correo_trabajador || "No disponible para este perfil"}
                        icono="mail"
                        ancho
                    />
                </div>
            </Seccion>

            <Seccion
                icono="security"
                titulo="Credenciales"
                descripcion="Información de acceso y autenticación en la plataforma"
            >
                <div className="prf-grid prf-grid--tres">
                    <Credencial icono="badge" label="Rol asignado" valor={rol} />
                    <Credencial icono="alternate_email" label="Usuario de acceso" valor={usuarioRed} mono />
                    <Credencial icono="password" label="Clave de acceso" valor="••••••••••••••••" clave />
                </div>
            </Seccion>
        </div>
    );
};

export default Perfil;