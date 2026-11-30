/** Access to the social tables in Supabase. Row Level Security decides who may see and change what. */
const FEED_DAYS = 30;
const PROFILE = 'user_id,name,player_id,level,look,board';
const TARGET = { activity: 'activity_id', review: 'review_id', milestone: 'milestone_id' };

export function supabaseSocial(supabase, userId) {
  const from = (table) => supabase.from(table);
  const unwrap = ({ data, error }) => {
    if (error) throw error;
    return data;
  };
  const run = async (query) => unwrap(await query);

  return {
    userId,

    async profile() {
      return (await run(from('profiles').select(PROFILE).eq('user_id', userId).limit(1)))[0] || null;
    },
    async createProfile({ name, level, look }) {
      return run(from('profiles').insert({ user_id: userId, name, level, look }).select(PROFILE).single());
    },
    async updateProfile(patch) {
      return run(from('profiles').update(patch).eq('user_id', userId).select(PROFILE).single());
    },

    /** Requests and partnerships that involve this player, with the other players' profiles. */
    async connections() {
      const links = await run(from('friendships').select('id,requester,addressee,status').order('id'));
      const ids = links.map((l) => (l.requester === userId ? l.addressee : l.requester));
      const rows = ids.length ? await run(from('profiles').select('user_id,name,player_id,level,look').in('user_id', ids)) : [];
      return { links, people: Object.fromEntries(rows.map((p) => [p.user_id, p])) };
    },
    find: (q) => run(supabase.rpc('find_players', { q })),
    request: (id) => run(from('friendships').insert({ requester: userId, addressee: id })),
    accept: (linkId) => run(from('friendships').update({ status: 'accepted' }).eq('id', linkId)),
    remove: (linkId) => run(from('friendships').delete().eq('id', linkId)),

    /** Newest shared check-ins, reviews and milestones of this player and their friends. */
    async feed() {
      const since = new Date(Date.now() - FEED_DAYS * 864e5).toISOString();
      const newest = (query, n) => run(query.gte('created_at', since).order('created_at', { ascending: false }).limit(n));
      const [activities, reviews, milestones] = await Promise.all([
        newest(from('activities').select('id,user_id,day,habit_name,kind,created_at,reactions(user_id,emoji)').eq('hidden', false), 80),
        newest(from('shared_reviews').select('id,user_id,day,answers,created_at,reactions(user_id,emoji)'), 20),
        newest(from('milestones').select('id,user_id,day,kind,ref,created_at,reactions(user_id,emoji)'), 60),
      ]);
      const tagged = (rows, type) => rows.map((row) => ({ ...row, type }));
      return [...tagged(activities, 'activity'), ...tagged(reviews, 'review'), ...tagged(milestones, 'milestone')]
        .sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
    },
    /** `emoji` is 'love', 'break' or null to take the reaction back. */
    async react(type, itemId, emoji) {
      const column = TARGET[type];
      await run(from('reactions').delete().eq('user_id', userId).eq(column, itemId));
      if (emoji) await run(from('reactions').insert({ user_id: userId, [column]: itemId, emoji }));
    },

    /** Bring the server in line with share.js. Safe to repeat: existing check-ins are never rewritten. */
    async publish({ keys, activities, reviews, milestones }) {
      const mine = (patch) => from('activities').update(patch).eq('user_id', userId);
      let hide = mine({ hidden: true }).eq('hidden', false);
      if (keys.length) hide = hide.not('habit_key', 'in', `(${keys.join(',')})`);
      await run(hide);
      if (keys.length) await run(mine({ hidden: false }).eq('hidden', true).in('habit_key', keys));
      const own = (rows) => rows.map((row) => ({ user_id: userId, ...row }));
      if (activities.length) {
        await run(from('activities').upsert(own(activities), { onConflict: 'user_id,day,habit_key', ignoreDuplicates: true }));
      }
      for (const a of activities.filter((x) => x.kind === 'slip')) {
        await run(mine({ kind: 'slip' }).eq('day', a.day).eq('habit_key', a.habit_key).eq('kind', 'resist'));
      }
      if (reviews.length) {
        await run(from('shared_reviews').upsert(own(reviews), { onConflict: 'user_id,rid', ignoreDuplicates: true }));
      }
      if (milestones.length) {
        await run(from('milestones').upsert(own(milestones), { onConflict: 'user_id,kind,ref', ignoreDuplicates: true }));
      }
    },
    hideMilestones: () => run(from('milestones').delete().eq('user_id', userId)),
    /** The server works out the points from these counts. */
    reportDay: (d) => run(supabase.rpc('report_day', {
      p_day: d.day, p_quests: d.quests, p_full: d.full, p_mini: d.mini, p_monsters: d.monsters, p_slips: d.slips,
    })),
    leaderboard: () => run(supabase.rpc('leaderboard')),
    clear: () => run(supabase.rpc('clear_my_shared_data')),
  };
}
