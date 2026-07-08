import { defineStore } from 'pinia';
import { ref, computed, watch } from 'vue';

const HISTORY_KEY = 'cookie_url_history';

/** 从 localStorage 加载 URL 历史 */
function loadHistory(): string[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    return raw ? JSON.parse(raw) : ['http://demo.com'];
  } catch {
    return ['http://demo.com'];
  }
}

/** Cookie 与登录状态管理 */
export const useCookieStore = defineStore('cookie', () => {
  const phpSessId = ref('');
  const usersId = ref('');
  const cookies = ref<ElectronCookie[]>([]);
  const loading = ref(false);
  const msg = ref('');
  const urlHistory = ref<string[]>(loadHistory());

  /** 是否已登录（有 PHPSESSID 即视为已登录） */
  const isLoggedIn = computed(() => !!phpSessId.value && !!usersId.value);

  /** 当前站点地址 */
  const inputUrl = computed(() => urlHistory.value[0] || 'http://demo.com');

  /** URL 变更时持久化 */
  watch(
    urlHistory,
    (v) => {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(v.slice(0, 10)));
    },
    { deep: true },
  );

  /** 添加 URL 到历史记录（去重，最新在前） */
  function addHistory(url: string) {
    const cleaned = url.replace(/\/login\.php$/, '');
    urlHistory.value = [cleaned, ...urlHistory.value.filter((u) => u !== cleaned)].slice(0, 10);
  }

  /** 打开子窗口登录，自动提取 PHPSESSID / users_id / 全部 Cookie */
  async function login(url: string) {
    // 切换站点时先清空旧凭据
    logout();
    loading.value = true;
    msg.value = '';

    try {
      const r = await window.electronAPI.openChildWindow(url);

      if (!r.success) {
        msg.value = '登录失败：' + (r.error ?? '未知错误');
        return false;
      }

      cookies.value = r.cookies;

      if (r.phpSessId) phpSessId.value = r.phpSessId.value;
      if (r.usersId) usersId.value = r.usersId.value;

      if (!r.phpSessId) {
        msg.value = '未找到 PHPSESSID，请确认已成功登录。';
        return false;
      }

      addHistory(url);
      msg.value = '';
      return true;
    } catch (err: unknown) {
      msg.value = '异常：' + (err instanceof Error ? err.message : String(err));
      return false;
    } finally {
      loading.value = false;
    }
  }

  /** 退出登录 */
  function logout() {
    phpSessId.value = '';
    usersId.value = '';
    cookies.value = [];
    msg.value = '';
  }

  return { phpSessId, usersId, cookies, loading, msg, urlHistory, inputUrl, isLoggedIn, login, logout };
});
