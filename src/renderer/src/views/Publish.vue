<script setup lang="ts">
import { ref } from 'vue'
import { useSearchStore, CandidateArticle } from '../stores/search'
import { usePublishStore } from '../stores/publish'
import { useCookieStore } from '../stores/cookie'

const searchStore = useSearchStore()
const pubStore = usePublishStore()
const cookieStore = useCookieStore()

const publishing = ref(false)
const pubLog = ref<string[]>([])

/** 独立随机：发布人 */
function randomPublisher() {
  for (const c of searchStore.candidates) {
    const pub = pubStore.randPublisher()
    c._author = pub.author
    c._contact = pub.contact
    c._phone = pub.phone
  }
}

/** 独立随机：时间 */
function randomTime() {
  for (const c of searchStore.candidates) {
    c._addTime = pubStore.randTime()
  }
}

/** 移除 */
function remove(id: number) {
  searchStore.removeCandidate(id)
}

/** 移除全部 */
function removeAll() {
  searchStore.clearCandidates()
}

/** 发布单条（图片在此替换，空字段自动补随机值） */
async function publishOne(c: CandidateArticle): Promise<boolean> {
  const base = (pubStore.publishUrl || cookieStore.inputUrl).replace(/\/login\.php\/?$/, '')
  const url = `${base}/login.php?m=admin&c=${pubStore.mode}&a=add`
  const litpic = pubStore.replaceImgUrls(c._litpic || c.litpic)
  const content = pubStore.replaceImgUrls(c._content || c.content)

  const isProduct = pubStore.mode === 'Product'

  // 空字段自动补随机
  // 发布人（共享，两模式都需要）
  if (!c._author) {
    const pub = pubStore.randPublisher()
    c._author = pub.author || '小编'
    c._contact = pub.contact
    c._phone = pub.phone
  }
  if (!c._addTime) c._addTime = pubStore.randTime()
  if (!c._click) c._click = pubStore.randInt(pubStore.clickRange[0], pubStore.clickRange[1])
  // 产品独有：价格/库存为空或0时自动随机
  if (isProduct) {
    if (!c._price) c._price = pubStore.randInt(pubStore.priceRange[0], pubStore.priceRange[1])
    if (!c._stock) c._stock = pubStore.randInt(pubStore.stockRange[0], pubStore.stockRange[1])
  }
  const origin = pubStore.origin || '网络'

  const formData: Record<string, string> = {
    title: c.title,
    typeid: pubStore.typeid,
    litpic,
    'addonFieldExt[content]': content,
    editor_remote_img_local: '0',
    editor_img_clear_link: '0',
    author: c._author,
    origin,
    click: String(c._click || 0),
    add_time: c._addTime
  }

  // 文章独有：联系人/电话自定义字段
  if (!isProduct) {
    formData[`addonFieldExt[${pubStore.contactField}]`] = c._contact
    formData[`addonFieldExt[${pubStore.phoneField}]`] = c._phone
  }

  // 产品独有：价格/库存/虚拟销量
  if (isProduct) {
    formData.users_price = String(c._price || 0)
    formData.stock_count = String(c._stock || 0)
    formData.virtual_sales = String(c._virtualSales || 0)
  }

  const result = await window.electronAPI.publishArticle({
    url,
    phpSessId: cookieStore.phpSessId,
    usersId: cookieStore.usersId,
    mode: pubStore.mode,
    formData
  })

  return result.success
}

/** 状态记录 */
const statusMap = ref<Record<number, '' | 'pending' | 'ok' | 'fail'>>({})

/** 发布单行 */
async function publishRow(c: CandidateArticle, skipPublishCheck = false) {
  if (!skipPublishCheck && publishing.value) return
  if (!cookieStore.isLoggedIn) {
    pubLog.value.push('❌ 请先登录')
    return
  }
  if (!pubStore.typeid) {
    pubLog.value.push('❌ 请填写栏目ID')
    return
  }
  statusMap.value[c.id] = 'pending'
  const ok = await publishOne(c)
  statusMap.value[c.id] = ok ? 'ok' : 'fail'
  const icon = ok ? '✅' : '❌'
  pubLog.value.push(`${icon} [${c.id}] ${c.title} [${c._addTime}]`)
}

/** 按时间排序后发布全部 */
async function publishAll() {
  if (!pubStore.typeid) {
    pubLog.value.push('❌ 请填写栏目ID')
    return
  }
  if (!cookieStore.isLoggedIn) {
    pubLog.value.push('❌ 请先登录')
    return
  }
  publishing.value = true
  pubLog.value = []

  // 按发布时间升序排列（空时间排最前）
  const sorted = [...searchStore.candidates].sort((a, b) => {
    const ta = a._addTime || '9999'
    const tb = b._addTime || '9999'
    return ta.localeCompare(tb)
  })

  // 初始化状态
  const sm: Record<number, '' | 'pending' | 'ok' | 'fail'> = {}
  for (const c of sorted) sm[c.id] = ''
  statusMap.value = sm

  let ok = 0
  for (const c of sorted) {
    await publishRow(c, true)
    if (statusMap.value[c.id] === 'ok') ok++
    await new Promise((r) => setTimeout(r, 1000))
  }
  pubLog.value.push(`--- 完成: ${ok}/${sorted.length} ---`)
  publishing.value = false
}
</script>

<template>
  <div style="height: 100%; display: flex; flex-direction: column; gap: 10px">
    <!-- 功能区 -->
    <div
      style="
        flex-shrink: 0;
        background: #fff;
        border: 1px solid #e4e7ed;
        border-radius: 6px;
        padding: 10px 14px;
      "
    >
      <div
        style="display: flex; gap: 10px; flex-wrap: wrap; align-items: flex-end; font-size: 13px"
      >
        <!-- 类型 -->
        <div>
          <div style="margin-bottom: 2px; color: #909399">类型</div>
          <el-select v-model="pubStore.mode" size="small" style="width: 90px">
            <el-option label="文章" value="Article" />
            <el-option label="产品" value="Product" />
          </el-select>
        </div>
        <!-- 栏目ID -->
        <div>
          <div style="margin-bottom: 2px; color: #909399">栏目ID</div>
          <el-input
            v-model="pubStore.typeid"
            size="small"
            placeholder="栏目ID"
            style="width: 70px"
          />
        </div>

        <!-- 图片替换 -->
        <div>
          <div style="margin-bottom: 2px; color: #909399">图片替换</div>
          <div style="display: flex; gap: 3px; align-items: center">
            <el-input v-model="pubStore.imgReplaceFrom" size="small" style="width: 100px" />
            <span style="color: #c0c4cc">→</span>
            <el-input v-model="pubStore.imgReplaceTo" size="small" style="width: 200px" />
          </div>
        </div>
        <!-- 产品字段 -->
        <template v-if="pubStore.mode === 'Product'">
          <div>
            <div style="margin-bottom: 2px; color: #909399">价格范围</div>
            <div style="display: flex; gap: 3px; align-items: center">
              <el-input-number
                v-model="pubStore.priceRange[0]"
                size="small"
                :min="0"
                style="width: 90px"
              />
              <span style="color: #c0c4cc">~</span>
              <el-input-number
                v-model="pubStore.priceRange[1]"
                size="small"
                :min="0"
                style="width: 90px"
              />
            </div>
          </div>
          <div>
            <div style="margin-bottom: 2px; color: #909399">库存范围</div>
            <div style="display: flex; gap: 3px; align-items: center">
              <el-input-number
                v-model="pubStore.stockRange[0]"
                size="small"
                :min="0"
                style="width: 90px"
              />
              <span style="color: #c0c4cc">~</span>
              <el-input-number
                v-model="pubStore.stockRange[1]"
                size="small"
                :min="0"
                style="width: 90px"
              />
            </div>
          </div>
        </template>
        <!-- 点击数 -->
        <div>
          <div style="margin-bottom: 2px; color: #909399">点击数范围</div>
          <div style="display: flex; gap: 3px; align-items: center">
            <el-input-number
              v-model="pubStore.clickRange[0]"
              size="small"
              :min="0"
              style="width: 90px"
            />
            <span style="color: #c0c4cc">~</span>
            <el-input-number
              v-model="pubStore.clickRange[1]"
              size="small"
              :min="0"
              style="width: 90px"
            />
          </div>
        </div>
        <!-- 来源 -->
        <div>
          <div style="margin-bottom: 2px; color: #909399">来源</div>
          <el-input v-model="pubStore.origin" size="small" style="width: 70px" />
        </div>
        <!-- 自定义字段名 -->
        <div v-if="pubStore.mode === 'Article'">
          <div style="margin-bottom: 2px; color: #909399">联系人-电话字段</div>
          <div style="display: flex; gap: 3px; align-items: center">
            <el-input
              v-model="pubStore.contactField"
              size="small"
              placeholder="lxr"
              style="width: 55px"
            />
            <span style="color: #c0c4cc">/</span>
            <el-input
              v-model="pubStore.phoneField"
              size="small"
              placeholder="lxrdh"
              style="width: 55px"
            />
          </div>
        </div>
        <!-- 发布人 -->
        <div v-if="pubStore.mode === 'Article'">
          <div style="margin-bottom: 2px; color: #909399">发布人列表</div>
          <div style="display: flex; gap: 4px; align-items: flex-start">
            <el-input
              v-model="pubStore.publisherRaw"
              size="small"
              type="textarea"
              :rows="2"
              placeholder="畅娜-17790006551-公司名"
              style="width: 310px"
            />
            <el-button
              size="small"
              @click="randomPublisher"
              :disabled="searchStore.candidates.length === 0"
              >随机发布人</el-button
            >
          </div>
        </div>
        <!-- 时间范围 -->
        <div>
          <div style="margin-bottom: 2px; color: #909399">发布时间范围</div>
          <div style="display: flex; gap: 4px; align-items: center">
            <el-date-picker
              v-model="pubStore.timeRange"
              type="datetimerange"
              size="small"
              range-separator="~"
              start-placeholder="开始"
              end-placeholder="结束"
              format="YYYY-MM-DD HH:mm:ss"
              value-format="YYYY-MM-DD HH:mm:ss"
              style="width: 270px"
            />
            <el-button
              size="small"
              @click="randomTime"
              :disabled="searchStore.candidates.length === 0"
              >随机时间</el-button
            >
          </div>
        </div>
        <!-- 发布按钮 -->
        <div
          style="
            margin-left: auto;
            display: flex;
            align-items: flex-end;
            padding-bottom: 2px;
            gap: 8px;
          "
        >
          <el-button
            size="small"
            type="primary"
            :disabled="
              searchStore.candidates.length === 0 || !cookieStore.isLoggedIn || !pubStore.typeid
            "
            :loading="publishing"
            @click="publishAll"
          >
            发布全部 ({{ searchStore.candidates.length }})
          </el-button>
          <el-button
            size="small"
            type="danger"
            :disabled="searchStore.candidates.length === 0"
            @click="removeAll"
          >
            移除全部
          </el-button>
        </div>
      </div>
    </div>

    <!-- 候选列表 -->
    <el-table
      :data="searchStore.candidates"
      stripe
      border
      size="small"
      style="flex: 1; min-height: 0"
      max-height="100%"
      empty-text="请先在检索页搜索并备选文章"
    >
      <el-table-column prop="id" label="ID" width="60" />
      <el-table-column prop="typename" label="分类" width="90" />
      <el-table-column prop="title" label="标题" min-width="150" show-overflow-tooltip />
      <el-table-column label="发布人" width="130">
        <template #default="{ row }">
          <el-input v-model="row._author" size="small" placeholder="发布人" />
        </template>
      </el-table-column>
      <el-table-column v-if="pubStore.mode !== 'Product'" label="联系人" width="90">
        <template #default="{ row }">
          <el-input v-model="row._contact" size="small" placeholder="联系人" />
        </template>
      </el-table-column>
      <el-table-column v-if="pubStore.mode !== 'Product'" label="电话" width="120">
        <template #default="{ row }">
          <el-input v-model="row._phone" size="small" placeholder="电话" />
        </template>
      </el-table-column>
      <template v-if="pubStore.mode === 'Product'">
        <el-table-column label="价格" width="80">
          <template #default="{ row }">
            <el-input-number
              v-model="row._price"
              size="small"
              :min="0"
              style="width: 100%"
              controls-position="right"
            />
          </template>
        </el-table-column>
        <el-table-column label="库存" width="80">
          <template #default="{ row }">
            <el-input-number
              v-model="row._stock"
              size="small"
              :min="0"
              style="width: 100%"
              controls-position="right"
            />
          </template>
        </el-table-column>
      </template>
      <el-table-column label="发布时间" width="160">
        <template #default="{ row }">
          <el-input v-model="row._addTime" size="small" placeholder="2026-01-01 12:00:00" />
        </template>
      </el-table-column>
      <el-table-column label="点击数" width="80">
        <template #default="{ row }">
          <el-input-number
            v-model="row._click"
            size="small"
            :min="0"
            style="width: 100%"
            controls-position="right"
          />
        </template>
      </el-table-column>

      <el-table-column label="操作" width="130" align="center" fixed="right">
        <template #default="{ row }">
          <el-button
            size="small"
            type="primary"
            text
            :disabled="statusMap[row.id] === 'ok' || publishing || !pubStore.typeid"
            @click="publishRow(row)"
          >
            {{ statusMap[row.id] === 'ok' ? '已发' : '发布' }}
          </el-button>
          <el-button size="small" type="danger" text @click="remove(row.id)">移除</el-button>
        </template>
      </el-table-column>
    </el-table>

    <!-- 发布日志 -->
    <div
      v-if="pubLog.length"
      style="
        flex-shrink: 0;
        max-height: 120px;
        overflow-y: auto;
        background: #fff;
        color: #008000;
        font-family: monospace;
        font-size: 12px;
        padding: 6px 10px;
        border-radius: 4px;
        white-space: pre-wrap;
      "
    >
      <div v-for="(line, i) in pubLog" :key="i">{{ line }}</div>
    </div>
  </div>
</template>
