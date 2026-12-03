// Menú de navegación según el rol del usuario.
// Para agregar o quitar opciones de un rol, edita solo este archivo.
// Un item con "items" es un desplegable; uno con "to" es un enlace directo.

export const MENU_POR_ROL = {
    admin: [
        { id: "inicio", label: "Inicio", icon: "dashboard", to: "/inicio" },
        {
            id: "personal",
            label: "Personal",
            icon: "badge",
            items: [
                { label: "Trabajadores", icon: "groups", to: "/trabajadores" },
                { label: "Sedes", icon: "store", to: "/sedes" },
            ],
        },
        {
            id: "operaciones",
            label: "Operaciones",
            icon: "local_pizza",
            items: [
                { label: "Menú", icon: "restaurant_menu", to: "/menu" },
                { label: "Comandas", icon: "soup_kitchen", to: "/comandas/admin" },
                { label: "Órdenes", icon: "receipt_long", to: "/ordenes/admin" },
                { label: "Ventas", icon: "point_of_sale", to: "/ventas/admin" },
                { label: "Clientes", icon: "person", to: "/clientes/admin" },
            ],
        },
        {
            id: "inventario",
            label: "Inventario",
            icon: "inventory_2",
            items: [
                { label: "Productos", icon: "category", to: "/productos" },
                { label: "Inventarios", icon: "warehouse", to: "/inventarios/admin" },
                { label: "Proveedores", icon: "local_shipping", to: "/proveedores" },
                { label: "Pedidos a proveedores", icon: "assignment", to: "/pedidos-proveedores" },
            ],
        },
        {
            id: "reportes",
            label: "Reportes",
            icon: "bar_chart",
            items: [
                { label: "Generar reportes", icon: "insights", to: "/reportes" },
            ],
        },
    ],

    cajero: [
        { id: "inicio", label: "Inicio", icon: "dashboard", to: "/inicio" },
        { id: "ventas", label: "Ventas", icon: "point_of_sale", to: "/ventas" },
    ],

    cocinero: [
        { id: "inicio", label: "Inicio", icon: "dashboard", to: "/inicio" },
        { id: "comandas", label: "Comandas", icon: "restaurant", to: "/comandas" },
        { id: "inventario", label: "Inventario", icon: "inventory_2", to: "/inventarios" },
    ],

    mesero: [
        { id: "inicio", label: "Inicio", icon: "dashboard", to: "/inicio" },
        { id: "ordenes", label: "Órdenes", icon: "receipt_long", to: "/ordenes" },
        { id: "clientes", label: "Clientes", icon: "person", to: "/clientes" },
    ],
};

// Página a la que llega cada rol al iniciar sesión
export const RUTA_INICIO = {
    admin: "/inicio",
    cajero: "/inicio",
    cocinero: "/inicio",
    mesero: "/inicio",
};

export const ETIQUETA_ROL = {
    admin: "Administrador",
    cajero: "Cajero",
    cocinero: "Cocinero",
    mesero: "Mesero",
};
