import { app, shell, BrowserWindow, ipcMain } from 'electron'
import { join, dirname } from 'path'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import icon from '../../build/icon.png?asset'
import fs from 'fs'

function createWindow(): void {
  // Create the browser window.
  const mainWindow = new BrowserWindow({
    width: 900,
    height: 670,
    show: false,
    autoHideMenuBar: true,
    ...(process.platform === 'linux' ? { icon } : {}),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false,
      nodeIntegration: true,
      contextIsolation: true
    }
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow.show()
  })

  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  // HMR for renderer base on electron-vite cli.
  // Load the remote URL for development or the local html file for production.
  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

// This method will be called when Electron has finished
// initialization and is ready to create browser windows.
// Some APIs can only be used after this event occurs.
app.whenReady().then(() => {
  // Set app user model id for windows
  electronApp.setAppUserModelId('com.electron')

  // Default open or close DevTools by F12 in development
  // and ignore CommandOrControl + R in production.
  // see https://github.com/alex8088/electron-toolkit/tree/master/packages/utils
  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  // IPC test
  ipcMain.on('ping', () => console.log('pong'))

  // 文件路径解析：
  // - 若设置了 CARDS_DIR，优先使用该目录
  // - 开发环境（is.dev）默认写入项目目录 src/renderer/src/recource
  // - 生产环境（win-unpacked 场景）默认直接读写 exe/resources/app-resources
  const getBaseDir = (): string => {
    const envDir = process.env.CARDS_DIR
    if (envDir && envDir.length > 0) return envDir
    if (is.dev) {
      return join(process.cwd(), 'src', 'renderer', 'src', 'recource')
    }
    return join(process.resourcesPath, 'app-resources')
  }
  // 确保基础目录存在
  try {
    fs.mkdirSync(getBaseDir(), { recursive: true })
  } catch (e) {
    console.warn('创建卡库目录失败：', e)
  }

  // 生产环境首次运行时，从打包的只读资源 app-resources 中拷贝默认 JSON 到可写目录
  const seedDefaultsIfNeeded = () => {
    if (is.dev) return
    try {
      const resourcesDir = join(process.resourcesPath, 'app-resources')
      const destDir = getBaseDir()
      // 若当前模式就是在 resources 读写，则不进行拷贝（避免覆盖内置文件）
      if (destDir.startsWith(resourcesDir)) return
      const defaults = ['card2.json']
      for (const file of defaults) {
        const src = join(resourcesDir, file)
        const dst = join(destDir, file)
        const shouldSeed = (() => {
          if (!fs.existsSync(dst)) return true
          try {
            const raw = fs.readFileSync(dst, 'utf-8')
            // 空文件或空对象则采用种子
            if (!raw || raw.trim().length === 0) return true
            const obj = JSON.parse(raw)
            if (obj && typeof obj === 'object' && Object.keys(obj).length === 0) return true
            return false
          } catch {
            // 无法读取/解析则使用种子
            return true
          }
        })()

        if (shouldSeed && fs.existsSync(src)) {
          fs.mkdirSync(dirname(dst), { recursive: true })
          fs.copyFileSync(src, dst)
        }
      }
    } catch (e) {
      console.warn('拷贝默认卡库失败：', e)
    }
  }
  seedDefaultsIfNeeded()

  const resolveFilePath = (name: string): string => join(getBaseDir(), name)

  // 广播写入变更，通知渲染端刷新数据
  const broadcastJsonChanged = (name: string) => {
    try {
      const windows = BrowserWindow.getAllWindows()
      for (const w of windows) {
        w.webContents.send('file:json-changed', name)
      }
    } catch (e) {
      console.warn('广播 JSON 变更失败：', e)
    }
  }

  const startFileWatcher = () => {
    try {
      const dir = getBaseDir()
      fs.watch(dir, { persistent: true }, (_event, filename) => {
        if (!filename) return
        if (filename === 'card2.json' || filename === 'cord.json') {
          broadcastJsonChanged(filename)
        }
      })
    } catch (e) {
      console.warn('文件监听初始化失败：', e)
    }
  }

  // 返回当前读写基础目录，供渲染端诊断显示
  ipcMain.handle('file:get-base-dir', async () => {
    return getBaseDir()
  })

  // 显式从打包资源读取（只读），用于诊断或强制采用内置数据
  ipcMain.handle('file:read-json-from-res', async (_event, name: string) => {
    try {
      const srcPath = is.dev ? join(process.cwd(), 'src', 'renderer', 'src', 'recource', name) : join(process.resourcesPath, 'app-resources', name)
      const raw = fs.existsSync(srcPath) ? fs.readFileSync(srcPath, 'utf-8') : '{}'
      return JSON.parse(raw)
    } catch (e) {
      console.warn('从资源读取 JSON 失败：', e)
      return {}
    }
  })

  // 异步读写（推荐）
  ipcMain.handle('file:read-json', async (_event, name: string) => {
    const filePath = resolveFilePath(name)
    try {
      const raw = fs.existsSync(filePath) ? fs.readFileSync(filePath, 'utf-8') : '{}'
      return JSON.parse(raw)
    } catch (e) {
      console.warn('读取 JSON 失败：', e)
      return {}
    }
  })
  ipcMain.handle('file:write-json', async (_event, name: string, data: any) => {
    const filePath = resolveFilePath(name)
    try {
      fs.mkdirSync(dirname(filePath), { recursive: true })
      fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8')
      broadcastJsonChanged(name)
      return true
    } catch (e) {
      console.warn('写入 JSON 失败：', e)
      return false
    }
  })

  // 同步读写（用于现有同步接口兼容）
  ipcMain.on('file:read-json-sync', (event, name: string) => {
    const filePath = resolveFilePath(name)
    try {
      const raw = fs.existsSync(filePath) ? fs.readFileSync(filePath, 'utf-8') : '{}'
      event.returnValue = JSON.parse(raw)
    } catch (e) {
      console.warn('读取 JSON 同步失败：', e)
      event.returnValue = {}
    }
  })
  ipcMain.on('file:write-json-sync', (event, name: string, data: any) => {
    const filePath = resolveFilePath(name)
    try {
      fs.mkdirSync(dirname(filePath), { recursive: true })
      fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8')
      broadcastJsonChanged(name)
      event.returnValue = true
    } catch (e) {
      console.warn('写入 JSON 同步失败：', e)
      event.returnValue = false
    }
  })

  ipcMain.on('file:emit-json-changed', (_event, name: string) => {
    broadcastJsonChanged(name)
  })

  startFileWatcher()

  createWindow()

  app.on('activate', function () {
    // On macOS it's common to re-create a window in the app when the
    // dock icon is clicked and there are no other windows open.
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

// Quit when all windows are closed, except on macOS. There, it's common
// for applications and their menu bar to stay active until the user quits
// explicitly with Cmd + Q.
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

// In this file you can include the rest of your app's specific main process
// code. You can also put them in separate files and require them here.
