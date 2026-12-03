import { useEffect, useRef, useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import "./Navbar.css";

// Menú horizontal de escritorio (desde 1280px). En pantallas menores se usa MobileDrawer.
const Navbar = ({ menu }) => {
    const [abierto, setAbierto] = useState(null); // id del desplegable abierto
    const ref = useRef(null);
    const { pathname } = useLocation();
    const [prevPathname, setPrevPathname] = useState(pathname);
    if (prevPathname !== pathname) {
        setPrevPathname(pathname);
        setAbierto(null);
    }

    // Cierra al hacer clic fuera o presionar Escape
    useEffect(() => {
        const fuera = (e) => {
            if (ref.current && !ref.current.contains(e.target)) setAbierto(null);
        };
        const esc = (e) => {
            if (e.key === "Escape") setAbierto(null);
        };
        document.addEventListener("mousedown", fuera);
        document.addEventListener("keydown", esc);
        return () => {
            document.removeEventListener("mousedown", fuera);
            document.removeEventListener("keydown", esc);
        };
    }, []);

    const claseLink = ({ isActive }) => `nav__link ${isActive ? "is-active" : ""}`;
    const claseSub = ({ isActive }) => `nav__sub ${isActive ? "is-active" : ""}`;

    return (
        <nav className="nav" ref={ref} aria-label="Navegación principal">
            {menu.map((item) =>
                item.items ? (
                    <div className="nav__drop" key={item.id}>
                        <button
                            type="button"
                            className={`nav__link ${item.items.some((s) => pathname === s.to || pathname.startsWith(`${s.to}/`))
                                    ? "is-active"
                                    : ""
                                } ${abierto === item.id ? "is-open" : ""}`}
                            aria-expanded={abierto === item.id}
                            aria-haspopup="true"
                            onClick={() => setAbierto(abierto === item.id ? null : item.id)}
                        >
                            <span className="material-symbols-outlined">{item.icon}</span>
                            <span>{item.label}</span>
                            <span className="material-symbols-outlined nav__arrow">expand_more</span>
                        </button>

                        {abierto === item.id && (
                            <div className="nav__menu">
                                {item.items.map((sub) => (
                                    <NavLink key={sub.to} to={sub.to} end className={claseSub}>
                                        <span className="material-symbols-outlined">{sub.icon}</span>
                                        <span>{sub.label}</span>
                                    </NavLink>
                                ))}
                            </div>
                        )}
                    </div>
                ) : (
                    <NavLink key={item.id} to={item.to} end className={claseLink}>
                        <span className="material-symbols-outlined">{item.icon}</span>
                        <span>{item.label}</span>
                    </NavLink>
                )
            )}
        </nav>
    );
};

export default Navbar;