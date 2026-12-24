const { query } = require('../config/db');

const BADGE_DEFS = {
  first_devotion: {
    name: 'First Step',
    description: 'Completed your first daily devotion on FaithFlow.'
  },
  streak_7: {
    name: '7-Day Rhythm',
    description: 'Completed devotions for 7 consecutive days.'
  },
  streak_30: {
    name: '30-Day Faithful',
    description: 'Maintained a 30-day devotional streak.'
  },
  prayer_warrior: {
    name: 'Prayer Warrior',
    description: 'Shared prayer requests with the community.'
  },
  community_builder: {
    name: 'Community Builder',
    description: 'Started or joined a FaithFlow prayer group.'
  }
};

async function awardBadge(userId, badgeKey) {
  const def = BADGE_DEFS[badgeKey];
  if (!def) return null;
  const { rows } = await query(
    `INSERT INTO user_badges (user_id, badge_key, badge_name, badge_description)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (user_id, badge_key) DO NOTHING
     RETURNING *`,
    [userId, badgeKey, def.name, def.description]
  );
  return rows[0] || null;
}

async function updateStreakAndBadges(userId, completionDateStr) {
  const { rows } = await query(
    `SELECT current_streak, longest_streak, last_completed_date FROM users WHERE id = $1`,
    [userId]
  );
  if (!rows.length) return { current_streak: 0, longest_streak: 0, newBadges: [] };

  const user = rows[0];
  const todayStr = completionDateStr || new Date().toISOString().slice(0, 10);
  const lastStr = user.last_completed_date
    ? new Date(user.last_completed_date).toISOString().slice(0, 10)
    : null;

  let currentStreak = user.current_streak || 0;
  let longestStreak = user.longest_streak || 0;

  if (lastStr === todayStr) {
    // Already counted today
  } else {
    const yesterday = new Date(`${todayStr}T00:00:00Z`);
    yesterday.setUTCDate(yesterday.getUTCDate() - 1);
    const yesterdayStr = yesterday.toISOString().slice(0, 10);
    currentStreak = lastStr === yesterdayStr ? currentStreak + 1 : 1;
  }

  if (currentStreak > longestStreak) longestStreak = currentStreak;

  await query(
    `UPDATE users
     SET current_streak = $1, longest_streak = $2, last_completed_date = $3
     WHERE id = $4`,
    [currentStreak, longestStreak, todayStr, userId]
  );

  const newBadges = [];
  const first = await awardBadge(userId, 'first_devotion');
  if (first) newBadges.push(first);
  if (currentStreak >= 7) {
    const b7 = await awardBadge(userId, 'streak_7');
    if (b7) newBadges.push(b7);
  }
  if (currentStreak >= 30) {
    const b30 = await awardBadge(userId, 'streak_30');
    if (b30) newBadges.push(b30);
  }

  return { current_streak: currentStreak, longest_streak: longestStreak, newBadges };
}

module.exports = { awardBadge, updateStreakAndBadges, BADGE_DEFS };
