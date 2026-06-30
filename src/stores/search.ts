import { defineStore } from 'pinia';
import { ref, computed } from 'vue';

/** 备选文章扩展字段 */
export interface CandidateArticle extends ArticleItem {
  _author: string;
  _contact: string;
  _phone: string;
  _addTime: string;
  _click: number;
  _price: number;
  _stock: number;
  _virtualSales: number;
  _content: string;
  _litpic: string;
}

/** HTML 实体解码（使用 DOM 完整解码所有实体） */
function htmlDecode(s: string): string {
  const txt = document.createElement('textarea');
  txt.innerHTML = s;
  return txt.value;
}

export const useSearchStore = defineStore('search', () => {
  const results = ref<ArticleItem[]>([]);
  const keyword = ref('');
  const total = ref(0);
  const candidates = ref<CandidateArticle[]>([]);

  function setResults(kw: string, list: ArticleItem[], t: number) {
    keyword.value = kw;
    results.value = list;
    total.value = t;
  }

  function clear() {
    keyword.value = '';
    results.value = [];
    total.value = 0;
  }

  function toggleCandidate(article: ArticleItem) {
    const idx = candidates.value.findIndex((c) => c.id === article.id);
    if (idx >= 0) {
      candidates.value.splice(idx, 1);
      return false;
    }
    // HTML 实体完整解码
    candidates.value.push({
      ...article,
      _author: '',
      _contact: '',
      _phone: '',
      _addTime: '',
      _click: 0,
      _price: 0,
      _stock: 0,
      _virtualSales: 0,
      _content: htmlDecode(article.content),
      _litpic: article.litpic,
    });
    return true;
  }

  function isCandidate(id: number): boolean {
    return candidates.value.some((c) => c.id === id);
  }

  function batchUpdate(ids: number[], patch: Partial<CandidateArticle>) {
    for (const c of candidates.value) {
      if (ids.length === 0 || ids.includes(c.id)) {
        Object.assign(c, patch);
      }
    }
  }

  function removeCandidate(id: number) {
    const idx = candidates.value.findIndex((c) => c.id === id);
    if (idx >= 0) candidates.value.splice(idx, 1);
  }

  function clearCandidates() {
    candidates.value = [];
  }

  const candidateCount = computed(() => candidates.value.length);

  return {
    results,
    keyword,
    total,
    candidates,
    candidateCount,
    setResults,
    clear,
    toggleCandidate,
    isCandidate,
    batchUpdate,
    removeCandidate,
    clearCandidates,
  };
});
