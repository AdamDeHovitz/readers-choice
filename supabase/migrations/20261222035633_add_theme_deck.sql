-- Members say yes or no to themes, and clubs are offered starter themes.
--
-- A theme_votes row used to mean "upvoted". Now it records the member's
-- answer, and every existing row is a yes. Code deployed before this keeps
-- writing yeses, through the default.

alter table public.theme_votes
  add column interested boolean not null default true;

-- Set on themes that came from the starter list
-- (apps/web/server/starter-themes.json) rather than from a member. The row is
-- created when the first member answers, so a club has each one at most once.
alter table public.themes
  add column starter_key text,
  add constraint themes_book_club_id_starter_key_key
    unique (book_club_id, starter_key);

-- Keep the view counting upvotes only.
create or replace view public.view_theme_vote_counts
with (security_invoker = true) as
select
  themes.id as theme_id,
  themes.book_club_id,
  themes.name,
  count(theme_votes.id) filter (where theme_votes.interested) as vote_count
from public.themes
left join public.theme_votes on theme_votes.theme_id = themes.id
group by themes.id, themes.book_club_id, themes.name;
