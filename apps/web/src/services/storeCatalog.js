export const STORE_CATEGORIES = ['Todos', 'Audio', 'Wearables', 'Escritorio', 'Accesorios'];

export const STORE_PRODUCTS = [
  {
    id: 'nx-audio-01',
    name: 'Nexora Pulse Pro ANC',
    category: 'Audio',
    price: 189.0,
    tag: 'Más vendido',
    stock: 'En stock',
    accent: '#4f46e5',
    shortDescription:
      'Auriculares inalámbricos con cancelación activa de ruido y 42 h de batería.',
    specs: 'Bluetooth 5.4 · USB-C · Multipunto',
  },
  {
    id: 'nx-watch-02',
    name: 'Nexora Chrono S2',
    category: 'Wearables',
    price: 249.0,
    tag: 'Nuevo',
    stock: 'En stock',
    accent: '#0ea5e9',
    shortDescription:
      'Reloj inteligente con pantalla AMOLED, GPS dual y resistencia al agua 5 ATM.',
    specs: 'Batería 10 días · Monitoreo biométrico',
  },
  {
    id: 'nx-desk-03',
    name: 'Nexora Key75 Wireless',
    category: 'Escritorio',
    price: 139.0,
    tag: 'Destacado',
    stock: 'En stock',
    accent: '#8b5cf6',
    shortDescription:
      'Teclado mecánico compacto 75 % con switches táctiles silenciosos y chasis de aluminio.',
    specs: 'Tri-modo · Hot-swap · Retroiluminación blanca',
  },
  {
    id: 'nx-acc-04',
    name: 'Nexora Dock 8-en-1 Thunderbolt',
    category: 'Accesorios',
    price: 94.0,
    tag: 'Envío 24h',
    stock: 'Últimas unidades',
    accent: '#0f766e',
    shortDescription:
      'Hub compacto con salida 4K 60Hz, carga rápida PD de 100 W y lector SD UHS-II.',
    specs: 'Aluminio anodizado · Plug & Play',
  },
  {
    id: 'nx-audio-05',
    name: 'Nexora AirPods Studio Mini',
    category: 'Audio',
    price: 119.0,
    tag: 'Envío gratis',
    stock: 'En stock',
    accent: '#2563eb',
    shortDescription:
      'Auriculares in-ear ultraligeros con audio espacial adaptativo y estuche MagSafe.',
    specs: 'IPX5 · Carga rápida 10 min = 3 h',
  },
  {
    id: 'nx-desk-06',
    name: 'Nexora Lumina Bar Pro',
    category: 'Escritorio',
    price: 79.0,
    tag: 'Ergonomía',
    stock: 'En stock',
    accent: '#d97706',
    shortDescription:
      'Barra de luz asimétrica para monitor con dial inalámbrico y ajuste de temperatura.',
    specs: 'CRI > 95 · Sin reflejos en pantalla',
  },
];

export const STORE_HIGHLIGHTS = [
  {
    title: 'Envíos rápidos',
    description: 'Entrega en 24 a 48 h hábiles; gratis en compras desde $99.',
  },
  {
    title: 'Devoluciones simples',
    description: 'Hasta 30 días calendario sin costo adicional en productos sin uso.',
  },
  {
    title: 'Garantía oficial',
    description: '12 meses de cobertura directa ante fallas de fábrica.',
  },
];

export const SUGGESTED_PROMPTS = [
  '¿Cuánto tarda el envío y cuándo es gratis?',
  '¿Cuál es la política de devoluciones y garantía?',
  'Quiero consultar el estado de mi pedido NX-2048',
  'Recomiéndame auriculares con cancelación de ruido',
];

export const DEMO_CUSTOMER_PROFILES = [
  {
    id: null,
    label: 'Visitante anónimo',
    hint: 'Sin sesión · Consultas generales y RAG',
  },
  {
    id: 1,
    label: 'Lucía Fernández (Demo)',
    hint: 'Cliente #1 · Pedidos NX-2048, NX-2051',
  },
  {
    id: 2,
    label: 'Mateo Rojas (Demo)',
    hint: 'Cliente #2 · Pedido NX-2049',
  },
];
