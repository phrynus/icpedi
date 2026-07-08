<script setup lang="ts">
import { ref, watch } from 'vue'
import { useDbStore } from '../stores/db'

const dbStore = useDbStore()

const props = defineProps<{ visible: boolean }>()
const emit = defineEmits<{ 'update:visible': [val: boolean] }>()

const form = ref<DbConfigData>({
  DB_HOST: '127.0.0.1',
  DB_PORT: '3306',
  DB_USER: 'root',
  DB_PASSWORD: '',
  DB_NAME: 'icpedi'
})

const loading = ref(false)
const saving = ref(false)
const testMsg = ref('')
const testOk = ref(false)

/** 弹出时加载当前 .env 配置 */
watch(
  () => props.visible,
  async (v) => {
    if (v) {
      testMsg.value = ''
      testOk.value = false
      const result = await window.electronAPI.getDbConfig()
      if (result.success && result.config) {
        form.value = { ...result.config }
      }
    }
  }
)

/** 关闭弹窗 */
function close() {
  emit('update:visible', false)
}

/** 测试连接 */
async function handleTest() {
  loading.value = true
  testMsg.value = ''
  testOk.value = false

  // 先保存配置到 .env（展开为普通对象，避免 Vue Proxy 无法被 IPC 克隆）
  const saveResult = await window.electronAPI.saveDbConfig({ ...form.value })
  if (!saveResult.success) {
    testMsg.value = `保存失败: ${saveResult.error}`
    loading.value = false
    return
  }

  // 然后测试连接
  const result = await window.electronAPI.testDbConnection()
  testOk.value = result.success
  testMsg.value = result.message
  // 刷新共享状态
  await dbStore.checkConnection()
  loading.value = false
}

/** 保存配置 */
async function handleSave() {
  saving.value = true
  const result = await window.electronAPI.saveDbConfig({ ...form.value })
  if (result.success) {
    testMsg.value = '配置已保存'
    testOk.value = true
    // 刷新共享状态
    await dbStore.checkConnection()
  } else {
    testMsg.value = `保存失败: ${result.error}`
    testOk.value = false
  }
  saving.value = false
}
</script>

<template>
  <el-dialog
    :model-value="visible"
    title="数据库配置"
    width="500px"
    :close-on-click-modal="false"
    @update:model-value="emit('update:visible', $event)"
  >
    <el-form :model="form" label-width="100px" size="default">
      <el-form-item label="主机地址">
        <el-input v-model="form.DB_HOST" placeholder="127.0.0.1" />
      </el-form-item>
      <el-form-item label="端口">
        <el-input v-model="form.DB_PORT" placeholder="3306" />
      </el-form-item>
      <el-form-item label="用户名">
        <el-input v-model="form.DB_USER" placeholder="root" />
      </el-form-item>
      <el-form-item label="密码">
        <el-input
          v-model="form.DB_PASSWORD"
          type="password"
          placeholder="数据库密码"
          show-password
        />
      </el-form-item>
      <el-form-item label="数据库名">
        <el-input v-model="form.DB_NAME" placeholder="icpedi" />
      </el-form-item>
    </el-form>

    <!-- 测试结果 -->
    <el-alert
      v-if="testMsg"
      :title="testMsg"
      :type="testOk ? 'success' : 'error'"
      :closable="false"
      style="margin-bottom: 12px"
    />

    <template #footer>
      <div style="display: flex; justify-content: space-between">
        <el-button :loading="loading" @click="handleTest">测试连接</el-button>
        <div>
          <el-button @click="close">取消</el-button>
          <el-button type="primary" :loading="saving" @click="handleSave">保存</el-button>
        </div>
      </div>
    </template>
  </el-dialog>
</template>
