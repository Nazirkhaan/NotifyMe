import { app, BrowserWindow, Tray, Menu, nativeImage, ipcMain, Notification, dialog, protocol, net, shell } from 'electron'
import { join } from 'path'
import { pathToFileURL } from 'url'

let mainWindow: BrowserWindow | null = null
let tray: Tray | null = null

// Register media protocol
protocol.registerSchemesAsPrivileged([
    { scheme: 'media', privileges: { bypassCSP: true, secure: true, standard: true, supportFetchAPI: true, stream: true } }
])

function createWindow() {
    mainWindow = new BrowserWindow({
        width: 900,
        height: 700,
        show: false,
        frame: false, // Standard premium feel with custom titlebar
        backgroundColor: '#0f172a',
        webPreferences: {
            preload: join(__dirname, 'preload.js'),
            sandbox: false,
        },
    })

    if (process.env.VITE_DEV_SERVER_URL) {
        mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL)
    } else {
        mainWindow.loadFile(join(__dirname, '../dist/index.html'))
    }

    mainWindow.once('ready-to-show', () => {
        mainWindow?.show()
    })

    mainWindow.on('closed', () => {
        mainWindow = null
    })
}

function createTray() {
    const icon = nativeImage.createEmpty() // Placeholder for real icon
    tray = new Tray(icon)
    const contextMenu = Menu.buildFromTemplate([
        { label: 'Show NotifyMe', click: () => mainWindow?.show() },
        { type: 'separator' },
        { label: 'Quit', click: () => app.quit() },
    ])
    tray.setToolTip('NotifyMe')
    tray.setContextMenu(contextMenu)
}

app.whenReady().then(() => {
    // Register media protocol handler
    protocol.handle('media', (request) => {
        const url = request.url
        console.log(`[Main] Media protocol request: ${url}`)
        try {
            const decodedPath = decodeURIComponent(url.slice('media://'.length))
            console.log(`[Main] Decoded path: ${decodedPath}`)
            const fileUrl = pathToFileURL(decodedPath).toString()
            console.log(`[Main] Fetching from: ${fileUrl}`)
            return net.fetch(fileUrl)
        } catch (error) {
            console.error(`[Main] Media protocol error:`, error)
            return new Response('Error', { status: 500 })
        }
    })

    if (process.platform === 'win32') {
        app.setAppUserModelId('com.notify.app')
    }
    createWindow()
    createTray()

    app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) createWindow()
    })
})

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit()
})

// IPC Handlers
ipcMain.on('show-notification', (event, { id, title, body, silent, theme, type }) => {
    // Show system notification
    new Notification({ title, body, silent }).show()
    
    // Also show on-screen pop-up
    createAlertWindow(id, title, body, theme, type)
})

function createAlertWindow(id: string, title: string, body: string, theme: string = 'glass', type: string = 'info') {
    const alertWin = new BrowserWindow({
        width: 400,
        height: 260,
        frame: false,
        alwaysOnTop: true,
        transparent: true,
        backgroundColor: '#00000000',
        resizable: false,
        webPreferences: {
            preload: join(__dirname, 'preload.js'),
            sandbox: false,
        },
    })

    const query = new URLSearchParams({
        alert: 'true',
        id: id,
        title: title,
        body: body,
        theme: theme,
        type: type
    }).toString()

    if (process.env.VITE_DEV_SERVER_URL) {
        alertWin.loadURL(`${process.env.VITE_DEV_SERVER_URL}?${query}`)
    } else {
        alertWin.loadFile(join(__dirname, '../dist/index.html'), { query: JSON.parse(JSON.stringify(Object.fromEntries(new URLSearchParams(query)))) })
    }

    alertWin.once('ready-to-show', () => alertWin.show())
}

ipcMain.handle('minimize-window', () => mainWindow?.minimize())
ipcMain.handle('close-window', () => mainWindow?.hide()) // Hide instead of close for tray apps
ipcMain.handle('close-alert-window', (event) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    win?.close()
})

ipcMain.handle('snooze-reminder', (event, id: string) => {
    // Forward the snooze event to the main window
    mainWindow?.webContents.send('on-snooze', id)
    
    // Close the alert window that requested the snooze
    const win = BrowserWindow.fromWebContents(event.sender)
    win?.close()
})

ipcMain.handle('read-audio-file', async () => {
    const result = await dialog.showOpenDialog({
        properties: ['openFile'],
        filters: [
            { name: 'Audio', extensions: ['mp3', 'wav', 'ogg', 'm4a', 'aac', 'flac'] }
        ]
    })
    if (result.canceled || result.filePaths.length === 0) return null

    const filePath = result.filePaths[0]
    const fs = await import('fs')
    const path = await import('path')

    try {
        const buffer = fs.readFileSync(filePath)
        const ext = path.extname(filePath).slice(1).toLowerCase()
        const mimeMap: Record<string, string> = {
            mp3: 'audio/mpeg',
            wav: 'audio/wav',
            ogg: 'audio/ogg',
            m4a: 'audio/mp4',
            aac: 'audio/aac',
            flac: 'audio/flac',
        }
        const mime = mimeMap[ext] || 'audio/mpeg'
        const base64 = buffer.toString('base64')
        const dataUrl = `data:${mime};base64,${base64}`
        const name = path.basename(filePath, path.extname(filePath))
        console.log(`[Audio] Read file "${filePath}", size=${buffer.length}, name="${name}"`)
        return { name, dataUrl }
    } catch (e) {
        console.error(`[Audio] Failed to read file:`, e)
        return null
    }
})

ipcMain.handle('open-action-path', async (event, actionPath: string) => {
    if (!actionPath) return
    
    try {
        console.log(`[Electron] Attempting to open action path: "${actionPath}"`)
        if (actionPath.startsWith('http')) {
            console.log(`[Electron] Opening external URL: "${actionPath}"`)
            await shell.openExternal(actionPath)
        } else {
            console.log(`[Electron] Opening local path: "${actionPath}"`)
            const error = await shell.openPath(actionPath)
            if (error) {
                console.error(`[Electron] Failed to open path "${actionPath}": ${error}`)
            } else {
                console.log(`[Electron] Successfully opened path: "${actionPath}"`)
            }
        }
    } catch (e) {
        console.error(`[Electron] Error in open-action-path:`, e)
    }
})
