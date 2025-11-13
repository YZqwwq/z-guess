// 渲染端仅通过 preload 暴露的主进程 IPC 桥进行读写，不直接使用 fs/path

type AnyObject = Record<string, any>

const w = window as any
const bridgeApi: { readJsonSync?: (name: string) => AnyObject; writeJsonSync?: (name: string, data: AnyObject) => void; readJson?: (name: string) => Promise<AnyObject>; writeJson?: (name: string, data: AnyObject) => Promise<boolean> } = w.api || {}

export function hasBridge(): boolean {
  return typeof bridgeApi.readJsonSync === 'function' && typeof bridgeApi.writeJsonSync === 'function'
}

// 路径解析完全由主进程负责；渲染端不拼接、不判断存在性

export function readJsonSync(name: string): AnyObject {
  if (!hasBridge()) {
    throw new Error('读取不可用：缺少主进程桥（window.api.readJsonSync）')
  }
  return bridgeApi.readJsonSync!(name)
}

export function writeJsonSync(name: string, data: AnyObject): void {
  if (!hasBridge()) {
    throw new Error('写入不可用：缺少主进程桥（window.api.writeJsonSync）')
  }
  // Electron 的 IPC 需要可结构化克隆的纯对象；Vue 的 reactive/ref 产生 Proxy 会导致
  // "An object could not be cloned"。这里统一转换为普通 JSON 对象。
  let payload: AnyObject = data
  try {
    payload = JSON.parse(JSON.stringify(data))
  } catch (_) {
    // 兜底：如果 stringify 失败，直接传原对象（尽量不出现非 JSON 数据）
    payload = data
  }
  bridgeApi.writeJsonSync!(name, payload)
}

export async function readJson(name: string): Promise<AnyObject> {
  if (typeof bridgeApi.readJson !== 'function') return readJsonSync(name)
  return bridgeApi.readJson!(name)
}

export async function writeJson(name: string, data: AnyObject): Promise<boolean> {
  if (typeof bridgeApi.writeJson !== 'function') {
    writeJsonSync(name, data)
    return true
  }
  return bridgeApi.writeJson!(name, data)
}