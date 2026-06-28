// =====================================================
// 🔌 API ADAPTER — ELECTRON / WEB
// MODELO NUEVO: Mesas fijas + MesasActivas (estado)
// ✅ Electron: usa preload (window.electronAPI)
// ✅ Web: usa fetch + Socket.IO si aplica
// ✅ BLINDADO: si falta una función en preload, NO rompe (warn + noop)
// =====================================================

window.api = (() => {
  const isElectron = !!window.electronAPI;

  // helpers blindaje
  const warnMissing = (fnName) => {
    console.warn(`⚠️ electronAPI no expone "${fnName}" (ignorado / noop)`);
  };

  const call = (fnName, ...args) => {
    const fn = window.electronAPI?.[fnName];
    if (typeof fn !== "function") {
      warnMissing(fnName);
      return undefined;
    }
    try {
      return fn(...args);
    } catch (e) {
      console.error(`❌ Error llamando electronAPI.${fnName}:`, e);
      throw e;
    }
  };

  const on = (fnName, cb) => {
    const fn = window.electronAPI?.[fnName];
    if (typeof fn !== "function") {
      warnMissing(fnName);
      return () => {};
    }
    // algunos listeners devuelven unsubscribe, otros no
    try {
      const ret = fn(cb);
      return typeof ret === "function" ? ret : () => {};
    } catch (e) {
      console.error(`❌ Error registrando listener ${fnName}:`, e);
      return () => {};
    }
  };

  // ======================================================
  // 🟣 MODO ELECTRON
  // ======================================================
  if (isElectron) {
    console.log("🔌 Modo Electron activo");

    return {
      // ================= MESAS =================
      // ✅ NUEVO NOMBRE
      obtenerMesas: () => call("obtenerMesas"),

      // ⬇️ compatibilidad por si algún módulo viejo sigue llamando getMesas()
      getMesas: () => call("obtenerMesas"),

      guardarMesa: (mesa) => call("guardarMesa", mesa),

      cerrarMesa: (numeroMesa) => call("cerrarMesa", numeroMesa),

      // ⬇️ evento viejo (no existe en preload nuevo). Lo dejamos, pero NO rompe.
      onMesasCambiadas: (cb) => on("onMesasCambiadas", cb),

      // ================= PEDIDOS =================
      enviarPedidos: (pedidos) => call("enviarPedidos", pedidos),

      pedidoListo: (mesa) => call("pedidoListo", mesa),

      pedidoEntregado: (mesa) => call("pedidoEntregado", mesa),

      // ================= COMENTARIOS =================
      enviarComentario: (coment) => call("enviarComentario", coment),

      onNuevoComentario: (cb) => on("onNuevoComentario", cb),

      // ================= IMPRESIÓN =================
      imprimirHTML: (html) => {
        // tu preload viejo usaba imprimirHTMLDirecto
        // lo mantenemos por compatibilidad
        return (
          call("imprimirHTMLDirecto", html) ??
          call("imprimirHTML", html)
        );
      },

      // ================= CIERRE DE CAJA =================
      enviarCierreMesa: (data) => call("enviarCierreMesa", data),

      // en tus logs aparece onNuevaReservaCierre / onNuevaMesaCierre (nombres distintos)
      onNuevaMesaCierre: (cb) => {
        // intenta ambos nombres, sin romper
        const fnA = window.electronAPI?.onNuevaMesaCierre;
        const fnB = window.electronAPI?.onNuevaReservaCierre;
        if (typeof fnA === "function") return on("onNuevaMesaCierre", cb);
        if (typeof fnB === "function") return on("onNuevaReservaCierre", cb);
        warnMissing("onNuevaMesaCierre / onNuevaReservaCierre");
        return () => {};
      },

      // ================= RESERVAS =================
      obtenerReservas: () => call("obtenerReservas"),

      agregarReserva: (data) => call("agregarReserva", data),

      eliminarReserva: (id) => call("eliminarReserva", id),

      marcarReservaPagada: (id) => call("marcarReservaPagada", id),
    };
  }

  // ======================================================
  // 🌐 MODO WEB
  // ======================================================
  console.log("🌐 Modo Web activo");

  const baseURL = `${window.location.origin}/api`;

  return {
    // ================= MESAS =================
    // ✅ NUEVO NOMBRE
    obtenerMesas: async () => {
      const res = await fetch(`${baseURL}/mesas`);
      return res.json();
    },

    // ⬇️ compatibilidad
    getMesas: async () => {
      const res = await fetch(`${baseURL}/mesas`);
      return res.json();
    },

    guardarMesa: async (mesa) => {
      const res = await fetch(`${baseURL}/mesas`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(mesa),
      });
      return res.json();
    },

    cerrarMesa: async (numeroMesa) => {
      const res = await fetch(`${baseURL}/mesas/${numeroMesa}`, {
        method: "DELETE",
      });
      return res.json();
    },

    onMesasCambiadas: () => {
      console.log("ℹ️ Web: mesas se actualizan vía Socket.IO (si está implementado)");
    },

    // ================= PEDIDOS =================
    enviarPedidos: async (pedidos) => {
      const res = await fetch(`${baseURL}/pedidos`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(pedidos),
      });
      return res.json();
    },

    pedidoListo: () => {},
    pedidoEntregado: () => {},

    // ================= COMENTARIOS =================
    enviarComentario: async (coment) => {
      const res = await fetch(`${baseURL}/comentarios`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(coment),
      });
      return res.json();
    },

    onNuevoComentario: () => {},

    // ================= IMPRESIÓN =================
    imprimirHTML: (html) => {
      console.log("🖨️ Impresión web simulada:\n", html);
    },

    // ================= CIERRE DE CAJA =================
    enviarCierreMesa: async (data) => {
      const res = await fetch(`${baseURL}/cierres`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      return res.json();
    },

    onNuevaMesaCierre: () => {},

    // ================= RESERVAS =================
    obtenerReservas: async () => {
      const res = await fetch(`${baseURL}/reservas`);
      return res.json();
    },

    agregarReserva: async (data) => {
      const res = await fetch(`${baseURL}/reservas`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      return res.json();
    },

    eliminarReserva: async (id) => {
      const res = await fetch(`${baseURL}/reservas/${id}`, {
        method: "DELETE",
      });
      return res.json();
    },

    marcarReservaPagada: async (id) => {
      const res = await fetch(`${baseURL}/reservas/pagar/${id}`, {
        method: "POST",
      });
      return res.json();
    },
  };
})();
