-- Banco proprio do servico de manuais. Guarda onde esta cada manual, nao o arquivo.
create table if not exists manual_sources (
  id text primary key,
  source text not null,
  make text not null,
  make_key text not null,
  model text not null,
  model_key text not null,
  year_from smallint not null,
  year_to smallint not null,
  language text not null,
  country text not null,
  note text,
  size_bytes bigint,
  url text not null,
  page_url text not null
);
create index if not exists manual_sources_vehicle on manual_sources (make_key, model_key, year_from, year_to);

-- Quando cada marca foi coletada; evita que uma publicacao antiga desfaca uma atualizacao.
create table if not exists manual_collections (
  source text primary key,
  collected_at timestamptz not null
);

-- Carros procurados que ainda nao tem manual, para saber o que buscar primeiro. Sem dados de usuario.
create table if not exists manual_requests (
  make_key text not null,
  model_key text not null,
  year smallint not null,
  make text not null,
  model text not null,
  requests integer not null default 1,
  last_requested_at timestamptz not null default now(),
  primary key (make_key, model_key, year)
);
