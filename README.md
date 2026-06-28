# 🍽️ Creppy v1 — Sistema de Gestión de Restaurante (versión original)

Primera versión del sistema de gestión para el restaurante **Creppy**, desarrollada con **JavaScript, HTML y CSS planos** sobre **Electron** y **MongoDB**. En esta etapa el sistema estaba dividido en **dos aplicaciones separadas**:

| Carpeta | Aplicación | Descripción |
|---------|-----------|-------------|
| [`restaurante/`](restaurante/) | **Gestión de salón** | Mesas, pedidos, cocina, delivery, reservas, cierre de caja e impresión de comandas |
| [`stock/`](stock/) | **Gestión de stock** | Productos, insumos, compras y estadísticas de inventario |

> 📌 Esta es la **versión original (v1)**. Posteriormente fue reescrita y unificada en una sola aplicación moderna con React + TypeScript: ver [`creppy`](https://github.com/ivanbrizuelacaceres999-sudo/creppy) (v2).

## 🛠️ Tecnologías

- **JavaScript (vanilla)**, HTML5, CSS3
- **Electron** — empaquetado como app de escritorio
- **Node.js** — backend
- **MongoDB (Mongoose)** — persistencia
- **Tom Select** — componentes de selección

## ✨ Funcionalidades

**App de restaurante (`restaurante/`)**
- Gestión de mesas y pedidos en tiempo real
- Pantalla de cocina y monitor de pedidos
- Módulo de delivery y reservas
- Cierre de caja e impresión de comandas/cuentas

**App de stock (`stock/`)**
- Carga de productos e insumos
- Registro de compras y movimientos de stock
- Estadísticas de inventario

## ▶️ Ejecución

Cada app se ejecuta por separado:

```bash
# App de restaurante
cd restaurante/
npm install
npm start

# App de stock
cd stock/
npm install
npm start
```

**Requisito:** MongoDB corriendo localmente (`mongodb://localhost:27017`).

---
Versión original del proyecto Creppy. La evolución completa está en [`creppy`](https://github.com/ivanbrizuelacaceres999-sudo/creppy) (v2).
