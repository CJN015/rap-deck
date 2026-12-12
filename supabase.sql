-- =========================================================
-- RAP DECK – base de données (à coller dans Supabase > SQL Editor > Run)
-- Script relançable sans risque.
-- =========================================================

-- 1. Les cartes de la Série 1
create table if not exists public.cards (
  num text primary key,
  name text not null,
  rarity char(1) not null check (rarity in ('C','R','E','L','S')),
  note int not null
);
insert into public.cards (num, name, rarity, note) values
('001','NINHO · M.I.L.S 2.0','S',84),
('002','JUL','L',94),
('003','BOOBA','L',86),
('004','NINHO','L',84),
('005','NISKA','E',75),
('006','LACRIM','E',74),
('007','WERENOI','E',70),
('008','GAZO','E',70),
('009','ALONZO','E',69),
('010','KALASH','E',66),
('011','TIAKOLA','E',65),
('012','MAES','R',65),
('013','SDM','R',64),
('014','NIRO','R',63),
('015','LETO','R',62),
('016','JOSMAN','R',60),
('017','GRADUR','R',59),
('018','KOBA LAD','R',59),
('019','KERY JAMES','R',59),
('020','HEUSS L''ENFOIRÉ','R',57),
('021','SOFIANE','R',57),
('022','MISTER YOU','R',56),
('023','KALASH CRIMINEL','R',53),
('024','SINIK','R',53),
('025','RK','R',51),
('026','HORNET LA FRAPPE','C',51),
('027','ZOLA','C',49),
('028','GUY2BEZBAR','C',46),
('029','SOSO MANESS','C',44),
('030','ZIAK','C',43),
('031','KERCHAK','C',41),
('032','FAVÉ','C',40),
('033','SADEK','C',40),
('034','ZKR','C',39),
('035','LA FÈVE','C',39),
('036','RSKO','C',37),
('037','ZAMDANE','C',37),
('038','BEKAR','C',35),
('039','BOLÉMVN','C',34),
('040','MÉDINE','C',34),
('041','SNEAZZY','C',33),
('042','TIMAR','C',32),
('043','1PLIKÉ140','C',32),
('044','UZI','C',30),
('045','SETH GUEKO','C',25),
('046','KEKRA','C',25),
('047','JOLAGREEN23','C',23),
('048','DANYL','C',20),
('049','LESRAM','C',19),
('050','HOUDI','C',16),
('051','KANOÉ','C',8)
on conflict (num) do update set name = excluded.name, rarity = excluded.rarity, note = excluded.note;

-- 2. Les profils joueurs (un par compte)
create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  pseudo text not null,
  points int not null default 100,
  streak int not null default 0,
  last_daily date,
  bonus_boosters int not null default 0,
  record int not null default 1,
  run_pts int not null default 0,
  run_pts_day date,
  created_at timestamptz not null default now()
);
alter table public.profiles add column if not exists run_pts int not null default 0;
alter table public.profiles add column if not exists run_pts_day date;
create unique index if not exists profiles_pseudo_unique on public.profiles (lower(pseudo));

-- 3. Les collections
create table if not exists public.collection (
  user_id uuid not null references public.profiles on delete cascade,
  card_num text not null references public.cards,
  qty int not null default 1,
  first_at timestamptz not null default now(),
  last_at timestamptz not null default now(),
  primary key (user_id, card_num)
);

-- 4. Les parties de Run
create table if not exists public.runs (
  id bigserial primary key,
  user_id uuid not null references public.profiles on delete cascade,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  manche int
);

-- 5. Sécurité : tout le monde lit, personne n'écrit directement
alter table public.cards enable row level security;
alter table public.profiles enable row level security;
alter table public.collection enable row level security;
alter table public.runs enable row level security;
drop policy if exists "cartes lisibles" on public.cards;
create policy "cartes lisibles" on public.cards for select using (true);
drop policy if exists "profils lisibles" on public.profiles;
create policy "profils lisibles" on public.profiles for select using (true);
drop policy if exists "collections lisibles" on public.collection;
create policy "collections lisibles" on public.collection for select using (true);
drop policy if exists "mes runs" on public.runs;
create policy "mes runs" on public.runs for select using (auth.uid() = user_id);

-- 6. Création automatique du profil à l'inscription
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, pseudo)
  values (new.id, coalesce(new.raw_user_meta_data->>'pseudo', split_part(new.email, '@', 1)));
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- 7. Tirage d'une carte
--    cartes 1 à 4 : C 64 / R 27 / E 8 / L 0,8 / S 0,2
--    5e carte (Rare ou mieux) : R 75 / E 21 / L 3,3 / S 0,7
create or replace function public._draw(guaranteed boolean) returns text
language plpgsql volatile set search_path = public as $$
declare r numeric := random() * 100; rar char(1);
begin
  if guaranteed then
    rar := case when r < 75 then 'R' when r < 96 then 'E' when r < 99.3 then 'L' else 'S' end;
  else
    rar := case when r < 64 then 'C' when r < 91 then 'R' when r < 99 then 'E' when r < 99.8 then 'L' else 'S' end;
  end if;
  return (select num from public.cards where rarity = rar order by random() limit 1);
end $$;
revoke all on function public._draw(boolean) from public, anon, authenticated;

-- 8. Ouvrir un booster : 'welcome' (pack de bienvenue, 1 fois), 'daily' (gratuit, 1/jour), 'bonus' (série de 7 jours), 'buy' (100 pts)
alter table public.profiles add column if not exists welcome_done boolean not null default false;
create or replace function public.open_booster(kind text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  p public.profiles;
  today date := (now() at time zone 'Europe/Paris')::date;
  res jsonb := '[]'::jsonb;
  picks text[];
  n text; i int; q int; won boolean := false;
begin
  if uid is null then raise exception 'non_connecte'; end if;
  select * into p from public.profiles where id = uid for update;
  if kind = 'welcome' then
    if p.welcome_done then raise exception 'deja_recu'; end if;
    p.welcome_done := true;
    -- 5 Communes différentes, en priorité celles que le joueur n'a pas encore
    select array_agg(num) into picks from (
      select k.num from public.cards k
      where k.rarity = 'C'
      order by (exists (select 1 from public.collection c where c.user_id = uid and c.card_num = k.num)), random()
      limit 5) x;
  elsif kind = 'daily' then
    if p.last_daily = today then raise exception 'deja_ouvert'; end if;
    p.streak := case when p.last_daily = today - 1 then p.streak + 1 else 1 end;
    if p.streak % 7 = 0 then p.bonus_boosters := p.bonus_boosters + 1; won := true; end if;
    p.last_daily := today;
  elsif kind = 'bonus' then
    if p.bonus_boosters < 1 then raise exception 'pas_de_bonus'; end if;
    p.bonus_boosters := p.bonus_boosters - 1;
  elsif kind = 'buy' then
    if p.points < 100 then raise exception 'pas_assez_de_points'; end if;
    p.points := p.points - 100;
  else
    raise exception 'type_inconnu';
  end if;
  update public.profiles set streak = p.streak, bonus_boosters = p.bonus_boosters,
    last_daily = p.last_daily, points = p.points, welcome_done = p.welcome_done where id = uid;
  for i in 1..5 loop
    n := case when picks is not null then picks[i] else public._draw(i = 5) end;
    insert into public.collection (user_id, card_num, qty) values (uid, n, 1)
      on conflict (user_id, card_num) do update set qty = public.collection.qty + 1, last_at = now()
      returning qty into q;
    res := res || jsonb_build_object('num', n, 'nouvelle', q = 1);
  end loop;
  return jsonb_build_object('cartes', res, 'bonus_gagne', won);
end $$;

-- 9. Convertir les doublons en points (C 5 / R 10 / E 25 / L 60 / S 100)
create or replace function public.convert_duplicates() returns int
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); gain int;
begin
  if uid is null then raise exception 'non_connecte'; end if;
  select coalesce(sum((c.qty - 1) * case k.rarity when 'C' then 5 when 'R' then 10 when 'E' then 25 when 'L' then 60 else 100 end), 0)
    into gain from public.collection c join public.cards k on k.num = c.card_num
    where c.user_id = uid and c.qty > 1;
  update public.collection set qty = 1 where user_id = uid and qty > 1;
  update public.profiles set points = points + gain where id = uid;
  return gain;
end $$;

-- 10. Run : démarrer, puis terminer (10 pts par manche, 100 pts max par jour, +50 si nouveau record)
create or replace function public.start_run() returns bigint
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); rid bigint;
begin
  if uid is null then raise exception 'non_connecte'; end if;
  insert into public.runs (user_id) values (uid) returning id into rid;
  return rid;
end $$;

drop function if exists public.finish_run(bigint, int);
create or replace function public.finish_run(rid bigint, reached int, abandoned boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid(); r public.runs; p public.profiles;
  today date := (now() at time zone 'Europe/Paris')::date;
  m int; pts int; used int; gain int; rec int; bonus int := 0;
begin
  select * into r from public.runs where id = rid and user_id = uid and finished_at is null for update;
  if not found then raise exception 'run_introuvable'; end if;
  select * into p from public.profiles where id = uid for update;
  -- anti-triche : au moins 4 secondes par manche
  m := greatest(1, least(reached, 60, floor(extract(epoch from now() - r.started_at) / 4)::int + 1));
  pts := case when abandoned then (m - 1) * 10 else m * 10 end;
  rec := case when abandoned then m - 1 else m end;
  used := case when p.run_pts_day = today then p.run_pts else 0 end;
  gain := least(pts, greatest(0, 100 - used));          -- plafond : 100 pts par jour
  if rec > p.record then bonus := 50; end if;           -- bonus record, hors plafond
  update public.runs set finished_at = now(), manche = m where id = rid;
  update public.profiles set points = points + gain + bonus, record = greatest(record, rec),
    run_pts = used + gain, run_pts_day = today where id = uid;
  return jsonb_build_object('gain', gain, 'record_bonus', bonus, 'capped', gain < pts,
    'manche', m, 'record', greatest(p.record, rec));
end $$;

revoke all on function public.open_booster(text), public.convert_duplicates(), public.start_run(), public.finish_run(bigint, int, boolean) from public, anon;
grant execute on function public.open_booster(text), public.convert_duplicates(), public.start_run(), public.finish_run(bigint, int, boolean) to authenticated;

-- 11. Mini-jeux et classement
alter table public.profiles add column if not exists bt_best int not null default 0;
alter table public.profiles add column if not exists pf_best int not null default 0;
alter table public.profiles add column if not exists ps_best int not null default 0;
alter table public.profiles add column if not exists mg_pts int not null default 0;
alter table public.profiles add column if not exists mg_pts_day date;

-- Mini-jeux : 5 pts par bonne réponse (blind test, pochette) ou 2 pts par point de série (le plus streamé),
-- 50 pts max par jour pour l'ensemble des mini-jeux. Les meilleurs scores vont au classement.
create or replace function public.submit_minigame(game text, score int, correct int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid(); p public.profiles;
  today date := (now() at time zone 'Europe/Paris')::date;
  pts int; used int; gain int; best int;
begin
  if uid is null then raise exception 'non_connecte'; end if;
  select * into p from public.profiles where id = uid for update;
  if game in ('bt', 'pf') then
    score := greatest(0, least(score, 2000)); correct := greatest(0, least(correct, 10)); pts := correct * 5;
  elsif game = 'ps' then
    score := greatest(0, least(score, 300)); correct := score; pts := score * 2;
  else raise exception 'jeu_inconnu'; end if;
  used := case when p.mg_pts_day = today then p.mg_pts else 0 end;
  gain := least(pts, greatest(0, 50 - used));
  update public.profiles set points = points + gain, mg_pts = used + gain, mg_pts_day = today,
    bt_best = case when game = 'bt' then greatest(bt_best, score) else bt_best end,
    pf_best = case when game = 'pf' then greatest(pf_best, score) else pf_best end,
    ps_best = case when game = 'ps' then greatest(ps_best, score) else ps_best end
  where id = uid
  returning case game when 'bt' then bt_best when 'pf' then pf_best else ps_best end into best;
  return jsonb_build_object('gain', gain, 'capped', gain < pts, 'best', best,
    'new_best', score > case game when 'bt' then p.bt_best when 'pf' then p.pf_best else p.ps_best end);
end $$;
revoke all on function public.submit_minigame(text, int, int) from public, anon;
grant execute on function public.submit_minigame(text, int, int) to authenticated;

-- Classement : ajoute les meilleurs scores des mini-jeux
drop function if exists public.leaderboard();
create or replace function public.leaderboard() returns table (id uuid, pseudo text, record int, streak int, cards int, top_cards int, bt_best int, pf_best int, ps_best int)
language sql stable security definer set search_path = public as $$
  select p.id, p.pseudo, p.record,
    case when p.last_daily >= (now() at time zone 'Europe/Paris')::date - 1 then p.streak else 0 end,
    (select count(*) from public.collection c where c.user_id = p.id)::int,
    (select count(*) from public.collection c join public.cards k on k.num = c.card_num
       where c.user_id = p.id and k.rarity in ('E', 'L', 'S'))::int,
    p.bt_best, p.pf_best, p.ps_best
  from public.profiles p;
$$;
revoke all on function public.leaderboard() from public, anon;
grant execute on function public.leaderboard() to authenticated;

-- 12. Amis : demandes par pseudo, à accepter
create table if not exists public.friendships (
  requester uuid not null references public.profiles on delete cascade,
  addressee uuid not null references public.profiles on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  primary key (requester, addressee),
  check (requester <> addressee)
);
alter table public.friendships enable row level security;
drop policy if exists "mes amitiés" on public.friendships;
create policy "mes amitiés" on public.friendships for select using (auth.uid() in (requester, addressee));

create or replace function public.friend_request(target text) returns text
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); other uuid;
begin
  if uid is null then raise exception 'non_connecte'; end if;
  select id into other from public.profiles where lower(pseudo) = lower(trim(target));
  if other is null then raise exception 'pseudo_introuvable'; end if;
  if other = uid then raise exception 'soi_meme'; end if;
  if exists (select 1 from public.friendships where requester = other and addressee = uid) then
    update public.friendships set status = 'accepted' where requester = other and addressee = uid;
    return 'accepted';
  end if;
  if exists (select 1 from public.friendships where requester = uid and addressee = other) then raise exception 'deja_demande'; end if;
  insert into public.friendships (requester, addressee) values (uid, other);
  return 'pending';
end $$;

create or replace function public.friend_respond(other uuid, accept boolean) returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if accept then
    update public.friendships set status = 'accepted' where requester = other and addressee = uid and status = 'pending';
  else
    delete from public.friendships where requester = other and addressee = uid and status = 'pending';
  end if;
end $$;

create or replace function public.friend_remove(other uuid) returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  delete from public.friendships where (requester = uid and addressee = other) or (requester = other and addressee = uid);
end $$;

create or replace function public.my_friends() returns table (id uuid, pseudo text, status text, incoming boolean)
language sql stable security definer set search_path = public as $$
  select case when f.requester = auth.uid() then f.addressee else f.requester end,
         p.pseudo, f.status, f.addressee = auth.uid()
  from public.friendships f
  join public.profiles p on p.id = case when f.requester = auth.uid() then f.addressee else f.requester end
  where auth.uid() in (f.requester, f.addressee);
$$;

revoke all on function public.friend_request(text), public.friend_respond(uuid, boolean), public.friend_remove(uuid), public.my_friends() from public, anon;
grant execute on function public.friend_request(text), public.friend_respond(uuid, boolean), public.friend_remove(uuid), public.my_friends() to authenticated;

-- 13. Succès et sous-collections : chaque succès se récupère une fois, le serveur vérifie la condition
create table if not exists public.achievements_claimed (
  user_id uuid not null references public.profiles on delete cascade,
  code text not null,
  claimed_at timestamptz not null default now(),
  primary key (user_id, code)
);
alter table public.achievements_claimed enable row level security;
drop policy if exists "succès lisibles" on public.achievements_claimed;
create policy "succès lisibles" on public.achievements_claimed for select using (true);

create or replace function public.claim_achievement(code text) returns int
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); p public.profiles; ok boolean := false; reward int := 0;
begin
  if uid is null then raise exception 'non_connecte'; end if;
  select * into p from public.profiles where id = uid for update;
  if exists (select 1 from public.achievements_claimed a where a.user_id = uid and a.code = claim_achievement.code) then raise exception 'deja_obtenu'; end if;
  case code
    when 'marseille' then ok := (select count(*) from public.collection c where c.user_id = uid and c.card_num = any(array['002','009','029','037'])) >= 4; reward := 30;
    when 'nord' then ok := (select count(*) from public.collection c where c.user_id = uid and c.card_num = any(array['017','034','038'])) >= 3; reward := 20;
    when 'paris' then ok := (select count(*) from public.collection c where c.user_id = uid and c.card_num = any(array['015','022','028','041','051'])) >= 5; reward := 30;
    when 'd77' then ok := (select count(*) from public.collection c where c.user_id = uid and c.card_num = any(array['025','044','050'])) >= 3; reward := 20;
    when 'd91' then ok := (select count(*) from public.collection c where c.user_id = uid and c.card_num = any(array['004','005','018','024','027','030','039'])) >= 7; reward := 40;
    when 'd92' then ok := (select count(*) from public.collection c where c.user_id = uid and c.card_num = any(array['003','013','020','031','043','046','047'])) >= 7; reward := 40;
    when 'd93' then ok := (select count(*) from public.collection c where c.user_id = uid and c.card_num = any(array['007','008','011','012','020','021','023','026','033','049'])) >= 10; reward := 50;
    when 'd94' then ok := (select count(*) from public.collection c where c.user_id = uid and c.card_num = any(array['006','019','035','036','042','048'])) >= 6; reward := 40;
    when 'd95' then ok := (select count(*) from public.collection c where c.user_id = uid and c.card_num = any(array['032','045'])) >= 2; reward := 15;
    when 'rec118' then ok := (select count(*) from public.collection c where c.user_id = uid and c.card_num = any(array['004','015','026'])) >= 3; reward := 20;
    when 'solo' then ok := (select count(*) from public.collection c where c.user_id = uid and c.card_num = any(array['016','014','040','010'])) >= 4; reward := 30;
    when 'legend' then ok := (select count(*) from public.collection c where c.user_id = uid and c.card_num = any(array['002','003','004'])) >= 3; reward := 75;
    when 'secret' then ok := (select count(*) from public.collection c where c.user_id = uid and c.card_num = any(array['001'])) >= 1; reward := 75;
    when 'epic' then ok := (select count(*) from public.collection c where c.user_id = uid and c.card_num = any(array['005','006','007','008','009','010','011'])) >= 7; reward := 50;
    when 'rare' then ok := (select count(*) from public.collection c where c.user_id = uid and c.card_num = any(array['012','013','014','015','016','017','018','019','020','021','022','023','024','025'])) >= 14; reward := 40;
    when 'common' then ok := (select count(*) from public.collection c where c.user_id = uid and c.card_num = any(array['026','027','028','029','030','031','032','033','034','035','036','037','038','039','040','041','042','043','044','045','046','047','048','049','050','051'])) >= 26; reward := 30;
    when 'full' then ok := (select count(*) from public.collection c where c.user_id = uid and c.card_num = any(array['001','002','003','004','005','006','007','008','009','010','011','012','013','014','015','016','017','018','019','020','021','022','023','024','025','026','027','028','029','030','031','032','033','034','035','036','037','038','039','040','041','042','043','044','045','046','047','048','049','050','051'])) >= 51; reward := 200;
    when 'col10' then ok := (select count(*) from public.collection c where c.user_id = uid) >= 10; reward := 10;
    when 'col25' then ok := (select count(*) from public.collection c where c.user_id = uid) >= 25; reward := 15;
    when 'col40' then ok := (select count(*) from public.collection c where c.user_id = uid) >= 40; reward := 25;
    when 'run5' then ok := p.record >= 5; reward := 10;
    when 'run10' then ok := p.record >= 10; reward := 25;
    when 'run15' then ok := p.record >= 15; reward := 50;
    when 'streak7' then ok := (p.streak >= 7 and p.last_daily >= (now() at time zone 'Europe/Paris')::date - 1); reward := 25;
    when 'bt1500' then ok := p.bt_best >= 1500; reward := 15;
    when 'pf1500' then ok := p.pf_best >= 1500; reward := 15;
    when 'ps10' then ok := p.ps_best >= 10; reward := 15;
    when 'friend1' then ok := (select count(*) from public.friendships f where f.status = 'accepted' and uid in (f.requester, f.addressee)) >= 1; reward := 10;
    when 'tournee' then ok := p.record >= 16; reward := 100;
    else raise exception 'succes_inconnu';
  end case;
  if not coalesce(ok, false) then raise exception 'pas_encore'; end if;
  insert into public.achievements_claimed (user_id, code) values (uid, code);
  update public.profiles set points = points + reward where id = uid;
  return reward;
end $$;
revoke all on function public.claim_achievement(text) from public, anon;
grant execute on function public.claim_achievement(text) to authenticated;

-- 14. Setlist du Run : 15 cartes max, budget de 750 points de note, uniquement des cartes possédées
alter table public.profiles add column if not exists setlist text[];
create or replace function public.save_setlist(cards text[]) returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); n int; total int; owned int;
begin
  if uid is null then raise exception 'non_connecte'; end if;
  n := coalesce(array_length(cards, 1), 0);
  if n > 15 or n <> (select count(distinct x) from unnest(cards) x) then raise exception 'setlist_invalide'; end if;
  select count(*) into owned from public.collection c where c.user_id = uid and c.card_num = any(cards);
  if owned <> n then raise exception 'setlist_invalide'; end if;
  select coalesce(sum(k.note), 0) into total from public.cards k where k.num = any(cards);
  if total > 750 then raise exception 'budget_depasse'; end if;
  update public.profiles set setlist = cards where id = uid;
end $$;
revoke all on function public.save_setlist(text[]) from public, anon;
grant execute on function public.save_setlist(text[]) to authenticated;

-- 16. Profil joueur : photo de profil (une carte possédée), vitrine de 3 cartes, bio courte
alter table public.profiles add column if not exists avatar text;
alter table public.profiles add column if not exists showcase text[];
alter table public.profiles add column if not exists bio text;

create or replace function public.save_profile(p_avatar text, p_showcase text[], p_bio text) returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); sc text[]; b text;
begin
  if uid is null then raise exception 'non_connecte'; end if;
  if p_avatar is not null and not exists (select 1 from public.collection where user_id = uid and card_num = p_avatar) then
    raise exception 'carte_non_possedee';
  end if;
  select coalesce(array_agg(distinct x), '{}') into sc from unnest(coalesce(p_showcase, '{}')) x;
  if cardinality(sc) > 3 then raise exception 'vitrine_trop'; end if;
  if exists (select 1 from unnest(sc) x where not exists (select 1 from public.collection where user_id = uid and card_num = x)) then
    raise exception 'carte_non_possedee';
  end if;
  b := nullif(btrim(regexp_replace(coalesce(p_bio, ''), '[[:cntrl:]]', '', 'g')), '');
  if char_length(b) > 40 then raise exception 'bio_trop_longue'; end if;
  -- garde l'ordre choisi par le joueur pour la vitrine
  update public.profiles set avatar = p_avatar,
    showcase = (select coalesce(array_agg(x order by o), '{}') from (select x, min(o) o from unnest(coalesce(p_showcase, '{}')) with ordinality t(x, o) group by x) s),
    bio = b
  where id = uid;
end $$;
revoke all on function public.save_profile(text, text[], text) from public, anon;
grant execute on function public.save_profile(text, text[], text) to authenticated;

drop function if exists public.leaderboard();
create or replace function public.leaderboard() returns table (id uuid, pseudo text, record int, streak int, cards int, top_cards int, bt_best int, pf_best int, ps_best int, avatar text, bio text, showcase text[], ach int)
language sql stable security definer set search_path = public as $$
  select p.id, p.pseudo, p.record,
    case when p.last_daily >= (now() at time zone 'Europe/Paris')::date - 1 then p.streak else 0 end,
    (select count(*) from public.collection c where c.user_id = p.id)::int,
    (select count(*) from public.collection c join public.cards k on k.num = c.card_num
       where c.user_id = p.id and k.rarity in ('E', 'L', 'S'))::int,
    p.bt_best, p.pf_best, p.ps_best, p.avatar, p.bio, p.showcase,
    (select count(*) from public.achievements_claimed a where a.user_id = p.id)::int
  from public.profiles p;
$$;
revoke all on function public.leaderboard() from public, anon;
grant execute on function public.leaderboard() to authenticated;

drop function if exists public.my_friends();
create or replace function public.my_friends() returns table (id uuid, pseudo text, status text, incoming boolean, avatar text)
language sql stable security definer set search_path = public as $$
  select case when f.requester = auth.uid() then f.addressee else f.requester end,
         p.pseudo, f.status, f.addressee = auth.uid(), p.avatar
  from public.friendships f
  join public.profiles p on p.id = case when f.requester = auth.uid() then f.addressee else f.requester end
  where auth.uid() in (f.requester, f.addressee);
$$;
revoke all on function public.my_friends() from public, anon;
grant execute on function public.my_friends() to authenticated;

-- 17. Quêtes du jour : 3 quêtes, les mêmes pour tout le monde, renouvelées à minuit (heure de Paris)
create table if not exists public.daily_stats (
  user_id uuid not null references public.profiles on delete cascade,
  day date not null,
  boosters int not null default 0, rounds int not null default 0, bosses int not null default 0,
  games int not null default 0, bt_correct int not null default 0, pf_correct int not null default 0, ps_best int not null default 0,
  claimed text[] not null default '{}', chest boolean not null default false,
  primary key (user_id, day)
);
alter table public.daily_stats enable row level security;
drop policy if exists "mes stats du jour" on public.daily_stats;
create policy "mes stats du jour" on public.daily_stats for select using (auth.uid() = user_id);

create or replace function public._bump(uid uuid, b int default 0, r int default 0, bo int default 0, g int default 0, bt int default 0, pf int default 0, ps int default 0) returns void
language sql security definer set search_path = public as $$
  insert into public.daily_stats (user_id, day, boosters, rounds, bosses, games, bt_correct, pf_correct, ps_best)
  values (uid, (now() at time zone 'Europe/Paris')::date, b, r, bo, g, bt, pf, ps)
  on conflict (user_id, day) do update set boosters = daily_stats.boosters + b, rounds = daily_stats.rounds + r,
    bosses = daily_stats.bosses + bo, games = daily_stats.games + g, bt_correct = daily_stats.bt_correct + bt,
    pf_correct = daily_stats.pf_correct + pf, ps_best = greatest(daily_stats.ps_best, ps);
$$;
revoke all on function public._bump(uuid, int, int, int, int, int, int, int) from public, anon, authenticated;

-- compteurs : booster du jour ouvert, manches et boss gagnés à la fin d'un run
create or replace function public._on_daily() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.last_daily is distinct from old.last_daily then perform public._bump(new.id, b => 1); end if;
  return new;
end $$;
drop trigger if exists quete_booster on public.profiles;
create trigger quete_booster after update of last_daily on public.profiles for each row execute function public._on_daily();

create or replace function public._on_run_end() returns trigger language plpgsql security definer set search_path = public as $$
declare w int;
begin
  if old.finished_at is null and new.finished_at is not null then
    w := greatest(0, coalesce(new.manche, 1) - 1);
    perform public._bump(new.user_id, r => w, bo => w / 3);
  end if;
  return new;
end $$;
drop trigger if exists quete_run on public.runs;
create trigger quete_run after update on public.runs for each row execute function public._on_run_end();

-- mini-jeux : même règles qu'avant, plus les compteurs des quêtes
create or replace function public.submit_minigame(game text, score int, correct int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid(); p public.profiles;
  today date := (now() at time zone 'Europe/Paris')::date;
  pts int; used int; gain int; best int;
begin
  if uid is null then raise exception 'non_connecte'; end if;
  select * into p from public.profiles where id = uid for update;
  if game in ('bt', 'pf') then
    score := greatest(0, least(score, 2000)); correct := greatest(0, least(correct, 10)); pts := correct * 5;
  elsif game = 'ps' then
    score := greatest(0, least(score, 300)); correct := score; pts := score * 2;
  else raise exception 'jeu_inconnu'; end if;
  used := case when p.mg_pts_day = today then p.mg_pts else 0 end;
  gain := least(pts, greatest(0, 50 - used));
  update public.profiles set points = points + gain, mg_pts = used + gain, mg_pts_day = today,
    bt_best = case when game = 'bt' then greatest(bt_best, score) else bt_best end,
    pf_best = case when game = 'pf' then greatest(pf_best, score) else pf_best end,
    ps_best = case when game = 'ps' then greatest(ps_best, score) else ps_best end
  where id = uid
  returning case game when 'bt' then bt_best when 'pf' then pf_best else ps_best end into best;
  perform public._bump(uid, g => 1, bt => case when game = 'bt' then correct else 0 end,
    pf => case when game = 'pf' then correct else 0 end, ps => case when game = 'ps' then score else 0 end);
  return jsonb_build_object('gain', gain, 'capped', gain < pts, 'best', best,
    'new_best', score > case game when 'bt' then p.bt_best when 'pf' then p.pf_best else p.ps_best end);
end $$;
revoke all on function public.submit_minigame(text, int, int) from public, anon;
grant execute on function public.submit_minigame(text, int, int) to authenticated;

-- les quêtes possibles : 1 facile, 1 tournée, 1 mini-jeu par jour (tirées selon la date)
create or replace function public.quests_of(d date) returns table (slot int, code text, label text, stat text, target int, reward int)
language sql immutable as $$
  select distinct on (q.slot) q.slot, q.code, q.label, q.stat, q.target, q.reward
  from (values
    (1, 'booster', 'Ouvre ton booster du jour', 'boosters', 1, 10),
    (1, 'game1', 'Joue une partie de mini-jeu', 'games', 1, 10),
    (2, 'rounds5', 'Gagne 5 manches en tournée', 'rounds', 5, 25),
    (2, 'rounds8', 'Gagne 8 manches en tournée', 'rounds', 8, 30),
    (2, 'boss1', 'Bats un boss', 'bosses', 1, 25),
    (2, 'boss2', 'Bats 2 boss', 'bosses', 2, 35),
    (3, 'bt5', 'Trouve 5 bonnes réponses au Blind test', 'bt_correct', 5, 20),
    (3, 'pf5', 'Trouve 5 bonnes réponses à Pochette floue', 'pf_correct', 5, 20),
    (3, 'ps5', 'Fais une série de 5 au Plus streamé', 'ps_best', 5, 20),
    (3, 'games3', 'Joue 3 parties de mini-jeux', 'games', 3, 20)
  ) as q(slot, code, label, stat, target, reward)
  order by q.slot, md5(d::text || q.code);
$$;

create or replace function public.my_quests() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare uid uuid := auth.uid(); today date := (now() at time zone 'Europe/Paris')::date; s public.daily_stats; out jsonb;
begin
  if uid is null then raise exception 'non_connecte'; end if;
  select * into s from public.daily_stats where user_id = uid and day = today;
  select jsonb_agg(jsonb_build_object('code', q.code, 'label', q.label, 'target', q.target, 'reward', q.reward,
    'have', least(q.target, coalesce(case q.stat when 'boosters' then s.boosters when 'rounds' then s.rounds when 'bosses' then s.bosses
      when 'games' then s.games when 'bt_correct' then s.bt_correct when 'pf_correct' then s.pf_correct else s.ps_best end, 0)),
    'claimed', coalesce(q.code = any(s.claimed), false)) order by q.slot) into out
  from public.quests_of(today) q;
  return jsonb_build_object('quests', out, 'chest', coalesce(s.chest, false));
end $$;

create or replace function public.claim_quest(p_code text) returns int
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); today date := (now() at time zone 'Europe/Paris')::date; q record; s public.daily_stats; have int;
begin
  if uid is null then raise exception 'non_connecte'; end if;
  select * into q from public.quests_of(today) where code = p_code;
  if not found then raise exception 'quete_inconnue'; end if;
  select * into s from public.daily_stats where user_id = uid and day = today for update;
  if not found then raise exception 'pas_encore'; end if;
  if p_code = any(s.claimed) then raise exception 'deja_obtenu'; end if;
  have := case q.stat when 'boosters' then s.boosters when 'rounds' then s.rounds when 'bosses' then s.bosses
    when 'games' then s.games when 'bt_correct' then s.bt_correct when 'pf_correct' then s.pf_correct else s.ps_best end;
  if have < q.target then raise exception 'pas_encore'; end if;
  update public.daily_stats set claimed = claimed || p_code where user_id = uid and day = today;
  update public.profiles set points = points + q.reward where id = uid;
  return q.reward;
end $$;

-- les 3 quêtes récupérées : 1 booster bonus
create or replace function public.claim_quest_chest() returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); today date := (now() at time zone 'Europe/Paris')::date; s public.daily_stats;
begin
  if uid is null then raise exception 'non_connecte'; end if;
  select * into s from public.daily_stats where user_id = uid and day = today for update;
  if not found or cardinality(s.claimed) < 3 then raise exception 'pas_encore'; end if;
  if s.chest then raise exception 'deja_obtenu'; end if;
  update public.daily_stats set chest = true where user_id = uid and day = today;
  update public.profiles set bonus_boosters = bonus_boosters + 1 where id = uid;
end $$;
revoke all on function public.my_quests(), public.claim_quest(text), public.claim_quest_chest() from public, anon;
grant execute on function public.my_quests(), public.claim_quest(text), public.claim_quest_chest() to authenticated;

-- 18. Signalements de bugs (bêta test) : à lire dans Table Editor > bug_reports
create table if not exists public.bug_reports (
  id bigserial primary key,
  user_id uuid references public.profiles on delete set null,
  pseudo text,
  created_at timestamptz not null default now(),
  message text not null,
  page text,
  device text,
  resolved boolean not null default false
);
alter table public.bug_reports enable row level security;
-- personne ne lit les signalements depuis le site : seulement toi, dans Supabase

create or replace function public.report_bug(p_message text, p_page text, p_device text) returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); m text; n int;
begin
  if uid is null then raise exception 'non_connecte'; end if;
  m := btrim(coalesce(p_message, ''));
  if char_length(m) < 5 then raise exception 'message_court'; end if;
  select count(*) into n from public.bug_reports where user_id = uid and created_at > now() - interval '1 day';
  if n >= 15 then raise exception 'trop_de_signalements'; end if;
  insert into public.bug_reports (user_id, pseudo, message, page, device)
  values (uid, (select pseudo from public.profiles where id = uid), left(m, 1000), left(p_page, 80), left(p_device, 300));
end $$;
revoke all on function public.report_bug(text, text, text) from public, anon;
grant execute on function public.report_bug(text, text, text) to authenticated;
