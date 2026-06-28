// ===============================
// 📊 STOCK.JS — STOCK REAL (COMPRAS - CONSUMO) + DETALLE POR MES
// ===============================
// ✅ Stock real = total comprado histórico - consumo histórico (desde cierres)
// ✅ Arrastra entre meses automáticamente (no resetea por mes)
// ✅ UI clara:
//    - Tarjeta cerrada: Stock actual + Consumo promedio (mes base) + Proyección días + Estado
//    - Botón/flecha para desplegar (no “adivinar” dónde clickear)
//    - Dentro del detalle: selector de mes
//         → Total consumido del mes
//         → Promedio diario del mes
//         → Desglose semanal DENTRO de ese mes (Semana 1..N con rangos de fechas)
//    - Agregar compra por insumo (dentro del detalle)
//    - Historial de compras por mes (acordeón) + buscador
// ❌ Merma: NO se usa ni se muestra (aunque exista en tu modelo), porque lo hablamos.
// ===============================

console.log("🔥 STOCK.JS cargado");

let stockCache = [];

// Cache para no volver a pedir por cada insumo
let cierresCache = [];
let productosCache = [];
let mapaRecetas = {}; // { productoLower: [ {insumoId, cantidad, ...} ] }

const MS_DIA = 24 * 60 * 60 * 1000;

// ===============================
// INIT
// ===============================
document.addEventListener("DOMContentLoaded", () => {
  const vista = document.getElementById("vista-stock");
  if (!vista) {
    console.error("❌ No existe #vista-stock");
    return;
  }

  vista.innerHTML = `
    <div id="stock-wrap">
      <h1>📊 Stock</h1>

      <input id="buscador-stock"
             placeholder="🔍 Buscar insumo..."
             style="width:100%; margin-bottom:10px;" />

      <div class="lista-stock">Cargando…</div>
    </div>
  `;

  const busc = document.getElementById("buscador-stock");
  if (busc) busc.addEventListener("input", filtrarStock);

  cargarTodo();
});

// ===============================
// CLICK DELEGADO (toggle + mes + historial + compra)
// ===============================
document.addEventListener("click", async (e) => {
  // Abrir/cerrar detalle (botón flecha)
  if (e.target.classList.contains("btn-toggle-detalle")) {
    const idx = e.target.dataset.idx;
    const box = document.getElementById(`detalle-${idx}`);
    if (!box) return;

    const abierto = box.style.display !== "none";
    box.style.display = abierto ? "none" : "block";

    // Cambiar flecha
    e.target.textContent = abierto ? "▼" : "▲";
    e.target.title = abierto ? "Ver detalle" : "Ocultar detalle";
    return;
  }

  // Toggle acordeón de historial por mes (compras)
  if (e.target.classList.contains("toggle-mes-hist")) {
    const id = e.target.dataset.id;
    const d = document.getElementById(`hist-mes-${id}`);
    if (!d) return;
    const abierto = d.style.display !== "none";
    d.style.display = abierto ? "none" : "block";
    const flecha = e.target.querySelector(".flecha");
    if (flecha) flecha.textContent = abierto ? "▼" : "▲";
    return;
  }

  // Guardar compra dentro del insumo
  if (e.target.classList.contains("btn-guardar-compra-insumo")) {
    await crearCompraDesdeInsumo(e.target);
    return;
  }
});

// ===============================
// CARGA GENERAL
// ===============================
async function cargarTodo() {
  const cont = document.querySelector(".lista-stock");
  if (cont) cont.innerHTML = "Cargando…";

  try {
    const [resStock, resCierres, resProd] = await Promise.all([
      window.stockAPI.listarStockReal(),
      window.stockAPI.leerCierres(),
      window.stockAPI.leerProductosEstadisticas()
    ]);

    if (!resStock?.ok || !Array.isArray(resStock.stock)) {
      if (cont) cont.innerHTML = "❌ Error cargando stock";
      return;
    }
    if (!resCierres?.ok || !Array.isArray(resCierres.cierres)) {
      if (cont) cont.innerHTML = "❌ Error cargando cierres";
      return;
    }
    if (!resProd?.ok || !Array.isArray(resProd.productos)) {
      if (cont) cont.innerHTML = "❌ Error cargando productos";
      return;
    }

    stockCache = resStock.stock;
    cierresCache = resCierres.cierres;
    productosCache = resProd.productos;

    // 🔥 Armar mapa de recetas una sola vez, igual que la versión que funciona
    construirMapaRecetas(productosCache);

    renderStock(stockCache);
  } catch (err) {
    console.error("❌ Error cargarTodo:", err);
    if (cont) cont.innerHTML = "❌ Error cargando (ver consola)";
  }
}


function construirMapaRecetas(productos) {
  mapaRecetas = {};
  (productos || []).forEach((p) => {
    const k = String(p?.nombre || "").toLowerCase().trim();
    if (!k) return;
    mapaRecetas[k] = (Array.isArray(p.insumos) ? p.insumos : []).map(i => ({
      insumoId: String(i.insumoId),
      nombre: i.nombre,
      unidad: i.unidad,
      cantidad: Number(i.cantidad) || 0
    }));
  });
}


// ===============================
// 🔍 FILTRAR INSUMOS
// ===============================
function filtrarStock(e) {
  const q = (e.target.value || "").toLowerCase();
  const filtrado = (stockCache || []).filter((i) =>
    String(i?.nombre || "").toLowerCase().includes(q)
  );
  renderStock(filtrado);
}

// ===============================
// FECHAS (cierres)
// ===============================
function parseFechaDDMMYYYY(str) {
  const s = String(str || "").trim();
  const m = s.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!m) return null;
  const dd = Number(m[1]);
  const mm = Number(m[2]) - 1;
  const yy = Number(m[3]);
  const d = new Date(yy, mm, dd);
  if (isNaN(d.getTime())) return null;
  if (d.getFullYear() !== yy || d.getMonth() !== mm || d.getDate() !== dd) return null;
  return d;
}

function getFechaCierre(cierre) {
  // 1) Si cierre.fecha viene como "DD/MM/YYYY"
  const manual = parseFechaDDMMYYYY(cierre?.fecha);
  if (manual) return manual;

  // 2) Si cierre.fecha viene en ISO
  if (typeof cierre?.fecha === "string" && /^\d{4}-\d{2}-\d{2}/.test(cierre.fecha)) {
    const dIso = new Date(cierre.fecha);
    if (!isNaN(dIso.getTime())) return dIso;
  }

  // 3) Fallback createdAt
  if (cierre?.createdAt) {
    const d = new Date(cierre.createdAt);
    if (!isNaN(d.getTime())) return d;
  }

  return null;
}

function keyDia(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function keyMes(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

function nombreMesEspanol(mesKey) {
  // "2026-01" -> "enero 2026"
  const [y, m] = String(mesKey || "").split("-");
  const d = new Date(Number(y), Number(m) - 1, 1);
  if (isNaN(d.getTime())) return mesKey || "";
  return d.toLocaleDateString("es", { month: "long", year: "numeric" });
}

function diasEnMes(y, m1a12) {
  return new Date(y, m1a12, 0).getDate();
}

function esMesCompletoPasado(mesKey) {
  // mes completo pasado = cualquier mes estrictamente anterior al mes actual
  const hoy = new Date();
  const mkActual = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, "0")}`;
  return String(mesKey) < mkActual;
}

// ===============================
// CONSUMO PARA 1 INSUMO (desde cierres + recetas)
// ===============================
// Devuelve:
// - porDia:  { "YYYY-MM-DD": usado }
// - porMes:  { "YYYY-MM": usado }
// - total: number
function calcularConsumoInsumo(insumoId) {
  const porDia = {};
  const porMes = {};
  let total = 0;

  const cierres = Array.isArray(cierresCache) ? cierresCache : [];
  const recetasPorProducto = mapaRecetas || {}; // productoLower -> receta(insumos[])

  cierres.forEach(cierre => {
    const f = getFechaCierre(cierre);
    if (!f) return;

    const kD = keyDia(f);
    const kM = keyMes(f);

    (cierre.mesas || []).forEach(mesa => {
      (mesa.items || []).forEach(item => {
        // 👇 PRODUCTO vendido (no insumo)
        const nombreProducto = String(item?.consumicion || "").toLowerCase().trim();
        const cantVendida = Number(item?.cantidad) || 0;

        if (!nombreProducto || cantVendida <= 0) return;

        const receta = recetasPorProducto[nombreProducto];
        if (!Array.isArray(receta)) return;

        const ins = receta.find(r => String(r.insumoId) === String(insumoId));
        if (!ins) return;

        const usado = (Number(ins.cantidad) || 0) * cantVendida;
        if (!usado) return;

        total += usado;
        porDia[kD] = (porDia[kD] || 0) + usado;
        porMes[kM] = (porMes[kM] || 0) + usado;
      });
    });
  });

  return { porDia, porMes, total };
}




// ===============================
// SEMANAS HUMANAS DENTRO DE UN MES
// - Semana 1: del día 1 al 7
// - Semana 2: del 8 al 14
// - ...
// Esto es lo que pediste para que sea entendible.
// ===============================
function desgloseSemanalDentroDelMes(mesKey, porDiaMap) {
  // returns array: [{ label, total, desde, hasta }]
  const [yStr, mStr] = String(mesKey || "").split("-");
  const y = Number(yStr);
  const m = Number(mStr); // 1..12
  if (!y || !m) return [];

  const totalDias = diasEnMes(y, m);
  const weeks = [];

  let semanaN = 1;
  for (let start = 1; start <= totalDias; start += 7) {
    const end = Math.min(start + 6, totalDias);

    // sumar consumo de esos días
    let sum = 0;
    for (let d = start; d <= end; d++) {
      const kd = `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      sum += Number(porDiaMap?.[kd] || 0);
    }

    const label = `Semana ${semanaN} (${String(start).padStart(2,"0")}-${String(end).padStart(2,"0")})`;
    weeks.push({
      label,
      total: sum,
      desde: start,
      hasta: end
    });

    semanaN++;
  }

  return weeks;
}

// ===============================
// PROMEDIOS PARA UN MES
// - promedioMes = totalMes / díasDelMes
// - promedioDiasConConsumo = totalMes / cantidadDeDíasQueTuvoConsumo
// (Mostramos ambos: uno es “promedio real por calendario”, el otro “por días con movimiento”)
// ===============================
function promediosDelMes(mesKey, porDiaMap) {
  const [yStr, mStr] = String(mesKey || "").split("-");
  const y = Number(yStr);
  const m = Number(mStr); // 1..12
  if (!y || !m) return { totalMes: 0, promCalendario: 0, promDiasConConsumo: 0, diasConConsumo: 0, diasMes: 0 };

  const diasMes = diasEnMes(y, m);
  let totalMes = 0;
  let diasConConsumo = 0;

  for (let d = 1; d <= diasMes; d++) {
    const kd = `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    const v = Number(porDiaMap?.[kd] || 0);
    totalMes += v;
    if (v > 0) diasConConsumo++;
  }

  const promCalendario = diasMes ? (totalMes / diasMes) : 0;
  const promDiasConConsumo = diasConConsumo ? (totalMes / diasConConsumo) : 0;

  return { totalMes, promCalendario, promDiasConConsumo, diasConConsumo, diasMes };
}

// ===============================
// ELEGIR MES BASE PARA PROYECCIÓN
// Regla:
// - Usar el mes completo pasado MÁS RECIENTE que tenga datos (>0).
// - Si no hay ninguno, fallback: el mes pasado (aunque sea 0) o “sin datos”.
// ===============================
function elegirMesBaseProyeccion(porMesMap) {
  const meses = Object.keys(porMesMap || {}).sort(); // asc
  // buscar desde el final: el más reciente con consumo y que sea mes pasado completo
  for (let i = meses.length - 1; i >= 0; i--) {
    const mk = meses[i];
    if (!esMesCompletoPasado(mk)) continue;
    const val = Number(porMesMap[mk] || 0);
    if (val > 0) return mk;
  }

  // fallback: último mes pasado aunque sea 0
  const hoy = new Date();
  const y = hoy.getFullYear();
  const m = hoy.getMonth(); // mes pasado en 1..12 => hoy.getMonth() (0..11) es mes actual; mes pasado = m
  const mesPasado = new Date(y, m, 0); // último día mes anterior
  const mkFallback = `${mesPasado.getFullYear()}-${String(mesPasado.getMonth() + 1).padStart(2, "0")}`;
  return mkFallback;
}

// ===============================
// ESTADO/ALERTA SIMPLE (sin merma)
// - Si el insumo tiene item.minimo, lo usamos.
// - Si no, usamos reglas por “días restantes” (más usable):
//    🔴 crítico: <= 7 días
//    🟡 cuidado: <= 14 días
//    🟢 ok: > 14 días
// ===============================
function calcularEstadoInsumo(item, stockReal, diasRestantes) {
  const minimo = Number(item?.minimo);
  if (!Number.isNaN(minimo) && minimo > 0) {
    if (stockReal <= minimo) return { badge: "🔴 BAJO", cls: "estado-bajo" };
    return { badge: "🟢 OK", cls: "estado-ok" };
  }

  if (!isFinite(diasRestantes)) return { badge: "⚪ SIN DATOS", cls: "estado-sindatos" };
  if (diasRestantes <= 7) return { badge: "🔴 BAJO", cls: "estado-bajo" };
  if (diasRestantes <= 14) return { badge: "🟡 CUIDADO", cls: "estado-cuidado" };
  return { badge: "🟢 OK", cls: "estado-ok" };
}

function fmt2(n) {
  const v = Number(n) || 0;
  return v.toFixed(2);
}
function fmtDias(n) {
  if (!isFinite(n)) return "Sin datos";
  const v = Number(n) || 0;
  if (v < 0) return "0 días";
  // redondeo friendly
  return `${Math.max(0, Math.round(v))} días`;
}

// ===============================
// RENDER LISTA PRINCIPAL
// ===============================
// ===============================
// RENDER LISTA PRINCIPAL (con agregar compra + borrar compra + unidades)
// ===============================
// ===============================
// RENDER LISTA PRINCIPAL (stock operativo por mes actual)
// ===============================
// ===============================
// RENDER LISTA PRINCIPAL (stock operativo por mes actual, con unidades en todos los números)
// ===============================
// ===============================
// RENDER LISTA PRINCIPAL (con rinde en productos)
// ===============================
// ===============================
// RENDER LISTA PRINCIPAL
// ===============================
async function renderStock(stock) { 
  const cont = document.querySelector(".lista-stock");
  if (!cont) return;

  cont.innerHTML = "";

  if (!Array.isArray(stock) || !stock.length) {
    cont.innerHTML = "No hay resultados";
    return;
  }

  const hoy = new Date();
  const mesActualKey = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, "0")}`;

  for (let idx = 0; idx < stock.length; idx++) {
    const item = stock[idx];

    const { porDia, porMes, total: consumoTotal } = calcularConsumoInsumo(item._id);
    const consumoMesActual = Number(porMes?.[mesActualKey] || 0);

    const totalComprado = Number(item?.total) || 0;
    const stockReal = totalComprado - consumoMesActual;

    const mesBase = elegirMesBaseProyeccion(porMes);
    const prom = promediosDelMes(mesBase, porDia);
    const promDiarioBase = prom.promCalendario;
    const diasRestantes = promDiarioBase > 0 ? (stockReal / promDiarioBase) : Infinity;

    const estado = calcularEstadoInsumo(item, stockReal, diasRestantes);

    const mesesConConsumo = Object.keys(porMes || {}).sort((a, b) => b.localeCompare(a));
    const mesesSelect = mesesConConsumo.includes(mesBase)
      ? mesesConConsumo
      : [mesBase, ...mesesConConsumo];

    const comprasAgrupadas = agruparComprasPorMes(item?.compras || []);

    let rindePorcionesTxt = "—";
    let mejor = null;

    Object.entries(mapaRecetas || {}).forEach(([nombreProd, receta]) => {
      const rec = (receta || []).find(r => String(r.insumoId) === String(item._id));
      if (!rec || !rec.cantidad) return;

      const rinde = rec.cantidad > 0 ? Math.floor(stockReal / rec.cantidad) : 0;
      if (rinde <= 0) return;

      if (!mejor || rinde > mejor.rinde) {
        mejor = { producto: nombreProd, rinde };
      }
    });

    if (mejor) {
      rindePorcionesTxt = `${mejor.rinde} porciones (${mejor.producto})`;
    }

    cont.innerHTML += `
      <div class="stock-item"
           data-insumo-id="${item._id}"
           style="padding:10px 8px; border:1px solid #ddd; border-radius:10px; margin-bottom:10px;">

        <div class="stock-head" style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px;">
          <div style="flex:1;">
            <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
              <strong style="font-size:16px;">${item?.nombre || "(sin nombre)"}</strong>
              <span class="${estado.cls}" style="font-size:12px; padding:2px 8px; border-radius:999px; border:1px solid #ccc;">
                ${estado.badge}
              </span>
            </div>

            <div style="margin-top:6px; line-height:1.35;">
              <div>📦 Stock actual (mes): <b>${fmt2(stockReal)} ${item?.unidad || ""}</b></div>
              <div>📉 Promedio diario (base: <b>${nombreMesEspanol(mesBase)}</b>): <b>${fmt2(promDiarioBase)} ${item?.unidad || ""}/día</b></div>
              <div>⏳ Proyección (si seguís igual): <b>${fmtDias(diasRestantes)}</b></div>
              <div>🍽️ Rinde aprox para: <b>${rindePorcionesTxt}</b></div>
            </div>

            <div style="margin-top:6px; font-size:12px; opacity:.8;">
              Comprado histórico: <b>${fmt2(totalComprado)} ${item?.unidad || ""}</b> ·
              Consumido histórico: <b>${fmt2(consumoTotal)} ${item?.unidad || ""}</b> ·
              Consumido este mes: <b>${fmt2(consumoMesActual)} ${item?.unidad || ""}</b>
            </div>
          </div>

          <div style="display:flex; align-items:center; gap:8px;">
            <button class="btn-toggle-detalle"
                    data-idx="${idx}"
                    title="Ver detalle"
                    style="width:38px; height:38px; border-radius:10px; border:1px solid #ccc; cursor:pointer;">
              ▼
            </button>
          </div>
        </div>

        <div id="detalle-${idx}" style="display:none; margin-top:12px; padding-top:10px; border-top:1px dashed #ddd;">
          
          <div style="margin-bottom:12px; padding:10px; border:1px solid #eee; border-radius:10px;">
            <strong>➕ Agregar compra</strong>
            <div style="display:flex; gap:8px; margin-top:8px; flex-wrap:wrap;">
              <input class="input-cantidad-compra"
                     data-idx="${idx}"
                     type="number"
                     step="0.01"
                     placeholder="Cantidad (${item?.unidad || ""})"
                     style="padding:6px; border-radius:8px; border:1px solid #ccc;" />
              <input class="input-precio-compra"
                     data-idx="${idx}"
                     type="number"
                     placeholder="Precio (Gs)"
                     style="padding:6px; border-radius:8px; border:1px solid #ccc;" />
              <button class="btn-guardar-compra-insumo"
                      data-idx="${idx}"
                      data-insumo-id="${item._id}"
                      style="padding:6px 10px; border-radius:8px; border:1px solid #ccc; cursor:pointer;">
                Guardar
              </button>
            </div>
          </div>

          <div style="display:flex; gap:10px; flex-wrap:wrap; align-items:center;">
            <label style="font-weight:600;">📅 Mes a ver:</label>

            <select class="select-mes-consumo"
                    data-idx="${idx}"
                    data-insumo-id="${item._id}"
                    style="min-width:220px; padding:6px; border-radius:10px; border:1px solid #ccc;">
              <option value="">Seleccionar mes…</option>
              ${mesesSelect.map(mk => `<option value="${mk}">${nombreMesEspanol(mk)}</option>`).join("")}
            </select>

            <button class="btn-aplicar-mes"
                    data-idx="${idx}"
                    data-insumo-id="${item._id}"
                    style="padding:6px 10px; border-radius:10px; border:1px solid #ccc; cursor:pointer;">
              Ver
            </button>
          </div>

          <div class="box-consumo-mes" id="box-consumo-mes-${idx}" style="margin-top:10px; padding:10px; border:1px solid #eee; border-radius:10px;">
            <i>Elegí un mes y tocá “Ver”.</i>
          </div>

          <div class="box-historial" style="margin-top:12px; padding:10px; border:1px solid #eee; border-radius:10px;">
            <strong>📜 Historial de compras</strong>
            <input class="buscador-historial"
                   placeholder="🔍 Buscar en historial..."
                   oninput="filtrarHistorial(this, ${idx})"
                   style="width:100%; margin-top:8px; padding:6px; border-radius:10px; border:1px solid #ccc;" />
            <div class="historial-lista" style="margin-top:10px;">
              ${renderHistorialCompras(comprasAgrupadas, idx)}
            </div>
          </div>
        </div>
      </div>
    `;
  }

  document.querySelectorAll(".btn-aplicar-mes").forEach((btn) => {
    btn.onclick = () => {
      const idx = Number(btn.dataset.idx);
      const insumoId = btn.dataset.insumoId;
      aplicarMesSeleccionado(idx, insumoId);
    };
  });
}






// ===============================
// APLICAR MES SELECCIONADO EN DETALLE
// - Total del mes
// - Promedios del mes
// - Desglose semanal (Semana 1..N con rangos)
// ===============================
function aplicarMesSeleccionado(idx, insumoId) {
  const box = document.getElementById(`box-consumo-mes-${idx}`);
  if (!box) return;

  const sel = document.querySelector(`.select-mes-consumo[data-idx="${idx}"]`);
  if (!sel) return;

  const mesKey = sel.value; // "YYYY-MM"
  if (!mesKey) {
    box.innerHTML = `<i>Elegí un mes.</i>`;
    return;
  }

  // 1) Traer consumo por día
  const { porDia } = calcularConsumoInsumo(insumoId);

  // 2) Normalizar keys a "YYYY-MM-DD"
  const porDiaNorm = {};
  Object.entries(porDia || {}).forEach(([k, v]) => {
    const k10 = String(k || "").slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(k10)) return;
    porDiaNorm[k10] = (porDiaNorm[k10] || 0) + (Number(v) || 0);
  });

  const [yStr, mStr] = mesKey.split("-");
  const y = Number(yStr);
  const m = Number(mStr); // 1..12
  const diasMes = new Date(y, m, 0).getDate();

  // 3) Total mes + días con consumo
  let totalMes = 0;
  let diasConConsumo = 0;

  for (let d = 1; d <= diasMes; d++) {
    const kd = `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    const v = Number(porDiaNorm[kd] || 0);
    totalMes += v;
    if (v > 0) diasConConsumo++;
  }

  const promCalendario = diasMes ? totalMes / diasMes : 0;
  const promDiasConConsumo = diasConConsumo ? totalMes / diasConConsumo : 0;

  // 4) Semanas humanas dentro del mes (01–07, 08–14, etc.)
  const semanas = [];
  let semanaN = 1;
  let semanasConConsumo = 0;

  for (let start = 1; start <= diasMes; start += 7) {
    const end = Math.min(start + 6, diasMes);
    let sum = 0;

    for (let d = start; d <= end; d++) {
      const kd = `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      sum += Number(porDiaNorm[kd] || 0);
    }

    if (sum > 0) semanasConConsumo++;

    semanas.push({
      label: `Semana ${semanaN} (${String(start).padStart(2, "0")}-${String(end).padStart(2, "0")})`,
      total: sum
    });

    semanaN++;
  }

  const promSemanalCalendario = semanas.length ? (totalMes / semanas.length) : 0;
  const promSemanalConConsumo = semanasConConsumo ? (totalMes / semanasConConsumo) : 0;

  // 5) Render
  box.innerHTML = `
    <div>
      <strong>📉 Resumen de ${nombreMesEspanol(mesKey)}</strong>
      <div style="margin-top:6px; line-height:1.35;">
        <div>Total consumido: <b>${totalMes.toFixed(2)}</b></div>
        <div>Promedio diario (mes completo ${diasMes} días): <b>${promCalendario.toFixed(2)}/día</b></div>
        <div>Promedio diario (solo días con consumo ${diasConConsumo}): <b>${promDiasConConsumo.toFixed(2)}/día</b></div>
        <div>📆 Promedio semanal (mes completo ${semanas.length} semanas): <b>${promSemanalCalendario.toFixed(2)}/semana</b></div>
        <div>📆 Promedio semanal (solo semanas con consumo ${semanasConConsumo}): <b>${promSemanalConConsumo.toFixed(2)}/semana</b></div>
      </div>
    </div>

    <div style="margin-top:10px;">
      <strong>📆 Semanas dentro de ${nombreMesEspanol(mesKey)}</strong>
      <div style="margin-top:6px; display:flex; flex-direction:column; gap:4px;">
        ${
          semanas.map(w => `
            <div style="display:flex; justify-content:space-between; gap:10px;">
              <span>${w.label}</span>
              <b>${w.total.toFixed(2)}</b>
            </div>
          `).join("")
        }
      </div>
    </div>
  `;
}




// ===============================
// CREAR COMPRA (desde el bloque del insumo)
// ===============================
// ===============================
// CREAR COMPRA (desde el bloque del insumo) — SIN RECARGA TOTAL
// ===============================
async function crearCompraDesdeInsumo(btn) {
  const idx = Number(btn.dataset.idx);
  const insumoId = btn.dataset.insumoId;

  const inputCant = document.querySelector(`.input-cantidad-compra[data-idx="${idx}"]`);
  const inputPrecio = document.querySelector(`.input-precio-compra[data-idx="${idx}"]`);

  if (!inputCant || !inputPrecio) return;

  const cantidad = parseFloat(inputCant.value);
  const precio = parseFloat(inputPrecio.value);

  if (Number.isNaN(cantidad) || cantidad <= 0) {
    console.error("❌ Cantidad inválida");
    return;
  }

  try {
    // 1) Guardar compra en backend
    const res = await window.stockAPI.crearCompraInsumo({
      insumoId,
      cantidad,
      precio: Number.isNaN(precio) ? 0 : precio
    });

    if (!res?.ok) {
      console.error("❌ Error al guardar compra", res);
      return;
    }

    // 2) Actualizar cache local del insumo (sin pedir todo de nuevo)
    const insumo = stockCache.find(i => String(i._id) === String(insumoId));
    if (insumo) {
      // sumar a total comprado
      insumo.total = Number(insumo.total || 0) + cantidad;

      // agregar compra al historial local
      insumo.compras = Array.isArray(insumo.compras) ? insumo.compras : [];
      insumo.compras.unshift({
        cantidad,
        precio: Number.isNaN(precio) ? 0 : precio,
        fecha: new Date().toISOString()
      });
    }

    // 3) Limpiar inputs
    inputCant.value = "";
    inputPrecio.value = "";

    // 4) Re-render SOLO la lista actual (mantiene scroll más estable)
    renderStock(stockCache);
  } catch (err) {
    console.error("❌ Error creando compra:", err);
  }
}


// ===============================
// HISTORIAL COMPRAS: agrupar y render
// ===============================
function agruparComprasPorMes(compras) {
  const mapa = {};
  (compras || []).forEach((c) => {
    const d = new Date(c.fecha || c.createdAt);
    if (isNaN(d.getTime())) return;

    const mk = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    if (!mapa[mk]) mapa[mk] = [];
    mapa[mk].push(c);
  });

  // ordenar compras dentro de cada mes (más nuevas arriba)
  Object.keys(mapa).forEach((mk) => {
    mapa[mk].sort((a, b) => {
      const da = new Date(a.fecha || a.createdAt).getTime();
      const db = new Date(b.fecha || b.createdAt).getTime();
      return db - da;
    });
  });

  return mapa;
}

function renderHistorialCompras(mapaMeses, idx) {
  const meses = Object.keys(mapaMeses || {}).sort((a, b) => b.localeCompare(a));
  if (!meses.length) return `<i>Sin compras registradas.</i>`;

  let html = "";

  meses.forEach((mk, mIdx) => {
    const id = `${idx}-${mIdx}`;
    const titulo = nombreMesEspanol(mk);
    const compras = mapaMeses[mk] || [];

    html += `
      <div class="mes-item" style="margin-bottom:8px;">
        <!-- HEADER TOGGLE DEL MES -->
        <div class="mes-header toggle-mes-hist"
             data-id="${id}"
             style="cursor:pointer; user-select:none; display:flex; align-items:center; gap:8px; padding:6px 8px; border-radius:10px; border:1px solid #ddd;">
          <span class="flecha">▼</span>
          <b style="text-transform:capitalize;">${titulo}</b>
          <span style="opacity:.7;">(${compras.length})</span>
        </div>

        <!-- DETALLE DEL MES (arranca cerrado SIEMPRE) -->
        <div class="mes-detalle"
             id="hist-mes-${id}"
             style="display:none; padding:8px 8px 0 8px;">
          ${
            compras.map((c) => {
              const d = new Date(c.fecha || c.createdAt);
              const fechaTxt = isNaN(d.getTime()) ? "" : d.toLocaleDateString("es");
              const cant = Number(c.cantidad) || 0;
              const prec = Number(c.precio) || 0;

              return `
                <div class="historial-item"
                     style="padding:6px 8px; border:1px solid #eee; border-radius:10px; margin-bottom:6px; display:flex; justify-content:space-between; align-items:center; gap:10px;">

                  <div style="flex:1;">
                    <div style="display:flex; justify-content:space-between; gap:10px;">
                      <span>${fechaTxt}</span>
                      <b>+${fmt2(cant)}</b>
                    </div>
                    <div style="font-size:12px; opacity:.8;">
                      Precio: Gs ${prec}
                    </div>
                  </div>

                  <button class="btn-borrar-compra"
                          data-fecha="${(c.fecha || c.createdAt || "")}"
                          data-idx="${idx}"
                          style="border:1px solid #f2b8b8; background:#fff; color:#c0392b; border-radius:8px; padding:4px 8px; cursor:pointer;">
                    🗑️
                  </button>
                </div>
              `;
            }).join("")
          }
        </div>
      </div>
    `;
  });

  return html;
}


// ===============================
// FILTRAR HISTORIAL (por texto)
// ===============================
window.filtrarHistorial = function(input, idx) {
  const q = (input.value || "").toLowerCase();
  const detalle = document.getElementById(`detalle-${idx}`);
  if (!detalle) return;

  const items = detalle.querySelectorAll(".historial-item");
  items.forEach((it) => {
    const txt = it.textContent.toLowerCase();
    it.style.display = txt.includes(q) ? "block" : "none";
  });
};
