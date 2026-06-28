// =====================================================
// 🍽️ DATOS CREPPY — COMPLETO Y CORREGIDO
// =====================================================

// 🥞 CREPPES (mismos precios y variantes que Waffles)
const creppesDulces = [
  { nombre: "Creppe Chocolatoso", precio: 30000 },
  { nombre: "Creppe DDL", precio: 25000 },
  { nombre: "Creppe Frozen", precio: 18000 },
  { nombre: "Creppe Kids", precio: 15000 },
  { nombre: "Creppe Fit", precio: 25000 },
  { nombre: "Creppe Para armar dulce", precio: 12000 }
];

const creppesSalados = [
  { nombre: "Creppe Pollo con katupiry", precio: 25000 },
  { nombre: "Creppe 4Q", precio: 26000 },
  { nombre: "Creppe La Ferrer", precio: 26000 },
  { nombre: "Creppe Napolitano", precio: 20000 },
  { nombre: "Creppe Jamón y Queso", precio: 18000 },
  { nombre: "Creppe Para armar salado", precio: 12000 }
];

// Toppings (dulces y salados)
const toppings = {
  dulces: {
    extras: [
      "Dulce de leche", "Leche condensada", "Miel", "Salsa de chocolate",
      "Frutas de estación ", "Oreo", "Rocklets", "Chips de chocolate",
      "Almendras", "Nueces"
    ],
    premium: ["Ferrero Rocher", "Nutella", "Kit Kat", "Bocha de helado"],
    precios: { extra: 5000, premium: 7000 }
  },
  salados: {
    extras: [
      "Jamón cocido", "Jamón crudo", "Tomate", "Queso muzarella",
      "Queso katupiry", "Queso cheddar", "Aceituna", "Albahaca", "Rúcula"
    ],
    premium: ["Queso azul", "Queso reggianito", "Salsa pesto "],
    precios: { extra: 5000, premium: 7000 }
  }
};

// =====================================================

// 🧇 Waffles, Sandwiches, Bebidas, etc.
// =====================================================
window.menu = {
  // Creppes
  creppesDulces,
  creppesSalados,
  toppingsCreppes: toppings,

  // Waffles (día)
  wafflesDulces: [
    { nombre: "WF Chocolatoso", precio: 30000 },
    { nombre: "WF DDL", precio: 25000 },
    { nombre: "WF Frozen", precio: 18000 },
    { nombre: "WF Kids", precio: 15000 },
    { nombre: "WF Fit", precio: 25000 },
    { nombre: "WF Para armar", precio: 12000 }
  ],

  wafflesSalados: [
    { nombre: "WF Pollo con katupiry", precio: 25000 },
    { nombre: "WF 4Q", precio: 26000 },
    { nombre: "WF La Ferrer", precio: 26000 },
    { nombre: "WF Napolitano", precio: 20000 },
    { nombre: "WF Jamón y Queso", precio: 18000 },
    { nombre: "WF Para armar ", precio: 12000 }
  ],

  // Sándwiches (día)
  sandwichesDia: [
    { nombre: "SW Francés", precio: 35000 },
    { nombre: "SW Desmechado", precio: 30000 },
    { nombre: "SW Pollo Caprese", precio: 25000 },
    { nombre: "SW Serrano", precio: 25000 },
    { nombre: "Viteltone", precio: 30000 },
    { nombre: "SW Avocado", precio: 23000 }

  ],

  // Sándwiches (noche)
  sandwichesNoche: [
    { nombre: "SW Francés noche", precio: 38000 },
    { nombre: "SW Desmechado noche", precio: 35000 },
    { nombre: "SW Pollo Caprese noche", precio: 30000 },
    { nombre: "SW Serrano noche", precio: 30000 },
    { nombre: "SW Callejero", precio: 28000 }
  ],


    Mixtos: [
    { nombre: "Mixto", precio: 8000 },
    { nombre: "Mixto Wf", precio: 14000 },
    { nombre: "Chese Wf", precio: 14000 },
    { nombre: "Mixto Doble", precio: 12000 },
    { nombre: "Mixto Napolitano", precio: 15000 },
    { nombre: "Sw Verduras", precio: 7000},
    { nombre: "Sw JyQ", precio: 7000 },
  ],


   tostadas: [
    { nombre: "Tostada Americano", precio: 30000 },
    { nombre: "Tostada Frida", precio: 25000 },
    { nombre: "Panqueque Fit", precio: 23000 }
  ],

  // Entradas / Picadas
  entradas: [
    { nombre: "Papas fritas", precio: 15000 },
    { nombre: "Coxinha LF", precio: 22000 },
    { nombre: "Canastita de panes", precio: 5000 },
    { nombre: "Picada After Ofice", precio: 110000 },
    { nombre: "Empanaditas colgantes", precio: 25000 }
  ],

  picadas: [
    { nombre: "Picada After Office", precio: 110000 }
  ],

  // Burgers
  burgers: [
    { nombre: "Cheese Burger", precio: 25000 },
    { nombre: "Creppy Burger", precio: 28000 },
    { nombre: "Deluxe Burger", precio: 30000 }
  ],

  // Pizzetas / Tartas / Especialidades
  pizzetas: [
    { nombre: "Pizza Muzzarella", precio: 30000 },
    { nombre: "Pizza Cuatro Quesos", precio: 40000 },
    { nombre: "Pizza Margarita", precio: 30000 },
    { nombre: "Pizza Pepperoni", precio: 35000 },
    { nombre: "Pizza Promo", precio: 50000 },
    { nombre: "Pizza Italiana", precio: 40000 },
    { nombre: "Pizza Muzzarella mitad Peperoni", precio: 35000 },
    { nombre: "Pizza Margarita mitad Peperoni", precio: 35000 },
    { nombre: "Pizza Muzarella mitad Margarita", precio: 30000 },
    { nombre: "Pizza Muzarella mitad JyQ", precio: 35000 },
    { nombre: "Pizza JyQ mitad Peperoni", precio: 35000 },
    { nombre: "Pizza Margarita mitad JyQ", precio: 35000 },
    { nombre: "Pizza JyQ", precio: 35000 },
    { nombre: "Pizza Muzzarella mitad Cuatro Quesos", precio: 40000 },
    { nombre: "Pizza Margarita mitad Cuatro Quesos", precio: 40000 },
    { nombre: "Pizza Italiana mitad Cuatro Quesos", precio: 40000 },
    { nombre: "Pizza Muzarella mitad Italiana", precio: 40000 },
    { nombre: "Pizza Italiana mitad Peperoni", precio: 40000 },
    { nombre: "Pizza Margarita mitad Italiana", precio: 40000 },
    { nombre: "Pizza JyQ mitad Italiana", precio: 40000 },
    { nombre: "Pizza JyQ mitad Cuatro Quesos ", precio: 40000 },
     { nombre: "Pizza Pepperoni mitad Cuatro Quesos ", precio: 40000 },
  ],



  tartas: [
    { nombre: "Tarta de acelga", precio: 25000 },
    { nombre: "Tarta de jyq", precio: 25000 },
    { nombre: "Tarta de pollo con katupiry", precio: 25000 },
    { nombre: "Pie de limon", precio: 18000},
    { nombre: "Pabe de Brownie", precio: 18000},
    { nombre: "Pabe ", precio: 18000},
    { nombre: "Keto Caprese", precio: 32000 }
    
  ],

  especialidades: [
    { nombre: "Lasaña boloñesa", precio: 30000 }
  ],

  // Bebidas / Jugos / Cafés
  bebidas: [
    { nombre: "Agua sin gas 500ml", precio: 6000 },
    { nombre: "Agua con gas 500ml", precio: 6000 },
    { nombre: "Coca-Cola 250ml", precio: 4000 },
    { nombre: "Sprite 250ml", precio: 4000 },
    { nombre: "Fanta 250ml", precio: 4000 },
     { nombre: "Coca-Cola Cero 250ml", precio: 4000 },
    { nombre: "Sprite Cero 250ml", precio: 4000 },
    { nombre: "Coca-Cola 500ml", precio: 9000 },
    { nombre: "Fanta 500ml", precio: 9000 },
    { nombre: "Sprite 500ml", precio: 9000 },
    { nombre: "Coca-Cola Cero 500ml", precio: 9000 },
    { nombre: "Sprite Cero 500ml", precio: 9000 },
    { nombre: "Agua Tonica", precio: 8000 },
    { nombre: "Sprite 1L", precio: 13000 },
    { nombre: "Coca-Cola 1L", precio: 13000 },
     { nombre: "Coca-Cola Cero 1L", precio: 13000 },
      { nombre: "Fanta 1L", precio: 13000 },
  ],

  jugos: [
    { nombre: "Jugo de Naranja", precio: 14000 },
    { nombre: "Jugo de Durazno", precio: 14000 },
    { nombre: "Jugo de Frutilla", precio: 15000 },
    { nombre: "Limonada", precio: 12000 },
    { nombre: "Jarra Limonada", precio: 30000 },
    { nombre: "Jarra Durazno", precio: 35000 },
    { nombre: "Jarra Naranaja", precio: 35000 },
    { nombre: "Jarra Frutilla", precio: 40000 },
  ],

  cafes: [
    { nombre: "Espresso", precio: 12000 },
    { nombre: "Americano", precio: 15000 },
    { nombre: "Flat White", precio: 12000 },
    { nombre: "Latte", precio: 12000 },
    { nombre: "Capuchino", precio: 18000 },
    { nombre: "Chocolate Caliente", precio: 12000 },
    { nombre: "Iced Coffee", precio: 15000 },
    { nombre: "Iced Latte", precio: 17000 },
    { nombre: "Caramel Macchiato", precio: 18000 },
    { nombre: "Frappe de Oreo", precio: 25000 },
    { nombre: "Frappe DDL", precio: 25000 }
  ],

  // Tragos y cervezas
  tragos: [
    { nombre: "Gin Tonic", precio: 25000 },
    { nombre: "Ferneton", precio: 30000 },
    { nombre: "Aperol Spritz", precio: 28000 },
    { nombre: "Espresso 43", precio: 25000 },
    { nombre: "Daiquiri de durazno", precio: 25000 },
    { nombre: "Caipiriña", precio: 20000 },
    { nombre: "Caipiroska Promo", precio: 60000 },
    { nombre: "Caipiroska", precio: 25000 }
  ],

  cervezas: [
    { nombre: "Chopp Munich 330ml", precio: 5000 },
    { nombre: "Chopp Munich 500ml", precio: 10000 },
    { nombre: "Munich Original", precio: 12000 },
    { nombre: "Munich Ultra", precio: 14000 },
    { nombre: "Corona 710ml", precio: 20000 },
    { nombre: "Heineken 710ml", precio: 20000 }
  ],

  // Rayas (destilados)
  rayas: [
    { nombre: "Johnie Walker red", precio: 20000 },
    { nombre: "Johnie Walker black", precio: 25000 },
    { nombre: "Licor 43", precio: 20000 },
    { nombre: "Jagger", precio: 15000 },
    { nombre: "Tequila", precio: 15000 },
    { nombre: "Fernet", precio: 15000 }
  ]
};

// =====================================================
//  **AQUÍ AGREGO LOS SUBMENÚS PARA TU NUEVO SELECT**
// =====================================================

window.consumicionesSubmenus = [
  { sub: "Creppes Dulces", items: creppesDulces },
  { sub: "Creppes Salados", items: creppesSalados },
  { sub: "Waffles Dulces", items: window.menu.wafflesDulces },
  { sub: "Waffles Salados", items: window.menu.wafflesSalados },
  { sub: "Sándwiches (Día)", items: window.menu.sandwichesDia },
  { sub: "Tostadas", items: window.menu.tostadas },
  { sub: "Mixtos", items: window.menu.Mixtos },
  { sub: "Sándwiches (Noche)", items: window.menu.sandwichesNoche },
  { sub: "Entradas", items: window.menu.entradas },
  { sub: "Picadas", items: window.menu.picadas },
  { sub: "Burgers", items: window.menu.burgers },
  { sub: "Pizzetas", items: window.menu.pizzetas },
  { sub: "Tartas", items: window.menu.tartas },
  { sub: "Especialidades", items: window.menu.especialidades },
  { sub: "Bebidas", items: window.menu.bebidas },
  { sub: "Jugos", items: window.menu.jugos },
  { sub: "Cafés", items: window.menu.cafes },
  { sub: "Tragos", items: window.menu.tragos },
  { sub: "Cervezas", items: window.menu.cervezas },
  { sub: "Rayas", items: window.menu.rayas }
];

// =====================================================
// 🧂 AGREGADOS (NO TOCADO)
// =====================================================

const agregados = {
  dulces: {
    extras: [
      { nombre: "Dulce de leche", precio: 5000 },
      { nombre: "Leche condensada", precio: 5000 },
      { nombre: "Miel", precio: 5000 },
      { nombre: "Salsa de chocolate", precio: 5000 },
      { nombre: "Frutas de estación (consultar)", precio: 5000 },
      { nombre: "Oreo", precio: 5000 },
      { nombre: "Rocklets", precio: 5000 },
      { nombre: "Coco Rayado", precio: 5000 },
      { nombre: "Chips de chocolate", precio: 5000 },
      { nombre: "Almendras", precio: 5000 },
      { nombre: "Nueces", precio: 5000 }
    ],
    premium: [
      { nombre: "Ferrero Rocher", precio: 7000 },
      { nombre: "Nutella", precio: 7000 },
      { nombre: "Kit Kat", precio: 7000 },
      { nombre: "Bocha de helado", precio: 7000 }
    ]
  },

  salados: {
    extras: [
      { nombre: "Jamón cocido", precio: 5000 },
      { nombre: "Jamón crudo", precio: 5000 },
      { nombre: "Tomate", precio: 5000 },
      { nombre: "Queso muzarella", precio: 5000 },
      { nombre: "Queso katupiry", precio: 5000 },
      { nombre: "Queso cheddar", precio: 5000 },
      { nombre: "Aceituna", precio: 5000 },
      { nombre: "Albahaca", precio: 5000 },
      { nombre: "Rúcula", precio: 5000 }
    ],
    premium: [
      { nombre: "Queso azul", precio: 7000 },
      { nombre: "Queso reggianito", precio: 7000 },
      { nombre: "Salsa pesto (consultar)", precio: 7000 }
    ]
  },

  carnes: [
    { nombre: "Carne", precio: 12000 },
    { nombre: "Pollo", precio: 8000 }
  ],

  quesos: [
    { nombre: "Queso Muzarella", precio: 5000 },
    { nombre: "Queso Cheddar", precio: 5000 },
    { nombre: "Papas ", precio: 5000 },
    { nombre: "Queso Azul", precio: 6000 }
  ],

  otros: [
    { nombre: "Jamón Cocido", precio: 5000 },
     { nombre: "Leche sin Laptosa", precio: 3000 },
    { nombre: "Huevo Frito", precio: 4000 },
     { nombre: "Huevos revueltos", precio: 4000 },
    { nombre: "Tomate", precio: 4000 },
    { nombre: "Panceta", precio: 4000 },
    { nombre: "Vacio", precio: 5000 },
    { nombre: "Papas", precio: 5000 },
    { nombre: "Pizza Muzzarella", precio: 0 },
    { nombre: "Pizza Margarita", precio: 0 },
    { nombre: "Pizza Pepperoni", precio: 0 },
    { nombre: "Pizza JyQ", precio: 0 },
    { nombre: "Pizza Muzzarella mitad Peperoni", precio: 0 },
    { nombre: "Pizza Margarita mitad Peperoni", precio: 0 },
    { nombre: "Pizza Muzarella mitad Margarita", precio: 0 },
    { nombre: "Pizza Muzarella mitad JyQ", precio: 0 },
    { nombre: "Pizza JyQ mitad Peperoni", precio: 0 },
    { nombre: "Pizza Margarita mitad JyQ", precio: 0 },
    { nombre: "Pizza JyQ", precio: 0 },
    { nombre: "Cebolla Caramelizada", precio: 4000 }
  ]
};

// =====================================================
// 🧩 LISTA COMBINADA (NO TOCADO)
// =====================================================
agregados.todos = [
  ...(agregados.dulces.extras || []),
  ...(agregados.dulces.premium || []),
  ...(agregados.salados.extras || []),
  ...(agregados.salados.premium || []),
  ...(agregados.carnes || []),
  ...(agregados.quesos || []),
  ...(agregados.otros || [])
];

// =====================================================
// 💰 MÉTODOS DE PAGO
// =====================================================
window.pagos = ["Efectivo", "Tarjeta", "Transferencia", "QR"];

// =====================================================
// Helper de búsqueda
// =====================================================
window.buscarPrecio = (nombre) => {
  for (const categoria in window.menu) {
    const lista = Array.isArray(window.menu[categoria])
      ? window.menu[categoria]
      : Object.values(window.menu[categoria]).flat();
    const item = lista.find(
      (x) => x.nombre?.toLowerCase() === String(nombre).toLowerCase()
    );
    if (item) return item.precio;
  }
  return null;
};

// =====================================================
// Agregados accesibles
// =====================================================
window.agregados = agregados;
