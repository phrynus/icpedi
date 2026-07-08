import { defineStore } from 'pinia';
import { ref } from 'vue';

export const useDbStore = defineStore('db', () => {
  const connected = ref(false);
  const message = ref('');
  const checking = ref(false);
  const host = ref('');
  const dbName = ref('');

  /** 测试连接 + 加载配置信息 */
  async function checkConnection() {
    checking.value = true;
    try {
      const result = await window.electronAPI.testDbConnection();
      connected.value = result.success;
      message.value = result.message;
    } catch {
      connected.value = false;
      message.value = '连接检测异常';
    }

    // 同时获取当前配置信息
    try {
      const cfg = await window.electronAPI.getDbConfig();
      if (cfg.success && cfg.config) {
        host.value = cfg.config.DB_HOST;
        dbName.value = cfg.config.DB_NAME;
      }
    } catch {
      // ignore
    }

    checking.value = false;
  }

  // 启动时自动检测
  checkConnection();

  return { connected, message, checking, host, dbName, checkConnection };
});
