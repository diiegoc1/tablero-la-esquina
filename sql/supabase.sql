-- =========================================================
-- Tablero de La Esquina · 1. La tabla de ventas
-- =========================================================
create table public.ventas (
  id bigint generated always as identity primary key,
  fecha date not null,
  ticket int not null,
  producto text not null,
  categoria text not null,
  cantidad numeric(10,2) not null check (cantidad > 0),
  precio numeric(12,2) not null check (precio >= 0),
  costo numeric(12,2) not null check (costo >= 0),
  medio_pago text not null
);

create index ventas_fecha_idx on public.ventas (fecha);