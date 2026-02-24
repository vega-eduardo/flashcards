export const ACHIEVEMENTS = [
    { id: 'first_word',      emoji: '📝', title: 'Primeiros Passos',     desc: 'Adicione sua primeira palavra' },
    { id: 'words_50',        emoji: '📚', title: 'Leitor Dedicado',       desc: '50 palavras no vocabulário' },
    { id: 'words_100',       emoji: '🎓', title: 'Estudante Sério',       desc: '100 palavras no vocabulário' },
    { id: 'streak_7',        emoji: '🔥', title: 'Semana Imparável',      desc: '7 dias seguidos de estudo' },
    { id: 'streak_30',       emoji: '⚡', title: 'Mês Imparável',         desc: '30 dias seguidos de estudo' },
    { id: 'perfect_session', emoji: '⭐', title: 'Sessão Perfeita',       desc: '100% de acertos em uma sessão' },
    { id: 'accuracy_80',     emoji: '🎯', title: 'Precisão Cirúrgica',    desc: '80% de precisão global' },
    { id: 'first_mastered',  emoji: '🏆', title: 'Primeira Consolidação', desc: 'Consolide sua primeira palavra' },
    { id: 'mastered_50',     emoji: '👑', title: 'Mestre das Palavras',   desc: '50 palavras consolidadas' },
];

export function getAchievementById(id) {
    return ACHIEVEMENTS.find(a => a.id === id);
}
