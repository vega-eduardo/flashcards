import { useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Home, RotateCcw } from 'lucide-react';
import confetti from 'canvas-confetti';
import { useEffect } from 'react';
import { ACHIEVEMENTS } from '../lib/achievements';

export default function Results() {
    const { state } = useLocation();
    const navigate = useNavigate();

    const stats = state?.stats || { correct: 0, total: 0 };
    const newAchievements = state?.newAchievements || [];
    const percentage = stats.total > 0 ? Math.round((stats.correct / stats.total) * 100) : 0;

    const isPerfect = stats.total > 0 && stats.correct === stats.total;
    const isGood = percentage > 70;

    useEffect(() => {
        if (isGood) {
            confetti({
                particleCount: isPerfect ? 160 : 100,
                spread: isPerfect ? 90 : 70,
                origin: { y: 0.55 },
                colors: ['#fafafa', '#a1a1aa', '#10b981', '#8b5cf6'],
            });
        }
    }, [isGood, isPerfect]);

    const emoji = isPerfect ? '🏆' : isGood ? '⭐' : '📚';
    const heading = isPerfect ? 'Sessão Perfeita!' : isGood ? 'Ótimo Trabalho!' : 'Sessão Concluída';
    const sub = isPerfect
        ? 'Você acertou tudo. Incrível!'
        : isGood
        ? 'Excelente desempenho nesta rodada.'
        : 'Continue praticando para evoluir.';

    return (
        <div className="animate-in" style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1rem 0',
        }}>
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, ease: 'easeOut' }}
                style={{
                    width: '100%',
                    maxWidth: '400px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '1rem',
                }}
            >
                {/* Main card */}
                <div className="card" style={{ padding: 'clamp(1.5rem, 5vw, 2.5rem)', textAlign: 'center' }}>

                    {/* Emoji */}
                    <motion.div
                        initial={{ scale: 0.5, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        transition={{ type: 'spring', delay: 0.05, damping: 12 }}
                        style={{ fontSize: 'clamp(3rem, 12vw, 4rem)', lineHeight: 1, marginBottom: '1rem' }}
                    >
                        {emoji}
                    </motion.div>

                    <h1 style={{ fontSize: 'clamp(1.4rem, 5vw, 1.75rem)', marginBottom: '0.375rem', color: 'var(--color-text)' }}>
                        {heading}
                    </h1>
                    <p style={{ color: 'var(--color-text-dim)', fontSize: '0.9rem', marginBottom: '1.75rem' }}>
                        {sub}
                    </p>

                    {/* Stats */}
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.625rem', marginBottom: '1.75rem' }}>
                        <StatBox value={stats.correct} label="Acertos" color="#34d399" />
                        <StatBox value={stats.total - stats.correct} label="Erros" color="#f87171" />
                        <StatBox value={`${percentage}%`} label="Precisão" color={isGood ? '#34d399' : 'var(--color-text)'} />
                    </div>

                    {/* Actions */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.625rem' }}>
                        <button
                            onClick={() => navigate('/')}
                            className="btn-primary"
                            style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '0.5rem' }}
                        >
                            <Home size={16} /> Voltar ao Início
                        </button>
                        <button
                            onClick={() => navigate(-2)}
                            className="btn-secondary"
                            style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '0.5rem' }}
                        >
                            <RotateCcw size={14} /> Nova Sessão
                        </button>
                    </div>
                </div>

                {/* New achievements */}
                {newAchievements.length > 0 && (
                    <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.3 }}
                        className="card"
                        style={{ padding: '1.25rem' }}
                    >
                        <div style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--color-text-dim)', marginBottom: '0.875rem', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                            Conquistas desbloqueadas
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.625rem' }}>
                            {newAchievements.map(id => {
                                const a = ACHIEVEMENTS.find(x => x.id === id);
                                if (!a) return null;
                                return (
                                    <motion.div
                                        key={id}
                                        initial={{ opacity: 0, x: -8 }}
                                        animate={{ opacity: 1, x: 0 }}
                                        style={{
                                            display: 'flex', alignItems: 'center', gap: '0.75rem',
                                            padding: '0.75rem',
                                            borderRadius: '0.75rem',
                                            background: 'rgba(167,139,250,0.08)',
                                            border: '1px solid rgba(167,139,250,0.2)',
                                        }}
                                    >
                                        <span style={{ fontSize: '1.5rem', lineHeight: 1, flexShrink: 0 }}>{a.emoji}</span>
                                        <div>
                                            <div style={{ fontWeight: 600, fontSize: '0.875rem' }}>{a.title}</div>
                                            <div style={{ fontSize: '0.78rem', color: 'var(--color-text-dim)' }}>{a.desc}</div>
                                        </div>
                                    </motion.div>
                                );
                            })}
                        </div>
                    </motion.div>
                )}
            </motion.div>
        </div>
    );
}

function StatBox({ value, label, color }) {
    return (
        <div style={{
            background: 'var(--color-bg)',
            padding: 'clamp(0.75rem, 2vw, 1.25rem)',
            borderRadius: '0.875rem',
            border: '1px solid var(--color-border)',
        }}>
            <div style={{ fontSize: 'clamp(1.5rem, 6vw, 2.25rem)', fontWeight: 700, color, lineHeight: 1, marginBottom: '0.25rem' }}>
                {value}
            </div>
            <div style={{ fontSize: '0.78rem', color: 'var(--color-text-dim)' }}>{label}</div>
        </div>
    );
}
