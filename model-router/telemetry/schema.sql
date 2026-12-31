-- APEX pattern: task_runs; prompt/response/tokens intentionally not stored.
CREATE SCHEMA IF NOT EXISTS s_model_router;
REVOKE ALL ON SCHEMA s_model_router FROM PUBLIC;
CREATE TABLE IF NOT EXISTS s_model_router.task_runs (
 request_id uuid PRIMARY KEY,
 requested_model text NOT NULL,
 model_selected text NOT NULL,
 model_used text,
 status text NOT NULL CHECK(status IN ('received','succeeded','failed')),
 elapsed_ms integer CHECK(elapsed_ms IS NULL OR elapsed_ms>=0),
 error_code text,
 started_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 finished_at timestamptz,
 CHECK((status='received' AND finished_at IS NULL) OR(status IN ('succeeded','failed') AND finished_at IS NOT NULL))
);
REVOKE ALL ON TABLE s_model_router.task_runs FROM PUBLIC;
CREATE INDEX IF NOT EXISTS s_model_router_task_runs_model_started_idx ON s_model_router.task_runs(model_selected,started_at);
-- Do not add to exposed Data API schemas. Apply only using authorized owner-managed role.
