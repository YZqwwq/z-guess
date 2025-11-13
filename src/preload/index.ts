import { contextBridge, ipcRenderer } from 'electron'
import { electronAPI } from '@electron-toolkit/preload'
// 不再在 preload 直接操作 fs/path，改为调用主进程 IPC 通道

// 通过 contextBridge 暴露文件读写 API，适配 contextIsolation=true
const api = {
  // 同步接口：兼容现有渲染端调用
  readJsonSync(name: string): Record<string, any> {
    return ipcRenderer.sendSync('file:read-json-sync', name)
  },
  writeJsonSync(name: string, data: Record<string, any>): void {
    ipcRenderer.sendSync('file:write-json-sync', name, data)
  },
  // 异步接口：若后续需要
  readJson(name: string): Promise<Record<string, any>> {
    return ipcRenderer.invoke('file:read-json', name)
  },
  writeJson(name: string, data: Record<string, any>): Promise<boolean> {
    return ipcRenderer.invoke('file:write-json', name, data)
  }
  ,
  emitJsonChanged(name: string): void {
    ipcRenderer.send('file:emit-json-changed', name)
  }
  ,
  // 诊断：获取主进程当前读写目录
  getBaseDir(): Promise<string> {
    return ipcRenderer.invoke('file:get-base-dir')
  }
  ,
  // 显式从资源读取（只读）
  readJsonFromResources(name: string): Promise<Record<string, any>> {
    return ipcRenderer.invoke('file:read-json-from-res', name)
  }
  ,
  // 订阅：主进程写入某 JSON 后的通知
  onJsonChanged(handler: (name: string) => void): void {
    ipcRenderer.on('file:json-changed', (_event, name: string) => {
      try { handler(name) } catch (e) { /* 忽略订阅方异常 */ }
    })
  }
}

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
