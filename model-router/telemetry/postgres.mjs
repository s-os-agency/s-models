/** Durable receipt adapter; requires a trusted, scoped Postgres client.
 * No schema creation, no prompts, no generated text, no tokens. */
export function createReceiptStore(sql) {
 return {
  async begin(r) {
   await sql`INSERT INTO s_model_router.task_runs(request_id,requested_model,model_selected,status,started_at) VALUES(${r.request_id},${r.requested_model},${r.model_selected},'received',${r.created_at}) ON CONFLICT(request_id) DO NOTHING`;
  },
  async finish(r) {
   await sql`UPDATE s_model_router.task_runs SET model_used=${r.model_used},status=${r.status},elapsed_ms=${r.elapsed_ms},error_code=${r.error_code},finished_at=${r.finished_at} WHERE request_id=${r.request_id} AND status='received'`;
  },
  async metrics() {
   return sql`SELECT model_selected,count(*)::int AS received,count(*) FILTER(WHERE status='succeeded')::int AS succeeded,count(*) FILTER(WHERE status='failed')::int AS failed,count(*) FILTER(WHERE status='received')::int AS pending,round(avg(elapsed_ms) FILTER(WHERE status IN ('succeeded','failed')))::int AS average_response_ms FROM s_model_router.task_runs GROUP BY model_selected ORDER BY model_selected`;
  }
 };
}
