-- course_sales is readable by everyone (sales page, cart), but updated_by holds
-- the admin's user id. Limit public reads to the columns the site needs;
-- service_role (admin API, checkout) keeps full access.
revoke select on public.course_sales from anon, authenticated;
grant select (course_id, is_open, closed_note) on public.course_sales to anon, authenticated;
