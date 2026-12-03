import "material-symbols/outlined.css";
import "./Inicio.css";
import pizza from "../../assets/pizza.png";
import mascota from "../../assets/mascota.png";
import { obtenerUsuario } from "../../Utils/session";

const SELLOS = [
    { icono: "grain", titulo: "Masa madre", detalle: "48 h de reposo", verde: false, lleno: false },
    { icono: "local_fire_department", titulo: "Horno de leña", detalle: "Piedra viva 450°", verde: false, lleno: true },
    { icono: "psychiatry", titulo: "Hierbas vivas", detalle: "Huerta local", verde: true, lleno: false },
];

const Icono = ({ nombre, className = "", lleno = false }) => (
    <span className={`material-symbols-outlined ${lleno ? "ini-lleno" : ""} ${className}`} aria-hidden="true">
        {nombre}
    </span>
);

const Inicio = () => {
    const usuario = obtenerUsuario();
    const primerNombre = usuario?.nombre?.split(" ")[0];

    return (
        <section className="ini-pagina">
            <div className="ini-orbe ini-orbe--primario" aria-hidden="true" />
            <div className="ini-orbe ini-orbe--secundario" aria-hidden="true" />

            <div className="ini-rejilla">
                {/* ---------- Mensaje ---------- */}
                <div className="ini-texto">
                    <div className="ini-saludo">
                        <Icono nombre="favorite" lleno />
                        <span>{primerNombre ? `¡Hola, ${primerNombre}! Nos alegra tenerte aquí` : "¡Hola! Nos alegra tenerte aquí"}</span>
                    </div>

                    <div className="ini-titulo">
                        <h1>
                            Bienvenido a <br />
                            <span className="ini-titulo__marca">Artesanos Pizza</span>
                        </h1>
                        <p className="ini-frase">
                            <span className="ini-frase__linea" aria-hidden="true" />
                            «El sabor de lo hecho con pasión»
                        </p>
                    </div>

                    <div className="ini-esencia">
                        <Icono nombre="local_pizza" className="ini-esencia__icono" />
                        <p>
                            Nacidos con el amor inquebrantable por la{" "}
                            <strong>masa madre viva de fermentación lenta de 48 horas</strong>, los ingredientes más frescos
                            cosechados en el campo laboyano y la alquimia hipnótica de nuestro{" "}
                            <strong>horno de leña a piedra viva</strong>. En cada detalle honramos el tiempo, la paciencia y el
                            arte genuino de transformar harina, agua y fuego en momentos inolvidables.
                        </p>
                    </div>

                    <div className="ini-sellos">
                        {SELLOS.map((s) => (
                            <div key={s.titulo} className="ini-sello">
                                <div className={`ini-sello__icono ${s.verde ? "ini-sello__icono--verde" : ""}`}>
                                    <Icono nombre={s.icono} lleno={s.lleno} />
                                </div>
                                <div className="ini-sello__texto">
                                    <strong className={s.verde ? "ini-texto-secundario" : ""}>{s.titulo}</strong>
                                    <span>{s.detalle}</span>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* ---------- Imagen + anfitrión ---------- */}
                <div className="ini-visual">
                    <div className="ini-foto-envoltura">
                        <div className="ini-aura" aria-hidden="true" />
                        <div className="ini-foto">
                            <img src={pizza} alt="Pizza artesanal recién horneada en horno de leña" />
                            <div className="ini-foto__sombra" aria-hidden="true" />

                            <div className="ini-foto__etiqueta">
                                <span className="ini-punto" />
                                Horneado al momento
                            </div>

                            <div className="ini-foto__pie">
                                <span className="ini-foto__herencia">
                                    <Icono nombre="workspace_premium" lleno />
                                    Herencia gastronómica
                                </span>
                                <span>100% artesanal</span>
                            </div>
                        </div>

                        <div className="ini-anfitrion">
                            <div className="ini-anfitrion__imagen">
                                <img src={mascota} alt="Mascota anfitriona de Artesanos Pizza" />
                            </div>
                            <div className="ini-anfitrion__texto">
                                <span className="ini-anfitrion__rotulo">
                                    <Icono nombre="handshake" />
                                    Tu anfitrión
                                </span>
                                <h2>Maestro Pizzero</h2>
                                <p>«El verdadero secreto es el cariño que le ponemos a cada leño.»</p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
};

export default Inicio;
