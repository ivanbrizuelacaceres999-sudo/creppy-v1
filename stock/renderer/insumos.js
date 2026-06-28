// ===============================
// 🧾 INSUMOS.JS — UI + LÓGICA
// ===============================

console.log("🔥 INSUMOS.JS ACTIVO");

// ===============================
// 🧠 CACHE
// ===============================
let insumosCache = [];

// ===============================
// 📦 ROOT (CONTENEDOR)
// ===============================
const root = document.getElementById("vista-insumos");

if (!root) {
  console.error("❌ No existe #vista-insumos");
  throw new Error("vista-insumos no encontrado");
}

// ===============================
// 🖼️ UI
// ===============================
root.innerHTML = `
  <h1>📦 Creppy Stock — Insumos</h1>

  <!-- MENSAJE DE ÉXITO -->
  <div id="mensaje-ok" style="display:none;">
    Insumo guardado con éxito
  </div>

  <!-- ========================= -->
  <!-- ➕ CREAR INSUMO -->
  <!-- ========================= -->
  <div class="form">
    <h2>➕ Nuevo insumo</h2>

    <label>Nombre del insumo</label>
    <input id="nombre" placeholder="Ej: Harina 0000" />

    <label>Unidad</label>
    <select id="unidad">
      <option value="kg">Kg</option>
      <option value="g">Gr</option>
      <option value="l">Litro</option>
      <option value="ml">Ml</option>
      <option value="u">Unidad</option>
    </select>

    <label>Precio unitario (Gs)</label>
    <input id="precio" type="number" placeholder="Ej: 6370" />

    <label>Factor</label>
    <input id="factor" type="number" value="1" />

    <label>Merma (%)</label>
    <input id="merma" type="number" value="0" />

    <button id="btnGuardar">Guardar insumo</button>
  </div>

  <!-- ========================= -->
  <!-- ✏️ EDITAR INSUMO -->
  <!-- ========================= -->
  <div id="editor-insumo" style="display:none; margin-top:20px; padding:16px; border:1px solid #ccc; background:#fff;">
    <h2>✏️ Editar insumo</h2>

    <input type="hidden" id="edit-id" />

    <label>Nombre</label>
    <input id="edit-nombre" />

    <label>Unidad</label>
    <select id="edit-unidad">
      <option value="kg">Kg</option>
      <option value="g">Gr</option>
      <option value="l">Litro</option>
      <option value="ml">Ml</option>
      <option value="u">Unidad</option>
    </select>

    <label>Precio unitario</label>
    <input id="edit-precio" type="number" />

    <label>Factor</label>
    <input id="edit-factor" type="number" />

    <label>Merma (%)</label>
    <input id="edit-merma" type="number" />

    <div style="margin-top:10px;">
      <button id="btn-guardar-edicion">Guardar cambios</button>
      <button id="btn-cancelar-edicion">Cancelar</button>
    </div>
  </div>

  <!-- ========================= -->
  <!-- 🔍 BUSCADOR + CONTADOR -->
  <!-- ========================= -->
  <div class="buscador">
    <input id="buscar-insumo" type="text" placeholder="🔍 Buscar insumo..." />
    <div id="contador-insumos"></div>
  </div>

  <!-- ========================= -->
  <!-- 📋 LISTA -->
  <!-- ========================= -->
  <div class="lista">
    <h2>📋 Insumos cargados</h2>
    <div id="listaInsumos"></div>
  </div>
`;

// ===============================
// 🔁 CARGAR INSUMOS
// ===============================
async function cargarInsumos() {
  const res = await window.stockAPI.listarInsumos();

  if (!res || !res.ok || !Array.isArray(res.insumos)) {
    root.querySelector("#listaInsumos").innerHTML =
      "<p>Error cargando insumos</p>";
    return;
  }

  insumosCache = res.insumos;
  renderizarInsumos(insumosCache);
}

// ===============================
// 🖌️ RENDERIZAR LISTA
// ===============================
function renderizarInsumos(insumos) {
  const contenedor = root.querySelector("#listaInsumos");
  contenedor.innerHTML = "";

  insumos.forEach(ins => {
    const id = ins._id;

    const div = document.createElement("div");
    div.className = "item";

    div.innerHTML = `
      <strong>${ins.nombre}</strong><br>
      Unidad: ${ins.unidad} | Precio: ${ins.precioUnitario} Gs<br>
      <button class="btn-editar">Editar</button>
      <button class="btn-eliminar">Eliminar</button>
    `;

    div.querySelector(".btn-editar").addEventListener("click", () => {
      abrirEditorInsumo(ins, id);
    });

    div.querySelector(".btn-eliminar").addEventListener("click", async () => {
      await window.stockAPI.eliminarInsumo(id);
      cargarInsumos();
    });

    contenedor.appendChild(div);
  });

  actualizarContador(insumos.length, insumosCache.length);
}

// ===============================
// 🔢 CONTADOR
// ===============================
function actualizarContador(visibles, total) {
  root.querySelector("#contador-insumos").textContent =
    `Mostrando ${visibles} de ${total} insumos`;
}

// ===============================
// 🔍 BUSCADOR
// ===============================
root.querySelector("#buscar-insumo").addEventListener("input", e => {
  const texto = e.target.value.toLowerCase().trim();

  const filtrados = insumosCache.filter(ins =>
    ins.nombre.toLowerCase().includes(texto)
  );

  renderizarInsumos(filtrados);
});

// ===============================
// ✏️ EDITAR
// ===============================
function abrirEditorInsumo(insumo, id) {
  root.querySelector("#editor-insumo").style.display = "block";
  root.querySelector("#edit-id").value = id;
  root.querySelector("#edit-nombre").value = insumo.nombre;
  root.querySelector("#edit-unidad").value = insumo.unidad;
  root.querySelector("#edit-precio").value = insumo.precioUnitario;
  root.querySelector("#edit-factor").value = insumo.factor;
  root.querySelector("#edit-merma").value = insumo.merma;
}

function cerrarEditorInsumo() {
  root.querySelector("#editor-insumo").style.display = "none";
  root.querySelector("#edit-id").value = "";
}

// ===============================
// 💾 GUARDAR EDICIÓN
// ===============================
root.querySelector("#btn-guardar-edicion").addEventListener("click", async () => {
  const id = root.querySelector("#edit-id").value;

  const data = {
    nombre: root.querySelector("#edit-nombre").value.trim(),
    unidad: root.querySelector("#edit-unidad").value,
    precioUnitario: Number(root.querySelector("#edit-precio").value),
    factor: Number(root.querySelector("#edit-factor").value),
    merma: Number(root.querySelector("#edit-merma").value)
  };

  const res = await window.stockAPI.editarInsumo(id, data);

  if (res.ok) {
    cerrarEditorInsumo();
    cargarInsumos();
  }
});

// ===============================
// ❌ CANCELAR EDICIÓN
// ===============================
root.querySelector("#btn-cancelar-edicion")
  .addEventListener("click", cerrarEditorInsumo);

// ===============================
// ➕ CREAR INSUMO
// ===============================
root.querySelector("#btnGuardar").addEventListener("click", async () => {
  const data = {
    nombre: root.querySelector("#nombre").value.trim(),
    unidad: root.querySelector("#unidad").value,
    precioUnitario: Number(root.querySelector("#precio").value),
    factor: Number(root.querySelector("#factor").value),
    merma: Number(root.querySelector("#merma").value)
  };

  if (!data.nombre || !data.precioUnitario) return;

  const res = await window.stockAPI.crearInsumo(data);

  if (res.ok) {
    root.querySelector("#nombre").value = "";
    root.querySelector("#precio").value = "";
    root.querySelector("#factor").value = "1";
    root.querySelector("#merma").value = "0";
    root.querySelector("#mensaje-ok").style.display = "block";
    cargarInsumos();
  }
});

// ===============================
// 🚀 INIT
// ===============================
cargarInsumos();
