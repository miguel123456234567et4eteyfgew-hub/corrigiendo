import { Link } from "react-router-dom";
import "./RecuperarClave.css";
import logo from "../../assets/logo.png";
import mascota from "../../assets/mascota.png";

const RecuperarClave = () => {
    return (
        <main className="rec-page">
            <div className="rec-card">
                <aside className="rec-brand">
                    <div className="rec-brand__blob rec-brand__blob--green" />
                    <div className="rec-brand__blob rec-brand__blob--orange" />

                    <div className="rec-brand__top">
                        <div className="rec-brand__head">
                            <img className="rec-brand__logo" src={logo} alt="Logo Artesanos Pizza Laboyana" />
                            <div>
                                <span className="rec-chip">Portal del Colaborador</span>
                            </div>
                        </div>

                        <div className="rec-brand__intro">
                            <h2>¿Dificultades para ingresar?</h2>
                            <p>
                                El cambio de contraseña se realiza desde Configuración una vez iniciada la
                                sesión, o mediante soporte del administrador del sistema.
                            </p>
                        </div>
                    </div>

                    <div className="rec-brand__mascot">
                        <img className="rec-mascot" src={mascota} alt="Chef Artesano - Mascota oficial" />
                    </div>

                    <div className="rec-brand__footer">
                        <span>
                            <span className="material-symbols-outlined">verified_user</span>
                            Acceso seguro interno
                        </span>
                    </div>
                </aside>

                <section className="rec-form-side">
                    <div>
                        <div className="rec-banner">
                            <span className="material-symbols-outlined">lock_reset</span>
                            <div>
                                <h3>Recuperación de credenciales</h3>
                                <p>
                                    La API actual no dispone de envío automático de códigos por correo. Si
                                    olvidaste tu contraseña, comunícate con un administrador; si recuerdas tu
                                    clave actual, puedes actualizarla dentro de Configuración al iniciar sesión.
                                </p>
                            </div>
                        </div>

                        <Link
                            to="/login"
                            className="rec-btn rec-btn--primary"
                            style={{ textDecoration: "none", marginTop: "1.5rem" }}
                        >
                            <span>Volver a iniciar sesión</span>
                            <span className="material-symbols-outlined">arrow_forward</span>
                        </Link>
                    </div>
                </section>
            </div>
        </main>
    );
};

export default RecuperarClave;