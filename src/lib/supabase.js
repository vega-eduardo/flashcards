import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://hetycmhvakfffqnaecgy.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhldHljbWh2YWtmZmZxbmFlY2d5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njk0MzQ0NTIsImV4cCI6MjA4NTAxMDQ1Mn0.OvUTny3bxJ5mBEw4ExlHdcs4LwDH-D8cP726pAMJyz4';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// ─── AUTH ────────────────────────────────────────────────────────────────────

export async function signIn(email, password) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return data.user;
}

export async function signUp(email, password) {
  const { data, error } = await supabase.auth.signUp({ email, password });
  if (error) throw error;
  return data.user;
}

export async function signOut() {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

// ─── USER SETTINGS ───────────────────────────────────────────────────────────

export async function getUserSettings(userId) {
  const { data, error } = await supabase
    .from('user_settings')
    .select('*')
    .eq('user_id', userId)
    .single();

  if (error && error.code !== 'PGRST116') {
    console.error('Error loading settings:', error);
  }

  return data || {
    ai_key: '',
    ai_provider: 'anthropic',
    ai_level: 'b1',
    ai_length: 'medium',
    session_size: 10,
    username: '',
    xp: 0,
  };
}

export async function saveUserSettings(userId, settings) {
  const { error } = await supabase
    .from('user_settings')
    .upsert({
      user_id: userId,
      ai_key: settings.ai_key,
      ai_provider: settings.ai_provider,
      ai_level: settings.ai_level,
      ai_length: settings.ai_length,
      session_size: settings.session_size,
      username: settings.username ?? null,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'user_id' });

  if (error) throw error;
}

// ─── WORDS ────────────────────────────────────────────────────────────────────

export async function getDueWords(userId, limit = 10) {
  const { data, error } = await supabase
    .from('fc_words')
    .select('*, fc_word_progress(*)')
    .eq('user_id', userId);

  if (error) throw error;

  const now = new Date();

  const parsed = data.map(item => {
    const progress = Array.isArray(item.fc_word_progress) ? item.fc_word_progress[0] : item.fc_word_progress;
    return { ...item, progress: progress || null };
  });

  const due = [], novel = [], future = [];

  for (const item of parsed) {
    if (!item.progress) {
      novel.push(item);
    } else {
      const nextReview = new Date(item.progress.next_review_at);
      if (nextReview <= now) {
        due.push(item);
      } else {
        future.push(item);
      }
    }
  }

  due.sort((a, b) => new Date(a.progress.next_review_at) - new Date(b.progress.next_review_at));
  novel.sort(() => 0.5 - Math.random());
  future.sort((a, b) => new Date(a.progress.next_review_at) - new Date(b.progress.next_review_at));

  return [...due, ...novel, ...future].slice(0, limit);
}

export async function getDueCount(userId) {
  const { data, error } = await supabase
    .from('fc_words')
    .select('id, fc_word_progress(next_review_at)')
    .eq('user_id', userId);

  if (error) return 0;

  const now = new Date();
  let count = 0;
  for (const item of data) {
    const progress = Array.isArray(item.fc_word_progress) ? item.fc_word_progress[0] : item.fc_word_progress;
    if (!progress || new Date(progress.next_review_at) <= now) count++;
  }
  return count;
}

export async function getAllWords(userId) {
  const { data, error } = await supabase
    .from('fc_words')
    .select('*, fc_word_progress(*)')
    .eq('user_id', userId)
    .order('word', { ascending: true });

  if (error) throw error;

  return data.map(item => {
    const progress = Array.isArray(item.fc_word_progress) ? item.fc_word_progress[0] : item.fc_word_progress;
    return { ...item, progress: progress || null };
  });
}

export async function addWord(userId, word, translation) {
  const { data, error } = await supabase
    .from('fc_words')
    .insert([{ user_id: userId, word, translation }])
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function addWords(userId, wordsArray) {
  const rows = wordsArray.map(w => ({ ...w, user_id: userId }));
  const { data, error } = await supabase
    .from('fc_words')
    .insert(rows)
    .select();

  if (error) throw error;
  return data;
}

export async function deleteWord(id) {
  const { error } = await supabase.from('fc_words').delete().eq('id', id);
  if (error) throw error;
}

// ─── PROGRESS ─────────────────────────────────────────────────────────────────

export async function upsertProgress(userId, wordId, srsData) {
  const { data: existing } = await supabase
    .from('fc_word_progress')
    .select('*')
    .eq('word_id', wordId)
    .eq('user_id', userId)
    .single();

  const payload = {
    user_id: userId,
    word_id: wordId,
    repetitions: srsData.repetitions,
    ease_factor: 2.5,
    stability: srsData.stability,
    difficulty: srsData.difficulty,
    interval_days: srsData.intervalDays,
    next_review_at: srsData.nextReviewAt.toISOString(),
    last_reviewed_at: new Date().toISOString(),
    total_attempts: existing ? existing.total_attempts + 1 : 1,
    total_correct: existing
      ? existing.total_correct + (srsData.repetitions > 0 ? 1 : 0)
      : (srsData.repetitions > 0 ? 1 : 0),
  };

  if (existing) {
    const { error } = await supabase.from('fc_word_progress').update(payload).eq('id', existing.id);
    if (error) console.error('Error updating progress:', error);
  } else {
    const { error } = await supabase.from('fc_word_progress').insert([payload]);
    if (error) console.error('Error inserting progress:', error);
  }
}

// ─── SESSIONS ─────────────────────────────────────────────────────────────────

export async function createSession(userId, wordsCount) {
  const { data, error } = await supabase
    .from('fc_sessions')
    .insert([{ user_id: userId, words_count: wordsCount, started_at: new Date() }])
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function endSession(sessionId, correctCount) {
  const { error } = await supabase
    .from('fc_sessions')
    .update({ ended_at: new Date(), correct_count: correctCount })
    .eq('id', sessionId);

  if (error) console.error('Error ending session:', error);
}

export async function logAttempt(userId, sessionId, wordId, sentence, recycledWords, isCorrect) {
  const { error } = await supabase
    .from('fc_attempts')
    .insert([{
      user_id: userId,
      session_id: sessionId,
      word_id: wordId,
      generated_sentence: sentence,
      recycled_words: recycledWords,
      is_correct: isCorrect,
      attempted_at: new Date(),
    }]);

  if (error) console.error('Error logging attempt:', error);
}

// ─── STATS ────────────────────────────────────────────────────────────────────

export async function getStudyStats(userId) {
  const { data: sessions, error } = await supabase
    .from('fc_sessions')
    .select('started_at')
    .eq('user_id', userId)
    .order('started_at', { ascending: false });

  if (error || !sessions || sessions.length === 0) return { streak: 0, todayReviewed: 0 };

  const studyDays = [...new Set(sessions.map(s => new Date(s.started_at).toDateString()))];

  let streak = 0;
  let cursor = new Date();
  if (!studyDays.includes(cursor.toDateString())) cursor.setDate(cursor.getDate() - 1);
  while (studyDays.includes(cursor.toDateString())) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }

  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  const { count: todayReviewed } = await supabase
    .from('fc_attempts')
    .select('*', { count: 'exact', head: true })
    .eq('user_id', userId)
    .gte('attempted_at', startOfDay.toISOString());

  return { streak, todayReviewed: todayReviewed || 0 };
}

export async function getDetailedStats(userId) {
  const { data: progressData } = await supabase
    .from('fc_word_progress')
    .select('total_attempts, total_correct, interval_days, stability')
    .eq('user_id', userId);

  let totalAttempts = 0;
  let totalCorrect = 0;
  let srsBuckets = { novel: 0, learning: 0, reviewing: 0, mastered: 0 };

  if (progressData) {
    for (const p of progressData) {
      totalAttempts += p.total_attempts || 0;
      totalCorrect += p.total_correct || 0;

      const interval = p.stability || p.interval_days || 0;
      if (interval >= 21) srsBuckets.mastered++;
      else if (interval >= 7) srsBuckets.reviewing++;
      else srsBuckets.learning++;
    }
  }

  const { count: totalWords } = await supabase
    .from('fc_words')
    .select('*', { count: 'exact', head: true })
    .eq('user_id', userId);

  const novelWords = (totalWords || 0) - (srsBuckets.learning + srsBuckets.reviewing + srsBuckets.mastered);
  if (novelWords > 0) srsBuckets.novel = novelWords;

  const accuracy = totalAttempts > 0 ? Math.round((totalCorrect / totalAttempts) * 100) : 0;

  const startOf7DaysAgo = new Date();
  startOf7DaysAgo.setDate(startOf7DaysAgo.getDate() - 6);
  startOf7DaysAgo.setHours(0, 0, 0, 0);

  const { data: recentAttempts } = await supabase
    .from('fc_attempts')
    .select('attempted_at')
    .eq('user_id', userId)
    .gte('attempted_at', startOf7DaysAgo.toISOString());

  const dailyActivity = {};
  for (let i = 0; i < 7; i++) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    dailyActivity[d.toDateString()] = { date: d.toISOString(), count: 0 };
  }

  if (recentAttempts) {
    for (const att of recentAttempts) {
      const dateStr = new Date(att.attempted_at).toDateString();
      if (dailyActivity[dateStr]) dailyActivity[dateStr].count++;
    }
  }

  const history = Object.values(dailyActivity).sort((a, b) => new Date(a.date) - new Date(b.date));

  return { totalWords: totalWords || 0, accuracy, srsBuckets, history };
}

// ─── GAMIFICATION ─────────────────────────────────────────────────────────────

export async function incrementXP(userId, points) {
  const { error } = await supabase.rpc('increment_xp', {
    target_user_id: userId,
    points,
  });
  if (error) console.error('Error incrementing XP:', error);
}

export async function getMyAchievements(userId) {
  const { data, error } = await supabase
    .from('user_achievements')
    .select('achievement_id, earned_at')
    .eq('user_id', userId);

  if (error) {
    console.error('Error loading achievements:', error);
    return [];
  }
  return data || [];
}

export async function awardAchievement(userId, achievementId) {
  const { error } = await supabase
    .from('user_achievements')
    .insert([{ user_id: userId, achievement_id: achievementId }]);

  // Ignore duplicate (already earned)
  if (error && error.code !== '23505') {
    console.error('Error awarding achievement:', error);
  }
  return !error || error.code === '23505';
}

export async function getLeaderboard() {
  const { data, error } = await supabase.rpc('get_leaderboard');
  if (error) {
    console.error('Error loading leaderboard:', error);
    return [];
  }
  return data || [];
}
