CREATE OR REPLACE FUNCTION execution_logs_append_only() RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  -- DELETE em cascata (apagar a atividade, a etapa ou o usuário) roda dentro do gatilho de integridade referencial.
  IF tg_op = 'DELETE' AND pg_trigger_depth() > 1 THEN
    RETURN old;
  END IF;
  RAISE EXCEPTION 'execution_logs é append-only';
END;
$$;
--> statement-breakpoint
DROP TRIGGER IF EXISTS execution_logs_append_only ON execution_logs;
--> statement-breakpoint
CREATE TRIGGER execution_logs_append_only
  BEFORE UPDATE OR DELETE ON execution_logs
  FOR EACH ROW EXECUTE FUNCTION execution_logs_append_only();
