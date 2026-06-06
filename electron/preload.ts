import { contextBridge, ipcRenderer } from 'electron'

contextBridge.exposeInMainWorld('electron', {
    send: (channel: string, data?: any) => {
        const validChannels = ['show-notification']
        if (validChannels.includes(channel)) {
            ipcRenderer.send(channel, data)
        }
    },
    on: (channel: string, callback: (...args: any[]) => void) => {
        const validChannels = ['on-snooze']
        if (validChannels.includes(channel)) {
            ipcRenderer.on(channel, (event, ...args) => callback(...args))
        }
    },
    invoke: (channel: string, data?: any) => {
        const validChannels = ['minimize-window', 'close-window', 'read-audio-file', 'close-alert-window', 'snooze-reminder', 'open-action-path']
        if (validChannels.includes(channel)) {
            return ipcRenderer.invoke(channel, data)
        }
    },
})
