import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { getLeaderboard, getUserSettings } from '../lib/supabase';
import { motion } from 'framer-motion';
import { ArrowLeft, Zap, Trophy, Loader2 } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';

const MEDAL = { 1: '🥇', 2: '🥈', 3: '🥉' };

export default function Leaderboard() {
    const navigate = useNavigate();
    const { user } = useAuth();
    const [rows, setRows] = useState([]);
    const [myUsername, setMyUsername] = useState('');
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (!user) return;
        async function fetchData() {
            try {
                const [leaderboard, settings] = await Promise.all([
                    getLeaderboard(),
                    getUserSettings(user.id),
                ]);
                setRows(leaderboard);
                setMyUsername(settings.username || '');
            } catch (err) {
                console.error(err);
            } finally {
                setLoading(false);
            }
        }
        fetchData();
    }, [user]);

    return (
        <div className="animate-in" style={{ flex: 1, display: 'flex', flexDirection: 'column', paddingTop: '1rem', width: '100%', maxWidth: '480px', margin: '0 auto' }}>

            {/* Header */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '2rem' }}>
                <button
                    onClick={() => navigate('/')}
                    style={{ background: 'none', border: 'none', color: 'var(--color-text)', padding: '0.5rem', borderRadius: '0.5rem', display: 'flex', alignItems: 'center', cursor: 'pointer' }}
                >
                    <ArrowLeft size={20} />
                </button>
                <div style={{ flex: 1 }}>
                    <h1 style={{ margin: 0, fontSize: '1.25rem' }}>Ranking Global</h1>
                    <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--color-text-dim)' }}>Top 50 por XP acumulado</p>
                </div>
                <Zap size={20} color="#a78bfa" />
            </div>

            {loading ? (
                <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <Loader2 className="animate-spin text-dim" size={32} />
                </div>
            ) : rows.length === 0 ? (
                <div className="card" style={{ padding: '2rem', textAlign: 'center' }}>
                    <Trophy size={32} color="var(--color-text-dim)" style={{ marginBottom: '1rem' }} />
                    <p style={{ color: 'var(--color-text-dim)', margin: 0 }}>
                        Nenhum usuário no ranking ainda.<br />
                        Defina seu nome nas <strong>Preferências</strong> para aparecer aqui!
                    </p>
                </div>
            ) : (
                <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    {rows.map((row, idx) => {
                        const isMe = row.username === myUsername && myUsername !== '';
                        const rank = Number(row.rank);
                        return (
                            <motion.div
                                key={row.username}
                                initial={{ opacity: 0, x: -10 }}
                                animate={{ opacity: 1, x: 0 }}
                                transition={{ delay: idx * 0.04 }}
                                style={{
                                    display: 'flex', alignItems: 'center', gap: '1rem',
                                    padding: '0.875rem 1rem', borderRadius: '0.875rem',
                                    background: isMe ? 'rgba(167,139,250,0.12)' : 'var(--color-surface)',
                                    border: `1px solid ${isMe ? 'rgba(167,139,250,0.5)' : 'var(--color-border)'}`,
                                }}
                            >
                                {/* Rank */}
                                <div style={{ width: '2rem', textAlign: 'center', flexShrink: 0 }}>
                                    {MEDAL[rank] ? (
                                        <span style={{ fontSize: '1.25rem' }}>{MEDAL[rank]}</span>
                                    ) : (
                                        <span style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--color-text-dim)' }}>#{rank}</span>
                                    )}
                                </div>

                                {/* Username */}
                                <div style={{ flex: 1, fontWeight: isMe ? 600 : 400, color: isMe ? '#c4b5fd' : 'var(--color-text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                    {row.username}
                                    {isMe && <span style={{ fontSize: '0.75rem', color: '#a78bfa', marginLeft: '0.5rem' }}>você</span>}
                                </div>

                                {/* XP */}
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', flexShrink: 0 }}>
                                    <Zap size={14} color="#a78bfa" />
                                    <span style={{ fontWeight: 600, fontSize: '0.9rem', color: isMe ? '#c4b5fd' : 'var(--color-text)' }}>
                                        {row.xp.toLocaleString('pt-BR')}
                                    </span>
                                </div>
                            </motion.div>
                        );
                    })}
                </motion.div>
            )}

            {/* Prompt to set username if not set */}
            {!loading && myUsername === '' && (
                <div style={{ marginTop: '1.5rem', padding: '1rem', borderRadius: '0.875rem', background: 'rgba(167,139,250,0.08)', border: '1px solid rgba(167,139,250,0.2)', textAlign: 'center', fontSize: '0.875rem', color: 'var(--color-text-dim)' }}>
                    Defina seu <strong style={{ color: '#c4b5fd' }}>Nome no Ranking</strong> em Preferências para entrar no placar.
                </div>
            )}
        </div>
    );
}
