// =====================================================
// 🌐 STOCK — ACCESO MÓVIL (DISEÑO ALINEADO 2026)
// =====================================================

window.addEventListener("DOMContentLoaded", async () => {
  const cont = document.getElementById("stock");
  if (!cont) return;

  // Limpiamos y preparamos el contenedor principal
  cont.innerHTML = ""; 
  cont.style.display = "flex";
  cont.style.justifyContent = "center";
  cont.style.alignItems = "center";
  cont.style.minHeight = "80vh";

  // Inyectamos la interfaz con estructura de columna para evitar solapamientos
  cont.innerHTML = `
    <div class="animated-modal" style="
        display: flex; 
        flex-direction: column; 
        align-items: center; 
        padding: 40px; 
        background: rgba(20, 20, 20, 0.95); 
        border-radius: 25px; 
        border: 2px solid #7A1FA2; 
        box-shadow: 0 10px 40px rgba(0,0,0,0.8);
        width: 100%;
        max-width: 500px;
        color: white;
        text-align: center;
    ">
      
      <h2 style="color: #7A1FA2; font-size: 32px; margin: 0 0 10px 0; font-family: 'Segoe UI', sans-serif;">
        📲 Acceso para Mozos
      </h2>
      <p style="color: #888; margin-bottom: 25px; font-size: 16px;">Escaneá el código para conectar la App Web</p>

      <div style="margin-bottom: 25px; position: relative;">
        <div id="qr-container" style="
            background: white; 
            padding: 15px; 
            border-radius: 20px; 
            box-shadow: 0 10px 30px rgba(0,0,0,0.5);
            display: flex;
            align-items: center;
            justify-content: center;
        ">
          <img id="qr-ip" style="width:220px; height:220px; display:none; border-radius: 10px;" />
          <div id="qr-loader" style="width:220px; height:220px; display:flex; align-items:center; justify-content:center; color: #333; font-weight: bold;">
            <span>Generando QR...</span>
          </div>
        </div>
      </div>

      <div id="ip-local" style="
        padding: 15px 25px;
        background: rgba(122, 31, 162, 0.15);
        color: #fff;
        font-size: 20px;
        font-weight: bold;
        border-radius: 15px;
        border: 2px solid #7A1FA2;
        box-shadow: 0 0 20px rgba(122, 31, 162, 0.2);
        letter-spacing: 1px;
        margin-bottom: 25px;
        min-width: 280px;
      ">
        🔍 Detectando red...
      </div>

      <div style="margin-bottom: 20px;">
        <button id="btn-refresh-ip" class="seleccionar-metodo" style="
            padding: 12px 30px; 
            cursor: pointer; 
            font-weight: bold;
            background: #7A1FA2;
            color: white;
            border: none;
            border-radius: 10px;
            font-size: 16px;
        ">
          🔄 Actualizar Conexión
        </button>
      </div>

      <p style="font-size: 13px; color: #666; margin: 0;">
        Asegurate de que el celular esté en la misma red Wi-Fi que esta PC.
      </p>

    </div>
  `;

  const ipBox = document.getElementById("ip-local");
  const qrImg = document.getElementById("qr-ip");
  const qrLoader = document.getElementById("qr-loader");
  const btnRefresh = document.getElementById("btn-refresh-ip");

  /**
   * 🎨 FUNCIÓN PARA ACTUALIZAR QR E IP
   */
  async function actualizarConexion(ip) {
    if (!ip || ip === "127.0.0.1" || ip.includes("Detectando")) {
      ipBox.innerHTML = "⚠️ Sin conexión de red";
      qrImg.style.display = "none";
      qrLoader.style.display = "flex";
      return;
    }

    const url = `http://${ip}:3000`;
    ipBox.innerHTML = url;

    const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(url)}`;
    
    qrImg.src = qrUrl;
    qrImg.onload = () => {
      qrLoader.style.display = "none";
      qrImg.style.display = "block";
    };
  }

  // --- LÓGICA DE INICIO ---

  // 1. Pedir IP inicial al Main
  if (window.electronAPI?.buscarIP) {
    try {
      const ipInicial = await window.electronAPI.buscarIP();
      actualizarConexion(ipInicial);
    } catch (err) {
      console.error("❌ Error recuperando IP inicial:", err);
    }
  }

  // 2. Escuchar cambios de red automáticos
  if (window.electronAPI?.onIPActualizada) {
    window.electronAPI.onIPActualizada((nuevaIP) => {
      actualizarConexion(nuevaIP);
    });
  }

  // 3. Botón manual
  if (btnRefresh) {
    btnRefresh.onclick = async () => {
      ipBox.innerHTML = "🔄 Buscando...";
      try {
        const ip = await window.electronAPI.buscarIP();
        actualizarConexion(ip);
      } catch (e) {
        console.error(e);
      }
    };
  }
});