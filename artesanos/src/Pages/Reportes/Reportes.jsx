import { useCallback, useEffect, useMemo, useState } from "react";
import "material-symbols/outlined.css";
import {
    obtenerAsignacionesSede,
    obtenerRankingClientes,
    obtenerRankingPlatos,
    obtenerReporteVentasMes,
    obtenerSedes,
} from "../../services/adminService";
import { obtenerPlatos } from "../../services/menuService";
import { formatearPesos, formatearTelefono } from "../../Utils/formato";
import "./Reportes.css";

const RADIO = 62;
const CIRCUNFERENCIA = 2 * Math.PI * RADIO;
const COLORES_METODO = ["primario", "secundario", "terciario"];

const mesActualISO = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
};

const rangoDelMes = (ym) => {
    const [anioStr, mesStr] = ym.split("-");
    const anio = Number(anioStr);
    const mes = Number(mesStr);
    const ultimoDia = new Date(anio, mes, 0).getDate();
    return {
        anio,
        mes,
        inicio: `${anioStr}-${mesStr}-01`,
        fin: `${anioStr}-${mesStr}-${String(ultimoDia).padStart(2, "0")}`,
    };
};

const iniciales = (nombre = "") =>
    nombre
        .trim()
        .split(/\s+/)
        .map((p) => p[0])
        .slice(0, 2)
        .join("")
        .toUpperCase() || "?";

const nivelCliente = (ordenes) => {
    const n = Number(ordenes || 0);
    if (n >= 5) return { etiqueta: "VIP", clase: "rep-nivel--vip" };
    if (n >= 2) return { etiqueta: "Frecuente", clase: "rep-nivel--frecuente" };
    return { etiqueta: "Regular", clase: "rep-nivel--regular" };
};

const Icono = ({ nombre, className = "", lleno = false }) => (
    <span className={`material-symbols-outlined ${lleno ? "rep-lleno" : ""} ${className}`} aria-hidden="true">
        {nombre}
    </span>
);

const Posicion = ({ pos }) =>
    pos === 1 ? (
        <div className="rep-pos">
            <span className="rep-pos__num rep-pos__num--oro">#1</span>
            <Icono nombre="workspace_premium" lleno className="rep-texto-terciario" />
        </div>
    ) : (
        <span className={`rep-pos__num ${pos <= 3 ? "rep-pos__num--plata" : "rep-pos__num--base"}`}>#{pos}</span>
    );

const Dona = ({ pagos, totalTexto }) => {
    const tramos = pagos.reduce((acc, p) => {
        const largo = (p.pct / 100) * CIRCUNFERENCIA;
        const acumulado = acc.length === 0 ? 0 : acc[acc.length - 1].siguiente;
        acc.push({ ...p, largo, offset: -acumulado, siguiente: acumulado + largo });
        return acc;
    }, []);

    return (
        <div className="rep-dona">
            <svg viewBox="0 0 160 160" role="img" aria-label="Participación por medio de pago">
                <circle className="rep-dona__fondo" cx="80" cy="80" r={RADIO} fill="none" strokeWidth="20" />
                {tramos.map((p) => (
                    <circle
                        key={p.id}
                        className={`rep-dona__tramo rep-dona__tramo--${p.color}`}
                        cx="80"
                        cy="80"
                        r={RADIO}
                        fill="none"
                        strokeWidth="20"
                        strokeDasharray={`${p.largo} ${CIRCUNFERENCIA}`}
                        strokeDashoffset={p.offset}
                    />
                ))}
            </svg>
            <div className="rep-dona__centro">
                <span>Total</span>
                <strong>{totalTexto}</strong>
                <em>COP</em>
            </div>
        </div>
    );
};

const Reportes = () => {
    const [mesAnio, setMesAnio] = useState(mesActualISO);
    const [sede, setSede] = useState("");
    const [sedes, setSedes] = useState([]);
    const [ventasMes, setVentasMes] = useState([]);
    const [rankingPlatos, setRankingPlatos] = useState([]);
    const [rankingClientes, setRankingClientes] = useState([]);
    const [menuMapa, setMenuMapa] = useState({});
    const [filtroPlatos, setFiltroPlatos] = useState("all");
    const [cargando, setCargando] = useState(true);
    const [error, setError] = useState("");

    const rangoActual = useMemo(() => rangoDelMes(mesAnio), [mesAnio]);

    useEffect(() => {
        Promise.all([
            obtenerSedes().catch(() => []),
            obtenerAsignacionesSede().catch(() => []),
            obtenerPlatos().catch(() => []),
        ])
            .then(([sedesRes, asigRes, menuRes]) => {
                const sedesCat = Array.isArray(sedesRes) ? sedesRes : [];
                const asigs = Array.isArray(asigRes) ? asigRes : [];
                const mapaSedes = new Map();
                sedesCat.forEach((s) => {
                    if (s.idsede && !mapaSedes.has(s.idsede)) {
                        mapaSedes.set(s.idsede, { idsede: String(s.idsede), nombre: s.nombre_sede });
                    }
                });
                asigs.forEach((a) => {
                    if (a.idsede && !mapaSedes.has(a.idsede)) {
                        mapaSedes.set(a.idsede, { idsede: String(a.idsede), nombre: a.nombre_sede });
                    }
                });
                setSedes(Array.from(mapaSedes.values()));

                const platos = Array.isArray(menuRes) ? menuRes : [];
                const mapaMenu = {};
                platos.forEach((p) => {
                    mapaMenu[p._id] = p;
                });
                setMenuMapa(mapaMenu);
            })
            .catch(() => {
                // Ignorar error auxiliar si no hay datos previos
            });
    }, []);

    const cargarReportes = useCallback(async () => {
        setCargando(true);
        setError("");
        try {
            const { anio, mes, inicio, fin } = rangoDelMes(mesAnio);
            const idsede = sede ? Number(sede) : null;

            const [resVentas, resPlatos, resClientes] = await Promise.allSettled([
                obtenerReporteVentasMes({ anio, mes, idsede }),
                obtenerRankingPlatos({ inicio, fin, idsede }),
                obtenerRankingClientes({ inicio, fin, idsede, limite: 10 }),
            ]);

            const errores = [];
            if (resVentas.status === "fulfilled") {
                setVentasMes(Array.isArray(resVentas.value) ? resVentas.value : []);
            } else {
                setVentasMes([]);
                errores.push(resVentas.reason?.message || "ventas del mes");
            }

            if (resPlatos.status === "fulfilled") {
                setRankingPlatos(Array.isArray(resPlatos.value) ? resPlatos.value : []);
            } else {
                setRankingPlatos([]);
                errores.push(resPlatos.reason?.message || "ranking de platos");
            }

            if (resClientes.status === "fulfilled") {
                setRankingClientes(Array.isArray(resClientes.value) ? resClientes.value : []);
            } else {
                setRankingClientes([]);
                errores.push(resClientes.reason?.message || "ranking de clientes");
            }

            if (errores.length > 0) {
                setError(`Algunos indicadores no pudieron cargarse: ${errores.join(" • ")}`);
            }
        } catch (err) {
            setError(err.message || "No se pudieron cargar los reportes.");
        } finally {
            setCargando(false);
        }
    }, [mesAnio, sede]);

    useEffect(() => {
        const timer = setTimeout(() => {
            cargarReportes();
        }, 0);
        return () => clearTimeout(timer);
    }, [cargarReportes]);

    const resumen = useMemo(() => {
        let totalFacturado = 0;
        let cantidadEfectivas = 0;
        let pendientesCantidad = 0;
        let pendientesMonto = 0;
        let canceladasCantidad = 0;
        let canceladasMonto = 0;
        const porMetodo = new Map();

        ventasMes.forEach((row) => {
            const monto = Number(row.total_vendido || 0);
            const cant = Number(row.cantidad_ventas || 0);
            const est = (row.estado_venta || "").toLowerCase();

            if (est.includes("cancel") || est.includes("anul")) {
                canceladasCantidad += cant;
                canceladasMonto += monto;
            } else if (est.includes("pend")) {
                pendientesCantidad += cant;
                pendientesMonto += monto;
            } else {
                totalFacturado += monto;
                cantidadEfectivas += cant;
                const clave = row.metodopago_venta || `Método ${row.idmetodopagoventa || ""}`.trim();
                porMetodo.set(clave, (porMetodo.get(clave) || 0) + monto);
            }
        });

        const ticketPromedio = cantidadEfectivas > 0 ? Math.round(totalFacturado / cantidadEfectivas) : 0;

        const pagos = Array.from(porMetodo.entries())
            .sort((a, b) => b[1] - a[1])
            .map(([etiqueta, monto], idx) => ({
                id: etiqueta,
                etiqueta,
                montoNum: monto,
                monto: formatearPesos(monto),
                pct: totalFacturado > 0 ? (monto / totalFacturado) * 100 : 0,
                color: COLORES_METODO[idx % COLORES_METODO.length],
            }));

        return {
            totalFacturado,
            cantidadEfectivas,
            pendientesCantidad,
            pendientesMonto,
            canceladasCantidad,
            canceladasMonto,
            ticketPromedio,
            pagos,
        };
    }, [ventasMes]);

    const platosEnriquecidos = useMemo(() => {
        const totalIngresosRanking = rankingPlatos.reduce((acc, r) => acc + Number(r.total_ingresos || 0), 0);
        const maxCantidad = rankingPlatos.reduce((acc, r) => Math.max(acc, Number(r.total_cantidad_vendida || 0)), 0);

        return rankingPlatos.map((r, i) => {
            const infoMenu = menuMapa[r.idmenuplato];
            const ingresos = Number(r.total_ingresos || 0);
            const unidades = Number(r.total_cantidad_vendida || 0);
            return {
                pos: i + 1,
                idmenuplato: r.idmenuplato,
                nombre: infoMenu?.nombre || r.nombre_plato || `Plato #${r.idmenuplato}`,
                tipo: infoMenu?.tipo || r.tipo_plato || "Menú",
                unidades,
                ordenes: Number(r.numero_ordenes || 0),
                ingresos,
                facturado: formatearPesos(ingresos),
                pct: totalIngresosRanking > 0 ? (ingresos / totalIngresosRanking) * 100 : 0,
                barra: maxCantidad > 0 ? Math.round((unidades / maxCantidad) * 100) : 0,
            };
        });
    }, [rankingPlatos, menuMapa]);

    const tiposPlato = useMemo(
        () => Array.from(new Set(platosEnriquecidos.map((p) => p.tipo).filter(Boolean))),
        [platosEnriquecidos]
    );

    const filtroActivo = filtroPlatos === "all" || tiposPlato.includes(filtroPlatos) ? filtroPlatos : "all";

    const platosVisibles = platosEnriquecidos.filter(
        (p) => filtroActivo === "all" || p.tipo === filtroActivo
    );

    const nombreSedeActual = useMemo(() => {
        if (!sede) return "Todas las sedes";
        return sedes.find((s) => s.idsede === sede)?.nombre || `Sede #${sede}`;
    }, [sede, sedes]);

    const exportarCSV = () => {
        const filas = [
            ["Sección", "Detalle", "Sede / Categoría", "Cantidad", "Monto COP"],
            ["Resumen", "Total facturado", nombreSedeActual, String(resumen.cantidadEfectivas), String(resumen.totalFacturado)],
            ["Resumen", "Ticket promedio", nombreSedeActual, "-", String(resumen.ticketPromedio)],
            ["Resumen", "Ventas canceladas", nombreSedeActual, String(resumen.canceladasCantidad), String(resumen.canceladasMonto)],
            ...resumen.pagos.map((p) => ["Pago", p.etiqueta, nombreSedeActual, `${p.pct.toFixed(1)}%`, String(p.montoNum)]),
            ...platosVisibles.map((p) => ["Plato", p.nombre, p.tipo, String(p.unidades), String(p.ingresos)]),
            ...rankingClientes.map((c) => ["Cliente", c.nombre_cliente, c.telefono_cliente || "-", String(c.total_ordenes), c.ultima_orden || "-"]),
        ];
        const csv = "\uFEFF" + filas.map((f) => f.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
        const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `reporte-${mesAnio}${sede ? `-sede-${sede}` : ""}.csv`;
        a.click();
        URL.revokeObjectURL(url);
    };

    return (
        <section className="rep-pagina">
            <div className="rep-contenedor">
                <div className="rep-encabezado">
                    <div className="rep-encabezado__texto">
                        <h1>Reportes &amp; analítica de ventas</h1>
                        <p>
                            Resumen financiero mensual, distribución por métodos de pago y rankings de platos y
                            clientes frecuentes.
                        </p>
                    </div>

                    <div className="rep-exportar">
                        <button type="button" className="rep-btn rep-btn--suave" onClick={() => window.print()}>
                            <Icono nombre="print" className="rep-texto-primario" />
                            Imprimir
                        </button>
                        <button type="button" className="rep-btn rep-btn--secundario" onClick={exportarCSV}>
                            <Icono nombre="table_view" />
                            Exportar CSV
                        </button>
                    </div>
                </div>

                {error && (
                    <div className="rep-tarjeta" role="alert" style={{ padding: "1rem", color: "#b3261e" }}>
                        {error}
                    </div>
                )}

                <div className="rep-filtros">
                    <label className="rep-campo">
                        <span className="rep-campo__rotulo">
                            <Icono nombre="calendar_month" />
                            Mes de análisis
                        </span>
                        <input
                            type="month"
                            className="rep-input"
                            value={mesAnio}
                            onChange={(e) => e.target.value && setMesAnio(e.target.value)}
                        />
                    </label>

                    <label className="rep-campo">
                        <span className="rep-campo__rotulo">
                            <Icono nombre="storefront" />
                            Sede operativa
                        </span>
                        <span className="rep-select">
                            <select value={sede} onChange={(e) => setSede(e.target.value)}>
                                <option value="">Todas las sedes (consolidado)</option>
                                {sedes.map((s) => (
                                    <option key={s.idsede} value={s.idsede}>{s.nombre}</option>
                                ))}
                            </select>
                            <Icono nombre="expand_more" />
                        </span>
                    </label>

                    <div className="rep-campo">
                        <span className="rep-campo__rotulo">
                            <Icono nombre="date_range" />
                            Ventana consultada
                        </span>
                        <div className="rep-ventana">
                            <div className="rep-fila">
                                <div>
                                    <span>Rango</span>
                                    <strong>{rangoActual.inicio} → {rangoActual.fin}</strong>
                                </div>
                            </div>
                            <span className="rep-chip rep-chip--ok">{nombreSedeActual === "Todas las sedes" ? "Global" : "Sede"}</span>
                        </div>
                    </div>

                    <button
                        type="button"
                        className="rep-btn rep-btn--primario rep-btn--bloque"
                        onClick={cargarReportes}
                        disabled={cargando}
                    >
                        <Icono nombre="refresh" />
                        {cargando ? "Actualizando..." : "Actualizar reporte"}
                    </button>
                </div>

                <section className="rep-seccion">
                    <div className="rep-seccion__cabecera">
                        <div className="rep-fila rep-fila--gap">
                            <div className="rep-icono-caja">
                                <Icono nombre="insights" />
                            </div>
                            <div>
                                <h2>Balance de facturación del periodo ({mesAnio})</h2>
                                <p>Consolidado calculado directamente desde las ventas registradas ({nombreSedeActual})</p>
                            </div>
                        </div>
                        <span className="rep-moneda">
                            <span className="rep-punto rep-punto--quieto" />
                            Moneda: pesos colombianos (COP)
                        </span>
                    </div>

                    <div className="rep-metricas">
                        <article className="rep-metrica">
                            <div className="rep-metrica__arriba">
                                <span>Total facturado</span>
                                <div className="rep-metrica__icono rep-metrica__icono--primario"><Icono nombre="payments" /></div>
                            </div>
                            <div className="rep-metrica__cuerpo">
                                <strong className="rep-metrica__valor rep-texto-primario">
                                    {cargando ? "..." : formatearPesos(resumen.totalFacturado)}
                                </strong>
                            </div>
                            <div className="rep-metrica__pie">
                                <span>Ticket promedio</span>
                                <b>{formatearPesos(resumen.ticketPromedio)} COP</b>
                            </div>
                        </article>

                        <article className="rep-metrica">
                            <div className="rep-metrica__arriba">
                                <span>Ventas efectivas</span>
                                <div className="rep-metrica__icono rep-metrica__icono--secundario"><Icono nombre="receipt_long" /></div>
                            </div>
                            <div className="rep-metrica__cuerpo">
                                <strong className="rep-metrica__valor">
                                    {cargando ? "..." : resumen.cantidadEfectivas}
                                </strong>
                            </div>
                            <div className="rep-metrica__pie">
                                <span>{resumen.pendientesCantidad > 0 ? "Pendientes por cobrar" : "Transacciones válidas"}</span>
                                <b>{resumen.pendientesCantidad > 0 ? `${resumen.pendientesCantidad} (${formatearPesos(resumen.pendientesMonto)})` : resumen.cantidadEfectivas}</b>
                            </div>
                        </article>

                        <article className="rep-metrica">
                            <div className="rep-metrica__arriba">
                                <span className="rep-texto-error">Ventas canceladas</span>
                                <div className="rep-metrica__icono rep-metrica__icono--error"><Icono nombre="cancel" /></div>
                            </div>
                            <div className="rep-metrica__cuerpo">
                                <div className="rep-fila rep-fila--base">
                                    <strong className="rep-metrica__valor rep-texto-error">
                                        {cargando ? "..." : resumen.canceladasCantidad}
                                    </strong>
                                    <span className="rep-texto-suave">anulaciones</span>
                                </div>
                            </div>
                            <div className="rep-metrica__pie">
                                <span>Monto anulado</span>
                                <b className="rep-texto-error rep-metrica__pie-error">
                                    {formatearPesos(resumen.canceladasMonto)} COP
                                </b>
                            </div>
                        </article>
                    </div>

                    <div className="rep-tarjeta rep-pagos">
                        <div className="rep-pagos__texto">
                            <h3>
                                <Icono nombre="pie_chart" className="rep-texto-terciario" />
                                Participación por medio de pago
                            </h3>
                            <p>
                                Distribución de los {formatearPesos(resumen.totalFacturado)} COP registrados en ventas efectivas.
                            </p>
                        </div>

                        <Dona pagos={resumen.pagos} totalTexto={formatearPesos(resumen.totalFacturado)} />

                        <div className="rep-pagos__lista">
                            {resumen.pagos.length === 0 ? (
                                <p className="rep-texto-suave">No hay ventas registradas para este periodo.</p>
                            ) : (
                                resumen.pagos.map((p) => (
                                    <div key={p.id} className="rep-pago">
                                        <div className="rep-pago__fila">
                                            <span className="rep-fila rep-fila--gap-sm">
                                                <span className={`rep-leyenda rep-leyenda--${p.color}`} />
                                                <strong>{p.etiqueta}</strong>
                                            </span>
                                            <span className="rep-fila rep-fila--gap-sm">
                                                <span className="rep-texto-suave">{p.monto}</span>
                                                <b className={`rep-pct rep-pct--${p.color}`}>{p.pct.toFixed(1)}%</b>
                                            </span>
                                        </div>
                                        <div className="rep-barra">
                                            <div className={`rep-barra__relleno rep-barra__relleno--${p.color}`} style={{ width: `${p.pct}%` }} />
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                </section>

                <div className="rep-rankings">
                    <section className="rep-seccion">
                        <div className="rep-seccion__cabecera">
                            <div className="rep-fila rep-fila--gap">
                                <div className="rep-icono-caja rep-icono-caja--solido">
                                    <Icono nombre="local_fire_department" />
                                </div>
                                <div>
                                    <h2>Platos más vendidos</h2>
                                    <p>Volumen e ingresos por plato en el periodo</p>
                                </div>
                            </div>
                            <div className="rep-segmentos" role="tablist" aria-label="Filtrar platos">
                                <button
                                    type="button"
                                    role="tab"
                                    aria-selected={filtroActivo === "all"}
                                    className={`rep-segmento ${filtroActivo === "all" ? "rep-segmento--activo" : ""}`}
                                    onClick={() => setFiltroPlatos("all")}
                                >
                                    Todos
                                </button>
                                {tiposPlato.map((t) => (
                                    <button
                                        key={t}
                                        type="button"
                                        role="tab"
                                        aria-selected={filtroActivo === t}
                                        className={`rep-segmento ${filtroActivo === t ? "rep-segmento--activo" : ""}`}
                                        onClick={() => setFiltroPlatos(t)}
                                    >
                                        {t}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="rep-tarjeta rep-tarjeta--tabla">
                            {platosVisibles.length === 0 ? (
                                <p style={{ padding: "1.5rem", textAlign: "center" }}>
                                    {cargando ? "Cargando ranking de platos..." : "No hay ventas de platos en el periodo seleccionado."}
                                </p>
                            ) : (
                                <div className="rep-tabla-envoltura">
                                    <table className="rep-tabla">
                                        <thead>
                                            <tr>
                                                <th>Posición</th>
                                                <th>Plato &amp; categoría</th>
                                                <th className="rep-centro">Unidades</th>
                                                <th className="rep-derecha">Facturado (COP)</th>
                                                <th className="rep-centro">Aporte</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {platosVisibles.map((p) => (
                                                <tr key={p.idmenuplato}>
                                                    <td><Posicion pos={p.pos} /></td>
                                                    <td>
                                                        <div className="rep-fila rep-fila--gap">
                                                            <div className="rep-plato-icono rep-plato-icono--primario">
                                                                <Icono nombre="local_pizza" />
                                                            </div>
                                                            <div className="rep-plato-texto">
                                                                <strong>{p.nombre}</strong>
                                                                <span>
                                                                    <em className="rep-chip rep-chip--primario">{p.tipo}</em>
                                                                    {p.ordenes} {p.ordenes === 1 ? "orden" : "órdenes"}
                                                                </span>
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td className="rep-centro"><span className="rep-pildora">{p.unidades} uds</span></td>
                                                    <td className={`rep-derecha rep-monto ${p.pos === 1 ? "rep-texto-primario" : ""}`}>{p.facturado}</td>
                                                    <td>
                                                        <div className="rep-aporte">
                                                            <div className="rep-barra rep-barra--corta">
                                                                <div className="rep-barra__relleno rep-barra__relleno--primario" style={{ width: `${p.barra}%` }} />
                                                            </div>
                                                            <b>{p.pct.toFixed(1)}%</b>
                                                        </div>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>
                    </section>

                    <section className="rep-seccion">
                        <div className="rep-seccion__cabecera">
                            <div className="rep-fila rep-fila--gap">
                                <div className="rep-icono-caja rep-icono-caja--solido">
                                    <Icono nombre="loyalty" />
                                </div>
                                <div>
                                    <h2>Clientes más frecuentes</h2>
                                    <p>Ranking de comensales por cantidad de órdenes en el periodo ({nombreSedeActual})</p>
                                </div>
                            </div>
                        </div>

                        <div className="rep-tarjeta rep-tarjeta--tabla">
                            {rankingClientes.length === 0 ? (
                                <p style={{ padding: "1.5rem", textAlign: "center" }}>
                                    {cargando ? "Cargando ranking de clientes..." : "No hay órdenes de clientes en el periodo seleccionado."}
                                </p>
                            ) : (
                                <div className="rep-tabla-envoltura">
                                    <table className="rep-tabla">
                                        <thead>
                                            <tr>
                                                <th>Posición</th>
                                                <th>Cliente &amp; contacto</th>
                                                <th className="rep-centro">Nivel</th>
                                                <th className="rep-centro">Órdenes</th>
                                                <th className="rep-centro">Última orden</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {rankingClientes.map((c, idx) => {
                                                const nivel = nivelCliente(c.total_ordenes);
                                                return (
                                                    <tr key={c.idcliente}>
                                                        <td><Posicion pos={idx + 1} /></td>
                                                        <td>
                                                            <div className="rep-fila rep-fila--gap">
                                                                <div className="rep-avatar rep-avatar--primario">{iniciales(c.nombre_cliente)}</div>
                                                                <div className="rep-plato-texto">
                                                                    <strong>{c.nombre_cliente}</strong>
                                                                    <span>{formatearTelefono(c.telefono_cliente)}</span>
                                                                </div>
                                                            </div>
                                                        </td>
                                                        <td className="rep-centro">
                                                            <span className={`rep-nivel ${nivel.clase}`}>{nivel.etiqueta}</span>
                                                        </td>
                                                        <td className="rep-centro">
                                                            <span className="rep-pildora">
                                                                {Number(c.total_ordenes || 0)} {Number(c.total_ordenes || 0) === 1 ? "pedido" : "pedidos"}
                                                            </span>
                                                        </td>
                                                        <td className="rep-centro">
                                                            <span>{c.ultima_orden ? String(c.ultima_orden).slice(0, 10) : "—"}</span>
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>
                    </section>
                </div>
            </div>
        </section>
    );
};

export default Reportes;
