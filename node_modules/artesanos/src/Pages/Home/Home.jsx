import { Outlet } from "react-router-dom";
import Header from "../../Components/Header/Header";
import Footer from "../../Components/Footer/Footer";
import "./Home.css";

// Estructura común de las páginas privadas: Header + contenido + Footer
const Home = () => {
    return (
        <div className="lay">
            <Header />
            <main className="lay-main">
                <div className="lay-container">
                    <Outlet />
                </div>
            </main>
            <Footer />
        </div>
    );
};

export default Home;