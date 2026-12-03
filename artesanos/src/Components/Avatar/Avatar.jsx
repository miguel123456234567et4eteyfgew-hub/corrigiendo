import { iniciales } from "../../Utils/session";
import "./Avatar.css";

// Círculo con las iniciales del usuario. size: "md" (por defecto) o "sm"
const Avatar = ({ nombre, size = "md" }) => {
    return (
        <div className={`avt avt--${size}`} aria-hidden="true">
            {iniciales(nombre)}
        </div>
    );
};

export default Avatar;