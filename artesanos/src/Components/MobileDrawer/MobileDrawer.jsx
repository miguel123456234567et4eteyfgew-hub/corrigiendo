import { useEffect, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { cerrarSesion } from "../../Utils/session";
import { ETIQUETA_ROL } from "../../Config/menu";
import Avatar from "../Avatar/Avatar";
import "./MobileDrawer.css";

// Menú lateral para móvil y tablet (hasta 1279px)
const MobileDrawer = ({ abierto, onCerrar, menu, usuario }) => {
    const navigate = useNavigate();
    const { pathname } = useLocation();
    const [desplegados, setDesplegados] = useState({}); // { personal: true, ... }

    // Cierra al navegar
    useEffect(() => {
        onCerrar();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [pathname]);

    // Bloquea el scroll del fondo y cierra con Escape
    useEffect(() => {
        if (!abierto) return;
        document.body.style.overflow = "hidden";
        const esc = (e) => {
            if (e.key === "Escape") onCerrar();
        };
        document.addEventListener("keydown", esc);
        return () => {
            document.body.style.overflow = "";
            document.removeEventListener("keydown", esc);
        };
    }, [abierto, onCerrar]);

    const alternar = (id) => setDesplegados((prev) => ({ ...prev, [id]: !prev[id] }));

    const salir = () => {
        cerrarSesion();
        onCerrar();
        navigate("/login", { replace: true });
    };

    const claseLink = ({ isActive }) => `drw__link ${isActive ? "is-active" : ""}`;

    return (
        <>
            <div className={`drw-backdrop ${abierto ? "is-open" : ""}`} onClick={onCerrar} />

            <aside
                className={`drw ${abierto ? "is-open" : ""}`}
                aria-hidden={!abierto}
                aria-label="Menú de navegación"
            >
                <div className="drw__head">
                    <div className="drw__user">
                        <Avatar nombre={usuario.nombre} />
                        <div>
                            <strong>{usuario.nombre}</strong>
                            <span>{ETIQUETA_ROL[usuario.rol] ?? usuario.rol}</span>
                        </div>
                    </div>
                    <button type="button" className="drw__close" aria-label="Cerrar menú" onClick={onCerrar}>
                        <span className="material-symbols-outlined">close</span>
                    </button>
                </div>

                <div className="drw__body">
                    {menu.map((item) =>
                        item.items ? (
                            <div key={item.id}>
                                <button
                                    type="button"
                                    className="drw__link drw__link--btn"
                                    aria-expanded={!!desplegados[item.id]}
                                    onClick={() => alternar(item.id)}
                                >
                                    <span className="drw__label">
                                        <span className="material-symbols-outlined">{item.icon}</span>
                                        <span>{item.label}</span>
                                    </span>
                                    <span
                                        className={`material-symbols-outlined drw__arrow ${
                                            desplegados[item.id] ? "is-open" : ""
                                        }`}
                                    >
                                        expand_more
                                    </span>
                                </button>

                                {desplegados[item.id] && (
                                    <div className="drw__sub">
                                        {item.items.map((sub) => (
                                            <NavLink
                                                key={sub.to}
                                                to={sub.to}
                                                end
                                                className={({ isActive }) =>
                                                    `drw__sublink ${isActive ? "is-active" : ""}`
                                                }
                                            >
                                                {sub.label}
                                            </NavLink>
                                        ))}
                                    </div>
                                )}
                            </div>
                        ) : (
                            <NavLink key={item.id} to={item.to} end className={claseLink}>
                                <span className="drw__label">
                                    <span className="material-symbols-outlined">{item.icon}</span>
                                    <span>{item.label}</span>
                                </span>
                            </NavLink>
                        )
                    )}

                    <div className="drw__account">
                        <p>Mi cuenta</p>
                        <Link to="/perfil" className="drw__link">
                            <span className="drw__label">
                                <span className="material-symbols-outlined">person</span>
                                <span>Ver mi perfil</span>
                            </span>
                        </Link>
                        <Link to="/configuracion" className="drw__link">
                            <span className="drw__label">
                                <span className="material-symbols-outlined">settings</span>
                                <span>Configuración</span>
                            </span>
                        </Link>
                        <button type="button" className="drw__link drw__link--btn drw__link--danger" onClick={salir}>
                            <span className="drw__label">
                                <span className="material-symbols-outlined">logout</span>
                                <span>Cerrar sesión</span>
                            </span>
                        </button>
                    </div>
                </div>

                <div className="drw__foot">
                    <span>Artesanos Pizza</span>
                    <strong>{ETIQUETA_ROL[usuario.rol] ?? usuario.rol}</strong>
                </div>
            </aside>
        </>
    );
};

export default MobileDrawer;
