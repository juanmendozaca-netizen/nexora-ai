-- Seed 002: Fictional products matching the NEXORA Store demo catalog
-- Safe / idempotent: uses INSERT IGNORE based on unique SKU.

USE nexora_ai;

INSERT IGNORE INTO products (
  sku,
  name,
  category,
  description,
  specs,
  price,
  currency,
  stock_quantity,
  is_active
)
VALUES
  (
    'NX-AUD-001',
    'Nexora Pulse Pro ANC',
    'Audio',
    'Auriculares inalambricos con cancelacion activa de ruido y 42 h de bateria.',
    'Bluetooth 5.4 · USB-C · Multipunto',
    189.00,
    'USD',
    35,
    1
  ),
  (
    'NX-WCH-002',
    'Nexora Chrono S2',
    'Wearables',
    'Reloj inteligente con pantalla AMOLED, GPS dual y resistencia al agua 5 ATM.',
    'Bateria 10 dias · Monitoreo biometrico',
    249.00,
    'USD',
    22,
    1
  ),
  (
    'NX-DSK-003',
    'Nexora Key75 Wireless',
    'Escritorio',
    'Teclado mecanico compacto 75 % con switches tactiles silenciosos y chasis de aluminio.',
    'Tri-modo · Hot-swap · Retroiluminacion blanca',
    139.00,
    'USD',
    18,
    1
  ),
  (
    'NX-ACC-004',
    'Nexora Dock 8-en-1 Thunderbolt',
    'Accesorios',
    'Hub compacto con salida 4K 60Hz, carga rapida PD de 100 W y lector SD UHS-II.',
    'Aluminio anodizado · Plug & Play',
    94.00,
    'USD',
    4,
    1
  ),
  (
    'NX-AUD-005',
    'Nexora AirPods Studio Mini',
    'Audio',
    'Auriculares in-ear ultraligeros con audio espacial adaptativo y estuche MagSafe.',
    'IPX5 · Carga rapida 10 min = 3 h',
    119.00,
    'USD',
    40,
    1
  ),
  (
    'NX-DSK-006',
    'Nexora Lumina Bar Pro',
    'Escritorio',
    'Barra de luz asimetrica para monitor con dial inalambrico y ajuste de temperatura.',
    'CRI > 95 · Sin reflejos en pantalla',
    79.00,
    'USD',
    27,
    1
  );
