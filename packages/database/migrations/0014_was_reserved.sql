-- The application now works out the state of a request itself (SAD §7.4). It asks for the facts with
-- functions, so that it reads no table of another module. The triggers still check every change.
CREATE FUNCTION discovery.was_reserved(request uuid) RETURNS boolean
LANGUAGE sql STABLE AS $$
  SELECT EXISTS (
    SELECT 1 FROM reservation.reservation v WHERE v.request_id = was_reserved.request)
$$;
