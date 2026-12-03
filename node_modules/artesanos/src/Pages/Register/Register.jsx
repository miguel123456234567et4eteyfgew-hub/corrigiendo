import { Link } from "react-router-dom";
import "./Register.css";
import logo from "../../assets/logo.png";
import mascota from "../../assets/mascota.png";

const Registro = () => {
    return (
        <main className="reg-page">
            <div className="reg-card">
                <aside className="reg-brand">
                    <div className="reg-brand__blob reg-brand__blob--orange" />
                    <div className="reg-brand__blob reg-brand__blob--green" />

                    <div className="reg-brand__content">
                        <div className="reg-brand__head">
                            <div className="reg-brand__logo">
                                <img src={logo} alt="Logo Artesanos Pizza Laboyana" />
                            </div>
                            <div className="reg-brand__titles">
                                <span className="reg-brand__eyebrow">Portal del Colaborador</span>
                                <span className="reg-brand__name">Artesanos Pizza</span>
                            </div>
                        </div>

                        <div className="reg-brand__welcome">
                            <h2>Registro de colaboradores</h2>
                            <p>
                                Las cuentas del personal se habilitan exclusivamente desde el panel de
                                Administración para garantizar los permisos por rol y sede.
                            </p>
                        </div>

                        <div className="reg-brand__mascot">
                            <div className="reg-mascot">
                                <img src={mascota} alt="Mascota Chef Artesanos Pizza" />
                            </div>
                        </div>
                    </div>

                    <div className="reg-brand__footer">
                        <span className="reg-pill">
                            <span className="material-symbols-outlined">verified_user</span>
                            Acceso interno gestionado por Administración
                        </span>
                    </div>
                </aside>

                <section className="reg-form-side">
                    <div>
                        <header className="reg-header">
                            <h1>Alta de nuevo colaborador</h1>
                            <p>
                                Por seguridad, el registro público no está habilitado. Solicita a un
                                administrador la creación de tu usuario y asignación de sede desde el módulo
                                de Trabajadores.
                            </p>
                        </header>

                        <div className="reg-actions" style={{ marginTop: "2rem" }}>
                            <Link to="/login" className="reg-btn" style={{ textDecoration: "none" }}>
                                <span>Ir a iniciar sesión</span>
                                <span className="material-symbols-outlined reg-btn__arrow">arrow_forward</span>
                            </Link>
                        </div>
                    </div>

                    <p className="reg-copy">© Artesanos Pizza Laboyana • Sistema Interno de Gestión</p>
                </section>
            </div>
        </main>
    );
};

export default Registro;