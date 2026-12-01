-- Keep the preflight and all DDL atomic even for statement-by-statement runners.
-- No existing rows are changed. A mismatch requires manual investigation.
DO $$
DECLARE
  inconsistent_assignment_id uuid;
BEGIN
  -- The unique constraints need exclusive locks anyway. Acquire them before
  -- checking so concurrent writes cannot invalidate the preflight result.
  -- Fail promptly on a busy database; retry during a maintenance window.
  SET LOCAL lock_timeout = '5s';
  LOCK TABLE public.clients, public.projects, public.project_assignments
    IN ACCESS EXCLUSIVE MODE;

  SELECT pa.id INTO inconsistent_assignment_id
  FROM public.project_assignments pa
  LEFT JOIN public.projects p ON p.id = pa.project_id
  LEFT JOIN public.clients c ON c.id = pa.client_id
  WHERE p.workspace_id IS DISTINCT FROM pa.workspace_id
     OR c.workspace_id IS DISTINCT FROM pa.workspace_id
  LIMIT 1;

  IF FOUND THEN
    RAISE EXCEPTION USING
      ERRCODE = '23503',
      MESSAGE = 'Cannot enforce project assignment workspace integrity: inconsistent assignment ' || inconsistent_assignment_id,
      HINT = 'Inspect project_assignments joined to projects and clients by ID. Resolve workspace mismatches manually before retrying; no rows have been changed.';
  END IF;

  ALTER TABLE public.clients
    ADD CONSTRAINT clients_id_workspace_unique UNIQUE (id, workspace_id);
  ALTER TABLE public.projects
    ADD CONSTRAINT projects_id_workspace_unique UNIQUE (id, workspace_id);

  ALTER TABLE public.project_assignments
    ADD CONSTRAINT project_assignments_project_workspace_fk
      FOREIGN KEY (project_id, workspace_id)
      REFERENCES public.projects (id, workspace_id)
      ON DELETE CASCADE ON UPDATE NO ACTION,
    ADD CONSTRAINT project_assignments_client_workspace_fk
      FOREIGN KEY (client_id, workspace_id)
      REFERENCES public.clients (id, workspace_id)
      ON DELETE CASCADE ON UPDATE NO ACTION;
END;
$$;
