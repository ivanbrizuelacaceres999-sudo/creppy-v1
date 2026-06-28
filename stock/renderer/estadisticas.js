  // =====================================================
  // 📈 ESTADISTICAS.JS — CREPPY (FULL, SIN RECORTES)
  // =====================================================
  // ✅ Resumen AÑO 2026 (NO incluye dic-2025)
  // ✅ Vista por mes (incluye dic-2025, SIN afectar 2026)
  // ✅ Delivery = mesa.numero NO es numérico (robusto: soporta datos viejos/nuevos)
  // ✅ Local/Delivery/Global por categorías
  // ✅ Método de pago más usado
  // ✅ Mes con más ventas (en AÑO 2026)
  // ✅ Día con más ventas (en MES seleccionado)
  // ✅ Lista completa de productos (año y mes) + buscador
  // =====================================================

  console.log("📈 estadisticas.js FULL cargado");

 document.addEventListener("DOMContentLoaded", async () => {
  const cont = document.getElementById("estadisticas-container");
  if (!cont) return;

  if (!window.stockAPI?.leerCierres || !window.stockAPI?.leerProductosEstadisticas) {
    cont.innerHTML = "<p>Error: API no disponible</p>";
    return;
  }

  cont.innerHTML = "<p>Cargando estadísticas...</p>";

  try {
    const [resCierres, resProductos] = await Promise.all([
      window.stockAPI.leerCierres(),
      window.stockAPI.leerProductosEstadisticas()
    ]);

    if (!resCierres?.ok || !Array.isArray(resCierres.cierres)) {
      cont.innerHTML = "<p>No se pudieron leer los cierres</p>";
      return;
    }
    if (!resProductos?.ok || !Array.isArray(resProductos.productos)) {
      cont.innerHTML = "<p>No se pudieron leer los productos</p>";
      return;
    }

    const cierres = resCierres.cierres;
    const productos = resProductos.productos;

    const mapaProductos = armarMapaProductos(productos);

    const cierres2026 = cierres.filter(c => getYear(c) === 2026);
    const stats2026 = calcularStats(cierres2026, {}, mapaProductos);

    const meses = obtenerMesesDisponibles(cierres);
    meses.sort((a, b) => a.localeCompare(b));

    renderPantalla(cont, stats2026, meses);

    const select = document.getElementById("select-mes");
    if (select) {
      const prefer =
        meses.find(m => m === "2026-01") ||
        meses.find(m => m === "2025-12") ||
        meses[0];

      if (prefer) select.value = prefer;

      if (select.value) {
        const cierresMesInit = filtrarPorMes(cierres, select.value);
        const statsMesInit = calcularStats(cierresMesInit, { includeDayBest: true }, mapaProductos);
        renderBloqueMes(statsMesInit, select.value);
      }

      select.addEventListener("change", () => {
        const mesKey = select.value;
        if (!mesKey) return;
        const cierresMes = filtrarPorMes(cierres, mesKey);
        const statsMes = calcularStats(cierresMes, { includeDayBest: true }, mapaProductos);
        renderBloqueMes(statsMes, mesKey);
      });
    }

    activarBuscador({
      inputId: "buscador-productos-anio",
      listId: "lista-productos-anio"
    });

  } catch (e) {
    console.error(e);
    cont.innerHTML = "<p>Error cargando estadísticas</p>";
  }

  // 🔔 ESCUCHAR CAMBIOS DE PRODUCTOS → REFRESCAR ESTADÍSTICAS
  if (window.electronAPI?.onProductosCambiados) {
    window.electronAPI.onProductosCambiados(async () => {
      console.log("📦 productos-cambiados → refrescando estadísticas");

      const [resCierres, resProductos] = await Promise.all([
        window.stockAPI.leerCierres(),
        window.stockAPI.leerProductosEstadisticas()
      ]);

      if (!resCierres?.ok || !resProductos?.ok) return;

      const cierres = resCierres.cierres;
      const productos = resProductos.productos;

      const mapaProductos = armarMapaProductos(productos);
      const cierres2026 = cierres.filter(c => getYear(c) === 2026);
      const stats2026 = calcularStats(cierres2026, {}, mapaProductos);

      const meses = obtenerMesesDisponibles(cierres).sort();
      renderPantalla(cont, stats2026, meses);

      const sel = document.getElementById("select-mes");
      if (sel?.value) {
        const cierresMes = filtrarPorMes(cierres, sel.value);
        const statsMes = calcularStats(cierresMes, { includeDayBest: true }, mapaProductos);
        renderBloqueMes(statsMes, sel.value);
      }
    });
  }
});

  // =====================================================
  // 🧠 Helpers fecha (CORREGIDO — sin fechas falsas)
  // =====================================================
  function parseFechaDDMMYYYY(str) {
    if (!str) return null;
    const s = String(str).trim();
    const m = s.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    if (!m) return null;

    const dd = Number(m[1]);
    const mm = Number(m[2]) - 1; // 0-based
    const yy = Number(m[3]);

    const d = new Date(yy, mm, dd);
    // validar que no “rebote” a otro mes/día
    if (d.getFullYear() !== yy || d.getMonth() !== mm || d.getDate() !== dd) return null;
    return d;
  }

  function getFecha(cierre) {
    // 1) Prioridad: fecha manual DD/MM/YYYY
    const manual = parseFechaDDMMYYYY(cierre?.fecha);
    if (manual) return manual;

    // 2) Soportar ISO YYYY-MM-DD (datos viejos)
    if (typeof cierre?.fecha === "string" && /^\d{4}-\d{2}-\d{2}/.test(cierre.fecha)) {
      const dIso = new Date(cierre.fecha);
      if (!isNaN(dIso.getTime())) return dIso;
    }

    // 3) Fallback: createdAt SOLO si es válido
    if (cierre?.createdAt) {
      const d = new Date(cierre.createdAt);
      if (!isNaN(d.getTime())) return d;
    }

    // 4) Si nada sirve, NO inventar fecha
    return null;
  }

  function getYear(cierre) {
    const f = getFecha(cierre);
    if (!f) return null;
    return f.getFullYear();
  }

  function getMonthKey(cierre) {
    const f = getFecha(cierre);
    if (!f) return null;
    const y = f.getFullYear();
    const m = String(f.getMonth() + 1).padStart(2, "0");
    return `${y}-${m}`;
  }

  function getDayKey(cierre) {
    const f = getFecha(cierre);
    if (!f) return null;
    const y = f.getFullYear();
    const m = String(f.getMonth() + 1).padStart(2, "0");
    const d = String(f.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }


  // =====================================================
  // 🔑 Delivery (tu regla final)
  // Delivery = mesa.numero NO es un número
  // ✅ ARREGLADO: soporta datos donde mesa.numero no existe
  // =====================================================
  function esNumero(val) {
    if (val === null || val === undefined) return false;
    const s = String(val).trim();
    if (s === "") return false;
    return !isNaN(Number(s));
  }
  function esDelivery(mesa) {
    if (!mesa) return false;

    // 🔥 PRIORIDAD NUEVA ESTRUCTURA
    if (mesa.tipo === "delivery") return true;
    if (mesa.tipo === "mesa") return false;

    // 🔁 Compatibilidad con datos viejos
    const raw = mesa.numeroMesa ?? mesa.numero;
    if (raw == null) return false;

    return !/\d/.test(String(raw));
  }
  // =====================================================
  // 🔤 Normalizar texto
  // =====================================================
  function norm(txt) {
    return String(txt || "")
      .toLowerCase()
      .trim()
      .replace(/\s+/g, " ");
  }


  function armarMapaProductos(productos) {
    const mapa = {};

    const num = (v) => {
      if (v === null || v === undefined) return 0;
      if (typeof v === "number") return isFinite(v) ? v : 0;
      const s = String(v).replace(/\./g, "").replace(",", ".");
      const n = Number(s.replace(/[^\d.-]/g, ""));
      return isFinite(n) ? n : 0;
    };

    (productos || []).forEach(p => {
      if (!p || !p.nombre) return;

      const key = norm(p.nombre);

      const costoUnit = num(
        p.costoTotalProduccion ||
        p.costoInsumos ||
        p.costo ||
        0
      );

      const precioVenta = num(p.precioVenta || 0);

      // ⚠️ Categoría: solo aceptar si es string no vacío
      const categoriaValida =
        typeof p.categoria === "string" && p.categoria.trim()
          ? p.categoria.trim()
          : null;

      // ⛔ Si no hay categoría válida, NO lo agregamos al mapa
      if (!categoriaValida) {
        console.warn("⚠️ Producto sin categoría (omitido en stats):", p.nombre);
        return;
      }

      // ⛔ Si ya existe la key, no la pisamos (evita mezclar productos parecidos)
      if (mapa[key]) {
        console.warn("⚠️ Producto duplicado por nombre normalizado:", p.nombre);
        return;
      }

      mapa[key] = {
        id: p._id,
        nombre: p.nombre,
        precioVenta,
        costo: costoUnit,
        categoria: categoriaValida
      };
    });

    return mapa;
  }

  // =====================================================
  // 🗂️ Categorías
  // =====================================================
  function categoria(nombreNorm) {
    if (nombreNorm.startsWith("wf")) return "wf";
    if (nombreNorm.startsWith("sw")) return "sw";

    // bebidas
    if (
      nombreNorm.includes("coca") ||
      nombreNorm.includes("agua") ||
      nombreNorm.includes("gaseosa") ||
      nombreNorm.includes("jugo") ||
      nombreNorm.includes("sprite") ||
      nombreNorm.includes("fanta")
    ) return "bebida";

    // cafés
    if (
      nombreNorm.includes("cafe") ||
      nombreNorm.includes("latte") ||
      nombreNorm.includes("capuchino") ||
      nombreNorm.includes("espresso") ||
      nombreNorm.includes("americano") ||
      nombreNorm.includes("flat white") ||
      nombreNorm.includes("iced")
    ) return "cafe";

    // tragos
    if (
      nombreNorm.includes("fernet") ||
      nombreNorm.includes("gin") ||
      nombreNorm.includes("aperol") ||
      nombreNorm.includes("caipi") ||
      nombreNorm.includes("daiquiri") ||
      nombreNorm.includes("licor") ||
      nombreNorm.includes("spritz")
    ) return "trago";

    return "otros";
  }

  // =====================================================
  // ➕ Contadores
  // =====================================================
  function sumar(obj, key, val = 1) {
    obj[key] = (obj[key] || 0) + val;
  }
  function maxDe(obj) {
    return Object.entries(obj).reduce(
      (best, [nombre, cantidad]) =>
        cantidad > best.cantidad ? { nombre, cantidad } : best,
      { nombre: null, cantidad: 0 }
    );
  }
  function toList(obj) {
    return Object.entries(obj)
      .map(([nombre, cantidad]) => ({ nombre, cantidad }))
      .sort((a, b) => b.cantidad - a.cantidad);
  }

  // =====================================================
  // 📅 Meses disponibles (incluye dic 2025)
  // =====================================================
  function obtenerMesesDisponibles(cierres) {
    const set = new Set();
    cierres.forEach(c => {
      const mk = getMonthKey(c);
      // solo nos interesan 2025-12 en adelante (por tu pedido)
      if (mk >= "2025-12") set.add(mk);
    });
    return Array.from(set);
  }
  function filtrarPorMes(cierres, monthKey) {
    return cierres.filter(c => getMonthKey(c) === monthKey);
  }

  // =====================================================
  // 🧮 CALCULO PRINCIPAL (sirve para año y mes)
  // ✅ ARREGLADO:
  //   - UNA sola ganancia delivery: deliveryGanancia
  //   - mesa.total puede venir como "Gs 100.000": parse robusto
  // =====================================================

function calcularStats(cierres, opts = {}, mapaProductos = {}) {

  const numGs = (v) => {
    if (v === null || v === undefined) return 0;
    if (typeof v === "number") return isFinite(v) ? v : 0;
    const s = String(v).replace(/\./g, "");
    const n = Number(s.replace(/[^\d.-]/g, ""));
    return isFinite(n) ? n : 0;
  };

  const acc = {
    totalGs: 0,
    unidades: 0,
    mesas: 0,

    deliveryMesas: 0,
    reservaMesas: 0,

    reservasPorMes: {},
    reservasPorAnio: {},

    gananciaRealTotal: 0,
    gananciaRealDelivery: 0,
    gananciaRealLocal: 0,
    gananciaRealReservas: 0,

    facturacionDelivery: 0,
    facturacionLocal: 0,
    facturacionReservas: 0,

    categoriasGlobal: {},
    categoriasDelivery: {},
    categoriasLocal: {},
    categoriasReservas: {},

    prodCountGlobal: {},
    prodCountLocal: {},
    prodCountDelivery: {},

    facturacionPorMes: {},

    productos: {},
    porDia: {}
  };

  const fechasValidas = [];

  cierres.forEach((cierre) => {
    const fechaObj = getFecha(cierre);
    if (!fechaObj) return;

    fechasValidas.push(fechaObj);

    const anio = fechaObj.getFullYear();
    const mesKey = `${anio}-${String(fechaObj.getMonth() + 1).padStart(2, "0")}`;
    const diaKey = getDayKey(cierre);

    const totalCierre = Math.round(numGs(cierre.totalGeneral || 0));
    acc.totalGs += totalCierre;

    acc.facturacionPorMes[mesKey] =
      (acc.facturacionPorMes[mesKey] || 0) + totalCierre;

    (cierre.mesas || []).forEach((mesa) => {

      const esDel =
        mesa?.tipo === "delivery" ||
        (typeof esDelivery === "function" && esDelivery(mesa));

      const esReserva = mesa?.tipo === "reserva";

      const totalMesa = Math.round(numGs(mesa?.total || mesa?.totalGeneral || 0));

      acc.mesas++;
      if (esDel) acc.deliveryMesas++;
      if (esReserva) acc.reservaMesas++;

      if (esDel) acc.facturacionDelivery += totalMesa;
      else if (esReserva) acc.facturacionReservas += totalMesa;
      else acc.facturacionLocal += totalMesa;

      if (esReserva) {
        acc.reservasPorMes[mesKey] = (acc.reservasPorMes[mesKey] || 0) + 1;
        acc.reservasPorAnio[anio] = (acc.reservasPorAnio[anio] || 0) + 1;
      }

      if (diaKey) {
        if (!acc.porDia[diaKey]) {
          acc.porDia[diaKey] = {
            totalGs: 0,
            deliveryTotalGs: 0,
            totalMesas: 0,
            gananciaTotal: 0,
            gananciaDelivery: 0,
            gananciaLocal: 0,
            deliveryMesas: 0, // 🆕
            productos: {}      // 🆕 NUEVO: productos por día
          };
        }

        acc.porDia[diaKey].totalGs += totalMesa;
        acc.porDia[diaKey].totalMesas += 1;
        if (esDel) {
          acc.porDia[diaKey].deliveryTotalGs += totalMesa;
          acc.porDia[diaKey].deliveryMesas += 1; // 🆕
        }
      }

      (mesa.items || []).forEach((item) => {
        const nombreRaw = item?.consumicion;
        if (!nombreRaw) return;

        const nombreNorm = norm(nombreRaw);
        const q = Number(item.cantidad) || 0;
        if (q <= 0) return;

        const prod = mapaProductos[nombreNorm];
        if (!prod || !prod.categoria) return;

        const precioUnit = Math.round(numGs(prod?.precioVenta || item?.precioUnit || 0));
        const costoUnit = Math.round(numGs(prod?.costo || 0));

        const totalItemEstimado = precioUnit * q;
        const costoTotal = costoUnit * q;
        const ganancia = totalItemEstimado - costoTotal;

        acc.unidades += q;

        acc.gananciaRealTotal += ganancia;
        if (esDel) acc.gananciaRealDelivery += ganancia;
        else if (esReserva) acc.gananciaRealReservas += ganancia;
        else acc.gananciaRealLocal += ganancia;

        if (diaKey) {
          acc.porDia[diaKey].gananciaTotal += ganancia;
          if (esDel) acc.porDia[diaKey].gananciaDelivery += ganancia;
          else acc.porDia[diaKey].gananciaLocal += ganancia;

          // 🆕 ACUMULAR PRODUCTOS POR DÍA
          acc.porDia[diaKey].productos[nombreRaw] =
            (acc.porDia[diaKey].productos[nombreRaw] || 0) + q;
        }

        const cat = prod.categoria;

        function sumarCategoria(target) {
          if (!target[cat]) target[cat] = {};
          target[cat][prod.nombre] =
            (target[cat][prod.nombre] || 0) + q;
        }

        sumarCategoria(acc.categoriasGlobal);
        if (esDel) sumarCategoria(acc.categoriasDelivery);
        else if (esReserva) sumarCategoria(acc.categoriasReservas);
        else sumarCategoria(acc.categoriasLocal);

        acc.prodCountGlobal[prod.nombre] =
          (acc.prodCountGlobal[prod.nombre] || 0) + q;

        if (esDel) {
          acc.prodCountDelivery[prod.nombre] =
            (acc.prodCountDelivery[prod.nombre] || 0) + q;
        } else {
          acc.prodCountLocal[prod.nombre] =
            (acc.prodCountLocal[prod.nombre] || 0) + q;
        }

        if (!acc.productos[prod.nombre]) {
          acc.productos[prod.nombre] = {
            nombre: prod.nombre,
            cantidad: 0,
            total: 0,
            costoTotal: 0
          };
        }

        acc.productos[prod.nombre].cantidad += q;
        acc.productos[prod.nombre].total += totalItemEstimado;
        acc.productos[prod.nombre].costoTotal += costoTotal;
      });
    });
  });

  // 🆕 día con más ganancia del periodo (mes cuando statsMes)
  let diaMasGananciaMes = { dia: null, ganancia: 0 };
  Object.entries(acc.porDia || {}).forEach(([dia, d]) => {
    const g = Math.round(Number(d?.gananciaTotal || 0));
    if (g > diaMasGananciaMes.ganancia) {
      diaMasGananciaMes = { dia, ganancia: g };
    }
  });

  const diasConVentas = Object.keys(acc.porDia || {}).length || 1;
  const promedioGananciaDiariaMes = Math.round(acc.gananciaRealTotal / diasConVentas);
  const promedioGananciaSemanalMes = Math.round(promedioGananciaDiariaMes * 7);

  let diasPeriodo = 1;
  if (fechasValidas.length > 1) {
    fechasValidas.sort((a, b) => a - b);
    const primera = fechasValidas[0];
    const ultima = fechasValidas[fechasValidas.length - 1];
    const diffMs = ultima - primera;
    diasPeriodo = Math.max(1, Math.floor(diffMs / (1000 * 60 * 60 * 24)) + 1);
  }
  const semanasPeriodo = diasPeriodo / 7;
  const mesesPeriodo = diasPeriodo / 30.44;

  const listaProductosGlobal = Object.values(acc.productos)
    .map(p => {
      const promedioDiario = p.cantidad / diasPeriodo;
      const promedioSemanal = p.cantidad / semanasPeriodo;
      const promedioMensual = p.cantidad / mesesPeriodo;
      const ganancia = p.total - p.costoTotal;

      return {
        nombre: p.nombre,
        cantidad: p.cantidad,
        total: Math.round(p.total),
        costoTotal: Math.round(p.costoTotal),
        ganancia: Math.round(ganancia),
        promedioDiario,
        promedioSemanal,
        promedioMensual
      };
    })
    .sort((a, b) => b.cantidad - a.cantidad);

  const maxDe = (obj) =>
    Object.entries(obj).reduce(
      (best, [nombre, cantidad]) =>
        cantidad > best.cantidad ? { nombre, cantidad } : best,
      { nombre: null, cantidad: 0 }
    );

  function calcularTopCategorias(cats) {
    const result = {};
    Object.entries(cats).forEach(([cat, productos]) => {
      let top = { nombre: null, cantidad: 0 };
      Object.entries(productos).forEach(([nombre, cantidad]) => {
        if (cantidad > top.cantidad) top = { nombre, cantidad };
      });
      result[cat] = top;
    });
    return result;
  }

  const mesMasVentas = maxDe(acc.facturacionPorMes);

  return {
    totalGs: Math.round(acc.totalGs),
    unidades: acc.unidades,
    mesas: acc.mesas,

    deliveryMesas: acc.deliveryMesas,
    reservaMesas: acc.reservaMesas,

    reservasPorMes: acc.reservasPorMes,
    reservasPorAnio: acc.reservasPorAnio,

    facturacionDelivery: Math.round(acc.facturacionDelivery),
    facturacionLocal: Math.round(acc.facturacionLocal),
    facturacionReservas: Math.round(acc.facturacionReservas),

    gananciaRealTotal: Math.round(acc.gananciaRealTotal),
    gananciaRealDelivery: Math.round(acc.gananciaRealDelivery),
    gananciaRealLocal: Math.round(acc.gananciaRealLocal),
    gananciaRealReservas: Math.round(acc.gananciaRealReservas),

    masVendidoGlobal: maxDe(acc.prodCountGlobal),
    masVendidoLocal: maxDe(acc.prodCountLocal),
    masVendidoDelivery: maxDe(acc.prodCountDelivery),

    mesMasVentas: mesMasVentas.nombre
      ? { nombre: mesMasVentas.nombre, cantidad: mesMasVentas.cantidad }
      : { nombre: null, cantidad: 0 },

    topCategoriasGlobal: calcularTopCategorias(acc.categoriasGlobal),
    topCategoriasDelivery: calcularTopCategorias(acc.categoriasDelivery),
    topCategoriasLocal: calcularTopCategorias(acc.categoriasLocal),
    topCategoriasReservas: calcularTopCategorias(acc.categoriasReservas),

    listaProductosGlobal,
    porDia: acc.porDia,

    // 🆕 nuevos
    diaMasGananciaMes,
    promedioGananciaDiariaMes,
    promedioGananciaSemanalMes
  };
}






  function initCats() {
    return { wf: {}, sw: {}, bebida: {}, cafe: {}, trago: {}, otros: {} };
  }
  function topsCats(catsMap) {
    return {
      wf: maxDe(catsMap.wf),
      sw: maxDe(catsMap.sw),
      bebida: maxDe(catsMap.bebida),
      cafe: maxDe(catsMap.cafe),
      trago: maxDe(catsMap.trago),
      otros: maxDe(catsMap.otros)
    };
  }

  // =====================================================
  // 🖼️ RENDER PRINCIPAL (AÑO + selector mes)
  // ✅ ARREGLADO: ahora usa deliveryGanancia (no deliveryGananciaCierres)
  // =====================================================
  function renderPantalla(cont, anio2026, mesesDisponibles) {

    cont.innerHTML = `
      <h2>📈 Estadísticas</h2>

      <!-- =========================
          🔵 RESUMEN AÑO 2026
      ========================= -->
      <div class="stats-box">
        <h3>📅 Resumen Año 2026</h3>

        <div class="stats-grid">
          <div class="stats-card">
            <span>💰 Facturación Total</span>
            <b>Gs ${Number(anio2026.totalGs || 0).toLocaleString()}</b>
          </div>

          <div class="stats-card">
            <span>🛵 Facturación Delivery</span>
            <b>Gs ${Number(anio2026.facturacionDelivery || 0).toLocaleString()}</b>
          </div>

          <div class="stats-card">
            <span>📅 Facturación Reservas</span>
            <b>Gs ${Number(anio2026.facturacionReservas || 0).toLocaleString()}</b>
          </div>

          <div class="stats-card">
            <span>📦 Unidades</span>
            <b>${Number(anio2026.unidades || 0)}</b>
          </div>

          <div class="stats-card">
            <span>🧾 Mesas</span>
            <b>${Number(anio2026.mesas || 0)}</b>
          </div>

          <div class="stats-card">
            <span>🛵 Delivery</span>
            <b>${Number(anio2026.deliveryMesas || 0)}</b>
          </div>

          <div class="stats-card">
            <span>📅 Reservas</span>
            <b>${Number(anio2026.reservaMesas || 0)}</b>
          </div>

          <div class="stats-card">
            <span>💵 Ganancia total REAL</span>
            <b>Gs ${Number(anio2026.gananciaRealTotal || 0).toLocaleString()}</b>
          </div>

          <div class="stats-card">
            <span>💵 Ganancia REAL Delivery</span>
            <b>Gs ${Number(anio2026.gananciaRealDelivery || 0).toLocaleString()}</b>
          </div>

          <div class="stats-card">
            <span>💵 Ganancia REAL Local</span>
            <b>Gs ${Number(anio2026.gananciaRealLocal || 0).toLocaleString()}</b>
          </div>

          <div class="stats-card">
            <span>💵 Ganancia REAL Reservas</span>
            <b>Gs ${Number(anio2026.gananciaRealReservas || 0).toLocaleString()}</b>
          </div>

          <div class="stats-card">
            <span>📈 Promedio Reservas / Mes</span>
            <b>${anio2026.promedioReservasMensual || "0.00"}</b>
          </div>

          <div class="stats-card">
            <span>📈 Promedio Reservas / Semana</span>
            <b>${anio2026.promedioReservasSemanal || "0.00"}</b>
          </div>
        </div>

        <!-- =========================
            🏆 TOPS
        ========================= -->
        <div class="stats-row" style="margin-top:20px;">
          <div class="stats-box">
            <h4>🏆 Productos más vendidos</h4>
            <p><b>Global:</b> ${fmtTop(anio2026.masVendidoGlobal)}</p>
            <p><b>Local:</b> ${fmtTop(anio2026.masVendidoLocal)}</p>
            <p><b>Delivery:</b> ${fmtTop(anio2026.masVendidoDelivery)}</p>
            <p><b>💳 Pago más usado:</b> ${fmtTop(anio2026.metodoPagoMasUsado)}</p>
            <p><b>📅 Mes con más ventas:</b> 
              ${anio2026.mesMasVentas?.nombre || "—"} 
              (Gs ${Number(anio2026.mesMasVentas?.cantidad || 0).toLocaleString()})
            </p>
          </div>

          <div class="stats-box">
            <h4>🍽️ Categorías más vendidas</h4>
            <div class="stats-row-3">
              <div class="mini-box">
                <b>Global</b>
                ${renderCats(anio2026.topCategoriasGlobal || anio2026.topCatGlobal)}
              </div>
              <div class="mini-box">
                <b>Local</b>
                ${renderCats(anio2026.topCategoriasLocal || anio2026.topCatLocal)}
              </div>
              <div class="mini-box">
                <b>Delivery</b>
                ${renderCats(anio2026.topCategoriasDelivery || anio2026.topCatDelivery)}
              </div>
            </div>
          </div>
        </div>

        <!-- =========================
            📋 TABLA PRODUCTOS (NO TOCADA)
        ========================= -->
        <div class="stats-box" style="margin-top:25px;">
          <h4>📋 Productos vendidos (Año 2026)</h4>

          <input id="buscador-productos-anio" placeholder="Buscar producto..." style="margin-bottom:10px;" />

          <div class="tabla-container">
            <table class="tabla-excel">
              <thead>
                <tr>
                  <th>Producto</th>
                  <th>Cantidad</th>
                  <th>Precio Unit</th>
                  <th>Costo Producción Unit</th>
                  <th>Costo Total Producción</th>
                  <th>Total Vendido</th>
                  <th>Ganancia Real</th>
                  <th>Prom. Diario</th>
                  <th>Prom. Semanal</th>
                  <th>Prom. Mensual</th>
                </tr>
              </thead>
              <tbody id="lista-productos-anio">
                ${(anio2026.listaProductosGlobal || []).map(p => {

                  const nombreSafe = String(p.nombre || "").toLowerCase();
                  const cant = Number(p.cantidad || 0);
                  const total = Number(p.total || 0);
                  const costoTotal = Number(p.costoTotal || 0);
                  const ganancia = Number(p.ganancia || 0);

                  const precioUnit = cant ? Math.round(total / cant) : 0;
                  const costoUnit = cant ? Math.round(costoTotal / cant) : 0;

                  return `
                    <tr data-nombre="${nombreSafe}">
                      <td>${p.nombre}</td>
                      <td><b>${cant}</b></td>
                      <td>Gs ${precioUnit.toLocaleString()}</td>
                      <td>Gs ${costoUnit.toLocaleString()}</td>
                      <td>Gs ${Math.round(costoTotal).toLocaleString()}</td>
                      <td><b>Gs ${Math.round(total).toLocaleString()}</b></td>
                      <td><b>Gs ${Math.round(ganancia).toLocaleString()}</b></td>
                      <td>${p.promedioDiario?.toFixed(2) || "0.00"}</td>
                      <td>${p.promedioSemanal?.toFixed(2) || "0.00"}</td>
                      <td>${p.promedioMensual?.toFixed(2) || "0.00"}</td>
                    </tr>
                  `;
                }).join("")}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <hr/>

      <!-- =========================
          🟡 SELECTOR MES
      ========================= -->
      <div class="stats-box">
        <h3>📅 Ver estadísticas por mes</h3>
        <select id="select-mes">
          <option value="">Seleccionar mes</option>
          ${(mesesDisponibles || []).map(m => `<option value="${m}">${m}</option>`).join("")}
        </select>

        <div id="stats-mes" style="margin-top:18px;"></div>
      </div>
    `;

    activarBuscador({
      inputId: "buscador-productos-anio",
      listId: "lista-productos-anio"
    });
  }



  function fmtTop(o) {
    if (!o?.nombre) return "—";
    return `${o.nombre} (${o.cantidad})`;
  }

  function renderCats(tops) {
    if (!tops || typeof tops !== "object") {
      return `<i>No hay datos</i>`;
    }

    const entries = Object.entries(tops);

    if (entries.length === 0) {
      return `<i>No hay datos</i>`;
    }

    return `
      <ul class="cats">
        ${entries.map(([categoria, top]) => `
          <li>
            <b>${categoria}</b>: 
            ${top?.nombre ? `${top.nombre} (${top.cantidad})` : "—"}
          </li>
        `).join("")}
      </ul>
    `;
  }

  // =====================================================
  // 🖼️ RENDER MES (incluye dic-2025)
  // ✅ ARREGLADO: ahora usa deliveryGanancia (no deliveryGananciaCierres)
  // =====================================================
  function renderBloqueMes(statsMes, mesKey) {
    const c = document.getElementById("stats-mes");
    if (!c) return;

    c.innerHTML = `
      <h3>📊 Estadísticas del mes ${mesKey}</h3>

      <div class="stats-grid">
        <div class="stats-card"><span>💰 Facturación mes</span><b>Gs ${Number(statsMes.totalGs || 0).toLocaleString()}</b></div>
        <div class="stats-card"><span>📦 Unidades mes</span><b>${Number(statsMes.unidades || 0)}</b></div>
        <div class="stats-card"><span>🧾 Mesas mes</span><b>${Number(statsMes.mesas || 0)}</b></div>
        <div class="stats-card"><span>🛵 Pedidos Delivery mes</span><b>${Number(statsMes.deliveryMesas || 0)}</b></div>

        <div class="stats-card"><span>🛵 Facturación Delivery (mes)</span><b>Gs ${Number(statsMes.facturacionDelivery || 0).toLocaleString()}</b></div>
        <div class="stats-card"><span>🍽️ Facturación Local (mes)</span><b>Gs ${Number(statsMes.facturacionLocal || 0).toLocaleString()}</b></div>
        <div class="stats-card"><span>📅 Facturación Reservas (mes)</span><b>Gs ${Number(statsMes.facturacionReservas || 0).toLocaleString()}</b></div>

        <div class="stats-card"><span>💵 Ganancia real total (mes)</span><b>Gs ${Number(statsMes.gananciaRealTotal || 0).toLocaleString()}</b></div>
        <div class="stats-card"><span>💵 Ganancia real Delivery (mes)</span><b>Gs ${Number(statsMes.gananciaRealDelivery || 0).toLocaleString()}</b></div>
        <div class="stats-card"><span>💵 Ganancia real Local (mes)</span><b>Gs ${Number(statsMes.gananciaRealLocal || 0).toLocaleString()}</b></div>
        <div class="stats-card"><span>💵 Ganancia real Reservas (mes)</span><b>Gs ${Number(statsMes.gananciaRealReservas || 0).toLocaleString()}</b></div>
      </div>

      <div class="stats-box">
  <h4>🏆 Producto más vendido del mes</h4>
  <p><b>Global:</b> ${fmtTop(statsMes.masVendidoGlobal)}</p>
  <p><b>Local:</b> ${fmtTop(statsMes.masVendidoLocal)}</p>
  <p><b>Delivery:</b> ${fmtTop(statsMes.masVendidoDelivery)}</p>

  <hr style="opacity:.3; margin:10px 0;"/>

  <p><b>📅 Día con más ganancias:</b> 
    ${statsMes.diaMasGananciaMes?.dia || "—"} 
    ${statsMes.diaMasGananciaMes?.ganancia
      ? `(Gs ${Number(statsMes.diaMasGananciaMes.ganancia).toLocaleString()})`
      : ""}
  </p>

  <p><b>📈 Promedio de ganancias por día:</b> 
    Gs ${Number(statsMes.promedioGananciaDiariaMes || 0).toLocaleString()}
  </p>

  <p><b>📈 Promedio de ganancias por semana:</b> 
    Gs ${Number(statsMes.promedioGananciaSemanalMes || 0).toLocaleString()}
  </p>
</div>

        <div class="stats-box">
          <h4>🍽️ Categorías de productos más vendidos (mes)</h4>
          <div class="stats-row-3">
            <div class="mini-box"><b>Global</b>${renderCats(statsMes.topCategoriasGlobal)}</div>
            <div class="mini-box"><b>Local</b>${renderCats(statsMes.topCategoriasLocal)}</div>
            <div class="mini-box"><b>Delivery</b>${renderCats(statsMes.topCategoriasDelivery)}</div>
          </div>
        </div>
      </div>

      <!-- 📅 VER ESTADÍSTICAS POR DÍA (SIN CAMBIOS) -->
      <div class="stats-box" style="margin-top:18px;">
        <h4>📅 Ver estadísticas por día</h4>
        <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
          <select id="select-dia">
            <option value="">Seleccionar día</option>
          </select>
          <input id="input-dia-manual" placeholder="YYYY-MM-DD" style="padding:6px;" />
          <button id="btn-ver-dia" style="padding:6px 10px;">Ver</button>
        </div>

        <div id="stats-dia" style="margin-top:12px;">
          <i style="opacity:0.7;">Elegí un día para ver el detalle.</i>
        </div>
      </div>

      <!-- 📋 LISTA NUEVA COMPLETA DE PRODUCTOS (MES) -->
      <div class="stats-box" style="margin-top:18px;">
        <h4>📋 Lista completa de productos (mes)</h4>

        <input id="buscador-productos-mes" placeholder="Buscar producto (mes)..." />

        <div class="tabla-container">
          <table class="tabla-excel">
            <thead>
              <tr>
                <th>Producto</th>
                <th>Cantidad</th>
                <th>Precio Unit</th>
                <th>Costo Producción Unit</th>
                <th>Costo Total Producción</th>
                <th>Total Vendido</th>
                <th>Ganancia Real</th>
                <th>Prom. Diario</th>
                <th>Prom. Semanal</th>
                <th>Prom. Mensual</th>
              </tr>
            </thead>
            <tbody id="lista-productos-mes">
              ${(statsMes.listaProductosGlobal || []).map(p => {

                const nombreSafe = String(p.nombre || "").toLowerCase();
                const cant = Number(p.cantidad || 0);
                const total = Number(p.total || 0);
                const costoTotal = Number(p.costoTotal || 0);
                const ganancia = Number(p.ganancia || 0);

                const precioUnit = cant ? Math.round(total / cant) : 0;
                const costoUnit = cant ? Math.round(costoTotal / cant) : 0;

                return `
                  <tr data-nombre="${nombreSafe}">
                    <td>${p.nombre}</td>
                    <td><b>${cant}</b></td>
                    <td>Gs ${precioUnit.toLocaleString()}</td>
                    <td>Gs ${costoUnit.toLocaleString()}</td>
                    <td>Gs ${Math.round(costoTotal).toLocaleString()}</td>
                    <td><b>Gs ${Math.round(total).toLocaleString()}</b></td>
                    <td><b>Gs ${Math.round(ganancia).toLocaleString()}</b></td>
                    <td>${p.promedioDiario?.toFixed(2) || "0.00"}</td>
                    <td>${p.promedioSemanal?.toFixed(2) || "0.00"}</td>
                    <td>${p.promedioMensual?.toFixed(2) || "0.00"}</td>
                  </tr>
                `;
              }).join("")}
            </tbody>
          </table>
        </div>
      </div>
    `;

    // 🔍 Buscador (tabla nueva)
    activarBuscador({
      inputId: "buscador-productos-mes",
      listId: "lista-productos-mes"
    });

    // ===== LÓGICA DÍA (IGUAL QUE TENÍAS) =====
    const selectDia = document.getElementById("select-dia");
    const inputDia = document.getElementById("input-dia-manual");
    const btnVerDia = document.getElementById("btn-ver-dia");
    const boxDia = document.getElementById("stats-dia");

    const porDia = statsMes.porDia || {};
    const dias = Object.keys(porDia).filter(d => d.startsWith(mesKey + "-")).sort();

    if (selectDia) {
      selectDia.innerHTML =
        `<option value="">Seleccionar día</option>` +
        dias.map(d => `<option value="${d}">${d}</option>`).join("");
    }

function renderDia(dk) {
  const d = statsMes.porDia?.[dk];
  if (!d) {
    boxDia.innerHTML = `<i>No hay datos para ${dk}</i>`;
    return;
  }

  const factLocal = (d.totalGs || 0) - (d.deliveryTotalGs || 0);

  const listaProductosDia = Object.entries(d.productos || {})
    .sort((a, b) => b[1] - a[1]);

  boxDia.innerHTML = `
    <h4>📅 Detalle del día ${dk}</h4>

    <div class="stats-grid">
      <div class="stats-card"><span>🧾 Mesas atendidas</span><b>${Number(d.totalMesas || 0)}</b></div>
      <div class="stats-card"><span>🛵 Pedidos Delivery</span><b>${Number(d.deliveryMesas || 0)}</b></div>
      <div class="stats-card"><span>💰 Facturación total</span><b>Gs ${Math.round(Number(d.totalGs || 0)).toLocaleString()}</b></div>
      <div class="stats-card"><span>🛵 Facturación Delivery</span><b>Gs ${Math.round(Number(d.deliveryTotalGs || 0)).toLocaleString()}</b></div>
      <div class="stats-card"><span>🍽️ Facturación Local</span><b>Gs ${Math.round(Number(factLocal || 0)).toLocaleString()}</b></div>
      <div class="stats-card"><span>💵 Ganancia total</span><b>Gs ${Math.round(Number(d.gananciaTotal || 0)).toLocaleString()}</b></div>
      <div class="stats-card"><span>💵 Ganancia Delivery</span><b>Gs ${Math.round(Number(d.gananciaDelivery || 0)).toLocaleString()}</b></div>
      <div class="stats-card"><span>💵 Ganancia Local</span><b>Gs ${Math.round(Number(d.gananciaLocal || 0)).toLocaleString()}</b></div>
    </div>

    <div class="stats-box" style="margin-top:14px;">
      <h4>📋 Productos vendidos ese día</h4>
      <ul>
        ${listaProductosDia.length
          ? listaProductosDia.map(([nombre, cant]) => `
              <li><b>${nombre}</b>: ${cant}</li>
            `).join("")
          : "<i>No hubo productos vendidos</i>"
        }
      </ul>
    </div>
  `;
}
    function aplicarDia() {
      const dk = String(selectDia?.value || inputDia?.value || "").trim();
      if (!dk) return;
      renderDia(dk);
    }

    if (selectDia) {
      selectDia.addEventListener("change", () => {
        if (inputDia) inputDia.value = "";
        aplicarDia();
      });
    }

    if (btnVerDia) btnVerDia.addEventListener("click", aplicarDia);
    if (inputDia) inputDia.addEventListener("keydown", (e) => {
      if (e.key === "Enter") aplicarDia();
    });
  }






  // =====================================================
  // 🔍 Buscador genérico (filtra por data-nombre)
  // =====================================================
  function activarBuscador({ inputId, listId }) {
    const input = document.getElementById(inputId);
    const list = document.getElementById(listId);
    if (!input || !list) return;

    input.addEventListener("input", () => {
      const q = norm(input.value);
      const rows = list.querySelectorAll("[data-nombre]");
      rows.forEach(r => {
        const name = r.getAttribute("data-nombre") || "";
        r.style.display = name.includes(q) ? "" : "none";
      });
    });
  
  

  
  }
if (window.electronAPI?.onProductosCambiados) {
  window.electronAPI.onProductosCambiados(async () => {
    console.log("📦 productos-cambiados → refrescando estadísticas");

    const [resCierres, resProductos] = await Promise.all([
      window.stockAPI.leerCierres(),
      window.stockAPI.leerProductosEstadisticas()
    ]);

    if (!resCierres?.ok || !resProductos?.ok) return;

    const mapaProductos = armarMapaProductos(resProductos.productos);
    const cierres2026 = resCierres.cierres.filter(c => getYear(c) === 2026);
    const stats2026 = calcularStats(cierres2026, {}, mapaProductos);

    const meses = obtenerMesesDisponibles(resCierres.cierres).sort();
    renderPantalla(document.getElementById("estadisticas-container"), stats2026, meses);

    const sel = document.getElementById("select-mes");
    if (sel?.value) {
      const cierresMes = filtrarPorMes(resCierres.cierres, sel.value);
      const statsMes = calcularStats(cierresMes, { includeDayBest: true }, mapaProductos);
      renderBloqueMes(statsMes, sel.value);
    }
  });
}