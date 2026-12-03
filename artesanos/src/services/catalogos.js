// Identificadores de catálogos operativos esperados por la API

export const ROL_IDS = {
    administrador: 100200001,
    cajero: 100200002,
    mesero: 100200003,
    cocinero: 100200004,
    cocina: 100200004,
};

export const CARGO_IDS = {
    administrador: 100300001,
    cajero: 100300002,
    mesero: 100300003,
    cocinero: 100300004,
};

export const ESTADO_TRABAJADOR_IDS = {
    activo: 100400001,
    renuncio: 100400002,
    inactivo: 100400003,
    despedido: 100400004,
};

export const ESTADO_ORDEN_IDS = {
    pendiente: 200400001,
    enProceso: 200400002,
    entregada: 200400003,
    cancelada: 200400004,
};

export const ESTADO_PLATO_IDS = {
    pendiente: 200600001,
    enProceso: 200600002,
    preparado: 200600003,
    cancelado: 200600004,
};

export const METODO_PAGO_IDS = {
    efectivo: 200700001,
    transferencia: 200700002,
    datafono: 200700003,
};

export const ESTADO_VENTA_IDS = {
    pendiente: 200800001,
    pagada: 200800002,
    cancelada: 200800003,
};

export const ESTADO_INV_PRODUCTO_IDS = {
    pendienteRevision: 400100001,
    revisado: 400100002,
    observado: 400100003,
    inactivo: 400100004,
};

export const TIPO_INVENTARIO_IDS = {
    carnicus: 400300001,
    pizzetas: 400300002,
    general: 400300003,
};

export const ESTADO_INVENTARIO_IDS = {
    pendiente: 400400001,
    enProceso: 400400002,
    finalizado: 400400003,
    cancelado: 400400004,
};
