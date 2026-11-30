-- Audit trail: every insert, update and delete on a tracked table writes one row to audit_log.
-- The actor is read from transaction-local settings set by src/db/actor.ts.
CREATE OR REPLACE FUNCTION audit_row() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  actor_id uuid := NULLIF(current_setting('app.actor_user_id', true), '')::uuid;
  actor_label text := NULLIF(current_setting('app.actor_label', true), '');
  old_row jsonb;
  new_row jsonb;
BEGIN
  IF TG_OP = 'INSERT' THEN
    new_row := to_jsonb(NEW);
    INSERT INTO audit_log (table_name, record_id, action, actor_user_id, actor_label, before, after)
    VALUES (TG_TABLE_NAME, new_row->>'id', 'insert', actor_id, actor_label, NULL, new_row);
    RETURN NEW;
  ELSIF TG_OP = 'UPDATE' THEN
    old_row := to_jsonb(OLD);
    new_row := to_jsonb(NEW);
    -- Skip no-op updates (only updated_at / last_sign_in_at changed).
    IF (old_row - 'updated_at' - 'last_sign_in_at') = (new_row - 'updated_at' - 'last_sign_in_at') THEN
      RETURN NEW;
    END IF;
    INSERT INTO audit_log (table_name, record_id, action, actor_user_id, actor_label, before, after)
    VALUES (TG_TABLE_NAME, new_row->>'id', 'update', actor_id, actor_label, old_row, new_row);
    RETURN NEW;
  ELSE
    old_row := to_jsonb(OLD);
    INSERT INTO audit_log (table_name, record_id, action, actor_user_id, actor_label, before, after)
    VALUES (TG_TABLE_NAME, old_row->>'id', 'delete', actor_id, actor_label, old_row, NULL);
    RETURN OLD;
  END IF;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER departments_audit AFTER INSERT OR UPDATE OR DELETE ON "departments" FOR EACH ROW EXECUTE FUNCTION audit_row();
--> statement-breakpoint
CREATE TRIGGER users_audit AFTER INSERT OR UPDATE OR DELETE ON "users" FOR EACH ROW EXECUTE FUNCTION audit_row();
--> statement-breakpoint
CREATE TRIGGER staff_audit AFTER INSERT OR UPDATE OR DELETE ON "staff" FOR EACH ROW EXECUTE FUNCTION audit_row();
--> statement-breakpoint
CREATE TRIGGER programmes_audit AFTER INSERT OR UPDATE OR DELETE ON "programmes" FOR EACH ROW EXECUTE FUNCTION audit_row();
--> statement-breakpoint
CREATE TRIGGER batches_audit AFTER INSERT OR UPDATE OR DELETE ON "batches" FOR EACH ROW EXECUTE FUNCTION audit_row();
--> statement-breakpoint
CREATE TRIGGER groups_audit AFTER INSERT OR UPDATE OR DELETE ON "groups" FOR EACH ROW EXECUTE FUNCTION audit_row();
--> statement-breakpoint
CREATE TRIGGER modules_audit AFTER INSERT OR UPDATE OR DELETE ON "modules" FOR EACH ROW EXECUTE FUNCTION audit_row();
--> statement-breakpoint
CREATE TRIGGER timetable_entries_audit AFTER INSERT OR UPDATE OR DELETE ON "timetable_entries" FOR EACH ROW EXECUTE FUNCTION audit_row();
--> statement-breakpoint
CREATE TRIGGER calendar_events_audit AFTER INSERT OR UPDATE OR DELETE ON "calendar_events" FOR EACH ROW EXECUTE FUNCTION audit_row();
--> statement-breakpoint
CREATE TRIGGER batch_reps_audit AFTER INSERT OR UPDATE OR DELETE ON "batch_reps" FOR EACH ROW EXECUTE FUNCTION audit_row();
--> statement-breakpoint
CREATE TRIGGER clubs_audit AFTER INSERT OR UPDATE OR DELETE ON "clubs" FOR EACH ROW EXECUTE FUNCTION audit_row();
--> statement-breakpoint
CREATE TRIGGER documents_audit AFTER INSERT OR UPDATE OR DELETE ON "documents" FOR EACH ROW EXECUTE FUNCTION audit_row();
--> statement-breakpoint
CREATE TRIGGER announcements_audit AFTER INSERT OR UPDATE OR DELETE ON "announcements" FOR EACH ROW EXECUTE FUNCTION audit_row();
--> statement-breakpoint
CREATE TRIGGER quick_links_audit AFTER INSERT OR UPDATE OR DELETE ON "quick_links" FOR EACH ROW EXECUTE FUNCTION audit_row();
--> statement-breakpoint
-- audit_log is append-only.
CREATE OR REPLACE FUNCTION audit_log_immutable() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'audit_log is append-only';
END;
$$;
--> statement-breakpoint
CREATE TRIGGER audit_log_no_change BEFORE UPDATE OR DELETE ON "audit_log" FOR EACH ROW EXECUTE FUNCTION audit_log_immutable();
