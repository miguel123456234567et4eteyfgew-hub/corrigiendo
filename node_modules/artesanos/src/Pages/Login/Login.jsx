import { useState } from "react";
import "./Login.css";
import logo from "../../assets/logo.png";
import mascota from "../../assets/mascota.png";
import { Link, useNavigate } from "react-router-dom";
import { guardarSesion, normalizarRol } from "../../Utils/session";
import { RUTA_INICIO } from "../../Config/menu";
import { iniciarSesion } from "../../services/authService";

const Login = () => {
    const navigate = useNavigate();
    const [usuario, setUsuario] = useState("");
    const [clave, setClave] = useState("");
    const [recordar, setRecordar] = useState(true);
    const [verClave, setVerClave] = useState(false);
    const [cargando, setCargando] = useState(false);
    const [error, setError] = useState("");

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError("");
        setCargando(true);

        try {
            const respuesta = await iniciarSesion(usuario.trim(), clave);
            guardarSesion(respuesta, recordar);
            const rolNormalizado = normalizarRol(respuesta?.usuario?.rol_usuario);
            const destino = RUTA_INICIO[rolNormalizado] || "/inicio";
            navigate(destino, { replace: true });
        } catch (err) {
            setError(err.message || "Usuario o contraseña incorrectos. Verifica tus credenciales.");
        } finally {
            setCargando(false);
        }
    };

    return (
        <main className="login-page">
            <div className="login-wrap">
                <div className="glow glow--green" />
                <div className="glow glow--orange" />

                <div className="login-card">
                    {/* Lado izquierdo: marca */}
                    <aside className="brand">
                        <div className="brand__pattern">
                            <svg viewBox="0 0 200 200" fill="currentColor">
                                <path d="M45,20 C60,45 80,60 110,65 C85,85 70,115 65,150 C50,120 30,105 5,95 C30,80 40,50 45,20 Z" />
                                <path d="M140,80 C155,100 175,115 195,120 C170,135 160,165 155,190 C140,165 125,150 100,145 C125,130 135,105 140,80 Z" />
                            </svg>
                        </div>

                        <div className="brand__top">
                            <img className="brand__logo" src={logo} alt="Logo Artesanos Pizza Laboyana" />
                            <div>
                                <span className="badge">
                                    <span className="material-symbols-outlined">local_pizza</span>
                                    Artesanos Pizza
                                </span>
                                <p className="brand__name">Artesanos</p>
                                <p className="brand__sub">Pizza Laboyana</p>
                            </div>
                        </div>

                        <div className="mascot">
                            <div className="bubble">
                                <span className="material-symbols-outlined bubble__icon">forum</span>
                                <p>
                                    <strong>¡Buen turno, equipo!</strong> Ingresa con tus credenciales
                                    asignadas para acceder a cocina, caja, servicio o administración.
                                </p>
                                <span className="bubble__notch" />
                            </div>

                            <div className="mascot__img-wrap">
                                <div className="mascot__glow" />
                                <img src={mascota} alt="Mascota Chef Artesanos Pizza Laboyana" />
                            </div>

                            <div className="tag">
                                <span className="material-symbols-outlined">spa</span>
                                <span>100% Masa Madre &amp; Ingredientes Locales</span>
                            </div>
                        </div>

                        <div className="brand__footer">
                            <span>Tradición • Sabor • Familia</span>
                        </div>
                    </aside>

                    {/* Lado derecho: formulario */}
                    <section className="form-side">
                        <div>
                            <header className="form-header">
                                <h1>Iniciar sesión</h1>
                                <p>Ingresa tu correo o usuario asignado para acceder a la plataforma.</p>
                            </header>

                            {error && (
                                <div className="alert" role="alert">
                                    <span className="material-symbols-outlined alert__icon">error</span>
                                    <div className="alert__body">
                                        <p className="alert__title">Fallo de autenticación</p>
                                        <p className="alert__msg">{error}</p>
                                    </div>
                                    <button type="button" className="alert__close" onClick={() => setError("")} aria-label="Cerrar">
                                        <span className="material-symbols-outlined">close</span>
                                    </button>
                                </div>
                            )}

                            <form className="form" onSubmit={handleSubmit}>
                                <div>
                                    <label htmlFor="usuario">Correo electrónico o nombre de usuario</label>
                                    <div className="field">
                                        <span className="material-symbols-outlined field__icon">person</span>
                                        <input
                                            id="usuario"
                                            type="text"
                                            placeholder="Correo electrónico o usuario"
                                            value={usuario}
                                            onChange={(e) => setUsuario(e.target.value)}
                                            required
                                        />
                                    </div>
                                </div>

                                <div>
                                    <label htmlFor="clave">Contraseña</label>
                                    <div className="field">
                                        <span className="material-symbols-outlined field__icon">lock</span>
                                        <input
                                            id="clave"
                                            className="field__input--pass"
                                            type={verClave ? "text" : "password"}
                                            placeholder="Contraseña"
                                            value={clave}
                                            onChange={(e) => setClave(e.target.value)}
                                            required
                                        />
                                        <button
                                            type="button"
                                            className="field__toggle"
                                            title="Mostrar/Ocultar contraseña"
                                            onClick={() => setVerClave((v) => !v)}
                                        >
                                            <span className="material-symbols-outlined">
                                                {verClave ? "visibility_off" : "visibility"}
                                            </span>
                                        </button>
                                    </div>
                                </div>

                                <div className="form__row">
                                    <label className="check">
                                        <input
                                            type="checkbox"
                                            checked={recordar}
                                            onChange={(e) => setRecordar(e.target.checked)}
                                        />
                                        <span>Recordar cuenta</span>
                                    </label>
                                    <span className="secure">
                                        <span className="material-symbols-outlined">lock</span>
                                        Conexión segura
                                    </span>
                                </div>

                                <button className="btn btn--primary" type="submit" disabled={cargando}>
                                    {cargando ? <span className="spinner" aria-label="Cargando" /> : "Iniciar sesión"}
                                </button>

                                <div className="center">
                                    <Link to="/recuperar" className="link">
                                        ¿Olvidaste tu contraseña?
                                    </Link>
                                </div>
                            </form>
                        </div>

                        <p className="copy">© 2026 Artesanos Pizza Laboyana</p>
                    </section>
                </div>
            </div>
        </main>
    );
};

export default Login;