import { useState, useEffect, useCallback } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { getDueWords, createSession, logAttempt, endSession, upsertProgress, getUserSettings, incrementXP, getStudyStats, getDetailedStats, awardAchievement } from '../lib/supabase';
import { generateSentence } from '../lib/ai';
import { dsr_calculate, getSrsLabel } from '../lib/srs';
import { motion, AnimatePresence } from 'framer-motion';
import { Loader2, Sparkles, LogOut, ArrowRight } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';

const RATINGS = [
    { rating: 1, label: 'Esqueci', color: '#f87171',  border: 'rgba(248,113,113,0.4)'  },
    { rating: 2, label: 'Difícil', color: '#fbbf24',  border: 'rgba(251,191,36,0.4)'   },
    { rating: 3, label: 'Bom',     color: '#34d399',  border: 'rgba(52,211,153,0.4)'   },
    { rating: 4, label: 'Fácil',   color: '#60a5fa',  border: 'rgba(96,165,250,0.4)'   },
];

const XP_BY_RATING = { 1: 1, 2: 5, 3: 10, 4: 15 };

export default function Session() {
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    const { user } = useAuth();

    const aiLevel = searchParams.get('level') || 'b1';
    const aiLength = searchParams.get('length') || 'medium';
    const sessionSize = parseInt(searchParams.get('size') || '10');

    const [queue, setQueue] = useState([]);
    const [currentIndex, setCurrentIndex] = useState(0);
    const [sessionData, setSessionData] = useState(null);
    const [loading, setLoading] = useState(true);

    const [cardState, setCardState] = useState('word'); // 'word' | 'sentence_loading' | 'sentence_ready' | 'revealed'
    const [currentSentence, setCurrentSentence] = useState('');
    const [recycledWords, setRecycledWords] = useState([]);
    const [stats, setStats] = useState({ correct: 0, total: 0 });

    const [apiKey, setApiKey] = useState('');
    const [provider, setProvider] = useState('anthropic');

    useEffect(() => {
        if (!user) return;
        async function init() {
            try {
                const settings = await getUserSettings(user.id);
                setApiKey(settings.ai_key || '');
                setProvider(settings.ai_provider || 'anthropic');

                const words = await getDueWords(user.id, sessionSize);
                if (words.length === 0) {
                    navigate('/', { state: { error: 'Nenhuma palavra encontrada para iniciar a sessão.' } });
                    return;
                }
                const session = await createSession(user.id, words.length);
                setQueue(words);
                setSessionData(session);
            } catch (err) {
                console.error(err);
                alert('Erro ao iniciar sessão. Verifique o console.');
            } finally {
                setLoading(false);
            }
        }
        init();
    }, [user, navigate]);

    const finishSession = useCallback(async (finalStats) => {
        if (sessionData) {
            await endSession(sessionData.id, finalStats.correct);
        }

        const newAchievements = [];
        try {
            const [studyStats, detailedStats] = await Promise.all([
                getStudyStats(user.id),
                getDetailedStats(user.id),
            ]);
            const checks = [
                { id: 'perfect_session', cond: finalStats.total > 0 && finalStats.correct === finalStats.total },
                { id: 'streak_7',        cond: studyStats.streak >= 7 },
                { id: 'streak_30',       cond: studyStats.streak >= 30 },
                { id: 'accuracy_80',     cond: detailedStats.accuracy >= 80 },
                { id: 'first_mastered',  cond: detailedStats.srsBuckets.mastered >= 1 },
                { id: 'mastered_50',     cond: detailedStats.srsBuckets.mastered >= 50 },
            ];
            for (const { id, cond } of checks) {
                if (cond) {
                    const isNew = await awardAchievement(user.id, id);
                    if (isNew) newAchievements.push(id);
                }
            }
        } catch (err) {
            console.error('Error checking achievements:', err);
        }

        navigate('/results', { state: { stats: finalStats, total: queue.length, newAchievements } });
    }, [sessionData, navigate, queue.length, user]);

    useEffect(() => {
        if (!loading && queue.length > 0 && currentIndex >= queue.length) {
            finishSession(stats);
        }
    }, [currentIndex, queue.length, loading, finishSession, stats]);

    const handleRequestSentence = async () => {
        if (!apiKey) {
            alert('Configure sua API Key nas configurações (Home).');
            return;
        }
        const wordObj = queue[currentIndex];
        setCardState('sentence_loading');
        try {
            const sentence = await generateSentence(provider, apiKey, wordObj.word, recycledWords, aiLevel, aiLength);
            setCurrentSentence(sentence);
            setCardState('sentence_ready');
        } catch (err) {
            console.error(err);
            setCurrentSentence(`Não foi possível gerar a frase para **${wordObj.word}**.`);
            setCardState('sentence_ready');
        }
    };

    const handleResult = async (rating) => {
        const wordObj = queue[currentIndex];
        const srsState = dsr_calculate(
            rating,
            wordObj.progress?.stability || null,
            wordObj.progress?.difficulty || null,
            wordObj.progress?.repetitions || 0
        );
        upsertProgress(user.id, wordObj.id, srsState);
        incrementXP(user.id, XP_BY_RATING[rating]);

        const isCorrect = rating > 1;
        const newRecycled = isCorrect ? recycledWords : [...recycledWords, wordObj.word];
        if (!isCorrect) setRecycledWords(newRecycled);

        const newStats = { correct: stats.correct + (isCorrect ? 1 : 0), total: stats.total + 1 };
        setStats(newStats);
        logAttempt(user.id, sessionData?.id, wordObj.id, currentSentence || null, newRecycled, isCorrect);

        if (!isCorrect || rating === 2) {
            setCardState('revealed');
        } else {
            advanceToNext();
        }
    };

    const advanceToNext = () => {
        setCurrentSentence('');
        setCardState('word');
        setCurrentIndex(prev => prev + 1);
    };

    if (loading) return (
        <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '60vh' }}>
            <Loader2 size={28} className="animate-spin" style={{ color: 'var(--color-text-dim)' }} />
        </div>
    );

    if (currentIndex >= queue.length) return null;

    const currentWord = queue[currentIndex];
    const progress = (currentIndex / queue.length) * 100;
    const srs = getSrsLabel(currentWord.progress);
    const isRevealed = cardState === 'revealed';

    return (
        <div style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            paddingTop: '0.75rem',
            width: '100%',
            maxWidth: '440px',
            margin: '0 auto',
        }}>
            {/* Header */}
            <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.75rem',
                marginBottom: '1rem',
                flexShrink: 0,
            }}>
                <button
                    onClick={() => finishSession(stats)}
                    title="Encerrar sessão"
                    style={{
                        background: 'none', border: 'none',
                        color: 'var(--color-text-dim)',
                        padding: '0.375rem',
                        display: 'flex', cursor: 'pointer',
                        borderRadius: '0.5rem',
                        flexShrink: 0,
                    }}
                >
                    <LogOut size={18} />
                </button>

                <div style={{ flex: 1 }}>
                    <div style={{ height: '4px', background: 'var(--color-surface-hover)', borderRadius: '2px', overflow: 'hidden' }}>
                        <motion.div
                            animate={{ width: `${progress}%` }}
                            transition={{ duration: 0.35, ease: 'easeOut' }}
                            style={{ height: '100%', background: 'var(--color-text)', borderRadius: '2px' }}
                        />
                    </div>
                </div>

                <span style={{ fontSize: '0.8rem', color: 'var(--color-text-dim)', fontWeight: 500, flexShrink: 0 }}>
                    {currentIndex + 1}<span style={{ opacity: 0.45 }}> / {queue.length}</span>
                </span>
            </div>

            {/* Card */}
            <AnimatePresence mode="wait">
                <motion.div
                    key={`${currentIndex}-${isRevealed ? 'r' : 'w'}`}
                    initial={{ opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -14 }}
                    transition={{ duration: 0.15, ease: 'easeOut' }}
                    style={{ flex: 1, display: 'flex', flexDirection: 'column' }}
                >
                    {/* Word area */}
                    <div style={{
                        flex: 1,
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        textAlign: 'center',
                        padding: '1rem 0',
                        gap: '1rem',
                        minHeight: '200px',
                    }}>
                        {/* SRS label */}
                        <span style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.3rem',
                            fontSize: '0.75rem',
                            padding: '0.25rem 0.7rem',
                            borderRadius: '2rem',
                            border: '1px solid var(--color-border)',
                            color: 'var(--color-text-dim)',
                        }}>
                            {srs.emoji} {srs.label}
                        </span>

                        {/* Word */}
                        <div style={{
                            fontSize: 'clamp(2rem, 10vw, 3.5rem)',
                            fontWeight: 700,
                            letterSpacing: '-0.03em',
                            lineHeight: 1.1,
                            color: 'var(--color-text)',
                            wordBreak: 'break-word',
                        }}>
                            {currentWord.word}
                        </div>

                        {/* Translation on reveal */}
                        <AnimatePresence>
                            {isRevealed && (
                                <motion.div
                                    initial={{ opacity: 0, y: 6 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ duration: 0.15 }}
                                    style={{
                                        color: '#f87171',
                                        fontSize: 'clamp(1rem, 4.5vw, 1.25rem)',
                                        fontWeight: 500,
                                    }}
                                >
                                    {currentWord.translation}
                                </motion.div>
                            )}
                        </AnimatePresence>

                        {/* Sentence */}
                        <AnimatePresence mode="wait">
                            {cardState === 'sentence_loading' && (
                                <motion.div
                                    key="loading"
                                    initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                                    style={{
                                        display: 'flex', alignItems: 'center', gap: '0.5rem',
                                        color: 'var(--color-text-dim)', fontSize: '0.85rem',
                                    }}
                                >
                                    <Loader2 size={14} className="animate-spin" /> Gerando contexto...
                                </motion.div>
                            )}
                            {(cardState === 'sentence_ready' || isRevealed) && currentSentence && (
                                <motion.div
                                    key="sentence"
                                    initial={{ opacity: 0, y: 6 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ duration: 0.2 }}
                                    style={{
                                        color: 'var(--color-text-dim)',
                                        fontSize: 'clamp(0.875rem, 3.5vw, 1.05rem)',
                                        lineHeight: 1.75,
                                        maxWidth: '92%',
                                    }}
                                >
                                    <HighlightBold text={currentSentence} />
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </div>

                    {/* Footer actions */}
                    <div style={{
                        paddingBottom: 'max(env(safe-area-inset-bottom), 1rem)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.5rem',
                        flexShrink: 0,
                    }}>
                        {/* Sentence helper button */}
                        {cardState === 'word' && apiKey && (
                            <button
                                onClick={handleRequestSentence}
                                style={{
                                    background: 'none',
                                    border: '1px solid var(--color-border)',
                                    borderRadius: '0.75rem',
                                    color: 'var(--color-text-dim)',
                                    fontSize: '0.8rem',
                                    padding: '0.55rem',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    gap: '0.4rem',
                                    cursor: 'pointer',
                                    width: '100%',
                                    transition: 'border-color 0.15s, color 0.15s',
                                }}
                            >
                                <Sparkles size={13} /> Frase de apoio
                            </button>
                        )}

                        {/* Advance or Rating */}
                        {isRevealed ? (
                            <button
                                onClick={advanceToNext}
                                className="btn-primary"
                                style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '0.5rem' }}
                            >
                                Continuar <ArrowRight size={16} />
                            </button>
                        ) : (
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.5rem' }}>
                                {RATINGS.map(({ rating, label, color, border }) => (
                                    <button
                                        key={rating}
                                        onClick={() => handleResult(rating)}
                                        disabled={cardState === 'sentence_loading'}
                                        style={{
                                            minHeight: '52px',
                                            padding: '0',
                                            border: `1px solid ${border}`,
                                            borderRadius: '0.875rem',
                                            background: 'transparent',
                                            color,
                                            fontWeight: 600,
                                            fontSize: 'clamp(0.75rem, 2.8vw, 0.875rem)',
                                            cursor: cardState === 'sentence_loading' ? 'not-allowed' : 'pointer',
                                            opacity: cardState === 'sentence_loading' ? 0.45 : 1,
                                            transition: 'opacity 0.12s, background 0.12s',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                        }}
                                    >
                                        {label}
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>
                </motion.div>
            </AnimatePresence>
        </div>
    );
}

function HighlightBold({ text }) {
    if (!text) return null;
    const parts = text.split(/(\*\*.*?\*\*)/g);
    return (
        <span>
            {parts.map((part, i) => {
                if (part.startsWith('**') && part.endsWith('**')) {
                    return <span key={i} style={{ color: 'var(--color-text)', fontWeight: 600 }}>{part.slice(2, -2)}</span>;
                }
                return part;
            })}
        </span>
    );
}
