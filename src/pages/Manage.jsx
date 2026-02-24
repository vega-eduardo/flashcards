import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { getAllWords, addWord, addWords, deleteWord, getUserSettings, awardAchievement } from '../lib/supabase';
import { getSrsLabel, formatInterval } from '../lib/srs';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '../hooks/useAuth';
import { ArrowLeft, Plus, Trash2, Loader2, BookOpen, Brain, FileText, CheckCircle2, Upload, AlertCircle, Sparkles } from 'lucide-react';
import { generateWords } from '../lib/ai';

// --- Helper Helper para CSV Import ---
function parseCSV(text) {
    const lines = text.trim().split(/\r?\n/);
    if (lines.length === 0) return { words: [], errors: [] };
    const errors = [];
    const words = [];
    const firstLine = lines[0].toLowerCase();
    const hasHeader = firstLine.includes('word') || firstLine.includes('translation');
    const dataLines = hasHeader ? lines.slice(1) : lines;

    dataLines.forEach((line, idx) => {
        const lineNum = hasHeader ? idx + 2 : idx + 1;
        if (!line.trim()) return;
        const parts = line.split(/[,;]/).map(p => p.trim().replace(/^["']|["']$/g, ''));
        if (parts.length < 2) {
            errors.push(`Linha ${lineNum}: precisa de word e translation`);
            return;
        }
        const [word, translation] = parts;
        if (!word || !translation) {
            errors.push(`Linha ${lineNum}: word ou translation vazio`);
            return;
        }
        words.push({ word, translation });
    });
    return { words, errors };
}

export default function Manage() {
    const navigate = useNavigate();
    const { user } = useAuth();
    const [words, setWords] = useState([]);
    const [loading, setLoading] = useState(true);
    const [deletingId, setDeletingId] = useState(null);
    const [aiSettings, setAiSettings] = useState({ ai_key: '', ai_provider: 'anthropic', ai_level: 'b1' });

    // Gestão das Abas de Inserção
    const [showPanels, setShowPanels] = useState(false);
    const [activeTab, setActiveTab] = useState('manual'); // 'manual' | 'csv' | 'ai'

    const fetchWords = async () => {
        if (!user) return;
        setLoading(true);
        try {
            const data = await getAllWords(user.id);
            setWords(data);
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (!user) return;
        fetchWords();
        getUserSettings(user.id).then(s => setAiSettings({ ai_key: s.ai_key || '', ai_provider: s.ai_provider || 'anthropic', ai_level: s.ai_level || 'b1' }));
    }, [user]);

    const closePanelsAndRefresh = async () => {
        setShowPanels(false);
        if (!user) return;
        setLoading(true);
        try {
            const data = await getAllWords(user.id);
            setWords(data);
            const count = data.length;
            if (count >= 1)   awardAchievement(user.id, 'first_word');
            if (count >= 50)  awardAchievement(user.id, 'words_50');
            if (count >= 100) awardAchievement(user.id, 'words_100');
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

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
                    <h1 style={{ margin: 0, fontSize: '1.25rem' }}>Vocabulário</h1>
                    <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--color-text-dim)' }}>{words.length} palavras no total</p>
                </div>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <button onClick={() => setShowPanels(v => !v)} className="btn-primary" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.5rem 0.75rem', width: 'auto' }}>
                        {showPanels ? <Trash2 size={16} /> : <Plus size={16} />}
                        <span className="text-sm">{showPanels ? 'Cancelar' : 'Nova Palavra'}</span>
                    </button>
                </div>
            </div>

            {/* Inserção Panels Container */}
            <AnimatePresence>
                {showPanels && (
                    <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} style={{ overflow: 'hidden', marginBottom: '2rem' }}>
                        <div className="card" style={{ padding: '0' }}>
                            {/* Tabs Navigation */}
                            <div style={{ display: 'flex', borderBottom: '1px solid var(--color-border)', background: 'var(--color-bg)' }}>
                                <TabBtn active={activeTab === 'manual'} onClick={() => setActiveTab('manual')}>
                                    <Plus size={16} /> Manual
                                </TabBtn>
                                <TabBtn active={activeTab === 'csv'} onClick={() => setActiveTab('csv')}>
                                    <Upload size={16} /> CSV
                                </TabBtn>
                                <TabBtn active={activeTab === 'ai'} onClick={() => setActiveTab('ai')}>
                                    <Brain size={16} /> IA Gerador
                                </TabBtn>
                            </div>

                            <div style={{ padding: '1.25rem' }}>
                                <AnimatePresence mode="wait">
                                    {activeTab === 'manual' && <TabManual key="m" userId={user.id} onSuccess={closePanelsAndRefresh} />}
                                    {activeTab === 'csv' && <TabCSV key="c" userId={user.id} onSuccess={closePanelsAndRefresh} />}
                                    {activeTab === 'ai' && <TabAI key="a" userId={user.id} apiKey={aiSettings.ai_key} provider={aiSettings.ai_provider} level={aiSettings.ai_level} existingWords={words} onSuccess={closePanelsAndRefresh} />}
                                </AnimatePresence>
                            </div>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Listagem */}
            {loading && (
                <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <Loader2 className="animate-spin text-dim" size={32} />
                </div>
            )}

            {!loading && words.length === 0 && (
                <div style={{ textAlign: 'center', padding: '4rem 1.5rem', color: 'var(--color-text-dim)' }}>
                    <BookOpen size={48} style={{ marginBottom: '1rem', opacity: 0.5, margin: '0 auto' }} />
                    <h2 style={{ marginBottom: '0.5rem', color: 'var(--color-text)' }}>Banco de Dados Vazio</h2>
                    <p style={{ marginBottom: '2rem' }}>Abra o painel acima para importar ou gerar palavras!</p>
                </div>
            )}

            {!loading && words.length > 0 && (
                <div style={{ borderTop: '1px solid var(--color-border)' }}>
                    {words.map((w) => (
                        <WordListItem key={w.id} w={w} deletingId={deletingId} onDelete={async () => {
                            setDeletingId(w.id);
                            try {
                                await deleteWord(w.id);
                                setWords(prev => prev.filter(x => x.id !== w.id));
                            } catch (err) {
                                console.error(err);
                                alert('Erro ao remover palavra.');
                            } finally {
                                setDeletingId(null);
                            }
                        }} />
                    ))}
                </div>
            )}
        </div>
    );
}

// ---------------- TAB COMPONENTS ---------------- //

function TabBtn({ active, onClick, children }) {
    return (
        <button
            onClick={onClick}
            style={{
                flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem',
                padding: '1rem', background: 'none', border: 'none', cursor: 'pointer',
                color: active ? 'var(--color-primary)' : 'var(--color-text-dim)',
                borderBottom: active ? '2px solid var(--color-primary)' : '2px solid transparent',
                fontWeight: active ? 600 : 500, transition: 'all 0.2s', fontSize: '0.9rem'
            }}
        >
            {children}
        </button>
    );
}

// Aba Manual
function TabManual({ userId, onSuccess }) {
    const [form, setForm] = useState({ word: '', translation: '' });
    const [saving, setSaving] = useState(false);

    const handleAdd = async (e) => {
        e.preventDefault();
        if (!form.word.trim() || !form.translation.trim()) return;
        setSaving(true);
        try {
            await addWord(userId, form.word.trim(), form.translation.trim());
            onSuccess();
        } catch (err) {
            console.error(err);
            alert('Erro ao adicionar palavra.');
        } finally {
            setSaving(false);
        }
    };

    return (
        <motion.form initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 10 }} onSubmit={handleAdd}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginBottom: '1rem' }}>
                <input className="input" placeholder="Palavra (Inglês)" value={form.word} onChange={e => setForm(f => ({ ...f, word: e.target.value }))} required />
                <input className="input" placeholder="Tradução (PT)" value={form.translation} onChange={e => setForm(f => ({ ...f, translation: e.target.value }))} required />
            </div>
            <button type="submit" className="btn-primary" disabled={saving}>
                {saving ? 'Salvando...' : 'Adicionar ao Banco'}
            </button>
        </motion.form>
    );
}

// Aba CSV
function TabCSV({ userId, onSuccess }) {
    const fileRef = useRef(null);
    const [csvText, setCsvText] = useState('');
    const [preview, setPreview] = useState(null);
    const [saving, setSaving] = useState(false);
    const [dragOver, setDragOver] = useState(false);

    const handleParse = (text) => setPreview(parseCSV(text));
    const handleTextChange = (e) => {
        setCsvText(e.target.value);
        if (e.target.value.trim()) handleParse(e.target.value);
        else setPreview(null);
    };
    const handleFile = (file) => {
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (e) => { setCsvText(e.target.result); handleParse(e.target.result); };
        reader.readAsText(file, 'UTF-8');
    };
    const handleImport = async () => {
        if (!preview || preview.words.length === 0) return;
        setSaving(true);
        try {
            await addWords(userId, preview.words);
            onSuccess();
        } catch (err) {
            console.error(err);
            alert('Erro na importação.');
            setSaving(false);
        }
    };

    return (
        <motion.div initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 10 }}>
            {/* Drag Zone */}
            <div
                onClick={() => fileRef.current?.click()}
                onDrop={(e) => { e.preventDefault(); setDragOver(false); handleFile(e.dataTransfer.files[0]); }}
                onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                onDragLeave={() => setDragOver(false)}
                style={{
                    border: `1px dashed ${dragOver ? 'var(--color-primary)' : 'var(--color-border)'}`, borderRadius: 'var(--radius-md)', padding: '1.5rem', textAlign: 'center',
                    cursor: 'pointer', background: dragOver ? 'var(--color-surface)' : 'transparent', transition: 'all 0.2s', marginBottom: '1rem'
                }}
            >
                <input ref={fileRef} type="file" accept=".csv,.txt" style={{ display: 'none' }} onChange={e => handleFile(e.target.files[0])} />
                <p style={{ color: 'var(--color-text-dim)', margin: 0, fontSize: '0.85rem' }}>Arraste um PDF/CSV aqui ou <strong>clique para Buscar</strong></p>
                <code style={{ fontSize: '0.75rem', color: 'var(--color-text-dim)' }}>Formato esperado: word,translation</code>
            </div>

            {/* Ou Colar */}
            <textarea className="input" value={csvText} onChange={handleTextChange} rows={3} placeholder="Ou cole o conteúdo CSV aqui..." style={{ resize: 'vertical', fontFamily: 'monospace', fontSize: '0.85rem', marginBottom: '1rem' }} />

            {/* Preview & Submit */}
            {preview && (
                <div style={{ background: 'var(--color-surface)', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)', padding: '1rem', marginBottom: '1rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem', fontSize: '0.85rem' }}>
                        <span style={{ fontWeight: 500 }}>Pré-visualização</span>
                        <span style={{ color: preview.errors.length > 0 ? '#f87171' : '#34d399' }}>
                            {preview.words.length} válidas | {preview.errors.length} erros
                        </span>
                    </div>
                </div>
            )}

            <button onClick={handleImport} className="btn-primary" disabled={saving || !preview || preview.words.length === 0}>
                {saving ? 'Importando...' : preview ? `Confirmar Importação (${preview.words.length})` : 'Aguardando CSV...'}
            </button>
        </motion.div>
    );
}

// Aba AI
function TabAI({ userId, apiKey, provider, level: initialLevel, existingWords = [], onSuccess }) {
    const [topic, setTopic] = useState('');
    const [count, setCount] = useState(10);
    const [level, setLevel] = useState(initialLevel || 'b1');

    const [generating, setGenerating] = useState(false);
    const [suggestions, setSuggestions] = useState(null); // Array de palavras
    const [selectedIndices, setSelectedIndices] = useState([]);
    const [saving, setSaving] = useState(false);
    const [duplicatesRemoved, setDuplicatesRemoved] = useState(0);

    const handleGenerate = async (e) => {
        e.preventDefault();
        if (!apiKey) return alert('Por favor, configure sua API Key nas Configurações da Home primeiro.');
        if (!topic.trim()) return;

        setGenerating(true);
        setSuggestions(null);
        setSelectedIndices([]);
        setDuplicatesRemoved(0);
        try {
            const existingWordSet = new Set(existingWords.map(w => w.word.toLowerCase().trim()));
            const existingWordList = existingWords.map(w => w.word);
            const rawWords = await generateWords(provider, apiKey, topic.trim(), count, level, existingWordList);
            if (!Array.isArray(rawWords)) throw new Error("A API não retornou um Array de JSON válido.");
            // Client-side dedup as safety net
            const filtered = rawWords.filter(w => !existingWordSet.has(w.word?.toLowerCase().trim()));
            setDuplicatesRemoved(rawWords.length - filtered.length);
            setSuggestions(filtered);
            setSelectedIndices(filtered.map((_, i) => i));
        } catch (err) {
            console.error(err);
            alert("Falha ao gerar palavras. Verifique console.");
        } finally {
            setGenerating(false);
        }
    };

    const handleToggleSelect = (index) => {
        setSelectedIndices(prev =>
            prev.includes(index) ? prev.filter(i => i !== index) : [...prev, index]
        );
    };

    const handleSaveSelected = async () => {
        if (selectedIndices.length === 0) return;
        setSaving(true);
        try {
            const wordsToAdd = selectedIndices.map(idx => suggestions[idx]);
            await addWords(userId, wordsToAdd);
            onSuccess();
        } catch (err) {
            console.error(err);
            alert("Erro salvando palavras selecionadas.");
            setSaving(false);
        }
    };

    return (
        <motion.div initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 10 }}>
            {!suggestions ? (
                /* Config Form */
                <form onSubmit={handleGenerate}>
                    <div style={{ marginBottom: '1rem' }}>
                        <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--color-text-dim)', marginBottom: '0.5rem' }}>Assunto (Tópico)</label>
                        <input className="input" placeholder="Ex: Engenharia de Software, Cores, Restaurante..." value={topic} onChange={e => setTopic(e.target.value)} required />
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1.5rem' }}>
                        <div>
                            <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--color-text-dim)', marginBottom: '0.5rem' }}>Quantidade</label>
                            <input className="input" type="number" min="1" max="25" value={count} onChange={e => setCount(e.target.value === '' ? '' : parseInt(e.target.value))} required />
                        </div>
                        <div>
                            <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--color-text-dim)', marginBottom: '0.5rem' }}>Nível CEFR</label>
                            <select className="input" value={level} onChange={(e) => setLevel(e.target.value)}>
                                <option value="a1">A1 / A2 (Básico)</option>
                                <option value="b1">B1 / B2 (Intermediário)</option>
                                <option value="c1">C1 / C2 (Avançado)</option>
                            </select>
                        </div>
                    </div>
                    <button type="submit" className="btn-primary" disabled={generating}>
                        {generating ? (
                            <><Loader2 size={16} className="animate-spin" /> Criando...</>
                        ) : (
                            <><Sparkles size={16} /> Gerar Mágica com IA</>
                        )}
                    </button>
                </form>
            ) : (
                /* Review Suggestions */
                <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: duplicatesRemoved > 0 ? '0.5rem' : '1rem' }}>
                        <h3 style={{ fontSize: '1rem', margin: 0, color: 'var(--color-text)' }}>Revise as Palavras</h3>
                        <button onClick={() => setSuggestions(null)} style={{ background: 'none', border: 'none', color: 'var(--color-text-dim)', fontSize: '0.8rem', cursor: 'pointer', textDecoration: 'underline' }}>
                            Refazer Pesquisa
                        </button>
                    </div>
                    {duplicatesRemoved > 0 && (
                        <p style={{ fontSize: '0.78rem', color: 'var(--color-text-dim)', marginBottom: '1rem', marginTop: 0 }}>
                            {duplicatesRemoved} palavra{duplicatesRemoved > 1 ? 's' : ''} já existente{duplicatesRemoved > 1 ? 's' : ''} no deck {duplicatesRemoved > 1 ? 'foram removidas' : 'foi removida'} automaticamente.
                        </p>
                    )}

                    <div style={{ maxHeight: '300px', overflowY: 'auto', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)', padding: '0.5rem', marginBottom: '1rem', background: 'var(--color-surface)' }}>
                        {suggestions.map((s, idx) => (
                            <label key={idx} style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.75rem', borderBottom: idx < suggestions.length - 1 ? '1px solid var(--color-border)' : 'none', cursor: 'pointer' }}>
                                <input
                                    type="checkbox"
                                    checked={selectedIndices.includes(idx)}
                                    onChange={() => handleToggleSelect(idx)}
                                    style={{ width: '1.25rem', height: '1.25rem', accentColor: 'var(--color-primary)', cursor: 'pointer' }}
                                />
                                <div>
                                    <div style={{ fontWeight: 500, fontSize: '0.95rem' }}>{s.word}</div>
                                    <div style={{ fontSize: '0.85rem', color: 'var(--color-text-dim)' }}>{s.translation}</div>
                                </div>
                            </label>
                        ))}
                    </div>

                    <button onClick={handleSaveSelected} className="btn-primary" disabled={saving || selectedIndices.length === 0}>
                        {saving ? 'Adicionando...' : `Adicionar Selecionadas (${selectedIndices.length})`}
                    </button>
                </div>
            )}
        </motion.div>
    );
}

// ---------------- LIST ITEM ---------------- //

function WordListItem({ w, deletingId, onDelete }) {
    // Cálculo do crachá super minimalista 
    const isDue = w.progress && new Date(w.progress.next_review_at) <= new Date();
    const srsInfo = getSrsLabel(w.progress, isDue); // Tem emoji e label

    // Cor condicional minúscula pro bolinha de status
    let statusColor = "var(--color-text-dim)"; // new
    if (w.progress) {
        if (isDue) statusColor = "#3b82f6"; // Azul (Devendo Revisão)
        else if (w.progress.interval_days > 21) statusColor = "#10b981"; // Verde (Masterizada)
        else if (w.progress.repetitions > 0) statusColor = "#f59e0b"; // Amarelo/Laranja (Aprendendo)
    }

    return (
        <AnimatePresence>
            <motion.div
                layout
                initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, height: 0 }}
                style={{
                    display: 'flex',
                    alignItems: 'center',
                    padding: '1rem 0',
                    borderBottom: '1px solid var(--color-border)',
                    gap: '1rem'
                }}
            >
                {/* Dot Minimalista de Status */}
                <div style={{
                    width: '10px', height: '10px', borderRadius: '50%', background: statusColor, flexShrink: 0,
                    boxShadow: `0 0 8px ${statusColor}40`
                }} title={srsInfo.label} />

                <div style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.1rem' }}>
                        <span style={{ fontWeight: 500, color: 'var(--color-text)', fontSize: '1rem' }}>{w.word}</span>
                        <span style={{ color: 'var(--color-text-dim)', fontSize: '0.85rem' }}>{w.translation}</span>
                    </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                    {w.progress && w.progress.repetitions > 0 && (
                        <span style={{ fontSize: '0.75rem', color: 'var(--color-text-dim)', background: 'var(--color-surface)', padding: '0.2rem 0.6rem', borderRadius: '2rem' }}>
                            {formatInterval(w.progress.interval_days)}
                        </span>
                    )}

                    <button
                        onClick={onDelete}
                        disabled={deletingId === w.id}
                        style={{
                            background: 'none', border: 'none', color: deletingId === w.id ? 'var(--color-text-dim)' : 'var(--color-text-dim)',
                            cursor: 'pointer', padding: '0.5rem', display: 'flex', alignItems: 'center', transition: 'color 0.2s'
                        }}
                        onMouseEnter={e => e.currentTarget.style.color = '#ef4444'}
                        onMouseLeave={e => e.currentTarget.style.color = 'var(--color-text-dim)'}
                    >
                        {deletingId === w.id ? <Loader2 size={18} className="animate-spin" /> : <Trash2 size={18} />}
                    </button>
                </div>
            </motion.div>
        </AnimatePresence>
    );
}
