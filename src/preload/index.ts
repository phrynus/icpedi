import { contextBridge, ipcRenderer } from 'electron'
import { electronAPI } from '@electron-toolkit/preload'

// Custom APIs for renderer
const api = {}

// Expose electronAPI for the old code pattern
contextBridge.exposeInMainWorld('electronAPI', {
  openChildWindow: (url: string) => ipcRenderer.invoke('open-child-window', url),
  searchArticles: (keyword: string, limit?: number, offset?: number, shuffle?: boolean) =>
    ipcRenderer.invoke('search-articles', keyword, limit, offset, shuffle),
  testDbConnection: () => ipcRenderer.invoke('test-db-connection'),
  getDbConfig: () => ipcRenderer.invoke('get-db-config'),
  saveDbConfig: (config: {
    DB_HOST: string
    DB_PORT: string
    DB_USER: string
    DB_PASSWORD: string
    DB_NAME: string
  }) => ipcRenderer.invoke('save-db-config', config),
  publishArticle: (params: {
    url: string
    phpSessId: string
    usersId: string
    mode: string
    formData: Record<string, string>
  }) => ipcRenderer.invoke('publish-article', params)
})

// Use `contextBridge` APIs to expose Electron APIs to
// renderer only if context isolation is enabled, otherwise
// just add to the DOM global.
if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('electron', electronAPI)
    contextBridge.exposeInMainWorld('api', api)
  } catch (error) {
    console.error(error)
  }
} else {
  // @ts-ignore (define in dts)
  window.electron = electronAPI
  // @ts-ignore (define in dts)
  window.api = api
}
