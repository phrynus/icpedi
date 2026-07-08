<script setup lang="ts">
import { ref } from 'vue'
import { Search } from '@element-plus/icons-vue'
import { useDbStore } from '../stores/db'
import { useSearchStore } from '../stores/search'

const dbStore = useDbStore()
const searchStore = useSearchStore()

const keyword = ref('')
const loading = ref(false)
const articles = ref<ArticleItem[]>([])
const total = ref(0)
const currentPage = ref(1)
const pageSize = 20
const errorMsg = ref('')
const shuffle = ref(false)

/** 搜索文章 */
async function handleSearch() {
  if (!keyword.value.trim() || loading.value) return
  loading.value = true
  currentPage.value = 1
  errorMsg.value = ''

  const result = await window.electronAPI.searchArticles(
    keyword.value.trim(),
    pageSize,
    0,
    shuffle.value
  )

  if (result.success === false) {
    articles.value = []
    total.value = 0
    errorMsg.value = result.error || '搜索失败'
    searchStore.clear()
  } else {
    articles.value = result.list
    total.value = result.total
    // 保存到 store
    searchStore.setResults(keyword.value.trim(), result.list, result.total)
  }
  loading.value = false
}

/** 翻页 */
async function handlePageChange(page: number) {
  currentPage.value = page
  loading.value = true

  const result = await window.electronAPI.searchArticles(
    keyword.value.trim(),
    pageSize,
    (page - 1) * pageSize,
    shuffle.value
  )

  if (result.success === false) {
    articles.value = []
    errorMsg.value = result.error || '搜索失败'
  } else {
    articles.value = result.list
    // 更新 store 中当前页数据
    searchStore.setResults(keyword.value.trim(), result.list, result.total)
  }
  loading.value = false
}

// 启动时检测数据库连接
dbStore.checkConnection()

/** 计算图片数量 */
function imgCount(imgs: unknown): number {
  if (!imgs) return 0
  if (Array.isArray(imgs)) return imgs.length
  if (typeof imgs === 'string') {
    try {
      const arr = JSON.parse(imgs)
      return Array.isArray(arr) ? arr.length : 0
    } catch {
      return 0
    }
  }
  return 0
}

/** 剔除 HTML 标签后的纯文字长度 */
function textLength(html: string): number {
  if (!html) return 0
  // 先用正则剥离所有 HTML 标签，再去除多余空白
  return html.replace(/<[^>]*>/g, '').replace(/\s+/g, '').length
}
</script>

<template>
  <div style="height: 100%; display: flex; flex-direction: column">
    <h2 style="margin: 0 0 12px 0; flex-shrink: 0">文章检索</h2>

    <!-- 搜索错误 -->
    <el-alert
      v-if="errorMsg"
      :title="errorMsg"
      type="error"
      :closable="false"
      style="margin-bottom: 12px; flex-shrink: 0"
    />

    <!-- 搜索栏 -->
    <div style="display: flex; gap: 12px; margin-bottom: 12px; flex-shrink: 0; align-items: center">
      <el-input
        v-model="keyword"
        placeholder="输入关键词搜索..."
        clearable
        style="flex: 1"
        @keyup.enter="handleSearch"
      >
        <template #prefix>
          <el-icon><Search /></el-icon>
        </template>
      </el-input>

      <el-checkbox v-model="shuffle" label="随机打乱" />

      <el-button type="primary" :loading="loading" @click="handleSearch"> 搜索 </el-button>
    </div>

    <!-- 结果列表（铺满剩余空间，内容超出纵向滚动） -->
    <el-table
      :data="articles"
      v-loading="loading"
      stripe
      border
      style="flex: 1; min-height: 0"
      empty-text="请输入关键词搜索"
      table-layout="auto"
      max-height="100%"
    >
      <el-table-column prop="id" label="ID" width="70" />
      <el-table-column prop="typename" label="分类" width="110" />
      <el-table-column prop="title" label="标题" min-width="180" show-overflow-tooltip />
      <el-table-column label="图片数" width="80" align="center">
        <template #default="{ row }">
          {{ imgCount(row.imgs) }}
        </template>
      </el-table-column>
      <el-table-column label="文字数" width="85" align="center">
        <template #default="{ row }">
          {{ textLength(row.content) }}
        </template>
      </el-table-column>
      <el-table-column label="操作" width="85" align="center">
        <template #default="{ row }">
          <el-button
            size="small"
            :type="searchStore.isCandidate(row.id) ? 'warning' : 'default'"
            @click="searchStore.toggleCandidate(row)"
          >
            {{ searchStore.isCandidate(row.id) ? '已选' : '备选' }}
          </el-button>
        </template>
      </el-table-column>
    </el-table>

    <!-- 底部：备选统计 + 分页 -->
    <div
      style="
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-top: 8px;
        flex-shrink: 0;
        font-size: 13px;
        color: #909399;
      "
    >
      <span v-if="searchStore.candidateCount > 0">
        已备选 <strong>{{ searchStore.candidateCount }}</strong> 篇
      </span>
      <span v-else />
      <el-pagination
        v-if="!shuffle && total > pageSize"
        v-model:current-page="currentPage"
        :page-size="pageSize"
        :total="total"
        layout="prev, pager, next"
        small
        @current-change="handlePageChange"
      />
    </div>
  </div>
</template>
