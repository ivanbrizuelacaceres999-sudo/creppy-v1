// ===============================
// 🧾 PRODUCTOS.JS — CRUD COMPLETO
// ===============================

console.log("🔥 PRODUCTOS.JS cargado");

document.addEventListener("DOMContentLoaded", () => {
  const vista = document.getElementById("vista-productos");
  if (!vista) return;

  let insumosCache = [];
  let productosCache = [];
  let insumosProducto = [];
  let productoEditando = null;

  const COSTO_OPERATIVO = 0.13;
  const COSTO_FIJO = 0.17;
  const COSTO_MANO_OBRA = 0.20;

  // ===============================
  // 🖼️ UI BASE
  // ===============================
  vista.innerHTML = `
  <div id="productos-wrap">

    <div class="productos-header">
      <h1>🧾 Productos</h1>
      <button id="btn-toggle-crear">➕ Crear producto</button>
    </div>

    <!-- CREAR / EDITAR -->
    <div id="crear-producto" style="display:none;">
      <h3 id="titulo-form">Crear producto</h3>

      <label>Nombre</label>
      <input id="producto-nombre" />

      <h4>📦 Insumos</h4>

      <div class="agregar-insumo">
        <select id="select-insumo"></select>
        <input id="cantidad-insumo" type="number" step="0.001" placeholder="Cantidad" />
        <button id="btn-agregar-insumo">➕</button>
      </div>

      <table width="100%">
        <thead>
          <tr>
            <th>Insumo</th>
            <th>Cantidad</th>
            <th>Unidad</th>
            <th>Precio KG/U</th>
            <th>Costo</th>
            <th></th>
          </tr>
        </thead>
        <tbody id="tabla-insumos"></tbody>
      </table>

      <div class="costos">
        <p>Costo insumos: <strong id="costo-insumos">0</strong></p>
        <p>Costo operativo 13%: <strong id="costo-operativo">0</strong></p>
        <p>Costo fijo 17%: <strong id="costo-fijo">0</strong></p>
        <p>Costo mano de obra 20%: <strong id="costo-mano">0</strong></p>
        <hr>
        <p><strong>Costo total: <span id="costo-total">0</span></strong></p>
      </div>

      <!-- ✅ NUEVO SELECT CATEGORÍA -->
      <label>Categoría</label>
      <select id="producto-categoria">
        <option value="">Seleccionar categoría</option>
         <option>Baby Shower Dulce </option>         
        <option>Combos Baby Shower</option>
         <option>Baby Shower Salado</option>
        <option>Creppes Dulces</option>
        <option>Creppes Salados</option>
        <option>Waffles Dulces</option>
        <option>Waffles Salados</option>
        <option>Sándwiches (Día)</option>
        <option>Sándwiches (Noche)</option>
        <option>Tostadas</option>
        <option>Tortas</option>
        <option>Entradas</option>
        <option>Picadas</option>
        <option>Burgers</option>
        <option>Pizzas</option>
        <option>Tartas / Postres</option>
        <option>Especialidades</option>
        <option>Bebidas</option>
        <option>Jugos</option>
        <option>Cafés</option>
        <option>Tragos</option>
        <option>Cervezas</option>
        <option>Rayas</option>
        <option>Agregados</option>
        <option>Postres</option>
        <option>Otros</option>
      </select>

      <label>Precio de venta</label>
      <input id="precio-venta" type="number" />

      <div style="margin-top:10px;">
        <button id="btn-guardar">💾 Guardar</button>
        <button id="btn-cancelar">✖ Cerrar</button>
      </div>
    </div>

    <!-- BUSCADOR -->
    <div style="margin-top:20px;">
      <input
        id="buscador-productos"
        placeholder="🔍 Buscar producto..."
        style="width:100%; padding:8px;"
      />
    </div>

    <!-- LISTA -->
    <div id="lista-productos" style="margin-top:10px;"></div>

  </div>
`;
  const crearDiv = document.getElementById("crear-producto");
  const btnToggle = document.getElementById("btn-toggle-crear");
  const buscador = document.getElementById("buscador-productos");

  // ===============================
  // 🔽 TOGGLE FORM
  // ===============================
  function abrirForm() {
    crearDiv.style.display = "block";
    btnToggle.textContent = "⬆ Ocultar";
    cargarInsumos();
    renderInsumos();
  }

  function cerrarForm() {
    crearDiv.style.display = "none";
    btnToggle.textContent = "➕ Crear producto";
    resetForm();
  }

  btnToggle.onclick = () => {
    crearDiv.style.display === "none" ? abrirForm() : cerrarForm();
  };

  document.getElementById("btn-cancelar").onclick = cerrarForm;

  // ===============================
  // 🔁 INSUMOS
  // ===============================
  async function cargarInsumos() {
    if (!window.stockAPI) return;
    const res = await window.stockAPI.listarInsumos();
    if (!res?.ok) return;

    insumosCache = res.insumos;
    const select = document.getElementById("select-insumo");
    select.innerHTML = `<option value="">Seleccionar insumo</option>`;
    insumosCache.forEach(i => {
      const opt = document.createElement("option");
      opt.value = i._id;
      opt.textContent = `${i.nombre} (${i.unidad})`;
      select.appendChild(opt);
    });
  }

  document.getElementById("btn-agregar-insumo").onclick = () => {
    const id = document.getElementById("select-insumo").value;
    const cantidad = Number(document.getElementById("cantidad-insumo").value);
    if (!id || !cantidad) return;

    const ins = insumosCache.find(i => i._id === id);
    const costo = cantidad * ins.precioUnitario;

    insumosProducto.push({
      insumoId: id,
      nombre: ins.nombre,
      unidad: ins.unidad,
      cantidad,
      precioKGU: ins.precioUnitario,
      costo
    });

    document.getElementById("cantidad-insumo").value = "";
    renderInsumos();
  };

function renderInsumos() {
  const tbody = document.getElementById("tabla-insumos");
  tbody.innerHTML = "";

  let totalInsumos = 0;

  insumosProducto.forEach((i, idx) => {
    totalInsumos += i.costo;

    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${i.nombre}</td>
      <td>${i.cantidad}</td>
      <td>${i.unidad}</td>
      <td>${i.precioKGU ?? "-"}</td>
      <td>${i.costo.toFixed(0)}</td>
      <td><button>✖</button></td>
    `;

    tr.querySelector("button").onclick = () => {
      insumosProducto.splice(idx, 1);
      renderInsumos();
    };

    tbody.appendChild(tr);
  });

  // 🔢 Cálculos
  const costoOperativo = totalInsumos * COSTO_OPERATIVO;
  const costoFijo = totalInsumos * COSTO_FIJO;
  const costoMano = totalInsumos * COSTO_MANO_OBRA;

  const costoTotalReal = totalInsumos + costoOperativo + costoFijo + costoMano;

  // 🖥️ Mostrar en UI
  document.getElementById("costo-insumos").textContent = totalInsumos.toFixed(0);
  document.getElementById("costo-operativo").textContent = costoOperativo.toFixed(2);
  document.getElementById("costo-fijo").textContent = costoFijo.toFixed(2);
  document.getElementById("costo-mano").textContent = costoMano.toFixed(2);
  document.getElementById("costo-total").textContent = costoTotalReal.toFixed(0);
}

  // ===============================
  // 💾 GUARDAR / ACTUALIZAR
  // ===============================
document.getElementById("btn-guardar").onclick = async () => {
  const nombre = document.getElementById("producto-nombre").value.trim();
  const precioVenta = Number(document.getElementById("precio-venta").value);
  const categoria = document.getElementById("producto-categoria").value;

  if (!nombre || !precioVenta || !categoria) return;

  // 🔹 Recalcular todo nuevamente (seguro y limpio)
  const costoInsumos = insumosProducto.length
    ? insumosProducto.reduce((a, i) => a + i.costo, 0)
    : 0;

  const costoOperativo = costoInsumos * COSTO_OPERATIVO;
  const costoFijo = costoInsumos * COSTO_FIJO;
  const costoManoObra = costoInsumos * COSTO_MANO_OBRA;

  const costoTotalProduccion =
    costoInsumos +
    costoOperativo +
    costoFijo +
    costoManoObra;

  const insumosLimpios = insumosProducto.map(i => ({
    insumoId: i.insumoId,
    nombre: i.nombre,
    unidad: i.unidad,
    cantidad: i.cantidad,
    costo: i.costo
  }));

  const data = {
    nombre,
    categoria,
    precioVenta,
    insumos: insumosLimpios,

    // 🔥 NUEVOS CAMPOS QUE AHORA SE GUARDAN
    costoInsumos,
    costoOperativo,
    costoFijo,
    costoManoObra,
    costoTotalProduccion
  };

  try {
    if (productoEditando) {
      await window.stockAPI.editarProducto(productoEditando, data);
    } else {
      await window.stockAPI.crearProducto(data);
    }

    cerrarForm();
    cargarProductos();

  } catch (err) {
    console.error("❌ Error guardando producto:", err);
  }
};
  // ===============================
  // 🆕 IMPORTAR DESDE DATOS.JS (TEMPORAL)
  // ===============================
async function importarProductosDesdeDatosJS() {
  console.log("🚀 importarProductosDesdeDatosJS INICIADA");

  if (!window.menu) {
    console.warn("❌ window.menu NO existe");
    return;
  }

  if (!window.stockAPI) {
    console.warn("❌ window.stockAPI NO existe");
    return;
  }

  console.log("✅ menu y stockAPI detectados");

  const res = await window.stockAPI.listarProductos();
  console.log("📥 Productos existentes en Mongo:", res);

  if (!res?.ok) {
    console.warn("❌ listarProductos falló");
    return;
  }

  const existentes = res.productos.map(p => p.nombre.toLowerCase());
  console.log("📋 Nombres existentes:", existentes.length);

  let creados = 0;
  let saltados = 0;

  for (const categoria in window.menu) {
    const lista = window.menu[categoria];
    console.log(`📂 Procesando categoría: ${categoria}`, lista);

    if (!Array.isArray(lista)) {
      console.warn("⚠️ No es array, se salta:", categoria);
      continue;
    }

    for (const item of lista) {
      if (!item?.nombre || !item?.precio) {
        console.warn("⚠️ Item inválido:", item);
        continue;
      }

      if (existentes.includes(item.nombre.toLowerCase())) {
        console.log("⏭️ Ya existe, se salta:", item.nombre);
        saltados++;
        continue;
      }

      console.log("➕ Creando producto:", item.nombre, item.precio);

      await window.stockAPI.crearProducto({
        nombre: item.nombre,
        precioVenta: item.precio
      });

      creados++;
    }
  }

  console.log("✅ IMPORTACIÓN FINALIZADA");
  console.log("➕ Creados:", creados);
  console.log("⏭️ Saltados:", saltados);
}


  // ===============================
  // 📦 LISTA + BUSCADOR
  // ===============================
  function renderListaProductos(filtro = "") {
    const cont = document.getElementById("lista-productos");
    cont.innerHTML = `<h3>📋 Productos</h3>`;

    productosCache
      .filter(p =>
        (p.nombre || "").toLowerCase().includes((filtro || "").toLowerCase())
      )
      .forEach(p => {
        const div = document.createElement("div");
        div.innerHTML = `
          <strong>${p.nombre}</strong> — ${p.precioVenta}
          <button data-id="${p._id}">✏️</button>
          <button data-del="${p._id}">🗑️</button>
        `;

        div.querySelector("[data-id]").onclick = () => editarProducto(p);
        div.querySelector("[data-del]").onclick = async () => {
          await window.stockAPI.eliminarProducto(p._id);
          cargarProductos();
        };

        cont.appendChild(div);
      });
  }

  async function cargarProductos() {
    if (!window.stockAPI) return;
    const res = await window.stockAPI.listarProductos();
    if (!res?.ok) return;
    productosCache = res.productos;
    renderListaProductos(buscador.value);
  }

  buscador.addEventListener("input", () => {
    renderListaProductos(buscador.value);
  });

  // ===============================
  // ✏️ EDITAR
  // ===============================
  function editarProducto(p) {
  productoEditando = p._id;

  document.getElementById("titulo-form").textContent = "Editar producto";
  document.getElementById("producto-nombre").value = p.nombre || "";
  document.getElementById("precio-venta").value = p.precioVenta || 0;

  // 👉 Cargar categoría en el select
  const selectCategoria = document.getElementById("producto-categoria");
  if (selectCategoria) {
    selectCategoria.value = p.categoria || "";
  }

  // 👉 Mostrar texto debajo
  const categoriaTexto = document.getElementById("categoria-actual");
  if (categoriaTexto) {
    categoriaTexto.textContent = p.categoria
      ? `Pertenece a la categoría: ${p.categoria}`
      : "Sin categoría asignada";
  }

  insumosProducto = (p.insumos || []).map(i => ({
    insumoId: i.insumoId,
    nombre: i.nombre,
    unidad: i.unidad,
    cantidad: i.cantidad,
    costo: i.costo
  }));

  abrirForm();
  renderInsumos();
}

  // ===============================
  // 🧹 RESET
  // ===============================
function resetForm() {
  productoEditando = null;

  document.getElementById("titulo-form").textContent = "Crear producto";
  document.getElementById("producto-nombre").value = "";
  document.getElementById("precio-venta").value = "";
  document.getElementById("producto-categoria").value = "";

  const categoriaTexto = document.getElementById("categoria-actual");
  if (categoriaTexto) {
    categoriaTexto.textContent = "";
  }

  insumosProducto = [];
  renderInsumos();
}





  cerrarForm();
  cargarProductos();
});
