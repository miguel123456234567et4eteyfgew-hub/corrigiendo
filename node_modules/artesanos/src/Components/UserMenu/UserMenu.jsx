import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { cerrarSesion } from "../../Utils/session";
import { ETIQUETA_ROL } from "../../Config/menu";
import Avatar from "../Avatar/Avatar";
import "./UserMenu.css";

// Avatar del usuario con menú desplegable (perfil, configuración, cerrar sesión)
const UserMenu = ({ usuario }) => {
    const navigate = useNavigate();
    const { pathname } = useLocation();
    const [abierto, setAbierto] = useState(false);
    const ref = useRef(null);
    const [prevPathname, setPrevPathname] = useState(pathname);
    if (prevPathname !== pathname) {
        setPrevPathname(pathname);
        setAbierto(false);
    }

    useEffect(() => {
        const fuera = (e) => {
            if (ref.current && !ref.current.contains(e.target)) setAbierto(false);
        };
        const esc = (e) => {
            if (e.key === "Escape") setAbierto(false);
        };
        document.addEventListener("mousedown", fuera);
        document.addEventListener("keydown", esc);
        return () => {
            document.removeEventListener("mousedown", fuera);
            document.removeEventListener("keydown", esc);
        };
    }, []);

    const salir = () => {
        cerrarSesion();
        navigate("/login", { replace: true });
    };

    const rol = ETIQUETA_ROL[usuario.rol] ?? usuario.rol;

    return (
        <div className="usr" ref={ref}>
            <button
                type="button"
                className="usr__trigger"
                aria-expanded={abierto}
                aria-haspopup="true"
                onClick={() => setAbierto((v) => !v)}
            >
                <Avatar nombre={usuario.nombre} />
                <span className="usr__text">
                    <span className="usr__name">{usuario.nombre}</span>
                    <span className="usr__role">{rol}</span>
                </span>
                <span className={`material-symbols-outlined usr__arrow ${abierto ? "is-open" : ""}`}>
                    expand_more
                </span>
            </button>

            {abierto && (
                <div className="usr__menu">
                    {/* En móvil el nombre no se ve en la barra, así que se muestra aquí */}
                    <div className="usr__info">
                        <p>Conectado como</p>
                        <strong>{usuario.nombre}</strong>
                        <span>{rol}</span>
                    </div>

                    <div className="usr__group">
                        <Link to="/perfil" className="usr__item">
                            <span className="material-symbols-outlined">person</span>
                            <span>Ver mi perfil</span>
                        </Link>
                        <Link to="/configuracion" className="usr__item">
                            <span className="material-symbols-outlined">settings</span>
                            <span>Configuración</span>
                        </Link>
                    </div>

                    <div className="usr__group">
                        <button type="button" className="usr__item usr__item--danger" onClick={salir}>
                            <span className="material-symbols-outlined">logout</span>
                            <span>Cerrar sesión</span>
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};

export default UserMenu;
