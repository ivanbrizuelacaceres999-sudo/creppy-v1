// ==================== RENDERER PRINCIPAL ====================

// 🔍 PRUEBA para saber si el preload se está cargando
console.log("🧩 PRELOAD CHEQUEO:", window.electronAPI);

window.addEventListener("DOMContentLoaded", () => {
  // Espera a que el preload haya inyectado correctamente electronAPI
  const checkInterval = setInterval(() => {
    if (window.electronAPI || window.electronLoginWeb) {
      clearInterval(checkInterval);
      iniciarApp();
    }
  }, 50);
});

function iniciarApp() {
  // -------------------- ELEMENTOS --------------------
  const loginBtn = document.getElementById("login-btn");
  const loginOverlay = document.getElementById("login-overlay");
  const loginError = document.getElementById("login-error");

  const menuButtons = document.querySelectorAll("#side-menu button");
  const secciones = document.querySelectorAll(".seccion");

  const adminDiv = document.getElementById("divUsuarios");
  const btnAgregarUsuario = document.getElementById("btnAgregarUsuario");
  const nombreUsuario = document.getElementById("nombreUsuario");
  const passwordUsuario = document.getElementById("passwordUsuario");
  const tablaUsuarios = document
    .getElementById("tablaUsuarios")
    .querySelector("tbody");

  const arrow = document.getElementById("toggle-arrow");
  const sideMenu = document.getElementById("side-menu");

  // -------------------- CONFIGURACIÓN --------------------
  const isElectron =
    !!window.electronAPI &&
    typeof window.electronAPI.login === "function";
  const SERVER_URL = "http://localhost:3000";

  // =====================================================
  // 🆕 MANEJO DE SESIÓN EXPIRADA (SOLO WEB)
  // =====================================================
  function volverALoginPorSesionExpirada() {
    console.warn("🔒 Sesión expirada (web)");

    window.currentUser = null;
    window.currentUserRol = null;

    secciones.forEach(sec => (sec.style.display = "none"));
    loginOverlay.style.display = "flex";
  }

  async function fetchSeguro(url, options = {}) {
    const res = await fetch(url, {
      credentials: "include", // 🆕 CLAVE
      ...options
    });

    if (res.status === 401) {
      volverALoginPorSesionExpirada();
      throw new Error("SESION_EXPIRADA");
    }

    return res;
  }

  // -------------------- LOGIN --------------------
  loginBtn.addEventListener("click", async () => {
    console.log("✅ Se hizo clic en login");

    const username = document.getElementById("username").value.trim();
    const password = document.getElementById("password").value.trim();

    let result;
    const loginFunc =
      window.electronAPI?.login || window.electronLoginWeb;

    try {
      console.log(
        isElectron
          ? "🟢 Intentando login vía Electron IPC"
          : "🌐 Intentando login vía servidor web"
      );
      result = await loginFunc(username, password);
    } catch (err) {
      console.error("❌ Error durante login:", err);
      result = {
        success: false,
        message: "No se puede conectar al servidor",
      };
    }

    console.log("🔍 Resultado del login:", result);

    if (result.success) {
      console.log(
        "🎉 Login exitoso para:",
        username,
        "rol:",
        result.rol
      );

      loginOverlay.style.display = "none";
      window.currentUser = username;
      window.currentUserRol = result.rol || "mozo";

      arrow.style.display = "block";

      // -------------------- VISIBILIDAD DE BOTONES SEGÚN ROL --------------------
    menuButtons.forEach((btn) => {
  const seccion = btn.getAttribute("data-seccion");

  // 👤 NO ADMIN
  if (window.currentUserRol !== "admin") {
    // solo ve estas secciones
    if (!["mesas", "cocina", "reservaciones"].includes(seccion)) {
      btn.style.display = "none"; // 👈 delivery queda oculto
    } else {
      btn.style.display = "block";
    }
  }

  // 👑 ADMIN
  else {
    btn.style.display = "block"; // ve todo, incluido delivery
  }
});

  // -------------------- SECCIÓN INICIAL --------------------
secciones.forEach((sec) => (sec.style.display = "none"));

const secMesas = document.getElementById("mesas");
if (secMesas) {
  secMesas.style.display = "block";
}

// 🔥 Delegar al módulo mesas
if (window.entrarModuloMesas) {
  window.entrarModuloMesas();
}

    } else {
      loginError.textContent =
        result.message || "Usuario o contraseña incorrectos";
      loginError.style.display = "block";
    }
  });

  // -------------------- MENÚ LATERAL --------------------
  arrow.addEventListener("click", () => {
    const abierto = sideMenu.classList.contains("open");

    if (abierto) {
      sideMenu.classList.remove("open");
      arrow.classList.remove("open");
    } else {
      sideMenu.classList.add("open");
      arrow.classList.add("open");
    }
  });

  // -------------------- NAVEGACIÓN ENTRE SECCIONES --------------------
menuButtons.forEach((btn) => {
  btn.addEventListener("click", async () => {
    const id = btn.getAttribute("data-seccion");

    secciones.forEach((sec) => (sec.style.display = "none"));

    const secMostrar = document.getElementById(id);
    if (secMostrar) {
      secMostrar.style.display = "block";
    }

    // 🔥 Solo llamar al módulo mesas
    if (id === "mesas" && window.entrarModuloMesas) {
      window.entrarModuloMesas();
    }

    if (id === "divUsuarios") {
      await cargarUsuarios();
    }

    sideMenu.classList.remove("open");
    arrow.classList.remove("open");
  });
});

  // -------------------- SISTEMA DE USUARIOS (ADMIN) --------------------
  async function cargarUsuarios() {
    let usuarios = [];
    try {
      if (isElectron) {
        usuarios = await window.electronAPI.obtenerUsuarios();
      } else {
        const res = await fetchSeguro(`${SERVER_URL}/api/usuarios`); // 🆕
        usuarios = await res.json();
      }
    } catch (err) {
      console.error("❌ Error cargando usuarios:", err);
    }
    renderUsuarios(usuarios);
  }

  btnAgregarUsuario.addEventListener("click", async () => {
    const nombre = nombreUsuario.value.trim();
    const password = passwordUsuario.value.trim();
    if (!nombre || !password)
      return alert("Complete ambos campos.");

    let result;
    try {
      if (isElectron) {
        result = await window.electronAPI.agregarUsuario({
          nombre,
          password,
        });
      } else {
        const res = await fetchSeguro(`${SERVER_URL}/api/usuarios`, { // 🆕
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ nombre, password }),
        });
        result = await res.json();
      }
    } catch (err) {
      console.error("❌ Error agregando usuario:", err);
      result = { success: false };
    }

    if (result.success) {
      nombreUsuario.value = "";
      passwordUsuario.value = "";
      cargarUsuarios();
    } else {
      alert(result.message || "Error desconocido");
    }
  });

  function renderUsuarios(usuarios) {
    tablaUsuarios.innerHTML = "";

    usuarios.forEach((u) => {
      const tr = document.createElement("tr");

      tr.innerHTML = `
        <td>${u.username}</td>
        <td>${u.rol || "mozo"}</td>
        <td>
          <button class="editarUsuario"
                  data-id="${u._id}"
                  data-nombre="${u.username}"
                  data-rol="${u.rol}">
            ✏️
          </button>

          <button class="eliminarUsuario" data-id="${u._id}">
            🗑️
          </button>
        </td>
      `;

      tablaUsuarios.appendChild(tr);
    });

    document.querySelectorAll(".eliminarUsuario").forEach((btn) => {
      btn.addEventListener("click", async (e) => {
        const id = e.currentTarget.getAttribute("data-id");

        let result;
        try {
          if (isElectron) {
            result = await window.electronAPI.eliminarUsuario(id);
          } else {
            const res = await fetchSeguro(`${SERVER_URL}/api/usuarios/${id}`, { // 🆕
              method: "DELETE"
            });
            result = await res.json();
          }
        } catch (err) {
          console.error("❌ Error eliminando usuario:", err);
          result = { success: false };
        }

        if (result.success) cargarUsuarios();
      });
    });

    // -------------------- EDITAR USUARIO — MODAL --------------------
    document.querySelectorAll(".editarUsuario").forEach(btn => {
      btn.addEventListener("click", () => {

        const id = btn.dataset.id;
        const nombreActual = btn.dataset.nombre;
        const rolActual = btn.dataset.rol;

        const modal = document.createElement("div");
        modal.className = "modal-editar";

        modal.innerHTML = `
          <div class="modal-content">
            <h2>Editar Usuario</h2>

            <label>Nombre:</label>
            <input id="edit-nombre" value="${nombreActual}" />

            <label>Rol:</label>
            <select id="edit-rol">
              <option value="mozo" ${rolActual === "mozo" ? "selected" : ""}>Mozo</option>
              <option value="admin" ${rolActual === "admin" ? "selected" : ""}>Admin</option>
            </select>

            <label>Nueva contraseña (opcional):</label>
            <input id="edit-pass" type="password" />

            <div class="modal-buttons">
              <button id="edit-guardar">Guardar</button>
              <button id="edit-cerrar">Cancelar</button>
            </div>
          </div>
        `;

        document.body.appendChild(modal);

        modal.querySelector("#edit-cerrar").onclick = () => modal.remove();

        modal.querySelector("#edit-guardar").onclick = async () => {
          const nuevoNombre = modal.querySelector("#edit-nombre").value.trim();
          const nuevaPass = modal.querySelector("#edit-pass").value.trim();
          const nuevoRol = modal.querySelector("#edit-rol").value;

          const result = await window.electronAPI.editarUsuario({
            id,
            nombre: nuevoNombre,
            password: nuevaPass || null,
            rol: nuevoRol
          });

          if (result.success) {
            modal.remove();
            cargarUsuarios();
          } else {
            alert("Error al editar usuario");
          }
        };
      });
    });

  }

  // ============================================================
  // ⚠️ DETECCIÓN DE MESA DUPLICADA — (CARTEL DE ERROR)
  // ============================================================
  if (isElectron && window.electronAPI?.onErrorMesaDuplicada) {
    window.electronAPI.onErrorMesaDuplicada((mesa) => {
      console.warn("⚠️ Mesa duplicada detectada:", mesa);

      const divError = document.querySelector(
        "#detecta-errores .erro-numerorepetido"
      );

      if (divError) {
        divError.style.display = "flex";

        setTimeout(() => {
          divError.style.display = "none";
        }, 3000);
      }
    });
  }
}

// =====================================================
// 🟣 FUNCIÓN PARA RECOGER TODAS LAS MESAS DEL DOM
// =====================================================
function recogerMesasActuales() {
  const mesas = {};

  document.querySelectorAll(".mesa").forEach(mesaDiv => {

    const numero = mesaDiv.querySelector(".numero-mesa")?.textContent?.trim() || "SIN_NUM";

    const filas = [];
    mesaDiv.querySelectorAll("tbody tr").forEach(tr => {
      const cantidad = tr.querySelector(".cantidad")?.value || 0;
      const consumicion = tr.querySelector(".consumicion-cell .mi-select-display")?.textContent || "";
      const ca = tr.querySelector(".ca")?.value || 0;
      const pagoFila = tr.querySelector(".pago-cell .mi-select-display")?.textContent || "";
      const precioUnitario = tr.querySelector(".precio-unitario")?.value || 0;
      const totalFila = tr.querySelector(".fila-total")?.textContent || 0;

      const agregados = Array.from(
        tr.querySelectorAll(".agregados-cell .mi-select-display")
      ).map(a => a.textContent.trim());

      filas.push({
        cantidad,
        consumicion,
        ca,
        agregados,
        pagoFila,
        precioUnitario,
        totalFila
      });
    });

    const metodoPagoTotal = mesaDiv.querySelector(".metodo-total-cell .mi-select-display")?.textContent || "";
    const totalMesa = mesaDiv.querySelector(".total-general")?.textContent || "0";

    mesas[numero] = {
      numero,
      filas,
      metodoPagoTotal,
      totalMesa,
      hora: new Date().toLocaleTimeString()
    };

  });

  return mesas;
}
