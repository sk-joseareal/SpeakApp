const ENABLED = 'appv5:quick-extra-enabled';
export const extraEnabled = () => localStorage.getItem(ENABLED) === '1';
export const setExtraEnabled = checked => localStorage.setItem(ENABLED, checked ? '1' : '0');

export class QuickRound {
  constructor(pool, owner, session, resetAt) {
    this.pool = pool;
    this.key = 'appv5:quick-words:' + JSON.stringify([owner, session]);
    let saved;
    try { saved = JSON.parse(localStorage.getItem(this.key)); } catch (_) {}
    this.state = saved?.resetAt === resetAt && saved.stats && Array.isArray(saved.last)
      ? saved : { resetAt, stats: {}, last: [] };
    const { stats, last } = this.state;
    // Unseen first. Once exhausted, favour recent mistakes and less practised words.
    this.words = pool.filter(word => !last.includes(word)).map(word => {
      const record = stats[word];
      const weight = record ? (record.needsReview ? 3 : 1) / (1 + record.correct) : 1;
      return { word, seen: Boolean(record), rank: Math.random() ** (1 / weight) };
    }).sort((a, b) => Number(a.seen) - Number(b.seen) || b.rank - a.rank)
      .slice(0, 4).map(item => item.word);
  }

  get discovered() {
    return this.pool.filter(word => this.state.stats[word]?.correct).length;
  }

  record(word, correct, attempt) {
    const record = this.state.stats[word] ??= { correct: 0, errors: 0 };
    record[correct ? 'correct' : 'errors'] += 1;
    record.needsReview = !correct || attempt > 1;
    this.state.last = this.words;
    try { localStorage.setItem(this.key, JSON.stringify(this.state)); } catch (_) {}
  }
}
