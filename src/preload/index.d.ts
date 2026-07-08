import { ElectronAPI } from '@electron-toolkit/preload'

declare global {
  interface Window {
    electron: ElectronAPI
    api: unknown
    electronAPI: {
      openChildWindow: (url: string) => Promise<ChildWindowResult>
      searchArticles: (
        keyword: string,
        limit?: number,
        offset?: number,
        shuffle?: boolean
      ) => Promise<SearchArticlesResult>
      testDbConnection: () => Promise<DbConnectionResult>
      getDbConfig: () => Promise<DbConfigResult>
      saveDbConfig: (config: DbConfigData) => Promise<{ success: boolean; error?: string }>
      publishArticle: (params: PublishParams) => Promise<PublishResult>
    }
  }

  interface ElectronCookie {
    name: string
    value: string
    domain: string
    path: string
    httpOnly: boolean
    secure: boolean
    expirationDate?: number
  }

  interface CookieField {
    name: string
    value: string
  }

  interface ChildWindowResult {
    success: boolean
    cookies: ElectronCookie[]
    phpSessId: CookieField | null
    usersId: CookieField | null
    error?: string
  }

  interface ArticleItem {
    id: number
    db: string
    website: string
    typename: string
    title: string
    litpic: string
    content: string
    imgs: unknown
    created_at: string
    score: number
  }

  interface SearchArticlesResult {
    success?: boolean
    error?: string
    total: number
    list: ArticleItem[]
  }

  interface DbConnectionResult {
    success: boolean
    message: string
  }

  interface DbConfigData {
    DB_HOST: string
    DB_PORT: string
    DB_USER: string
    DB_PASSWORD: string
    DB_NAME: string
  }

  interface DbConfigResult {
    success: boolean
    config?: DbConfigData
    error?: string
  }

  interface PublishParams {
    url: string
    phpSessId: string
    usersId: string
    mode: string
    formData: Record<string, string>
  }

  interface PublishResult {
    success: boolean
    status?: number
    body?: string
    error?: string
  }
}
