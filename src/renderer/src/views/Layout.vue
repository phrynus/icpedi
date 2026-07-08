<script setup lang="ts">
import { ref } from 'vue'
import { useRoute } from 'vue-router'
import { Search, Upload, Coin } from '@element-plus/icons-vue'
import { useCookieStore } from '../stores/cookie'
import { useDbStore } from '../stores/db'
import DbConfigDialog from '../components/DbConfigDialog.vue'

const store = useCookieStore()
const dbStore = useDbStore()
const route = useRoute()
const inputUrl = ref('http://demo.com')
const dbDialogVisible = ref(false)

async function handleLogin() {
  if (!inputUrl.value || store.loading) return
  const base = inputUrl.value.replace(/\/+$/, '')
  await store.login(base + '/login.php')
}
</script>

<template>
  <el-container style="height: 100vh">
    <!-- 左侧导航 -->
    <el-aside
      width="220px"
      style="display: flex; flex-direction: column; border-right: 1px solid #e4e7ed"
    >
      <el-menu :default-active="route.path" router style="border-right: none; flex: 1">
        <el-menu-item index="/search">
          <el-icon><Search /></el-icon>
          <span>检索</span>
        </el-menu-item>
        <el-menu-item index="/publish">
          <el-icon><Upload /></el-icon>
          <span>发布</span>
        </el-menu-item>
      </el-menu>

      <!-- 登录区 -->
      <div style="padding: 12px; border-top: 1px solid #e4e7ed">
        <el-input
          v-model="inputUrl"
          placeholder="输入域名..."
          clearable
          style="width: 100%; margin-bottom: 6px"
          @keyup.enter="handleLogin"
        />

        <el-button
          :type="store.isLoggedIn ? 'success' : 'primary'"
          :loading="store.loading"
          :disabled="!inputUrl"
          style="width: 100%"
          @click="handleLogin"
        >
          {{ store.loading ? '登录中' : store.isLoggedIn ? '已登录' : '登录' }}
        </el-button>
        <br />

        <el-alert
          v-if="store.msg"
          :title="store.msg"
          type="warning"
          :closable="false"
          style="margin-top: 8px"
        />
      </div>
    </el-aside>

    <!-- 右侧内容 -->
    <div style="display: flex; flex-direction: column; flex: 1; overflow: overlay">
      <el-main style="background: #f5f7fa; flex: 1">
        <router-view />
      </el-main>

      <!-- 底部信息条 -->
      <div
        style="
          padding: 6px 16px;
          background: #fff;
          border-top: 1px solid #e4e7ed;
          font-size: 12px;
          color: #909399;
          display: flex;
          align-items: center;
          gap: 16px;
        "
      >
        <span>状态：{{ store.isLoggedIn ? '已登录' : '未登录' }}</span>
        <span>数据库：{{ dbStore.connected ? '已连接' : '未连接' }}</span>
        <div style="flex: 1" />
        <el-button size="small" :icon="Coin" text @click="dbDialogVisible = true">
          数据库配置
        </el-button>
      </div>
    </div>
  </el-container>

  <!-- 数据库配置弹窗 -->
  <DbConfigDialog v-model:visible="dbDialogVisible" />
</template>
