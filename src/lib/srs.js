/**
 * DSR Spaced Repetition Algorithm (FSRS-inspired)
 *
 * DSR defines:
 *   - difficulty (D): 1 to 10. How inherently hard the word is.
 *   - stability (S): interval in days until retention drops to 90%.
 *   - retrievability (R): current probability of recall (0 to 1).
 * 
 * Ratings:
 *   1 = Again (Forgot)
 *   2 = Hard
 *   3 = Good
 *   4 = Easy
 */

const DEFAULT_DIFFICULTY = 5.0;
const DEFAULT_STABILITY = 1.0;
const MAXIMUM_DIFFICULTY = 10.0;
const MINIMUM_DIFFICULTY = 1.0;

/**
 * Calculate the next DSR state after an answer.
 * @param {number} rating           - 1 (Again), 2 (Hard), 3 (Good), 4 (Easy)
 * @param {number} currentStability - current S (in days)
 * @param {number} currentDifficulty- current D (1 to 10)
 * @param {number} repetitions      - current consecutive correct answers
 * @returns {{ repetitions: number, stability: number, difficulty: number, intervalDays: number, nextReviewAt: Date }}
 */
export function dsr_calculate(rating, currentStability, currentDifficulty, repetitions = 0) {
    let newD = currentDifficulty || DEFAULT_DIFFICULTY;
    let newS = currentStability || DEFAULT_STABILITY;
    let newReps = repetitions;

    if (!currentStability || repetitions === 0) {
        // Initial learning steps via FSRS approximations
        if (rating === 1) { newS = 0.5; newD = 7.0; newReps = 0; }
        if (rating === 2) { newS = 1.0; newD = 6.0; newReps = 1; }
        if (rating === 3) { newS = 3.0; newD = 5.0; newReps = 1; }
        if (rating === 4) { newS = 5.0; newD = 3.0; newReps = 1; }
    } else {
        // Continuous review
        if (rating === 1) {
            // Lapsed: Difficulty goes up, Stability shrinks massively, Reps reset
            newD = Math.min(MAXIMUM_DIFFICULTY, newD + 2.0);
            newS = Math.max(0.5, newS * 0.2); // Retém 20% da estabilidade
            newReps = 0;
        } else {
            // Passed: Difficulty drops depending on rating
            if (rating === 2) {
                newD = Math.min(MAXIMUM_DIFFICULTY, newD + 0.5); // Still slightly hard
                newS = newS * 1.5;
            } else if (rating === 3) {
                newD = Math.max(MINIMUM_DIFFICULTY, newD - 0.5);
                newS = newS * 2.5;
            } else if (rating === 4) {
                newD = Math.max(MINIMUM_DIFFICULTY, newD - 1.5);
                newS = newS * 4.0;
            }
            newReps += 1;
        }
    }

    // Intervalo é basicamente o tempo que leva para S cair.
    // Usamos a Stability diretamente como o intervalo ideal pro R cair a ~90%
    const intervalDays = Math.round(newS);
    const nextReviewAt = new Date();
    nextReviewAt.setDate(nextReviewAt.getDate() + Math.max(1, intervalDays));
    nextReviewAt.setHours(0, 0, 0, 0);

    return {
        repetitions: newReps,
        stability: parseFloat(newS.toFixed(3)),
        difficulty: parseFloat(newD.toFixed(3)),
        intervalDays: Math.max(1, intervalDays),
        nextReviewAt,
    };
}

/**
 * Get a human-readable SRS label for a word's progress record.
 * Adapting to use Stability instead of fixed reps/interval where possible.
 */
export function getSrsLabel(progress, isDue = false) {
    if (!progress || progress.total_attempts === 0) {
        return { label: 'Nova', color: '#64748b', emoji: '🆕' };
    }

    const { repetitions, stability, interval_days } = progress;
    const currentInterval = stability || interval_days; // fallback caso não tenha S ainda

    if (isDue && repetitions > 0) {
        return { label: 'Vencida', color: '#ef4444', emoji: '🔴' };
    }

    if (repetitions === 0) {
        return { label: 'Reaprendendo', color: '#f97316', emoji: '🟠' };
    }

    if (repetitions <= 2 && currentInterval < 7) {
        return { label: 'Aprendendo', color: '#3b82f6', emoji: '🔵' };
    }

    if (currentInterval >= 21) {
        return { label: 'Consolidada', color: '#10b981', emoji: '🌟' };
    }

    return { label: 'Revisando', color: '#8b5cf6', emoji: '🟢' };
}

/**
 * Format interval for display.
 */
export function formatInterval(days) {
    if (days <= 1) return 'amanhã';
    if (days < 7) return `em ${days} dias`;
    if (days < 30) return `em ${Math.round(days / 7)} sem.`;
    return `em ${Math.round(days / 30)} mês(es)`;
}
