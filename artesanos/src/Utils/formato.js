// Funciones para mostrar datos con formato.

// "1075284912" -> "C.C. 1.075.284.912"
export const formatearCedula = (c) => (c ? `C.C. ${Number(c).toLocaleString("es-CO")}` : "—");

// "3124589210" -> "+57 312 458 9210"
export const formatearTelefono = (t) =>
    t && t.length === 10 ? `+57 ${t.slice(0, 3)} ${t.slice(3, 6)} ${t.slice(6)}` : t || "—";

// Para inputs mientras se escribe: "3124589" -> "312 458 9"  (máximo 10 dígitos)
export const formatearTelefonoInput = (valor = "") => {
    const d = valor.replace(/\D/g, "").slice(0, 10);
    return [d.slice(0, 3), d.slice(3, 6), d.slice(6)].filter(Boolean).join(" ");
};

export const formatearPesos = (n) => `$${Number(n || 0).toLocaleString("es-CO")}`;