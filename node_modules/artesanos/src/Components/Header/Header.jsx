import { useState } from "react";
import { Link } from "react-router-dom";
import logo from "../../assets/logo.png";
import { obtenerUsuario } from "../../Utils/session";
import { MENU_POR_ROL, RUTA_INICIO } from "../../Config/menu";
import Navbar from "../Navbar/Navbar";
import UserMenu from "../UserMenu/UserMenu";
import MobileDrawer from "../MobileDrawer/MobileDrawer";
import "./Header.css";

const Header = () => {
    const usuario = obtenerUsuario();
    const [drawerAbierto, setDrawerAbierto] = useState(false);

    if (!usuario) return null;

    // El menú depende del rol: admin, cajero, cocinero o mesero
    const menu = MENU_POR_ROL[usuario.rol] ?? [];

    return (
        <>
            <header className="hdr">
                <div className="hdr__bar">
                    <Link to={RUTA_INICIO[usuario.rol]} className="hdr__logo">
                        <img src={logo} alt="" />
                        <span className="hdr__brand">
                            <span className="hdr__brand-name">Artesanos</span>
                            <span className="hdr__brand-sub">Pizza Laboyana</span>
                        </span>
                    </Link>

                    <Navbar menu={menu} />

                    <div className="hdr__actions">
                        <UserMenu usuario={usuario} />
                        <button
                            type="button"
                            className="hdr__burger"
                            aria-label="Abrir menú"
                            onClick={() => setDrawerAbierto(true)}
                        >
                            <span className="material-symbols-outlined">menu</span>
                        </button>
                    </div>
                </div>
            </header>

            <MobileDrawer
                abierto={drawerAbierto}
                onCerrar={() => setDrawerAbierto(false)}
                menu={menu}
                usuario={usuario}
            />
        </>
    );
};

export default Header;