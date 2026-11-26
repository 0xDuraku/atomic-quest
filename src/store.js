/** Access to the `saves` table in Supabase. Row Level Security on the server limits every user to their own rows. */
export function supabaseStore(supabase, userId) {
  const table = () => supabase.from('saves');
  const unwrap = ({ data, error }) => {
    if (error) throw error;
    return data;
  };
  return {
    async fetchAll() {
      const rows = [];
      for (let from = 0; ; from += 500) {
        const page = unwrap(await table().select('doc_id,data').eq('user_id', userId).order('doc_id').range(from, from + 499));
        rows.push(...page.map((r) => ({ id: r.doc_id, data: r.data })));
        if (page.length < 500) return rows;
      }
    },
    async get(id) {
      const rows = unwrap(await table().select('data').eq('user_id', userId).eq('doc_id', id).limit(1));
      return rows[0]?.data ?? null;
    },
    async put(id, data) {
      unwrap(await table().upsert({ user_id: userId, doc_id: id, data }, { onConflict: 'user_id,doc_id' }));
    },
    async remove(id) {
      unwrap(await table().delete().eq('user_id', userId).eq('doc_id', id));
    },
  };
}
