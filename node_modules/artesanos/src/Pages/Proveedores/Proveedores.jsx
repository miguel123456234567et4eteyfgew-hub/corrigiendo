import "./Proveedores.css";

const Proveedores = () => {
    return (
        <div className="prv">
            <header className="prv-hero">
                <div>
                    <h1>Gestión de Proveedores</h1>
                    <p>
                        Directorio de proveedores de materias primas, insumos y suministros para Artesanos Pizza Laboyana.
                    </p>
                </div>
            </header>

            <div className="prv-vacio">
                <div className="prv-vacio__icon">
                    <span className="material-symbols-outlined">local_shipping</span>
                </div>
                <h3>Sin datos de proveedores disponibles</h3>
                <p>
                    El servicio de consulta y registro de proveedores aún no está habilitado en la API conectada.
                </p>
            </div>
        </div>
    );
};

export default Proveedores;
