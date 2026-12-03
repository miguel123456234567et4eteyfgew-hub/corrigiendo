import "./Footer.css";
const Footer = () => {
    return (
        <footer className="ftr">
            <div className="ftr__brand">
                <span className="material-symbols-outlined">fireplace</span>
                <span>Artesanos Pizza Laboyana — Tradición de Florencia &amp; Masa Madre</span>
            </div>
            <div className="ftr__status">
                <span>Terminal #01 • Horno Principal</span>
                <strong>Red conectada</strong>
            </div>
        </footer>
    );
};

export default Footer;