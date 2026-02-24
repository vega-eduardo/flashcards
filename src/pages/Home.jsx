import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Flame, Brain, Settings, Play, BookOpen, Sparkles, X, LogOut, Zap } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '../hooks/useAuth';
import { supabase, signOut, getDueCount, getStudyStats, getUserSettings, saveUserSettings } from '../lib/supabase';

export default function Home() {
    const navigate = useNavigate();
    const location = useLocation();
    const { user } = useAuth();

    // AI Settings
    const [apiKey, setApiKey] = useState('');
    const [provider, setProvider] = useState('anthropic');
    const [aiLevel, setAiLevel] = useState('b1');
    const [aiLength, setAiLength] = useState('medium');
    const [username, setUsername] = useState('');
    const [xp, setXp] = useState(0);

    // DB stats
    const [wordCount, setWordCount] = useState(null);
    const [dueCount, setDueCount] = useState(null);
    const [studyStats, setStudyStats] = useState({ streak: 0, todayReviewed: 0 });
    const [loading, setLoading] = useState(true);

    // UI states
    const [showSettings, setShowSettings] = useState(false);
    const [errorMsg, setErrorMsg] = useState('');
    const [sessionSize, setSessionSize] = useState(10);

    useEffect(() => {
        if (!user) return;
        if (location.state?.error) setErrorMsg(location.state.error);

        async function fetchAll() {
            try {
                // 1. Load settings from DB
                const settings = await getUserSettings(user.id);
                const loadedKey = settings.ai_key || '';
                const loadedProvider = settings.ai_provider || 'anthropic';
                const loadedLevel = settings.ai_level || 'b1';
                const loadedLength = settings.ai_length || 'medium';
                const loadedSize = settings.session_size || 10;
                setUsername(settings.username || '');
                setXp(settings.xp || 0);

                // One-time migration from localStorage (if user had keys stored there)
                if (!loadedKey) {
                    const legacyKey = localStorage.getItem('ai_key') || localStorage.getItem('anthropic_key') || '';
                    if (legacyKey) {
                        const migratedSettings = {
                            ai_key: legacyKey,
                            ai_provider: localStorage.getItem('ai_provider') || 'anthropic',
                            ai_level: localStorage.getItem('ai_level') || 'b1',
                            ai_length: localStorage.getItem('ai_length') || 'medium',
                            session_size: parseInt(localStorage.getItem('session_size') || '10'),
                            username: '',
                        };
                        await saveUserSettings(user.id, migratedSettings);
                        setApiKey(migratedSettings.ai_key);
                        setProvider(migratedSettings.ai_provider);
                        setAiLevel(migratedSettings.ai_level);
                        setAiLength(migratedSettings.ai_length);
                        setSessionSize(migratedSettings.session_size);
                        localStorage.removeItem('ai_key');
                        localStorage.removeItem('anthropic_key');
                        localStorage.removeItem('ai_provider');
                        localStorage.removeItem('ai_level');
                        localStorage.removeItem('ai_length');
                        localStorage.removeItem('session_size');
                    } else {
                        setApiKey('');
                        setProvider(loadedProvider);
                        setAiLevel(loadedLevel);
                        setAiLength(loadedLength);
                        setSessionSize(loadedSize);
                    }
                } else {
                    setApiKey(loadedKey);
                    setProvider(loadedProvider);
                    setAiLevel(loadedLevel);
                    setAiLength(loadedLength);
                    setSessionSize(loadedSize);
                }

                // 2. Fetch word and session counts
                const { count } = await supabase
                    .from('fc_words')
                    .select('id', { count: 'exact' })
                    .eq('user_id', user.id);
                setWordCount(count || 0);

                const due = await getDueCount(user.id);
                setDueCount(due);

                const stats = await getStudyStats(user.id);
                setStudyStats(stats);
            } catch (err) {
                console.error(err);
                setWordCount(0);
                setDueCount(0);
            } finally {
                setLoading(false);
            }
        }
        fetchAll();
    }, [user, location.state]);

    const saveSettings = async () => {
        try {
            await saveUserSettings(user.id, {
                ai_key: apiKey,
                ai_provider: provider,
                ai_level: aiLevel,
                ai_length: aiLength,
                session_size: sessionSize,
                username: username.trim() || null,
            });
        } catch (err) {
            console.error('Erro ao salvar configurações:', err);
        }
        setShowSettings(false);
    };

    const handleStart = () => {
        if (wordCount === 0) {
            setErrorMsg('Você não tem palavras. Adicione via "Vocabulário" ou "Importar CSV".');
            return;
        }
        if (!apiKey) {
            setErrorMsg('Por favor, configure sua API Key da IA nas Configurações.');
            setShowSettings(true);
            return;
        }
        setErrorMsg('');
        navigate(`/session?level=${aiLevel}&length=${aiLength}&size=${sessionSize}`);
    };

    const handleLogout = async () => {
        await signOut();
        navigate('/login');
    };

    return (
        <div className="animate-in" style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
            <header style={{ marginBottom: '2.5rem', textAlign: 'center' }}>
                {/* Logout button top-right */}
                <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '0.5rem' }}>
                    <button
                        onClick={handleLogout}
                        title="Sair"
                        style={{ background: 'none', border: 'none', color: 'var(--color-text-dim)', padding: '0.5rem', display: 'flex', cursor: 'pointer', borderRadius: '0.5rem' }}
                    >
                        <LogOut size={18} />
                    </button>
                </div>

                <motion.div
                    initial={{ scale: 0.8, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ type: 'spring' }}
                    style={{ marginBottom: '1rem' }}
                >
                    <div style={{ display: 'inline-flex', padding: '1rem', background: 'var(--color-surface)', borderRadius: '1rem', border: '1px solid var(--color-border)' }}>
                        <Brain size={40} color="var(--color-text)" />
                    </div>
                </motion.div>
                <h1 style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>
                    FlashContext
                </h1>
                <p style={{ color: 'var(--color-text-dim)', margin: '0 0 1.5rem', fontSize: '0.95rem' }}>
                    Aprenda inglês com contexto gerado por IA.
                </p>

                {/* Gamificação / Stats */}
                {!loading && (
                    <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap' }}>
                        <div style={{ padding: '0.4rem 0.8rem', background: 'var(--color-surface)', border: '1px solid var(--color-border)', borderRadius: '2rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                            <Flame size={16} color="#fb923c" />
                            <span style={{ fontSize: '0.85rem', fontWeight: 500 }}>{studyStats.streak} dias seguidos</span>
                        </div>
                        <div style={{ padding: '0.4rem 0.8rem', background: 'var(--color-surface)', border: '1px solid var(--color-border)', borderRadius: '2rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                            <Sparkles size={16} color="var(--color-success)" />
                            <span style={{ fontSize: '0.85rem', fontWeight: 500 }}>{studyStats.todayReviewed} revisadas hoje</span>
                        </div>
                        <div style={{ padding: '0.4rem 0.8rem', background: 'var(--color-surface)', border: '1px solid var(--color-border)', borderRadius: '2rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                            <Zap size={16} color="#a78bfa" />
                            <span style={{ fontSize: '0.85rem', fontWeight: 500 }}>{xp} XP</span>
                        </div>
                    </div>
                )}
            </header>

            <main style={{ width: '100%', maxWidth: '380px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                {errorMsg && (
                    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                        style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.2)', borderRadius: 'var(--radius-lg)', padding: '0.875rem 1rem', fontSize: '0.875rem', color: '#fca5a5' }}>
                        {errorMsg}
                    </motion.div>
                )}

                {/* Primary Action */}
                <div className="card" style={{ padding: '1.25rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
                        <div>
                            <div style={{ fontSize: '1.1rem', fontWeight: 600 }}>Próxima Sessão</div>
                            <div style={{ fontSize: '0.85rem', color: 'var(--color-text-dim)', marginTop: '0.2rem' }}>
                                {loading ? 'Carregando...' : dueCount > 0 ? (
                                    <span style={{ color: '#fca5a5' }}>{dueCount} palavras aguardando</span>
                                ) : wordCount > 0 ? (
                                    <span style={{ color: '#34d399' }}>Tudo em dia! Revise extras.</span>
                                ) : (
                                    <span>Nenhuma palavra cadastrada</span>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Session Size Selector */}
                    <div style={{ marginBottom: '1rem' }}>
                        <div style={{ fontSize: '0.8rem', color: 'var(--color-text-dim)', marginBottom: '0.5rem', fontWeight: 500 }}>Palavras por sessão</div>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.4rem' }}>
                            {[5, 10, 20, 30].map(n => (
                                <button
                                    key={n}
                                    onClick={() => setSessionSize(n)}
                                    className="btn-secondary"
                                    style={{
                                        padding: '0.4rem',
                                        fontSize: '0.85rem',
                                        fontWeight: 600,
                                        background: sessionSize === n ? 'var(--color-text)' : undefined,
                                        color: sessionSize === n ? 'var(--color-bg)' : undefined,
                                        borderColor: sessionSize === n ? 'var(--color-text)' : undefined,
                                    }}
                                >
                                    {n}
                                </button>
                            ))}
                        </div>
                    </div>

                    <button onClick={handleStart} className="btn-primary" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}>
                        <Play size={18} fill="currentColor" /> Iniciar Sessão
                    </button>
                </div>

                {/* Secondary Actions */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                    <button onClick={() => navigate('/manage')} className="btn-secondary" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', width: '100%' }}>
                        <BookOpen size={16} /> Gerenciar Vocabulário
                    </button>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                        <button onClick={() => navigate('/stats')} className="btn-secondary" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', borderColor: 'var(--color-primary)' }}>
                            Estatísticas
                        </button>
                        <button onClick={() => navigate('/leaderboard')} className="btn-secondary" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', borderColor: '#a78bfa', color: '#a78bfa' }}>
                            <Zap size={14} /> Ranking
                        </button>
                    </div>
                </div>

                {/* Settings Toggle */}
                <button
                    onClick={() => setShowSettings(true)}
                    style={{ background: 'none', border: 'none', color: 'var(--color-text-dim)', fontSize: '0.85rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', marginTop: '1rem', padding: '0.5rem' }}
                >
                    <Settings size={14} /> Preferências e API Key
                </button>
            </main>

            {/* Modal Settings */}
            <AnimatePresence>
                {showSettings && (
                    <div style={{ position: 'fixed', inset: 0, zIndex: 50, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1.5rem' }}>
                        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setShowSettings(false)}
                            style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)' }} />

                        <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
                            className="card" style={{ position: 'relative', width: '100%', maxWidth: '400px', padding: '1.5rem', zIndex: 51 }}>

                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                                <h3 style={{ margin: 0 }}>Preferências</h3>
                                <button onClick={() => setShowSettings(false)} style={{ background: 'none', border: 'none', color: 'var(--color-text-dim)', padding: 0 }}><X size={20} /></button>
                            </div>

                            <label className="text-sm text-dim" style={{ display: 'block', marginBottom: '0.5rem' }}>Nível de Inglês</label>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.5rem', marginBottom: '1.25rem' }}>
                                {[{ id: 'a1', label: 'Básico' }, { id: 'b1', label: 'Médio' }, { id: 'c1', label: 'Avançado' }].map(l => (
                                    <button key={l.id} onClick={() => setAiLevel(l.id)} className="btn-secondary" style={{ padding: '0.5rem', fontSize: '0.85rem', borderColor: aiLevel === l.id ? 'var(--color-text)' : undefined, color: aiLevel === l.id ? 'var(--color-bg)' : undefined, background: aiLevel === l.id ? 'var(--color-text)' : undefined }}>{l.label}</button>
                                ))}
                            </div>

                            <label className="text-sm text-dim" style={{ display: 'block', marginBottom: '0.5rem' }}>Tamanho da Frase</label>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.5rem', marginBottom: '1.5rem' }}>
                                {[{ id: 'short', label: 'Curta' }, { id: 'medium', label: 'Média' }, { id: 'long', label: 'Longa' }].map(l => (
                                    <button key={l.id} onClick={() => setAiLength(l.id)} className="btn-secondary" style={{ padding: '0.5rem', fontSize: '0.85rem', borderColor: aiLength === l.id ? 'var(--color-text)' : undefined, color: aiLength === l.id ? 'var(--color-bg)' : undefined, background: aiLength === l.id ? 'var(--color-text)' : undefined }}>{l.label}</button>
                                ))}
                            </div>

                            <label className="text-sm text-dim" style={{ display: 'block', marginBottom: '0.5rem' }}>Provedor de Inteligência</label>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', marginBottom: '1.25rem' }}>
                                <button onClick={() => setProvider('anthropic')} className="btn-secondary" style={{ padding: '0.5rem', fontSize: '0.85rem', borderColor: provider === 'anthropic' ? 'var(--color-text)' : undefined, color: provider === 'anthropic' ? 'var(--color-bg)' : undefined, background: provider === 'anthropic' ? 'var(--color-text)' : undefined }}>Anthropic</button>
                                <button onClick={() => setProvider('openai')} className="btn-secondary" style={{ padding: '0.5rem', fontSize: '0.85rem', borderColor: provider === 'openai' ? 'var(--color-text)' : undefined, color: provider === 'openai' ? 'var(--color-bg)' : undefined, background: provider === 'openai' ? 'var(--color-text)' : undefined }}>OpenAI</button>
                            </div>

                            <label className="text-sm text-dim" style={{ display: 'block', marginBottom: '0.5rem' }}>API Key</label>
                            <input type="password" className="input" placeholder="sk-..." value={apiKey} onChange={(e) => setApiKey(e.target.value)} style={{ marginBottom: '1.25rem' }} />

                            <label className="text-sm text-dim" style={{ display: 'block', marginBottom: '0.5rem' }}>Nome no Ranking</label>
                            <input type="text" className="input" placeholder="seu_apelido" value={username} onChange={(e) => setUsername(e.target.value)} style={{ marginBottom: '1.5rem' }} maxLength={30} />

                            <button onClick={saveSettings} className="btn-primary">Salvar e Fechar</button>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>
        </div>
    );
}
