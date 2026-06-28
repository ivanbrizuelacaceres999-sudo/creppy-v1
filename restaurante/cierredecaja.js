// =====================================================
// 📦 CIERREDECAJA.JS — RETIROS + HISTÓRICO + DELIVERY/RESERVAS + ESTADÍSTICAS
// =====================================================

window.addEventListener("DOMContentLoaded", async() => {
  const contenedor = document.getElementById("cierre-container");
  if (!contenedor) return console.error("❌ No se encontró #cierre-container");

  const isElectron = !!window.electronAPI;

  console.log("🧾 cierredecaja.js cargado");
   


  ///
  function esFechaCerradaPorDefecto(fechaStr) {
  // fechaStr formato: "DD/MM/YYYY"
  const [d, m, y] = fechaStr.split("/").map(Number);
  const f = new Date(y, m - 1, d);

  const corte = new Date(2026, 1, 6); // 06/02/2026 (mes 1 = febrero)

  return f < corte;
}

async function validarFechaManual(fechaStr) {
  // Fechas viejas: permitir siempre (ya cerradas)
  if (esFechaCerradaPorDefecto(fechaStr)) {
    return { ok: true, motivo: "fecha_historica" };
  }

  // Fechas actuales: consultar a Mongo si existe cierre del día
  try {
    const res = await window.electronAPI.obtenerCierreDelDia(fechaStr);

    // ✅ Si NO hay cierre todavía → permitir (se va a crear)
    if (!res || !res.ok || !res.cierre) {
      return { ok: true, motivo: "sin_cierre_aun" };
    }

    // ✅ Si hay cierre y está activo → permitir
    if (res.cierre.cerrado === false) {
      return { ok: true, motivo: "cierre_activo" };
    }

    // ❌ Si hay cierre pero ya está cerrado → no permitir
    if (res.cierre.cerrado === true) {
      return { ok: false, motivo: "fecha_ya_cerrada" };
    }

    // Fallback (no debería pasar)
    return { ok: true, motivo: "ok_fallback" };
  } catch (err) {
    console.error("❌ Error en validarFechaManual:", err);

    // ⚠️ En caso de error de IPC, no bloqueamos al usuario
    return { ok: true, motivo: "error_ipc" };
  }
}

async function cargarCierrePorFecha(fechaStr) {
  const [d, m, y] = fechaStr.split("/").map(Number);
  const f = new Date(y, m - 1, d);

  const corte = new Date(2026, 1, 6); // 06/02/2026

  // 📚 HISTÓRICO (fechas viejas)
  if (f < corte) {
    const res = await window.electronAPI.obtenerCierrePorFecha(fechaStr);

    if (res?.ok && res?.cierre) {
      cierreAnterior = res.cierre;
      mesasCerradas = Array.isArray(res.cierre.mesas)
        ? [...res.cierre.mesas]
        : [];
      return true;
    }

    cierreAnterior = null;
    mesasCerradas = [];
    return false;
  }

  // 🔄 FLUJO NORMAL (fecha actual o futura)
  const res = await window.electronAPI.obtenerCierreDelDia(fechaStr);

  if (res?.ok && res?.cierre) {
    cierreAnterior = null; // es cierre activo
    mesasCerradas = Array.isArray(res.cierre.mesas)
      ? [...res.cierre.mesas]
      : [];
    return true;
  }

  cierreAnterior = null;
  mesasCerradas = [];
  return false;
}

  //funcion para obtener la fecha actual 
function obtenerFechaActual() {
  const d = new Date();
  const dia = String(d.getDate()).padStart(2, "0");
  const mes = String(d.getMonth() + 1).padStart(2, "0");
  const anio = d.getFullYear();
  return `${dia}/${mes}/${anio}`;
}


  // =====================================================
  // 🔹 ESTADO
  // =====================================================
  // =====================================================
// 🔹 ESTADO (FUENTE REAL: CIERRE ACTIVO EN MONGO)
// =====================================================

let mesasCerradas = [];
let retiros = [];

let fechaManual = obtenerFechaActual();
let fechaConfirmada = false;
let fechaCierreActivo = null;  // 👈 fecha REAL del cierre abierto en Mongo


let cajaInicial = null;
let cajaInicialFijada = false;

// histórico
let fechasCierres = [];
let fechaBuscar = "";
let cierreActivo = false;   // 👈 NECESARIO para que no explote el render

let cierreAnterior = null;

// estado estadísticas
let tipoEstadistica = ""; // "mensual" o "semanal"
let mesSeleccionado = null;
let resultadoEstadistica = null;

// =====================================================
// 🟣 CARGAR CIERRE ACTIVO DEL DÍA (si existe en Mongo)
// =====================================================
// =====================================================
// 🟣 CARGAR CIERRE ACTIVO DEL DÍA (si existe en Mongo) — FIX
// =====================================================
// =====================================================
// 🟣 CARGAR CIERRE ACTIVO DEL DÍA (DEBUG FULL)
// =====================================================
// ✅ CIERREDECAJA.JS — SOLO FIX DEL BUG (cierre activo por fecha vieja)
// Reemplazá tu función cargarCierreActivoDelDia() por esta:
async function cargarCierreActivoDelDia() {
  console.log("🟣 [cargarCierreActivoDelDia] INICIO");

  try {
    let res = null;

    if (window.electronAPI?.obtenerCierreActivo) {
      res = await window.electronAPI.obtenerCierreActivo();
    } else {
      res = await window.electronAPI.obtenerCierreDelDia(fechaManual);
    }

    const hoy = obtenerFechaActual();

    // ❌ No hay cierre o está cerrado
    if (!res?.ok || !res.cierre || res.cierre.cerrado === true) {
      console.warn("⚠️ No hay cierre activo válido:", res?.cierre);

      cierreActivo = false;
      fechaCierreActivo = null;
      fechaManual = hoy;
      fechaConfirmada = false;

      mesasCerradas = [];
      retiros = [];
      cajaInicial = null;
      cajaInicialFijada = false;

      renderPantalla();
      console.log("🟣 [cargarCierreActivoDelDia] FIN (sin cierre activo)");
      return;
    }

    const cierre = res.cierre;

    // 🔥 DEBUG CRÍTICO
    console.log("DEBUG cierre devuelto:", {
      fecha: cierre?.fecha,
      cerrado: cierre?.cerrado,
      mesas: Array.isArray(cierre?.mesas) ? cierre.mesas.length : "no-array"
    });

    // 🔥 Si el cierre activo es de otro día → crear nuevo
    if (cierre.fecha !== hoy) {
      console.log("⚠️ Cierre activo es de otro día. Creando nuevo cierre:", hoy);

      if (window.electronAPI?.crearNuevoCierreActivo) {
        await window.electronAPI.crearNuevoCierreActivo({ fecha: hoy });
      }

      cierreActivo = false;
      fechaCierreActivo = null;
      fechaManual = hoy;
      fechaConfirmada = false;

      mesasCerradas = [];
      retiros = [];
      cajaInicial = null;
      cajaInicialFijada = false;

      renderPantalla();
      return;
    }

    // ✅ Cierre activo válido del día actual
    cierreActivo = true;
    fechaCierreActivo = cierre.fecha;
    fechaManual = cierre.fecha;
    fechaConfirmada = true;

    const mesasDesdeMongo = Array.isArray(cierre.mesas) ? cierre.mesas : [];
    const deliveriesDesdeMongo = Array.isArray(cierre.deliveries) ? cierre.deliveries : [];
    const reservasDesdeMongo = Array.isArray(cierre.reservas) ? cierre.reservas : [];

    mesasCerradas = [
      ...mesasDesdeMongo.map(m => ({ ...m })),
      ...deliveriesDesdeMongo.map(d => ({
        ...d,
        numero: d.numero || d.numeroMesa || "delivery"
      })),
      ...reservasDesdeMongo.map(r => ({
        ...r,
        numero: "reserva"
      }))
    ];

    cajaInicial =
      cierre.cajaInicial ??
      cierre.caja_inicial ??
      cierre.cajaInicialEfectivo ??
      null;

    cajaInicialFijada =
      cajaInicial !== null && cajaInicial !== undefined;

    const retirosRaw =
      cierre.retiros ||
      cierre.retiro ||
      cierre.retirosDia ||
      [];

    retiros = Array.isArray(retirosRaw)
      ? retirosRaw.map(r => ({
          ...r,
          motivo:
            r.motivo ||
            r.descripcion ||
            r.motivoRetiro ||
            r.motivo_retiro ||
            ""
        }))
      : [];

    console.log("🟢 [cargarCierreActivoDelDia] estado cargado:", {
      cierreActivo,
      fechaCierreActivo,
      mesas: mesasCerradas.length,
      retiros: retiros.length,
      cajaInicial
    });

    renderPantalla();

  } catch (err) {
    console.error("❌ Error en cargarCierreActivoDelDia:", err);
  }

  console.log("🟣 [cargarCierreActivoDelDia] FIN");
}

function keyMesa(m) {
  const num = String(m?.numero || m?.numeroMesa || "").trim().toLowerCase();
  const total = Number(m?.total || m?.totalMesa || 0);
  const itemsLen = Array.isArray(m?.items) ? m.items.length : 0;
  return `${num}|${total}|${itemsLen}`;
}
  // =====================================================
  // 🔹 FORMATO Gs
  // =====================================================
  function gs(n) {
    return Number(n || 0).toLocaleString("es-ES");
  }
  

  // =====================================================
  // 🔹 CALCULAR TOTALES
  // =====================================================
  // =====================================================
// 🔹 CALCULAR TOTALES (VERSIÓN ROBUSTA)
// =====================================================
function calcularTotales(mesas) {
  const tot = {
    totalEfectivo: 0,
    totalQR: 0,
    totalTransferencia: 0,
    totalTarjetaCredito: 0,
    totalTarjetaDebito: 0,
    totalGeneral: 0,

    gananciaDelivery: 0,
    gananciaReserva: 0,
    gananciaLocal: 0,
  };

  const mesasValidas = (mesas || []).filter(
    m =>
      m &&
      (m.numero || m.numeroMesa) &&
      Array.isArray(m.pagos) &&
      m.pagos.length > 0
  );

  mesasValidas.forEach(mesa => {
    const rawNumero = String(mesa.numero || mesa.numeroMesa || "").toLowerCase();
    const totalMesa = Number(mesa.total || mesa.totalMesa || 0);

    // 📊 tipo de venta (delivery / reserva / local)
    if (rawNumero.includes("delivery")) {
      tot.gananciaDelivery += totalMesa;
    } else if (rawNumero.includes("reserva")) {
      tot.gananciaReserva += totalMesa;
    } else {
      tot.gananciaLocal += totalMesa;
    }

    // 💳 pagos
    mesa.pagos.forEach(p => {
      const monto = Number(p.monto || 0);
      if (!monto || monto <= 0) return;

      const metodo = String(p.metodo || "").toLowerCase();

      if (metodo.includes("efectivo")) tot.totalEfectivo += monto;
      else if (metodo.includes("qr")) tot.totalQR += monto;
      else if (metodo.includes("transfer")) tot.totalTransferencia += monto;
      else if (metodo.includes("credito")) tot.totalTarjetaCredito += monto;
      else if (metodo.includes("debito")) tot.totalTarjetaDebito += monto;

      tot.totalGeneral += monto;
    });
  });

  return tot;
}





// =====================================================
// 🔹 CONTADORES EN TIEMPO REAL (NO SE GUARDAN)
// =====================================================
function calcularContadoresTiempoReal(mesas) {
  let mesasCerradas = 0;
  let deliveriesCerrados = 0;

  (mesas || []).forEach(m => {
    const rawNumero = String(m.numero || m.numeroMesa || "").toLowerCase();

    if (rawNumero.includes("delivery")) {
      deliveriesCerrados++;
    } else {
      mesasCerradas++;
    }
  });

  return {
    mesasCerradas,
    deliveriesCerrados
  };
}




  // =====================================================
  // 🔹 TOTAL DE RETIROS
  // =====================================================
  function totalRetiros() {
    return retiros.reduce((acc, r) => acc + (Number(r.monto) || 0), 0);
  }
  function efectivoEnCajaActual(totales) {
  const efectivoInicial = Number(cajaInicial || 0);
  const efectivoVentas = Number(totales.totalEfectivo || 0);
  const retirado = totalRetiros();

  return efectivoInicial + efectivoVentas - retirado;
}


  // =====================================================
  // 🔹 LIMPIAR DÍA
  // =====================================================
  function limpiarDia() {
    fechaManual = "";
    fechaConfirmada = false;

    cajaInicial = null;
    cajaInicialFijada = false;

    retiros = [];

    mesasCerradas = [];
  }

  // =====================================================
  // 🔹 RENDER MESA
  // =====================================================
  
function renderMesaHTML(mesa) {
  const rawNumero = String(mesa?.numero || mesa?.numeroMesa || "").trim().toLowerCase();

  let titulo = "";
  if (rawNumero.includes("delivery")) {
    titulo = rawNumero.charAt(0).toUpperCase() + rawNumero.slice(1);
  } else if (rawNumero.includes("reserva")) {
    titulo = "Reserva";
  } else {
    titulo = rawNumero ? "Mesa " + rawNumero : "Mesa";
  }

  const totalMesa = Number(mesa?.total || mesa?.totalMesa || 0);

  const pagosHTML =
    Array.isArray(mesa?.pagos) && mesa.pagos.length
      ? `
        <ul class="pagos-lista">
          ${mesa.pagos
            .map(p => {
              const monto = Number(p?.monto ?? 0);
              const metodo = p?.metodo || "Sin definir";
              return `
                <li>
                  💳 ${metodo}: <strong>${gs(monto)} Gs</strong>
                </li>
              `;
            })
            .join("")}
        </ul>
      `
      : `<p><em>Sin pagos registrados</em></p>`;

  const itemsHTML =
    Array.isArray(mesa?.items) && mesa.items.length
      ? `
        <ul>
          ${mesa.items
            .map(
              it => `
                <li>
                  ${(it?.cantidad ?? 1)}× ${it?.consumicion || "(sin nombre)"} — ${gs(it?.total || 0)} Gs
                  ${
                    it?.agregados?.length
                      ? `<br><small>Agregados: ${it.agregados.join(", ")}</small>`
                      : ""
                  }
                </li>
              `
            )
            .join("")}
        </ul>
      `
      : `<p><em>Sin consumiciones</em></p>`;

  return `
    <article class="mesa-card">
      <h3>${titulo}</h3>
      <p><strong>Total:</strong> ${gs(totalMesa)} Gs</p>

      <h4>Pagos:</h4>
      ${pagosHTML}

      <h4>Items:</h4>
      ${itemsHTML}
    </article>
  `;
}









  // =====================================================
  // 🔹 RENDER CIERRE ANTERIOR
  // =====================================================
document.addEventListener("change", async (e) => {

  // =========================
  // 📂 VER CIERRES ANTERIORES
  // =========================
  if (e.target && e.target.id === "select-cierres") {
    fechaBuscar = e.target.value;

    if (!fechaBuscar) {
      cierreAnterior = null;
      renderPantalla();
      return;
    }

    if (window.electronAPI?.obtenerCierrePorFecha) {
      const res = await window.electronAPI.obtenerCierrePorFecha(fechaBuscar);
      cierreAnterior = res?.ok ? res.cierre : null;
      renderPantalla();
    } else {
      console.error("❌ electronAPI.obtenerCierrePorFecha no existe (preload)");
      cierreAnterior = null;
      renderPantalla();
    }
  }

});

document.addEventListener("click", (e) => {

  // =========================
  // ❌ CERRAR CIERRE ANTERIOR
  // =========================
  if (e.target && e.target.classList.contains("cerrar-cierre-btn")) {
    cierreAnterior = null;
    fechaBuscar = "";
    renderPantalla();
  }

});
// =====================================================
// 🔧 HELPER — CALCULAR TOTALES DESDE CIERRE (HISTÓRICO)
// =====================================================
// =====================================================
// 🔧 HELPER — CALCULAR TOTALES DESDE CIERRE (HISTÓRICO)
// Soporta:
// - efectivo
// - qr
// - transferencia
// - tarjeta crédito
// - tarjeta débito
// - tarjeta (sin especificar)
// - crédito (sin decir tarjeta)
// =====================================================
// =====================================================
// 🔧 HELPER — CALCULAR TOTALES DESDE CIERRE (HISTÓRICO)
// Soporta:
// - efectivo
// - qr
// - transferencia
// - tarjeta crédito
// - tarjeta débito
// - tarjeta (sin especificar)
// - crédito (sin decir tarjeta)
// =====================================================
// =====================================================
// 🔧 HELPER — CALCULAR TOTALES DESDE CIERRE (HISTÓRICO)
// =====================================================
// =====================================================
// 🔧 HELPER — CALCULAR TOTALES DESDE CIERRE (HISTÓRICO)
// =====================================================
function calcularTotalesDesdeCierre(cierre) {
  const tot = {
    efectivo: 0,
    qr: 0,
    transferencia: 0,
    tarjetaCredito: 0,
    tarjetaDebito: 0,
    tarjeta: 0
  };

  function parseMonto(v) {
    if (typeof v === "number") return v;
    if (!v) return 0;
    return Number(
      String(v)
        .replace(/\./g, "")
        .replace(/,/g, "")
        .replace(/[^\d]/g, "")
    ) || 0;
  }

  (cierre.mesas || []).forEach(m => {
    (m.pagos || []).forEach(p => {
      const monto = parseMonto(p.monto);
      if (monto <= 0) return;

      const metodo = String(p.metodo || "").toLowerCase();

      if (metodo.includes("efectivo")) {
        tot.efectivo += monto;
      } else if (metodo.includes("qr")) {
        tot.qr += monto;
      } else if (metodo.includes("transfer")) {
        tot.transferencia += monto;
      } else if (metodo.includes("debito")) {
        tot.tarjetaDebito += monto;
      } else if (metodo.includes("credito")) {
        tot.tarjetaCredito += monto;
      } else if (metodo.includes("tarjeta")) {
        tot.tarjeta += monto;
      }
    });
  });

  return tot;
}


// =====================================================
// 🔹 RENDER CIERRE ANTERIOR (LECTURA REAL DE TARJETAS)
// =====================================================
// =====================================================
// 🔹 RENDER CIERRE ANTERIOR — TARJETAS SIEMPRE VISIBLES
// =====================================================
// =====================================================
// 🔹 RENDER CIERRE ANTERIOR — COMPLETO Y CORRECTO
// =====================================================
function renderCierreAnteriorHTML(cierre) {

  let mesasAtendidas = 0;
  let deliveriesAtendidos = 0;

  (cierre.mesas || []).forEach(m => {
    const n = String(m.numeroMesa || m.numero || "").toLowerCase();
    if (n.includes("delivery")) deliveriesAtendidos++;
    else mesasAtendidas++;
  });

  const pagosTotales = calcularTotalesDesdeCierre(cierre);

  const totalBruto = Number(cierre.totalGeneral || 0);

  const totalRetirosCalculado = (cierre.retiros || []).reduce(
    (acc, r) => acc + Number(String(r.monto || 0).replace(/\./g, "")),
    0
  );

  const totalReal = totalBruto - totalRetirosCalculado;

  return `
    <div class="cierre-anterior-card">
      <button class="cerrar-cierre-btn">✖</button>

      <h3>Cierre del día ${cierre.fecha}</h3>

      <p class="resumen-atencion">
        📊 <strong>${mesasAtendidas}</strong> mesas · 
        🛵 <strong>${deliveriesAtendidos}</strong> deliveries
      </p>

      <p><strong>Caja Inicial:</strong> ${gs(cierre.cajaInicial)} Gs</p>

      <p><strong>Efectivo:</strong> ${gs(pagosTotales.efectivo)} Gs</p>
      <p><strong>QR:</strong> ${gs(pagosTotales.qr)} Gs</p>
      <p><strong>Transferencia:</strong> ${gs(pagosTotales.transferencia)} Gs</p>
      <p><strong>Tarjeta Crédito:</strong> ${gs(pagosTotales.tarjetaCredito)} Gs</p>
      <p><strong>Tarjeta Débito:</strong> ${gs(pagosTotales.tarjetaDebito)} Gs</p>
      <p><strong>Tarjeta (sin especificar):</strong> ${gs(pagosTotales.tarjeta)} Gs</p>

      <p><strong>Total Bruto:</strong> ${gs(totalBruto)} Gs</p>

      <p><strong>Ganancia Delivery:</strong> ${gs(cierre.gananciaDelivery || 0)} Gs</p>
      <p><strong>Ganancia Reserva:</strong> ${gs(cierre.gananciaReserva || 0)} Gs</p>

      ${
        cierre.retiros?.length
          ? `
            <h3>Retiros</h3>
            <ul>
              ${cierre.retiros.map(r =>
                `<li>🔸 ${gs(r.monto)} Gs — ${r.descripcion || r.motivo || "Sin motivo"}</li>`
              ).join("")}
            </ul>
            <p><strong>Total Retiros:</strong> -${gs(totalRetirosCalculado)} Gs</p>
          `
          : ""
      }

      <p style="font-size:18px;font-weight:bold;margin-top:10px;">
        💰 Total REAL: ${gs(totalReal)} Gs
      </p>

      <h3>Detalle de mesas</h3>
      <div class="mesas-container">
        ${(cierre.mesas || []).map(m => {

          const raw = String(m.numeroMesa || m.numero || "").toLowerCase();
          let titulo = raw.includes("delivery")
            ? raw.charAt(0).toUpperCase() + raw.slice(1)
            : raw.includes("reserva")
              ? "Reserva"
              : "Mesa " + raw;

          return `
            <article class="mesa-card">
              <h3>${titulo}</h3>

              <p><strong>Total mesa:</strong> ${gs(m.total || m.totalMesa)} Gs</p>

              <h4>Pagos</h4>
              ${
                m.pagos?.length
                  ? `<ul>
                      ${m.pagos.map(p =>
                        `<li>💳 ${p.metodo}: ${gs(p.monto)} Gs</li>`
                      ).join("")}
                    </ul>`
                  : `<p><em>Sin pagos</em></p>`
              }

              <h4>Consumiciones</h4>
              ${
                m.items?.length
                  ? `<ul>
                      ${m.items.map(it =>
                        `<li>
                          ${(it.cantidad ?? 1)}× ${it.consumicion || "(sin nombre)"} — ${gs(it.total)} Gs
                          ${
                            it.agregados?.length
                              ? `<br><small>Agregados: ${it.agregados.join(", ")}</small>`
                              : ""
                          }
                        </li>`
                      ).join("")}
                    </ul>`
                  : `<p><em>Sin consumiciones</em></p>`
              }
            </article>
          `;
        }).join("")}
      </div>

      <button class="btn-imprimir-cierre">🖨️ Imprimir</button>
    </div>
  `;
}








  // =====================================================
  // 🔹 RENDER ESTADÍSTICAS
  // =====================================================
  document.addEventListener("change", (e) => {

  // =========================
  // 📊 TIPO DE ESTADÍSTICA
  // =========================
  if (e.target && e.target.id === "tipo-estadistica") {
    tipoEstadistica = e.target.value;
    resultadoEstadistica = null;
    renderPantalla();
    return;
  }

  // =========================
  // 📅 MES (ESTADÍSTICA MENSUAL)
  // =========================
  if (e.target && e.target.id === "mes-estadistica") {
    mesSeleccionado = Number(e.target.value);
    return;
  }

});

  function renderEstadisticas() {
    let html = `
      <section class="estadisticas-section">
        <h2>📊 Estadísticas</h2>

        <select id="tipo-estadistica">
          <option value="">Seleccione...</option>
          <option value="mensual" ${
            tipoEstadistica === "mensual" ? "selected" : ""
          }>Ganancia mensual</option>
          <option value="semanal" ${
            tipoEstadistica === "semanal" ? "selected" : ""
          }>Ganancia semanal</option>
        </select>
    `;

    // ===== SI ES MENSUAL → SELECT DE MESES =====
    if (tipoEstadistica === "mensual") {
      const meses = [
        "Enero",
        "Febrero",
        "Marzo",
        "Abril",
        "Mayo",
        "Junio",
        "Julio",
        "Agosto",
        "Septiembre",
        "Octubre",
        "Noviembre",
        "Diciembre",
      ];

      html += `
        <select id="mes-estadistica">
          <option value="">Seleccione un mes</option>
          ${meses
            .map(
              (mes, idx) =>
                `<option value="${idx + 1}" ${
                  mesSeleccionado == idx + 1 ? "selected" : ""
                }>${mes}</option>`
            )
            .join("")}
        </select>

        <button id="btn-calcular-mensual">Calcular</button>
      `;
    }

    // ===== SI ES SEMANAL → BOTÓN DIRECTO =====
    if (tipoEstadistica === "semanal") {
      html += `
        <button id="btn-calcular-semanal">Calcular semana actual</button>
      `;
    }

    // ===== RESULTADO =====
    if (resultadoEstadistica) {
      if (tipoEstadistica === "mensual") {
        html += `
        <div class="estadistica-card">
          <h3>Ganancia del mes</h3>
          <p><strong>Total:</strong> ${gs(
            resultadoEstadistica.totalMes
          )} Gs</p>
          <p><strong>Delivery:</strong> ${gs(
            resultadoEstadistica.deliveryMes
          )} Gs</p>
          <p><strong>Reservas:</strong> ${gs(
            resultadoEstadistica.reservaMes
          )} Gs</p>
        </div>`;
      }

      if (tipoEstadistica === "semanal") {
        html += `
        <div class="estadistica-card">
          <h3>Semana: ${resultadoEstadistica.semana.lunes} → ${
          resultadoEstadistica.semana.domingo
        }</h3>

          <p><strong>Total:</strong> ${gs(
            resultadoEstadistica.totalSemana
          )} Gs</p>
          <p><strong>Delivery:</strong> ${gs(
            resultadoEstadistica.deliverySemana
          )} Gs</p>
          <p><strong>Reservas:</strong> ${gs(
            resultadoEstadistica.reservaSemana
          )} Gs</p>
        </div>`;
      }
    }

    html += `</section>`;

    return html;
  }
 
  // =====================================================
  // 🔹 RENDER PRINCIPAL
  // =====================================================

document.addEventListener("click", async (e)  => {

    // =========================
  // 📅 CONFIRMAR FECHA
// =========================
// 📅 CONFIRMAR FECHA
// =========================
// =========================
// 📅 CONFIRMAR FECHA
// =========================
if (e.target && e.target.id === "btn-confirmar-fecha") {

  const input = document.getElementById("fecha-manual-input");
  if (!input) return;

  const valor = input.value.trim(); // formato dd/mm/aaaa

  if (!/^\d{2}\/\d{2}\/\d{4}$/.test(valor)) {
    alert("Fecha inválida (dd/mm/aaaa)");
    return;
  }

  try {

    const check = await validarFechaManual(valor);

    if (!check.ok) {
      alert("Esa fecha no está cerrada todavía");
      return;
    }

    // ✅ Confirmar nueva fecha
    fechaManual = valor;
    fechaConfirmada = true;

    // 🔥 LIMPIAR COMPLETAMENTE EL ESTADO LOCAL (evita arrastre)
    mesasCerradas = [];
    retiros = [];
    cajaInicial = null;
    cajaInicialFijada = false;
    cierreActivo = false;
    fechaCierreActivo = null;

    // 👉 Cargar cierre correspondiente si existe
    await cargarCierrePorFecha(valor);

    renderPantalla();

  } catch (err) {
    console.error("❌ Error validando fecha manual:", err);
    alert("Error validando la fecha");
  }
}


  // =========================
  // 💵 GUARDAR CAJA INICIAL
  // =========================
if (e.target && e.target.id === "btn-guardar-caja") {
  const input = document.getElementById("caja-inicial-input");
  if (!input) return;

  const raw = input.value.trim();
  const num = Number(raw.replace(/\./g, "").replace(/,/g, ""));

  if (!num || num <= 0) {
    alert("Monto inválido");
    return;
  }

  cajaInicial = num;
  cajaInicialFijada = true;

  try {
    if (window.electronAPI?.guardarCajaInicial) {
      await window.electronAPI.guardarCajaInicial({
        fecha: fechaCierreActivo || fechaManual,
        cajaInicial: num
      });
    }
  } catch (err) {
    console.error("❌ Error guardando caja inicial:", err);
  }

  renderPantalla();
}


  // =========================
  // 💸 GUARDAR RETIRO
  // =========================
if (e.target && e.target.id === "btn-guardar-retiro") {
  const inputMonto = document.getElementById("retiro-monto");
  const inputMotivo = document.getElementById("retiro-motivo");

  const rawMonto = inputMonto.value.trim();
  const motivo = inputMotivo.value.trim();
  const monto = Number(rawMonto.replace(/\./g, "").replace(/,/g, ""));

  if (!monto || monto <= 0) return alert("Monto inválido");
  if (!motivo) return alert("Ingresá un motivo");

  try {
    if (window.electronAPI?.guardarRetiro) {
      const res = await window.electronAPI.guardarRetiro({
        fecha: fechaCierreActivo || fechaManual,
        monto,
        motivo   // ✅ unificado
      });

      if (res?.ok && Array.isArray(res.retiros)) {
        retiros = res.retiros.map(r => ({ ...r }));
      } else {
        retiros.push({ monto, motivo });
      }
    } else {
      retiros.push({ monto, motivo });
    }
  } catch (err) {
    console.error("❌ Error guardando retiro:", err);
    retiros.push({ monto, motivo });
  }

  inputMonto.value = "";
  inputMotivo.value = "";
  renderPantalla();
}


  // =========================
  // 🔒 CERRAR CAJA DEL DÍA
  // =========================
 // =========================
// 🔒 CERRAR CAJA DEL DÍA
// =========================
// =========================
// 🔒 CERRAR CAJA DEL DÍA
// =========================
// =========================
// 🔒 CERRAR CAJA DEL DÍA (FIX EFECTIVO REAL)
// =========================
if (e.target && e.target.id === "btn-cerrar-caja") {

  const tot = calcularTotales(mesasCerradas);

  // 💵 efectivo real en caja al momento del cierre
  const efectivoFinal = efectivoEnCajaActual(tot);

  const mesasParaGuardar = mesasCerradas.map((m) => {
    const metodosPorMonto = {};

    (m.items || []).forEach((it) => {
      const monto = Number(it.total || 0);

      let metodoBase =
        (it.metodoPagoFila && it.metodoPagoFila !== "Sin definir"
          ? it.metodoPagoFila
          : m.metodoPagoTotal) || "Sin definir";

      const clave = metodoBase.trim();
      metodosPorMonto[clave] =
        (metodosPorMonto[clave] || 0) + monto;
    });

    let metodoPrincipal = "Sin definir";
    let max = 0;

    for (const [metodo, monto] of Object.entries(metodosPorMonto)) {
      if (monto > max) {
        max = monto;
        metodoPrincipal = metodo;
      }
    }

    return { ...m, metodoPagoResumen: metodoPrincipal };
  });

  const resumen = {
    fecha: fechaCierreActivo || fechaManual,

    // 🧾 caja
    cajaInicial,
    efectivoFinal,              // 🆕 NUEVO: caja física real
    retiros,
    totalRetiros: totalRetiros(),

    // 📊 totales por medio de pago
    ...tot,

    // 📈 ganancias
    gananciaDelivery: tot.gananciaDelivery,
    gananciaReserva: tot.gananciaReserva,
    totalGeneralNeto: tot.totalGeneral - totalRetiros(),

    // 🪑 detalle
    mesas: mesasParaGuardar,
  };

  if (window.electronAPI) {
    try {
      await window.electronAPI.cerrarCajaDia(resumen);

      const f = await window.electronAPI.obtenerFechasCierres();
      fechasCierres = Array.isArray(f) ? f : [];

      // 🔁 Crear nuevo cierre activo vacío para el siguiente día
      if (window.electronAPI?.crearNuevoCierreActivo) {
        await window.electronAPI.crearNuevoCierreActivo({
          fecha: obtenerFechaActual()
        });
      }

      // 🔄 Reset de estado local + recarga real desde Mongo
      limpiarDia();
      await cargarCierreActivoDelDia();
      renderPantalla();

    } catch (err) {
      console.error("❌ Error al cerrar caja:", err);
    }
  }
}


// 👇 ESTO CIERRA EL document.addEventListener("click", async (e) => { ... })
});


// es el principal 
// es el principal 
function renderPantalla() {
  const totales = calcularTotales(mesasCerradas);

  // 🔹 cálculos en tiempo real (NO se guardan)
  const retirosDia = totalRetiros();
  const efectivoActual = efectivoEnCajaActual(totales); // 🆕 NUEVO (caja física real)
 const gananciaReal = totales.totalGeneral;  // ✅ no restar retiros

  const contadores = calcularContadoresTiempoReal(mesasCerradas);

  // =========================
  // 🧠 HELPERS HISTÓRICO
  // =========================
  const MESES = [
    "Enero","Febrero","Marzo","Abril","Mayo","Junio",
    "Julio","Agosto","Septiembre","Octubre","Noviembre","Diciembre"
  ];

  function parseFechaDDMMYYYY(str) {
  const s = String(str || "").trim();

  // acepta d/m/yyyy o dd/mm/yyyy
  const m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!m) return null;

  let dd = Number(m[1]);
  let mm = Number(m[2]);
  let yy = Number(m[3]);

  if (!dd || !mm || !yy) return null;
  if (mm < 1 || mm > 12) return null;
  if (dd < 1 || dd > 31) return null;

  // 🔥 normaliza SIEMPRE a 2 dígitos
  return {
    dd: Number(String(dd).padStart(2, "0")),
    mm: Number(String(mm).padStart(2, "0")),
    yy
  };
}

  function keyMes({ mm, yy }) {
    return `${String(mm).padStart(2, "0")}/${yy}`;
  }

  function nombreMes(key) {
    const [mm, yy] = String(key).split("/");
    const idx = Number(mm) - 1;
    return `${MESES[idx] || key} ${yy || ""}`.trim();
  }

  const grupos = {};
  (fechasCierres || []).forEach((f) => {
    const p = parseFechaDDMMYYYY(f);
    if (!p) return;
    const k = keyMes(p);
    if (!grupos[k]) grupos[k] = [];
    grupos[k].push(f);
  });

  const mesesOrdenados = Object.keys(grupos).sort((a, b) => {
    const [ma, ya] = a.split("/").map(Number);
    const [mb, yb] = b.split("/").map(Number);
    if (ya !== yb) return yb - ya;
    return mb - ma;
  });

  mesesOrdenados.forEach((k) => {
    grupos[k] = grupos[k]
      .slice()
      .sort((fa, fb) => {
        const pa = parseFechaDDMMYYYY(fa);
        const pb = parseFechaDDMMYYYY(fb);
        if (!pa || !pb) return 0;
        const va = pa.yy * 10000 + pa.mm * 100 + pa.dd;
        const vb = pb.yy * 10000 + pb.mm * 100 + pb.dd;
        return vb - va;
      });
  });

  // =========================
  // 🧱 HTML
  // =========================
  let html = `
    <div class="cierre-wrapper">

     <!-- 🆕 ESTADÍSTICAS (vacío intencional) -->
<section class="estadisticas-section"></section>
      <!-- HISTÓRICO -->
      <section class="buscador-cierres-section">
        <h2>Ver cierres anteriores</h2>

        <div class="buscador-fecha-row">
          <input
            type="text"
            id="buscar-fecha"
            placeholder="dd/mm/aaaa"
            value="${fechaBuscar || ""}"
          >
          <button id="btn-buscar-cierre">Buscar</button>
          <button id="btn-limpiar-busqueda" type="button">Limpiar</button>
        </div>

        <div class="cierres-acordeon">
          ${
            mesesOrdenados.length === 0
              ? `<p class="detalle-placeholder">No hay cierres guardados todavía.</p>`
              : mesesOrdenados.map((k) => {
                  const lista = grupos[k] || [];
                  return `
                    <details class="mes-accordion" data-mes="${k}">
                      <summary>
                        ${nombreMes(k)} <span class="badge-cantidad">(${lista.length})</span>
                      </summary>
                      <div class="lista-fechas">
                        ${lista.map(
                          (f) => `
                            <button class="btn-fecha-cierre" data-fecha="${f}">
                              📅 ${f}
                            </button>
                          `
                        ).join("")}
                      </div>
                    </details>
                  `;
                }).join("")
          }
        </div>

        <div id="cierre-anterior-box">
          ${
            cierreAnterior
              ? renderCierreAnteriorHTML(cierreAnterior)
              : `<p class="detalle-placeholder">No se seleccionó ninguna fecha.</p>`
          }
        </div>
      </section>

      <!-- FECHA DEL CIERRE -->
      <section class="fecha-section">
        <h2>Fecha del cierre</h2>

        ${
          cierreActivo
            ? `<p class="confirmado-texto">📅 ${fechaManual}</p>`
            : !fechaConfirmada
              ? `
                <div class="fecha-manual-row">
                  <input
                    type="text"
                    id="fecha-manual-input"
                    placeholder="dd/mm/aaaa"
                    value="${fechaManual || ""}"
                  >
                  <button id="btn-confirmar-fecha">Confirmar fecha</button>
                </div>
              `
              : `<p class="confirmado-texto">📅 ${fechaManual}</p>`
        }
      </section>

      <!-- CAJA INICIAL -->
      <section class="caja-inicial-section">
        <h2>Caja inicial (efectivo)</h2>
  `;

  if (!cierreActivo && !cajaInicialFijada) {
    html += `
        <input type="text" id="caja-inicial-input">
        <button id="btn-guardar-caja">Guardar</button>
      </section>
    `;
  } else {
    html += `
        <p class="confirmado-texto">💵 ${gs(cajaInicial || 0)} Gs</p>
      </section>

      <!-- RETIROS -->
      <section class="retiro-section">
        <h2>Retiros de caja</h2>

        <div class="retiro-inputs">
          <input type="text" id="retiro-monto" placeholder="Monto del retiro">
          <input type="text" id="retiro-motivo" placeholder="Motivo del retiro">
          <button id="btn-guardar-retiro">Guardar retiro</button>
        </div>

        <h3>Retiros del día:</h3>
        <ul>
          ${
           retiros.length === 0
  ? "<p>No hay retiros.</p>"
  : retiros.map((r) => {
      const motivo =
        r.motivo || r.descripcion || r.motivoRetiro || "Sin motivo";

      return `<li>🔸 ${gs(r.monto)} Gs — ${motivo}</li>`;
    }).join("")
          }
        </ul>

        <p><strong>Total retirado:</strong> ${gs(retirosDia)} Gs</p>
      </section>

      <!-- RESUMEN -->
      <section class="resumen-section">
        <h2>Resumen del día</h2>

        <div class="resumen-grid">
          <div class="resumen-card"><h3>Efectivo</h3><p>${gs(totales.totalEfectivo)} Gs</p></div>
          <div class="resumen-card"><h3>QR</h3><p>${gs(totales.totalQR)} Gs</p></div>
          <div class="resumen-card"><h3>Transferencia</h3><p>${gs(totales.totalTransferencia)} Gs</p></div>
          <div class="resumen-card"><h3>Tarjeta Crédito</h3><p>${gs(totales.totalTarjetaCredito)} Gs</p></div>
          <div class="resumen-card"><h3>Tarjeta Débito</h3><p>${gs(totales.totalTarjetaDebito)} Gs</p></div>
          <div class="resumen-card"><h3>Ganancia Delivery</h3><p>${gs(totales.gananciaDelivery)} Gs</p></div>
          <div class="resumen-card"><h3>Ganancia Reservas</h3><p>${gs(totales.gananciaReserva)} Gs</p></div>
        </div>

        <h2>💵 Efectivo en caja actual: ${gs(efectivoActual)} Gs</h2> <!-- 🆕 NUEVO -->
        <h2>Total bruto: ${gs(totales.totalGeneral)} Gs</h2>
        <h2>Retiros: -${gs(retirosDia)} Gs</h2>
        <h1>Total ganado REAL: ${gs(gananciaReal)} Gs</h1>

        <div class="contador-tiempo-real">
          📊 Hoy:
          🍽️ Mesas cerradas: <strong>${contadores.mesasCerradas}</strong> ·
          🛵 Deliveries cerrados: <strong>${contadores.deliveriesCerrados}</strong>
        </div>

        <h2>Mesas cerradas</h2>
        <div class="mesas-container">
          ${mesasCerradas.map(renderMesaHTML).join("")}
        </div>

        <button id="btn-cerrar-caja" class="btn-cerrar-caja">
          Cerrar caja del día
        </button>
      </section>
    `;
  }

  html += `
    </div>
  `;

  contenedor.innerHTML = html;

  contenedor.querySelectorAll(".btn-fecha-cierre").forEach((btn) => {
    btn.onclick = async () => {
      const f = btn.dataset.fecha;
      if (!f) return;

      fechaBuscar = f;

      if (window.electronAPI?.obtenerCierrePorFecha) {
        const res = await window.electronAPI.obtenerCierrePorFecha(f);
        cierreAnterior = res?.ok ? res.cierre : null;
      } else {
        console.error("❌ electronAPI.obtenerCierrePorFecha no existe (preload)");
        cierreAnterior = null;
      }

      renderPantalla();
    };
  });
}












  // =====================================================
// 🔹 ELECTRON: INICIALIZACIÓN
// =====================================================
// =====================================================
// 🔹 ELECTRON: INICIALIZACIÓN
// =====================================================

// =====================================================
// 🔹 ELECTRON: INICIALIZACIÓN
// =====================================================

if (isElectron) {

  // 🟣 Mesas enviadas al cierre (SE GUARDA EN CIERRE ACTIVO) — BLINDADO (no duplica listener)
if (!window.__mesaCierreListenerSet) {
  window.__mesaCierreListenerSet = true;

  window.electronAPI.onNuevaMesaCierre(async (mesa) => {
  try {

    const fechaReal = fechaCierreActivo || obtenerFechaActual();

    mesasCerradas.push(mesa);

    await window.electronAPI.guardarMesaEnCierreActivo({
      ...mesa,
      fecha: fechaReal
    });

    renderPantalla();

  } catch (err) {
    console.error("❌ Error guardando mesa en cierre activo:", err);
  }
});
}

  // 🟣 Fechas disponibles (histórico)
  window.electronAPI.obtenerFechasCierres().then((f) => {
    fechasCierres = Array.isArray(f) ? f : [];
    renderPantalla();
  });

  // ⭐⭐⭐ RESERVA PAGADA → TAMBIÉN VA AL CIERRE ACTIVO
window.electronAPI.onNuevaReservaCierre(async (reserva) => {
  try {
    const mesaReserva = {
      ...reserva,
      numero: "reserva"
    };

    mesasCerradas.push(mesaReserva);

    await window.electronAPI.guardarMesaEnCierreActivo({
      ...mesaReserva,
      fecha: fechaManual
    });

    renderPantalla();
  } catch (err) {
    console.error("❌ Error guardando reserva en cierre activo:", err);
  }
});


}


await cargarCierreActivoDelDia();
renderPantalla();

});
