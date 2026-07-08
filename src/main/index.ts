/**
 * Electron 主进程
 *
 * 职责：
 * 1. 创建主窗口加载 Vue 前端
 * 2. 通过 IPC 接收渲染进程请求，打开子窗口加载目标 URL
 * 3. 子窗口关闭时自动从 session 中抓取对应域名的 Cookie 并返回
 */

import { app, BrowserWindow, ipcMain, session, Menu, net, shell } from 'electron'
import { join } from 'path'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import { searchArticles, testConnection, reloadConfig, closePool } from './database'
import { readDbConfig, writeDbConfig } from './env-store'
import icon from '../../resources/icon.png?asset'

/** 主窗口引用 */
let mainWindow: BrowserWindow | null = null

/**
 * 创建主窗口（原生 Windows 边框，保留最小化/最大化/关闭按钮）
 * - contextIsolation:true → 渲染进程隔离，通过 preload 暴露安全 API
 */
function createMainWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    show: false,
    autoHideMenuBar: true,
    ...(process.platform === 'linux' ? { icon } : {}),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow!.show()
  })

  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  Menu.setApplicationMenu(null)

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

// ===================== IPC 通道 =====================

/**
 * IPC 通道：open-child-window
 *
 * 流程：
 * 1. 渲染进程调用 electronAPI.openChildWindow(url)
 * 2. 主进程创建模态子窗口加载该 URL
 * 3. 用户在子窗口中操作（如登录）
 * 4. 子窗口关闭 → 触发 closed 事件
 * 5. 从 defaultSession 中读取该域名的所有 Cookie
 * 6. 通过 Promise resolve 将 Cookie 列表及 PHPSESSID/users_id 返回给渲染进程
 */
ipcMain.handle('open-child-window', async (_event, url: string) => {
  return new Promise((resolve) => {
    const child = new BrowserWindow({
      width: 1000,
      height: 700,
      parent: mainWindow!,
      modal: true,
      webPreferences: { contextIsolation: true, nodeIntegration: false }
    })

    child.loadURL(url)

    child.on('closed', async () => {
      try {
        const domain = new URL(url).hostname
        const cookies = await session.defaultSession.cookies.get({ domain })

        /** 提取关键字段 */
        const phpSessId = cookies.find((c) => c.name === 'PHPSESSID')
        const usersId = cookies.find((c) => c.name === 'users_id')

        resolve({
          success: true,
          cookies,
          phpSessId: phpSessId ? { name: phpSessId.name, value: phpSessId.value } : null,
          usersId: usersId ? { name: usersId.name, value: usersId.value } : null
        })
      } catch (err: unknown) {
        resolve({
          success: false,
          error: String(err),
          cookies: [],
          phpSessId: null,
          usersId: null
        })
      }
    })
  })
})

/**
 * IPC 通道：search-articles
 *
 * 根据关键词搜索文章，返回按权重排序的结果
 */
ipcMain.handle(
  'search-articles',
  async (_event, keyword: string, limit?: number, offset?: number, shuffle?: boolean) => {
    try {
      return await searchArticles(keyword, limit, offset, shuffle)
    } catch (err: unknown) {
      console.error('[main] search-articles error:', err)
      return { success: false, error: String(err), total: 0, list: [] }
    }
  }
)

/**
 * IPC 通道：test-db-connection
 *
 * 测试 MySQL 数据库连接是否正常
 */
ipcMain.handle('test-db-connection', async () => {
  try {
    const result = await testConnection()
    return {
      success: result.ok,
      message: result.ok ? '数据库连接成功' : `连接失败: ${result.error}`
    }
  } catch (err: unknown) {
    console.error('[main] test-db-connection error:', err)
    return { success: false, message: String(err) }
  }
})

/**
 * IPC 通道：get-db-config
 *
 * 读取当前 .env 中的数据库配置
 */
ipcMain.handle('get-db-config', async () => {
  try {
    return { success: true, config: readDbConfig() }
  } catch (err: unknown) {
    return { success: false, error: String(err) }
  }
})

/**
 * IPC 通道：save-db-config
 *
 * 保存数据库配置到 .env 并重载连接池
 */
ipcMain.handle(
  'save-db-config',
  async (
    _event,
    config: {
      DB_HOST: string
      DB_PORT: string
      DB_USER: string
      DB_PASSWORD: string
      DB_NAME: string
    }
  ) => {
    try {
      writeDbConfig(config)
      await reloadConfig()
      return { success: true }
    } catch (err: unknown) {
      return { success: false, error: String(err) }
    }
  }
)

/**
 * IPC 通道：publish-article
 *
 * 通过 HTTP POST 发布文章/产品到目标站点
 */
ipcMain.handle(
  'publish-article',
  async (
    _event,
    params: {
      url: string
      phpSessId: string
      usersId: string
      mode: string
      formData: Record<string, string>
    }
  ) => {
    try {
      const body = new URLSearchParams(params.formData).toString()
      const resp = await net.fetch(params.url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Cookie: `PHPSESSID=${params.phpSessId}; users_id=${params.usersId}`
        },
        body
      })
      const text = await resp.text()
      return { success: resp.ok, status: resp.status, body: text }
    } catch (err: unknown) {
      console.error('[main] publish-article error:', err)
      return { success: false, error: String(err) }
    }
  }
)

// ===================== 应用生命周期 =====================

app.whenReady().then(() => {
  // Set app user model id for windows
  electronApp.setAppUserModelId('com.icpedi.tool')

  // Default open or close DevTools by F12 in development
  // and ignore CommandOrControl + R in production.
  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  createMainWindow()

  app.on('activate', function () {
    if (BrowserWindow.getAllWindows().length === 0) createMainWindow()
  })
})

app.on('before-quit', async () => {
  await closePool()
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
