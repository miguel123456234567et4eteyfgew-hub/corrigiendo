const { Pool } = require('pg');
const { hashAppPassword, getPgUsername } = require('../utils/pgCredentials');

const userPools = new Map();

function todayDateISO() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function nowTimeHMS() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

const ROLE_BY_ID = {
  100200001: 'Administrador',
  100200002: 'Cajero',
  100200003: 'Mesero',
  100200004: 'Cocinero',
};

const CARGO_BY_ID = {
  100300001: 'Administrador',
  100300002: 'Cajero',
  100300003: 'Mesero',
  100300004: 'Cocinero',
};

const ESTADO_TRAB_BY_ID = {
  100400001: 'Activo',
  100400002: 'Renunció',
  100400003: 'Inactivo',
  100400004: 'Despedido',
};

const ESTADO_ORDEN_BY_ID = {
  200400001: 'Pendiente',
  200400002: 'En proceso',
  200400003: 'Entregada',
  200400004: 'Cancelada',
};

const ESTADO_PLATO_BY_ID = {
  200600001: 'Pendiente',
  200600002: 'En proceso',
  200600003: 'Preparado',
  200600004: 'Cancelado',
};

const METODO_PAGO_BY_ID = {
  200700001: 'Efectivo',
  200700002: 'Transferencia',
  200700003: 'Datáfono',
};

const ESTADO_VENTA_BY_ID = {
  200800001: 'Pendiente',
  200800002: 'Pagada',
  200800003: 'Cancelada',
};

const ESTADO_INV_PROD_BY_ID = {
  400100001: 'Pendiente revisión',
  400100002: 'Revisado',
  400100003: 'Observado',
  400100004: 'Inactivo',
};

const TIPO_INV_BY_ID = {
  400300001: 'Carnicus',
  400300002: 'Pizzetas',
  400300003: 'General',
};

const ESTADO_INV_BY_ID = {
  400400001: 'Pendiente',
  400400002: 'En proceso',
  400400003: 'Finalizado',
  400400004: 'Cancelado',
};

function createInMemoryState() {
  const hoy = todayDateISO();

  const sedes = [
    { idsede: 1, nombre_sede: 'Sede Principal Pitalito', estado_sede: 'Activo' },
    { idsede: 2, nombre_sede: 'Sede Parque Central', estado_sede: 'Activo' },
    { idsede: 3, nombre_sede: 'Sede Express Norte', estado_sede: 'Inactivo' },
  ];

  const usuarios = [
    {
      idusuario: 1,
      idcedula: '1083900001',
      nombre_usuario: 'admin',
      password_hash: hashAppPassword('Admin123*'),
      correo_trabajador: 'admin@artesanospizza.co',
      primer_nombre_trab: 'Carlos',
      segundo_nombre_trab: 'Andrés',
      primer_apellido_trab: 'Gómez',
      segundo_apellido_trab: 'Rojas',
      telefono_trabajador: '3101112233',
      idrolusuario: 100200001,
      rol_usuario: 'Administrador',
      idcargotrab: 100300001,
      cargo_trabajador: 'Administrador',
      idestadotrab: 100400001,
      estado_trabajador: 'Activo',
      estado_usuario: 'Activo',
    },
    {
      idusuario: 2,
      idcedula: '1083900002',
      nombre_usuario: 'mesero',
      password_hash: hashAppPassword('Mesero123*'),
      correo_trabajador: 'mesero@artesanospizza.co',
      primer_nombre_trab: 'Laura',
      segundo_nombre_trab: 'Sofía',
      primer_apellido_trab: 'Méndez',
      segundo_apellido_trab: 'Triana',
      telefono_trabajador: '3112223344',
      idrolusuario: 100200003,
      rol_usuario: 'Mesero',
      idcargotrab: 100300003,
      cargo_trabajador: 'Mesero',
      idestadotrab: 100400001,
      estado_trabajador: 'Activo',
      estado_usuario: 'Activo',
    },
    {
      idusuario: 3,
      idcedula: '1083900003',
      nombre_usuario: 'cajero',
      password_hash: hashAppPassword('Cajero123*'),
      correo_trabajador: 'cajero@artesanospizza.co',
      primer_nombre_trab: 'Julián',
      segundo_nombre_trab: 'David',
      primer_apellido_trab: 'Rojas',
      segundo_apellido_trab: 'Castaño',
      telefono_trabajador: '3123334455',
      idrolusuario: 100200002,
      rol_usuario: 'Cajero',
      idcargotrab: 100300002,
      cargo_trabajador: 'Cajero',
      idestadotrab: 100400001,
      estado_trabajador: 'Activo',
      estado_usuario: 'Activo',
    },
    {
      idusuario: 4,
      idcedula: '1083900004',
      nombre_usuario: 'cocinero',
      password_hash: hashAppPassword('Cocinero123*'),
      correo_trabajador: 'cocinero@artesanospizza.co',
      primer_nombre_trab: 'Mateo',
      segundo_nombre_trab: 'Felipe',
      primer_apellido_trab: 'Vargas',
      segundo_apellido_trab: 'Luna',
      telefono_trabajador: '3134445566',
      idrolusuario: 100200004,
      rol_usuario: 'Cocinero',
      idcargotrab: 100300004,
      cargo_trabajador: 'Cocinero',
      idestadotrab: 100400001,
      estado_trabajador: 'Activo',
      estado_usuario: 'Activo',
    },
  ];

  const asignaciones = [
    { idsedetrab: 1, idcedula: '1083900001', idsede: 1, fechainicio_sedetrab: '2026-01-10', fechafin_sedetrab: null, situacion_asignacion: 'Vigente' },
    { idsedetrab: 2, idcedula: '1083900002', idsede: 1, fechainicio_sedetrab: '2026-01-15', fechafin_sedetrab: null, situacion_asignacion: 'Vigente' },
    { idsedetrab: 3, idcedula: '1083900003', idsede: 1, fechainicio_sedetrab: '2026-01-15', fechafin_sedetrab: null, situacion_asignacion: 'Vigente' },
    { idsedetrab: 4, idcedula: '1083900004', idsede: 1, fechainicio_sedetrab: '2026-01-15', fechafin_sedetrab: null, situacion_asignacion: 'Vigente' },
  ];

  const clientes = [
    {
      idcliente: 1,
      primer_nombre_cli: 'Ana',
      segundo_nombre_cli: 'María',
      primer_apellido_cli: 'Quintero',
      segundo_apellido_cli: 'Paredes',
      telefono_cliente: '3156789012',
      estado_cliente: 'Activo',
    },
    {
      idcliente: 2,
      primer_nombre_cli: 'Santiago',
      segundo_nombre_cli: '',
      primer_apellido_cli: 'Becerra',
      segundo_apellido_cli: 'Silva',
      telefono_cliente: '3167890123',
      estado_cliente: 'Activo',
    },
  ];

  const ordenes = [
    {
      idorden: 101,
      fecha_orden: hoy,
      hora_orden: '12:30:00',
      idestadoorden: 200400003,
      idcliente: 1,
      idsedetrab: 2,
      platos: [
        { idmenuplato: 1, cantidad_ordenplat: 1, preciounitario_ordenplat: 36000, descripcion_ordenplat: 'Masa crocante', idestadoordenplato: 200600003 },
        { idmenuplato: 5, cantidad_ordenplat: 2, preciounitario_ordenplat: 9500, descripcion_ordenplat: 'Con poco hielo', idestadoordenplato: 200600003 },
      ],
    },
    {
      idorden: 102,
      fecha_orden: hoy,
      hora_orden: '13:15:00',
      idestadoorden: 200400002,
      idcliente: 2,
      idsedetrab: 2,
      platos: [
        { idmenuplato: 3, cantidad_ordenplat: 1, preciounitario_ordenplat: 39000, descripcion_ordenplat: 'Sin aceitunas', idestadoordenplato: 200600002 },
        { idmenuplato: 6, cantidad_ordenplat: 1, preciounitario_ordenplat: 11000, descripcion_ordenplat: '', idestadoordenplato: 200600001 },
      ],
    },
  ];

  const ventas = [
    {
      idventa: 1,
      idorden: 101,
      fecha_venta: hoy,
      hora_venta: '13:05:00',
      idestadoventa: 200800002,
      idmetodopagoventa: 200700002,
      idsedetrab: 3,
      total_venta: 55000,
    },
  ];

  const productos = [
    {
      idproducto: 1,
      nombre_producto: 'Harina de Trigo Artesanal 00',
      descripcion_producto: 'Harina italiana de alta proteína para masa madre de 48h',
      tipo_producto: 'Harinas y Masas',
      unidadmedida_producto: 'kg',
      preciocompra_producto: 6800,
      estado_producto: 'Activo',
    },
    {
      idproducto: 2,
      nombre_producto: 'Queso Mozzarella de Capa',
      descripcion_producto: 'Queso fresco regional hilado artesanalmente',
      tipo_producto: 'Lácteos y Quesos',
      unidadmedida_producto: 'kg',
      preciocompra_producto: 24500,
      estado_producto: 'Activo',
    },
    {
      idproducto: 3,
      nombre_producto: 'Tomate San Marzano Triturado',
      descripcion_producto: 'Base de salsa napolitana natural',
      tipo_producto: 'Salsas y Condimentos',
      unidadmedida_producto: 'kg',
      preciocompra_producto: 11200,
      estado_producto: 'Activo',
    },
    {
      idproducto: 4,
      nombre_producto: 'Caja Pizza Grande Kraft',
      descripcion_producto: 'Empaque biodegradable 35x35 cm',
      tipo_producto: 'Empaques',
      unidadmedida_producto: 'und',
      preciocompra_producto: 1450,
      estado_producto: 'Activo',
    },
  ];

  const inventarios = [
    {
      idinventario: 1,
      idsede: 1,
      idsedetrab: 4,
      idtipoinventario: 400300003,
      idestadoinventario: 400400003,
      fecha_inventario: hoy,
      detalles: [
        { idproducto: 1, cantidad_inventariopro: 25, descripcion_inventariopro: 'Bulto cerrado + abierto', idestadoinvpro: 400100002 },
        { idproducto: 2, cantidad_inventariopro: 14.5, descripcion_inventariopro: 'Refrigerador #1', idestadoinvpro: 400100002 },
        { idproducto: 3, cantidad_inventariopro: 8, descripcion_inventariopro: 'Revisar lote próximo', idestadoinvpro: 400100003 },
        { idproducto: 4, cantidad_inventariopro: 120, descripcion_inventariopro: 'Stock en bodega', idestadoinvpro: 400100001 },
      ],
    },
  ];

  const logVentas = [
    {
      id_auditoria: 1,
      operacion: 'INSERT',
      fecha_evento: new Date().toISOString(),
      idventa: 1,
      usuario_bd: 'usr_cajero_1083900003',
      datos_nuevos: { idventa: 1, idorden: 101, total_venta: 55000, estado_venta: 'Pagada' },
    },
  ];

  const logInventario = [
    {
      id_auditoria: 1,
      operacion: 'INSERT',
      fecha_evento: new Date().toISOString(),
      idinventario: 1,
      idproducto: 1,
      usuario_bd: 'usr_cocinero_1083900004',
      datos_nuevos: { idinventario: 1, idproducto: 1, cantidad: 25 },
    },
  ];

  return {
    sedes,
    usuarios,
    asignaciones,
    clientes,
    ordenes,
    ventas,
    productos,
    inventarios,
    logVentas,
    logInventario,
    nextIds: {
      sede: 4,
      usuario: 5,
      asignacion: 5,
      cliente: 3,
      orden: 103,
      venta: 2,
      inventario: 2,
      logVenta: 2,
      logInventario: 2,
    },
  };
}

const memoryState = createInMemoryState();

function nombreCompletoUsuario(u) {
  return [u.primer_nombre_trab, u.segundo_nombre_trab, u.primer_apellido_trab, u.segundo_apellido_trab]
    .filter(Boolean)
    .join(' ');
}

function nombreCompletoCliente(c) {
  return [c.primer_nombre_cli, c.segundo_nombre_cli, c.primer_apellido_cli, c.segundo_apellido_cli]
    .filter(Boolean)
    .join(' ');
}

function formatUsuarioRow(u) {
  return {
    idusuario: u.idusuario,
    idcedula: u.idcedula,
    nombre_usuario: u.nombre_usuario,
    correo_trabajador: u.correo_trabajador,
    primer_nombre_trab: u.primer_nombre_trab,
    segundo_nombre_trab: u.segundo_nombre_trab,
    primer_apellido_trab: u.primer_apellido_trab,
    segundo_apellido_trab: u.segundo_apellido_trab,
    nombre_completo_trab: nombreCompletoUsuario(u),
    telefono_trabajador: u.telefono_trabajador,
    idrolusuario: u.idrolusuario,
    rol_usuario: u.rol_usuario,
    idcargotrab: u.idcargotrab,
    cargo_trabajador: u.cargo_trabajador,
    idestadotrab: u.idestadotrab,
    estado_trabajador: u.estado_trabajador,
    estado_usuario: u.estado_usuario,
  };
}

function formatAsignacionRow(a) {
  const sede = memoryState.sedes.find((s) => s.idsede === a.idsede);
  return {
    idsedetrab: a.idsedetrab,
    idcedula: a.idcedula,
    idsede: a.idsede,
    nombre_sede: sede?.nombre_sede || `Sede #${a.idsede}`,
    estado_sede: sede?.estado_sede || 'Activo',
    fechainicio_sedetrab: a.fechainicio_sedetrab,
    fechafin_sedetrab: a.fechafin_sedetrab,
    situacion_asignacion: a.situacion_asignacion,
  };
}

function formatOrdenRow(o) {
  const cli = memoryState.clientes.find((c) => c.idcliente === o.idcliente);
  const asig = memoryState.asignaciones.find((a) => a.idsedetrab === o.idsedetrab);
  const sede = memoryState.sedes.find((s) => s.idsede === asig?.idsede);
  const mesero = memoryState.usuarios.find((u) => u.idcedula === asig?.idcedula);
  const items_orden = o.platos.reduce((acc, p) => acc + Number(p.cantidad_ordenplat || 1), 0);
  const total_orden_calculado = o.platos.reduce(
    (acc, p) =>
      p.idestadoordenplato === 200600004
        ? acc
        : acc + Number(p.preciounitario_ordenplat || 0) * Number(p.cantidad_ordenplat || 1),
    0
  );

  return {
    idorden: o.idorden,
    fecha_orden: o.fecha_orden,
    hora_orden: o.hora_orden,
    idestadoorden: o.idestadoorden,
    estado_orden: ESTADO_ORDEN_BY_ID[o.idestadoorden] || 'Pendiente',
    idcliente: o.idcliente,
    nombre_cliente: cli ? nombreCompletoCliente(cli) : `Cliente #${o.idcliente}`,
    idsedetrab: o.idsedetrab,
    idsede: sede?.idsede ?? asig?.idsede ?? 1,
    nombre_sede: sede?.nombre_sede || 'Sede Principal Pitalito',
    cedula_mesero: asig?.idcedula || '',
    nombre_mesero: mesero ? nombreCompletoUsuario(mesero) : 'Mesero',
    items_orden,
    total_orden_calculado,
  };
}

function executeMockQuery(sql, params = [], pgUsername = 'usr_bd_admin') {
  const q = String(sql).replace(/\s+/g, ' ').trim();

  // 1. Login
  if (q.includes('seguridad.fn_validar_login')) {
    const identificador = String(params[0] || '').trim().toLowerCase();
    const clave = String(params[1] || '');
    const claveHash = hashAppPassword(clave);

    const user = memoryState.usuarios.find(
      (u) =>
        u.estado_usuario === 'Activo' &&
        (u.nombre_usuario.toLowerCase() === identificador ||
          (u.correo_trabajador || '').toLowerCase() === identificador) &&
        (u.password_hash === claveHash || u.password_hash === clave)
    );

    if (!user) return { rows: [] };

    return {
      rows: [
        {
          idusuario: user.idusuario,
          nombre_usuario: user.nombre_usuario,
          rol_usuario: user.rol_usuario,
          idcedula: user.idcedula,
          nombre_completo: nombreCompletoUsuario(user),
        },
      ],
    };
  }

  // 2. Usuarios / Trabajadores y catálogos
  if (q.includes('seguridad.RolUsuario')) {
    return {
      rows: Object.entries(ROLE_BY_ID).map(([id, nombre]) => ({
        idrolusuario: Number(id),
        rol_usuario: nombre,
      })),
    };
  }

  if (q.includes('seguridad.CargoTrabajador')) {
    return {
      rows: Object.entries(CARGO_BY_ID).map(([id, nombre]) => ({
        idcargotrab: Number(id),
        cargo_trabajador: nombre,
      })),
    };
  }

  if (q.includes('seguridad.EstadoTrabajador')) {
    return {
      rows: Object.entries(ESTADO_TRAB_BY_ID).map(([id, nombre]) => ({
        idestadotrab: Number(id),
        estado_trabajador: nombre,
      })),
    };
  }

  if (q.includes('operacion.EstadoOrdenPlato')) {
    return {
      rows: Object.entries(ESTADO_PLATO_BY_ID).map(([id, nombre]) => ({
        idestadoordenplato: Number(id),
        estado_ordenplato: nombre,
      })),
    };
  }

  if (q.includes('operacion.EstadoOrden')) {
    return {
      rows: Object.entries(ESTADO_ORDEN_BY_ID).map(([id, nombre]) => ({
        idestadoorden: Number(id),
        estado_orden: nombre,
      })),
    };
  }

  if (q.includes('operacion.MetodoPagoVenta')) {
    return {
      rows: Object.entries(METODO_PAGO_BY_ID).map(([id, nombre]) => ({
        idmetodopagoventa: Number(id),
        metodopago_venta: nombre,
      })),
    };
  }

  if (q.includes('operacion.EstadoVenta')) {
    return {
      rows: Object.entries(ESTADO_VENTA_BY_ID).map(([id, nombre]) => ({
        idestadoventa: Number(id),
        estado_venta: nombre,
      })),
    };
  }

  if (q.includes('inventario.EstadoInventarioProducto')) {
    return {
      rows: Object.entries(ESTADO_INV_PROD_BY_ID).map(([id, nombre]) => ({
        idestadoinvpro: Number(id),
        estado_inventariopro: nombre,
      })),
    };
  }

  if (q.includes('inventario.TipoInventario')) {
    return {
      rows: Object.entries(TIPO_INV_BY_ID).map(([id, nombre]) => ({
        idtipoinventario: Number(id),
        tipo_inventario: nombre,
      })),
    };
  }

  if (q.includes('inventario.EstadoInventario')) {
    return {
      rows: Object.entries(ESTADO_INV_BY_ID).map(([id, nombre]) => ({
        idestadoinventario: Number(id),
        estado_inventario: nombre,
      })),
    };
  }

  if (q.includes('seguridad.vw_usuarios_trabajadores')) {
    if (q.includes('WHERE idusuario = $1')) {
      const id = Number(params[0]);
      const u = memoryState.usuarios.find((x) => x.idusuario === id);
      return { rows: u ? [formatUsuarioRow(u)] : [] };
    }
    return { rows: memoryState.usuarios.map(formatUsuarioRow) };
  }

  // 3. Cambiar contraseña
  if (q.includes('seguridad.sp_cambiar_contrasenia')) {
    const idusuario = Number(params[0]);
    const newHash = String(params[1]);
    const u = memoryState.usuarios.find((x) => x.idusuario === idusuario);
    if (!u) throw new Error('Usuario no encontrado');
    u.password_hash = newHash;
    return { rows: [] };
  }

  // 4. Registrar trabajador y usuario
  if (q.includes('seguridad.sp_registrar_trabajador_y_usuario')) {
    const [
      idcedula,
      idcargotrab,
      correo,
      idestadotrab,
      primer_nombre,
      segundo_nombre,
      primer_apellido,
      segundo_apellido,
      telefono,
      nombre_usuario,
      appPassHash,
      idrolusuario,
    ] = params;

    if (memoryState.usuarios.some((u) => u.idcedula === String(idcedula))) {
      throw new Error(`Ya existe un trabajador con cédula ${idcedula}`);
    }
    if (memoryState.usuarios.some((u) => u.nombre_usuario.toLowerCase() === String(nombre_usuario).toLowerCase())) {
      throw new Error(`El nombre de usuario @${nombre_usuario} ya está registrado`);
    }

    const rolNombre = ROLE_BY_ID[Number(idrolusuario)] || 'Mesero';
    const cargoNombre = CARGO_BY_ID[Number(idcargotrab)] || rolNombre;
    const estadoTrabNombre = ESTADO_TRAB_BY_ID[Number(idestadotrab)] || 'Activo';
    const nuevoId = memoryState.nextIds.usuario++;

    memoryState.usuarios.push({
      idusuario: nuevoId,
      idcedula: String(idcedula),
      nombre_usuario: String(nombre_usuario),
      password_hash: appPassHash,
      correo_trabajador: String(correo),
      primer_nombre_trab: String(primer_nombre),
      segundo_nombre_trab: String(segundo_nombre || ''),
      primer_apellido_trab: String(primer_apellido),
      segundo_apellido_trab: String(segundo_apellido || ''),
      telefono_trabajador: String(telefono || ''),
      idrolusuario: Number(idrolusuario),
      rol_usuario: rolNombre,
      idcargotrab: Number(idcargotrab),
      cargo_trabajador: cargoNombre,
      idestadotrab: Number(idestadotrab),
      estado_trabajador: estadoTrabNombre,
      estado_usuario: 'Activo',
    });

    const pgUsername = getPgUsername(rolNombre, idcedula);
    return { rows: [{ p_idusuario_generado: nuevoId, p_pg_username: pgUsername }] };
  }

  // 5. Actualizar trabajador y usuario
  if (q.includes('seguridad.sp_actualizar_trabajador_y_usuario')) {
    const [
      idusuario,
      idcargotrab,
      correo,
      idestadotrab,
      primer_nombre,
      segundo_nombre,
      primer_apellido,
      segundo_apellido,
      telefono,
      nombre_usuario,
      idrolusuario,
    ] = params;

    const idNum = Number(idusuario);
    const u = memoryState.usuarios.find((x) => x.idusuario === idNum);
    if (!u) throw new Error('Usuario no encontrado');

    const usuarioLimpio = String(nombre_usuario || '').trim();
    if (
      usuarioLimpio &&
      memoryState.usuarios.some(
        (x) => x.idusuario !== idNum && x.nombre_usuario.toLowerCase() === usuarioLimpio.toLowerCase()
      )
    ) {
      throw new Error(`El nombre de usuario @${usuarioLimpio} ya está registrado`);
    }

    const rolIdNum = Number(idrolusuario || u.idrolusuario);
    const cargoIdNum = Number(idcargotrab || u.idcargotrab);
    const estadoTrabIdNum = Number(idestadotrab || u.idestadotrab);

    u.primer_nombre_trab = primer_nombre ? String(primer_nombre).trim() : u.primer_nombre_trab;
    u.segundo_nombre_trab = segundo_nombre === null || segundo_nombre === undefined
      ? u.segundo_nombre_trab
      : String(segundo_nombre).trim();
    u.primer_apellido_trab = primer_apellido ? String(primer_apellido).trim() : u.primer_apellido_trab;
    u.segundo_apellido_trab = segundo_apellido === null || segundo_apellido === undefined
      ? u.segundo_apellido_trab
      : String(segundo_apellido).trim();
    u.correo_trabajador = correo ? String(correo).trim().toLowerCase() : u.correo_trabajador;
    const telLimpio = telefono === null || telefono === undefined ? '' : String(telefono).trim();
    if (telLimpio) {
      u.telefono_trabajador = telLimpio;
    }
    if (usuarioLimpio) u.nombre_usuario = usuarioLimpio;
    u.idrolusuario = rolIdNum;
    u.rol_usuario = ROLE_BY_ID[rolIdNum] || u.rol_usuario;
    u.idcargotrab = cargoIdNum;
    u.cargo_trabajador = CARGO_BY_ID[cargoIdNum] || u.cargo_trabajador;
    u.idestadotrab = estadoTrabIdNum;
    u.estado_trabajador = ESTADO_TRAB_BY_ID[estadoTrabIdNum] || u.estado_trabajador;

    if (String(u.estado_trabajador || '').toLowerCase() !== 'activo') {
      u.estado_usuario = 'Inactivo';
      memoryState.asignaciones.forEach((a) => {
        if (String(a.idcedula) === String(u.idcedula) && a.situacion_asignacion === 'Vigente') {
          a.fechafin_sedetrab = todayDateISO();
          a.situacion_asignacion = 'Finalizada';
        }
      });
    }

    return { rows: [] };
  }

  // 6. Inhabilitar usuario
  if (q.includes('seguridad.sp_inhabilitar_usuario')) {
    const idusuario = Number(params[0]);
    const u = memoryState.usuarios.find((x) => x.idusuario === idusuario);
    if (!u) throw new Error('Usuario no encontrado');
    u.estado_usuario = 'Inactivo';
    return { rows: [] };
  }

  // 6. Sedes y asignaciones de sede
  if (q.includes('operacion.vw_sedes')) {
    const rows = [...memoryState.sedes]
      .sort((a, b) => a.idsede - b.idsede)
      .map((s) => ({ ...s }));
    return { rows };
  }

  if (q.includes('operacion.sp_crear_sede')) {
    const nombre = String(params[0] || '').trim();
    const estadoRaw = String(params[1] || 'Activo').trim();
    const estado = estadoRaw.toLowerCase() === 'inactivo' ? 'Inactivo' : 'Activo';

    if (!nombre) {
      throw new Error('El nombre de la sede es obligatorio');
    }
    if (memoryState.sedes.some((s) => s.nombre_sede.toLowerCase() === nombre.toLowerCase())) {
      throw new Error(`Ya existe una sede con el nombre "${nombre}"`);
    }

    const nuevoId = memoryState.nextIds.sede++;
    memoryState.sedes.push({
      idsede: nuevoId,
      nombre_sede: nombre,
      estado_sede: estado,
    });
    return { rows: [{ p_idsede_generada: nuevoId }] };
  }

  if (q.includes('operacion.vw_asignaciones_sede')) {
    let list = memoryState.asignaciones;
    if (q.includes('WHERE idcedula = $1')) {
      const cedula = String(params[0]);
      list = list.filter((a) => String(a.idcedula) === cedula);
    }
    if (q.includes("situacion_asignacion = 'Vigente'")) {
      list = list.filter((a) => a.situacion_asignacion === 'Vigente');
    }
    return { rows: list.map(formatAsignacionRow) };
  }

  if (q.includes('operacion.sp_asignar_sede_trabajador')) {
    const [idcedula, idsede, fechainicio] = params;
    const sedeIdNum = Number(idsede);
    if (!memoryState.sedes.some((s) => s.idsede === sedeIdNum)) {
      throw new Error(`No existe la sede #${idsede}`);
    }
    const fecha = fechainicio || todayDateISO();
    memoryState.asignaciones.forEach((a) => {
      if (String(a.idcedula) === String(idcedula) && a.situacion_asignacion === 'Vigente') {
        a.fechafin_sedetrab = fecha;
        a.situacion_asignacion = 'Finalizada';
      }
    });
    const nuevoId = memoryState.nextIds.asignacion++;
    memoryState.asignaciones.push({
      idsedetrab: nuevoId,
      idcedula: String(idcedula),
      idsede: sedeIdNum,
      fechainicio_sedetrab: fecha,
      fechafin_sedetrab: null,
      situacion_asignacion: 'Vigente',
    });
    return { rows: [{ p_idsedetrab_generado: nuevoId }] };
  }

  if (q.includes('operacion.sp_finalizar_asignacion_sede')) {
    const idsedetrab = Number(params[0]);
    const fechafin = params[1] || todayDateISO();
    const asig = memoryState.asignaciones.find((a) => a.idsedetrab === idsedetrab);
    if (!asig) throw new Error('Asignación no encontrada');
    asig.fechafin_sedetrab = fechafin;
    asig.situacion_asignacion = 'Finalizada';
    return { rows: [] };
  }

  if (q.includes('operacion.sp_actualizar_sede')) {
    const idsede = Number(params[0]);
    const sede = memoryState.sedes.find((s) => s.idsede === idsede);
    if (!sede) throw new Error('Sede no encontrada');

    const nombre =
      params[1] !== undefined && params[1] !== null && String(params[1]).trim() !== ''
        ? String(params[1]).trim()
        : sede.nombre_sede;
    const estadoRaw =
      params[2] !== undefined && params[2] !== null && String(params[2]).trim() !== ''
        ? String(params[2]).trim()
        : sede.estado_sede;
    const estado = estadoRaw.toLowerCase() === 'inactivo' ? 'Inactivo' : 'Activo';

    if (!nombre || nombre.length < 2) {
      throw new Error('El nombre de la sede es obligatorio (mínimo 2 caracteres)');
    }
    if (memoryState.sedes.some((s) => s.idsede !== idsede && s.nombre_sede.toLowerCase() === nombre.toLowerCase())) {
      throw new Error(`Ya existe una sede con el nombre "${nombre}"`);
    }

    sede.nombre_sede = nombre;
    sede.estado_sede = estado;
    return { rows: [] };
  }

  if (q.includes('operacion.sp_borrar_sede')) {
    const idsede = Number(params[0]);
    if (memoryState.asignaciones.some((a) => a.idsede === idsede && a.situacion_asignacion === 'Vigente')) {
      throw new Error('No se puede eliminar una sede porque tiene trabajadores activos asignados');
    }
    const idx = memoryState.sedes.findIndex((s) => s.idsede === idsede);
    if (idx === -1) throw new Error('Sede no encontrada');
    memoryState.sedes.splice(idx, 1);
    memoryState.asignaciones = memoryState.asignaciones.filter((a) => a.idsede !== idsede);
    return { rows: [] };
  }

  // 7. Clientes
  if (q.includes('operacion.vw_clientes_ordenes')) {
    return {
      rows: memoryState.clientes.map((c) => {
        const ords = memoryState.ordenes.filter((o) => o.idcliente === c.idcliente);
        const ultima = ords.length > 0 ? ords[ords.length - 1].fecha_orden : null;
        return {
          ...c,
          nombre_completo_cli: nombreCompletoCliente(c),
          total_ordenes: ords.length,
          ultima_orden_fecha: ultima,
        };
      }),
    };
  }

  if (q.includes('operacion.sp_registrar_cliente')) {
    const [primer_nombre, segundo_nombre, primer_apellido, segundo_apellido, telefono] = params;
    const nuevoId = memoryState.nextIds.cliente++;
    memoryState.clientes.push({
      idcliente: nuevoId,
      primer_nombre_cli: String(primer_nombre),
      segundo_nombre_cli: String(segundo_nombre || ''),
      primer_apellido_cli: String(primer_apellido),
      segundo_apellido_cli: String(segundo_apellido || ''),
      telefono_cliente: String(telefono),
      estado_cliente: 'Activo',
    });
    return { rows: [{ p_idcliente_generado: nuevoId }] };
  }

  if (q.includes('operacion.sp_borrar_cliente')) {
    const idcliente = Number(params[0]);
    if (memoryState.ordenes.some((o) => o.idcliente === idcliente)) {
      throw new Error('El cliente tiene órdenes registradas y no puede eliminarse');
    }
    const idx = memoryState.clientes.findIndex((c) => c.idcliente === idcliente);
    if (idx === -1) throw new Error('Cliente no encontrado');
    memoryState.clientes.splice(idx, 1);
    return { rows: [] };
  }

  // 8. Órdenes
  if (q.includes('operacion.vw_ordenes_detalle')) {
    const rows = [...memoryState.ordenes]
      .sort((a, b) => (`${b.fecha_orden} ${b.hora_orden}`).localeCompare(`${a.fecha_orden} ${a.hora_orden}`) || b.idorden - a.idorden)
      .map(formatOrdenRow);
    return { rows };
  }

  if (q.includes('operacion.sp_registrar_orden')) {
    const [idcliente, idsedetrab, idestadoorden, platosJson] = params;
    const platosParsed = typeof platosJson === 'string' ? JSON.parse(platosJson) : platosJson;
    if (!Array.isArray(platosParsed) || platosParsed.length === 0) {
      throw new Error('La orden debe contener al menos un plato');
    }
    const nuevoId = memoryState.nextIds.orden++;
    memoryState.ordenes.push({
      idorden: nuevoId,
      fecha_orden: todayDateISO(),
      hora_orden: nowTimeHMS(),
      idestadoorden: Number(idestadoorden) || 200400001,
      idcliente: Number(idcliente),
      idsedetrab: Number(idsedetrab),
      platos: platosParsed.map((p) => ({
        idmenuplato: Number(p.idmenuplato),
        cantidad_ordenplat: Number(p.cantidad || 1),
        preciounitario_ordenplat: Number(p.preciounitario || 0),
        descripcion_ordenplat: String(p.descripcion || ''),
        idestadoordenplato: Number(p.idestadoordenplato || 200600001),
      })),
    });
    return { rows: [{ p_idorden_generada: nuevoId }] };
  }

  // 9. Cocina
  if (q.includes('operacion.vw_cocina_orden_platos')) {
    const rows = [];
    const sorted = [...memoryState.ordenes].sort((a, b) =>
      (`${a.fecha_orden} ${a.hora_orden}`).localeCompare(`${b.fecha_orden} ${b.hora_orden}`)
    );
    sorted.forEach((o) => {
      const asig = memoryState.asignaciones.find((a) => a.idsedetrab === o.idsedetrab);
      const sede = memoryState.sedes.find((s) => s.idsede === asig?.idsede);
      o.platos.forEach((p) => {
        rows.push({
          idorden: o.idorden,
          fecha_orden: o.fecha_orden,
          hora_orden: o.hora_orden,
          estado_orden: ESTADO_ORDEN_BY_ID[o.idestadoorden] || 'Pendiente',
          idsedetrab: o.idsedetrab,
          idsede: sede?.idsede ?? asig?.idsede ?? 1,
          nombre_sede: sede?.nombre_sede || 'Sede Principal Pitalito',
          idmenuplato: p.idmenuplato,
          cantidad_ordenplat: p.cantidad_ordenplat,
          preciounitario_ordenplat: p.preciounitario_ordenplat,
          descripcion_ordenplat: p.descripcion_ordenplat,
          idestadoordenplato: p.idestadoordenplato,
          estado_ordenplato: ESTADO_PLATO_BY_ID[p.idestadoordenplato] || 'Pendiente',
        });
      });
    });
    if (q.includes('WHERE idmenuplato = $1')) {
      const idmenuplato = Number(params[0]);
      const filtradas = rows.filter((r) => Number(r.idmenuplato) === idmenuplato);
      return { rows: q.includes('LIMIT 1') ? filtradas.slice(0, 1) : filtradas };
    }
    return { rows };
  }

  if (q.includes('operacion.sp_actualizar_estado_orden_plato')) {
    const [idorden, idmenuplato, idestadoordenplato] = params.map(Number);
    const orden = memoryState.ordenes.find((o) => o.idorden === idorden);
    if (!orden) throw new Error('Orden no encontrada');
    const plato = orden.platos.find((p) => p.idmenuplato === idmenuplato);
    if (!plato) throw new Error('Plato no encontrado en la orden');
    plato.idestadoordenplato = idestadoordenplato;

    // Sincronizar estado de la orden automáticamente
    const estados = orden.platos.map((p) => p.idestadoordenplato);
    if (estados.every((e) => e === 200600004)) {
      orden.idestadoorden = 200400004; // Cancelada
    } else if (estados.every((e) => e === 200600003 || e === 200600004)) {
      orden.idestadoorden = 200400003; // Entregada / Lista
    } else if (estados.some((e) => e === 200600002 || e === 200600003)) {
      orden.idestadoorden = 200400002; // En proceso
    } else {
      orden.idestadoorden = 200400001; // Pendiente
    }
    return { rows: [] };
  }

  // 10. Ventas
  if (q.includes('operacion.vw_ventas_resumen')) {
    const rows = [...memoryState.ventas]
      .sort((a, b) => (`${b.fecha_venta} ${b.hora_venta}`).localeCompare(`${a.fecha_venta} ${a.hora_venta}`) || b.idventa - a.idventa)
      .map((v) => {
        const asig = memoryState.asignaciones.find((a) => a.idsedetrab === v.idsedetrab);
        const sede = memoryState.sedes.find((s) => s.idsede === asig?.idsede);
        return {
          idventa: v.idventa,
          idorden: v.idorden,
          fecha_venta: v.fecha_venta,
          hora_venta: v.hora_venta,
          total_venta: v.total_venta,
          idestadoventa: v.idestadoventa,
          estado_venta: ESTADO_VENTA_BY_ID[v.idestadoventa] || 'Pagada',
          idmetodopagoventa: v.idmetodopagoventa,
          metodopago_venta: METODO_PAGO_BY_ID[v.idmetodopagoventa] || 'Efectivo',
          idsedetrab: v.idsedetrab,
          idsede: sede?.idsede ?? asig?.idsede ?? 1,
          nombre_sede: sede?.nombre_sede || 'Sede Principal Pitalito',
        };
      });
    return { rows };
  }

  if (q.includes('operacion.sp_registrar_venta_orden')) {
    const [idorden, idestadoventa, idmetodopagoventa, idsedetrab] = params.map(Number);
    const orden = memoryState.ordenes.find((o) => o.idorden === idorden);
    if (!orden) throw new Error('Orden no encontrada');
    if (memoryState.ventas.some((v) => v.idorden === idorden)) {
      throw new Error(`La orden #${idorden} ya tiene una venta registrada`);
    }
    const ordenInfo = formatOrdenRow(orden);
    const nuevoId = memoryState.nextIds.venta++;
    const venta = {
      idventa: nuevoId,
      idorden,
      fecha_venta: todayDateISO(),
      hora_venta: nowTimeHMS(),
      idestadoventa: idestadoventa || 200800002,
      idmetodopagoventa: idmetodopagoventa || 200700001,
      idsedetrab,
      total_venta: ordenInfo.total_orden_calculado,
    };
    memoryState.ventas.push(venta);
    memoryState.logVentas.unshift({
      id_auditoria: memoryState.nextIds.logVenta++,
      operacion: 'INSERT',
      fecha_evento: new Date().toISOString(),
      idventa: nuevoId,
      usuario_bd: pgUsername,
      datos_nuevos: {
        idventa: nuevoId,
        idorden,
        total_venta: venta.total_venta,
        estado_venta: ESTADO_VENTA_BY_ID[venta.idestadoventa] || 'Pagada',
      },
    });
    return { rows: [{ p_idventa_generada: nuevoId }] };
  }

  if (q.includes('operacion.sp_actualizar_estado_venta')) {
    const [idventa, idestadoventa] = params.map(Number);
    const venta = memoryState.ventas.find((v) => v.idventa === idventa);
    if (!venta) throw new Error('Venta no encontrada');
    venta.idestadoventa = idestadoventa;
    memoryState.logVentas.unshift({
      id_auditoria: memoryState.nextIds.logVenta++,
      operacion: 'UPDATE',
      fecha_evento: new Date().toISOString(),
      idventa,
      usuario_bd: pgUsername,
      datos_nuevos: {
        idventa,
        total_venta: venta.total_venta,
        estado_venta: ESTADO_VENTA_BY_ID[idestadoventa] || 'Pagada',
      },
    });
    return { rows: [] };
  }

  // 11. Productos e inventario
  if (q.includes('compras.vw_productos_catalogo')) {
    return { rows: memoryState.productos.map((p) => ({ ...p })) };
  }

  if (q.includes('inventario.vw_ultimo_inventario_sede')) {
    const porSede = new Map();
    memoryState.inventarios.forEach((inv) => {
      porSede.set(inv.idsede, inv);
    });
    const rows = [];
    porSede.forEach((inv) => {
      const sede = memoryState.sedes.find((s) => s.idsede === inv.idsede);
      inv.detalles.forEach((d) => {
        const prod = memoryState.productos.find((p) => p.idproducto === d.idproducto);
        rows.push({
          idinventario: inv.idinventario,
          idsede: inv.idsede,
          nombre_sede: sede?.nombre_sede || `Sede #${inv.idsede}`,
          tipo_inventario: TIPO_INV_BY_ID[inv.idtipoinventario] || 'General',
          estado_inventario: ESTADO_INV_BY_ID[inv.idestadoinventario] || 'Pendiente',
          fecha_inventario: inv.fecha_inventario,
          idproducto: d.idproducto,
          nombre_producto: prod?.nombre_producto || `Producto #${d.idproducto}`,
          unidadmedida_producto: prod?.unidadmedida_producto || 'und',
          cantidad_inventariopro: d.cantidad_inventariopro,
          descripcion_inventariopro: d.descripcion_inventariopro,
          estado_inventariopro: ESTADO_INV_PROD_BY_ID[d.idestadoinvpro] || 'Pendiente revisión',
        });
      });
    });
    return { rows };
  }

  if (q.includes('inventario.sp_registrar_inventario_diario')) {
    const [idtipoinventario, fecha_inventario, idestadoinventario, idsedetrab, detallesJson] = params;
    const detalles = typeof detallesJson === 'string' ? JSON.parse(detallesJson) : detallesJson;
    if (!Array.isArray(detalles) || detalles.length === 0) {
      throw new Error('Debe registrar al menos un producto en el inventario');
    }
    const asig = memoryState.asignaciones.find((a) => a.idsedetrab === Number(idsedetrab));
    const nuevoId = memoryState.nextIds.inventario++;
    const inv = {
      idinventario: nuevoId,
      idsede: asig?.idsede ?? 1,
      idsedetrab: Number(idsedetrab),
      idtipoinventario: Number(idtipoinventario) || 400300003,
      idestadoinventario: Number(idestadoinventario) || 400400002,
      fecha_inventario: fecha_inventario || todayDateISO(),
      detalles: detalles.map((d) => ({
        idproducto: Number(d.idproducto),
        cantidad_inventariopro: Number(d.cantidad || 0),
        descripcion_inventariopro: String(d.descripcion || 'Conteo físico'),
        idestadoinvpro: Number(d.idestadoinvpro || 400100002),
      })),
    };
    memoryState.inventarios.push(inv);
    inv.detalles.forEach((d) => {
      memoryState.logInventario.unshift({
        id_auditoria: memoryState.nextIds.logInventario++,
        operacion: 'INSERT',
        fecha_evento: new Date().toISOString(),
        idinventario: nuevoId,
        idproducto: d.idproducto,
        usuario_bd: pgUsername,
        datos_nuevos: { idinventario: nuevoId, idproducto: d.idproducto, cantidad: d.cantidad_inventariopro },
      });
    });
    return { rows: [{ p_idinventario_generado: nuevoId }] };
  }

  if (q.includes('inventario.sp_actualizar_inventario_producto')) {
    const [idproducto, idinventario, cantidad, descripcion, idestadoinvpro] = params;
    const inv = memoryState.inventarios.find((i) => i.idinventario === Number(idinventario));
    if (!inv) throw new Error('Inventario no encontrado');
    const det = inv.detalles.find((d) => d.idproducto === Number(idproducto));
    if (!det) throw new Error('Producto no encontrado en este inventario');
    det.cantidad_inventariopro = Number(cantidad);
    det.descripcion_inventariopro = String(descripcion || det.descripcion_inventariopro);
    det.idestadoinvpro = Number(idestadoinvpro || det.idestadoinvpro);
    memoryState.logInventario.unshift({
      id_auditoria: memoryState.nextIds.logInventario++,
      operacion: 'UPDATE',
      fecha_evento: new Date().toISOString(),
      idinventario: Number(idinventario),
      idproducto: Number(idproducto),
      usuario_bd: pgUsername,
      datos_nuevos: { cantidad: det.cantidad_inventariopro, descripcion: det.descripcion_inventariopro },
    });
    return { rows: [] };
  }

  // 12. Reportes
  if (q.includes('operacion.fn_reporte_ventas_mes')) {
    const [anio, mes, idsede] = params;
    const prefix = `${anio}-${String(mes).padStart(2, '0')}`;
    const grupos = new Map();

    memoryState.ventas.forEach((v) => {
      if (!String(v.fecha_venta || '').slice(0, 7).startsWith(prefix)) return;
      const asig = memoryState.asignaciones.find((a) => a.idsedetrab === v.idsedetrab);
      if (idsede && Number(asig?.idsede) !== Number(idsede)) return;
      const key = `${v.idestadoventa}-${v.idmetodopagoventa}`;
      if (!grupos.has(key)) {
        grupos.set(key, {
          estado_venta: ESTADO_VENTA_BY_ID[v.idestadoventa] || 'Pagada',
          idmetodopagoventa: v.idmetodopagoventa,
          metodopago_venta: METODO_PAGO_BY_ID[v.idmetodopagoventa] || 'Efectivo',
          cantidad_ventas: 0,
          total_vendido: 0,
        });
      }
      const g = grupos.get(key);
      g.cantidad_ventas += 1;
      g.total_vendido += Number(v.total_venta || 0);
    });

    return { rows: Array.from(grupos.values()) };
  }

  if (q.includes('operacion.fn_ranking_platos_vendidos')) {
    const [inicio, fin, idsede] = params;
    const platosMap = new Map();

    memoryState.ordenes.forEach((o) => {
      if (o.idestadoorden === 200400004) return;
      const fecha = String(o.fecha_orden || '').slice(0, 10);
      if (inicio && fecha < String(inicio).slice(0, 10)) return;
      if (fin && fecha > String(fin).slice(0, 10)) return;
      const asig = memoryState.asignaciones.find((a) => a.idsedetrab === o.idsedetrab);
      if (idsede && Number(asig?.idsede) !== Number(idsede)) return;

      o.platos.forEach((p) => {
        if (p.idestadoordenplato === 200600004) return;
        if (!platosMap.has(p.idmenuplato)) {
          platosMap.set(p.idmenuplato, {
            idmenuplato: p.idmenuplato,
            total_cantidad_vendida: 0,
            numero_ordenes: 0,
            total_ingresos: 0,
          });
        }
        const entry = platosMap.get(p.idmenuplato);
        const cant = Number(p.cantidad_ordenplat || 1);
        entry.total_cantidad_vendida += cant;
        entry.numero_ordenes += 1;
        entry.total_ingresos += cant * Number(p.preciounitario_ordenplat || 0);
      });
    });

    const rows = Array.from(platosMap.values()).sort((a, b) => b.total_ingresos - a.total_ingresos);
    return { rows };
  }

  if (q.includes('operacion.fn_ranking_clientes_frecuentes')) {
    const [inicio, fin, limite, idsede] = params;
    const cliMap = new Map();

    memoryState.ordenes.forEach((o) => {
      if (o.idestadoorden === 200400004) return;
      const fecha = String(o.fecha_orden || '').slice(0, 10);
      if (inicio && fecha < String(inicio).slice(0, 10)) return;
      if (fin && fecha > String(fin).slice(0, 10)) return;
      const asig = memoryState.asignaciones.find((a) => a.idsedetrab === o.idsedetrab);
      if (idsede && Number(asig?.idsede) !== Number(idsede)) return;
      const cli = memoryState.clientes.find((c) => c.idcliente === o.idcliente);
      if (!cli) return;
      if (!cliMap.has(cli.idcliente)) {
        cliMap.set(cli.idcliente, {
          idcliente: cli.idcliente,
          nombre_cliente: nombreCompletoCliente(cli),
          telefono_cliente: cli.telefono_cliente,
          total_ordenes: 0,
          ultima_orden: fecha,
        });
      }
      const entry = cliMap.get(cli.idcliente);
      entry.total_ordenes += 1;
      if (fecha > entry.ultima_orden) entry.ultima_orden = fecha;
    });

    const rows = Array.from(cliMap.values())
      .sort((a, b) => b.total_ordenes - a.total_ordenes || String(b.ultima_orden).localeCompare(String(a.ultima_orden)))
      .slice(0, Number(limite) || 10);
    return { rows };
  }

  // 13. Auditoría
  if (q.includes('auditoria.vw_log_venta')) {
    return { rows: memoryState.logVentas };
  }

  if (q.includes('auditoria.vw_log_inventario_producto')) {
    return { rows: memoryState.logInventario };
  }

  return { rows: [] };
}

let useMockPostgres = !process.env.PG_HOST || !process.env.PG_DATABASE;

function isConnectionError(err) {
  if (!err) return false;
  const code = err.code || '';
  const msg = String(err.message || '');
  return (
    code === 'ECONNREFUSED' ||
    code === 'ENOTFOUND' ||
    code === 'ETIMEDOUT' ||
    code === 'EHOSTUNREACH' ||
    code === 'EAI_AGAIN' ||
    msg.includes('ECONNREFUSED') ||
    msg.includes('Connection terminated') ||
    msg.includes('timeout')
  );
}

function createMockPool(pgUsername = 'usr_bd_admin') {
  return {
    query: async (sql, params = []) => executeMockQuery(sql, params, pgUsername),
    connect: async () => ({
      query: async (sql, params = []) => executeMockQuery(sql, params, pgUsername),
      release: () => {},
    }),
  };
}

function createSafePool(config, pgUsername = 'usr_bd_admin') {
  if (useMockPostgres) {
    return createMockPool(pgUsername);
  }
  try {
    const realPool = new Pool({
      ...config,
      connectionTimeoutMillis: 2500,
    });
    const mock = createMockPool(pgUsername);
    return {
      async query(sql, params = []) {
        if (useMockPostgres) return mock.query(sql, params);
        try {
          return await realPool.query(sql, params);
        } catch (err) {
          if (isConnectionError(err)) {
            console.warn('[AI Studio] PostgreSQL no alcanzable — activando mock en memoria:', err.message);
            useMockPostgres = true;
            return mock.query(sql, params);
          }
          throw err;
        }
      },
      async connect() {
        if (useMockPostgres) return mock.connect();
        try {
          return await realPool.connect();
        } catch (err) {
          if (isConnectionError(err)) {
            console.warn('[AI Studio] PostgreSQL no alcanzable — activando mock en memoria:', err.message);
            useMockPostgres = true;
            return mock.connect();
          }
          throw err;
        }
      },
    };
  } catch (err) {
    console.warn('[AI Studio] PostgreSQL no conectado — usando mock en memoria:', err.message);
    useMockPostgres = true;
    return createMockPool(pgUsername);
  }
}

async function connectPostgres() {
  if (useMockPostgres) {
    console.warn('[AI Studio] PostgreSQL no configurado — usando mock en memoria con datos iniciales');
    return false;
  }
  try {
    const testPool = new Pool({
      host: process.env.PG_HOST,
      port: Number(process.env.PG_PORT || 5432),
      database: process.env.PG_DATABASE,
      user: process.env.PG_AUTH_USER,
      password: process.env.PG_AUTH_PASSWORD,
      connectionTimeoutMillis: 2500,
    });
    await testPool.query('SELECT 1');
    await testPool.end();
    console.log(`PostgreSQL conectado -> ${process.env.PG_DATABASE}`);
    return true;
  } catch (err) {
    console.warn('[AI Studio] PostgreSQL no alcanzable — usando mock en memoria:', err.message);
    useMockPostgres = true;
    return false;
  }
}

function isPostgresMock() {
  return useMockPostgres;
}

// Pool exclusivo para validar login (fn_validar_login)
const authPool = createSafePool({
  host: process.env.PG_HOST,
  port: Number(process.env.PG_PORT || 5432),
  database: process.env.PG_DATABASE,
  user: process.env.PG_AUTH_USER,
  password: process.env.PG_AUTH_PASSWORD,
  max: 10,
}, 'auth_pool');

// Obtiene o crea un Pool conectado directamente con el usuario propio del trabajador en PostgreSQL
function getUserPool(pgUsername, pgPassword) {
  if (useMockPostgres) {
    return createMockPool(pgUsername);
  }
  if (!userPools.has(pgUsername)) {
    const pool = createSafePool({
      host: process.env.PG_HOST,
      port: Number(process.env.PG_PORT || 5432),
      database: process.env.PG_DATABASE,
      user: pgUsername,
      password: pgPassword,
      max: 5,
      idleTimeoutMillis: 300000,
    }, pgUsername);
    userPools.set(pgUsername, pool);
  }
  return userPools.get(pgUsername);
}

module.exports = { authPool, getUserPool, connectPostgres, isPostgresMock };