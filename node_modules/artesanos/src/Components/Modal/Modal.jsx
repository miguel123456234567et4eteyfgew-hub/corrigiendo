import { useEffect } from "react";
import "./Modal.css";

// Ventana modal reutilizable: se cierra con Escape o al tocar el fondo y bloquea el scroll de la página.
// "onCerrar" debe ser estable (useCallback) para no reiniciar los listeners en cada render.
// ancho: "sm" | "md" | "lg".  etiqueta: id del título (para lectores de pantalla).
const Modal = ({ onCerrar, ancho = "md", etiqueta, children }) => {
    useEffect(() => {
        const esc = (e) => e.key === "Escape" && onCerrar();
        document.addEventListener("keydown", esc);
        document.body.style.overflow = "hidden";
        return () => {
            document.removeEventListener("keydown", esc);
            document.body.style.overflow = "";
        };
    }, [onCerrar]);

    return (
        <div
            className="mdl"
            role="dialog"
            aria-modal="true"
            aria-labelledby={etiqueta}
            onMouseDown={(e) => e.target === e.currentTarget && onCerrar()}
        >
            <div className={`mdl__box mdl__box--${ancho}`}>{children}</div>
        </div>
    );
};

export default Modal;
