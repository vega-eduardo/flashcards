import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { getDetailedStats, getMyAchievements } from '../lib/supabase';
import { motion } from 'framer-motion';
import { ArrowLeft, Target, Book, Brain, Loader2, Award, Calendar } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { ACHIEVEMENTS } from '../lib/achievements';

export default function Stats() {
    const navigate = useNavigate();
    const { user } = useAuth();
    const [stats, setStats] = useState(null);
    const [earnedIds, setEarnedIds] = useState(new Set());
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (!user) return;
        async function fetchStats() {
            try {
                const [data, achievements] = await Promise.all([
                    getDetailedStats(user.id),
                    getMyAchievements(user.id),
                ]);
                setStats(data);
                setEarnedIds(new Set(achievements.map(a => a.achievement_id)));
            } catch (err) {
                console.error(err);
            } finally {
                setLoading(false);
            }
        }
        fetchStats();
    }, [user]);

    return (
        <div className="animate-in" style={{ flex: 1, display: 'flex', flexDirection: 'column', paddingTop: '1rem', width: '100%', maxWidth: '560px', margin: '0 auto' }}>

            {/* Header */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '2rem' }}>
                <button
                    onClick={() => navigate('/')}
                    style={{ background: 'none', border: 'none', color: 'var(--color-text)', padding: '0.5rem', borderRadius: '0.5rem', display: 'flex', alignItems: 'center', cursor: 'pointer' }}
                >
                    <ArrowLeft size={20} />
                </button>
                <div style={{ flex: 1 }}>
                    <h1 style={{ margin: 0, fontSize: '1.25rem' }}>Estatísticas de Aprendizado</h1>
                    <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--color-text-dim)' }}>Seu progresso do algoritmo DSR</p>
                </div>
            </div>

            {loading ? (
                <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <Loader2 className="animate-spin text-dim" size={32} />
                </div>
            ) : !stats ? (
                <div style={{ textAlign: 'center', color: 'var(--color-text-dim)', padding: '2rem' }}>
                    Erro ao carregar os dados.
                </div>
            ) : (
                <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>

                    {/* Top Stats */}
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                        <div className="card" style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
                            <Book size={24} color="var(--color-primary)" style={{ marginBottom: '0.5rem' }} />
                            <div style={{ fontSize: '2rem', fontWeight: 700, color: 'var(--color-text)' }}>{stats.totalWords}</div>
                            <div style={{ fontSize: '0.85rem', color: 'var(--color-text-dim)' }}>Palavras Totais</div>
                        </div>
                        <div className="card" style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
                            <Target size={24} color="var(--color-success)" style={{ marginBottom: '0.5rem' }} />
                            <div style={{ fontSize: '2rem', fontWeight: 700, color: 'var(--color-text)' }}>{stats.accuracy}%</div>
                            <div style={{ fontSize: '0.85rem', color: 'var(--color-text-dim)' }}>Precisão Global</div>
                        </div>
                    </div>

                    {/* Funnel: SRS Buckets */}
                    <div className="card" style={{ padding: '1.5rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1.5rem' }}>
                            <Brain size={18} color="var(--color-text-dim)" />
                            <h2 style={{ fontSize: '1rem', margin: 0 }}>Distribuição da Memória</h2>
                        </div>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                            <BucketRow label="Novas" count={stats.srsBuckets.novel} total={stats.totalWords} color="#64748b" />
                            <BucketRow label="Aprendendo" count={stats.srsBuckets.learning} total={stats.totalWords} color="#3b82f6" />
                            <BucketRow label="Revisando" count={stats.srsBuckets.reviewing} total={stats.totalWords} color="#8b5cf6" />
                            <BucketRow label="Consolidadas" count={stats.srsBuckets.mastered} total={stats.totalWords} color="#10b981" />
                        </div>
                    </div>

                    {/* Chart: Activity (7 Days) */}
                    <div className="card" style={{ padding: '1.5rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1.5rem' }}>
                            <Calendar size={18} color="var(--color-text-dim)" />
                            <h2 style={{ fontSize: '1rem', margin: 0 }}>Revisões (Últimos 7 dias)</h2>
                        </div>
                        <ActivityChart history={stats.history} />
                    </div>

                    {/* Achievements */}
                    <div className="card" style={{ padding: '1.5rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1.5rem' }}>
                            <Award size={18} color="var(--color-text-dim)" />
                            <h2 style={{ fontSize: '1rem', margin: 0 }}>Conquistas</h2>
                            <span style={{ marginLeft: 'auto', fontSize: '0.8rem', color: 'var(--color-text-dim)' }}>
                                {earnedIds.size} / {ACHIEVEMENTS.length}
                            </span>
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.75rem' }}>
                            {ACHIEVEMENTS.map(a => {
                                const earned = earnedIds.has(a.id);
                                return (
                                    <div key={a.id} title={a.desc} style={{
                                        display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.4rem',
                                        padding: '0.75rem 0.5rem', borderRadius: '0.75rem',
                                        background: 'var(--color-surface)', border: '1px solid var(--color-border)',
                                        opacity: earned ? 1 : 0.35, transition: 'opacity 0.2s',
                                    }}>
                                        <span style={{ fontSize: '1.6rem', lineHeight: 1 }}>{a.emoji}</span>
                                        <span style={{ fontSize: '0.72rem', fontWeight: 600, textAlign: 'center', lineHeight: 1.3, color: 'var(--color-text)' }}>{a.title}</span>
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                </motion.div>
            )}
        </div>
    );
}

// Subcomponents
function BucketRow({ label, count, total, color }) {
    const percentage = total > 0 ? Math.round((count / total) * 100) : 0;

    return (
        <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.85rem', marginBottom: '0.5rem' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', color: 'var(--color-text)', fontWeight: 500 }}>
                    <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: color, flexShrink: 0 }} />
                    {label}
                </span>
                <span style={{ color: 'var(--color-text-dim)', fontSize: '0.8rem' }}>
                    {count} <span style={{ opacity: 0.6 }}>({percentage}%)</span>
                </span>
            </div>
            <div style={{ height: '5px', backgroundColor: 'var(--color-surface-hover)', borderRadius: '3px', overflow: 'hidden' }}>
                <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${percentage}%` }}
                    transition={{ duration: 0.9, ease: 'easeOut' }}
                    style={{ height: '100%', backgroundColor: color }}
                />
            </div>
        </div>
    );
}

function ActivityChart({ history }) {
    const maxCount = Math.max(...history.map(d => d.count), 1); // At least 1 to avoid division by zero
    const dates = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
    const BAR_AREA_HEIGHT = 100; // px — fixed height for the bar column itself

    return (
        <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: '0.4rem' }}>
            {history.map((day, idx) => {
                const barPx = Math.max(Math.round((day.count / maxCount) * BAR_AREA_HEIGHT), day.count > 0 ? 4 : 0);
                const isToday = idx === history.length - 1;
                const dateObj = new Date(day.date);
                const dayLabel = isToday ? 'Hoje' : dates[dateObj.getDay()];

                return (
                    <div key={idx} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0' }}>

                        {/* Count label above bar */}
                        <div style={{
                            fontSize: '0.7rem', fontWeight: 600, marginBottom: '4px',
                            color: day.count > 0 ? (isToday ? 'var(--color-primary)' : 'var(--color-text)') : 'transparent',
                            height: '14px', lineHeight: '14px'
                        }}>
                            {day.count}
                        </div>

                        {/* Bar container with fixed height */}
                        <div style={{
                            width: '100%',
                            height: `${BAR_AREA_HEIGHT}px`,
                            display: 'flex',
                            flexDirection: 'column',
                            justifyContent: 'flex-end',
                        }}>
                            <motion.div
                                initial={{ height: 0 }}
                                animate={{ height: `${barPx}px` }}
                                transition={{ duration: 0.7, delay: idx * 0.07, ease: 'easeOut' }}
                                style={{
                                    width: '100%',
                                    backgroundColor: isToday ? 'var(--color-primary)' : 'var(--color-border)',
                                    borderRadius: '3px 3px 2px 2px',
                                    minHeight: day.count > 0 ? '4px' : '0'
                                }}
                            />
                        </div>

                        {/* X-Axis Label */}
                        <div style={{
                            fontSize: '0.65rem', marginTop: '6px',
                            color: isToday ? 'var(--color-primary)' : 'var(--color-text-dim)',
                            fontWeight: isToday ? 600 : 400
                        }}>
                            {dayLabel}
                        </div>
                    </div>
                );
            })}
        </div>
    );
}
