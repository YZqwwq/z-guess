import { ElectronAPI } from '@electron-toolkit/preload'

declare global {
  interface Window {
    electron: ElectronAPI
    api: {
      readJsonSync: (name: string) => Record<string, any>
      writeJsonSync: (name: string, data: Record<string, any>) => void
      readJson: (name: string) => Promise<Record<string, any>>
      writeJson: (name: string, data: Record<string, any>) => Promise<boolean>
      emitJsonChanged: (name: string) => void
      getBaseDir: () => Promise<string>
      readJsonFromResources: (name: string) => Promise<Record<string, any>>
      onJsonChanged: (handler: (name: string) => void) => void
    }
  }
}
