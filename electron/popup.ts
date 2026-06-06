import { BrowserWindow, screen } from 'electron';
import { join } from 'path';

let popupWindow: BrowserWindow | null = null;

export function createPopupWindow(title: string, message: string, type: string, theme: string) {
  if (popupWindow) {
    popupWindow.close();
  }

  const { width, height } = screen.getPrimaryDisplay().workAreaSize;
  const popupWidth = 380;
  const popupHeight = 120;

  popupWindow = new BrowserWindow({
    width: popupWidth,
    height: popupHeight,
    x: width - popupWidth - 20,
    y: height - popupHeight - 20,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    resizable: false,
    show: false,
    skipTaskbar: true,
    webPreferences: {
      preload: join(__dirname, 'preload.js'),
      sandbox: false,
    },
  });

  const url = process.env.VITE_DEV_SERVER_URL 
    ? `${process.env.VITE_DEV_SERVER_URL}#popup?title=${encodeURIComponent(title)}&message=${encodeURIComponent(message)}&type=${type}&theme=${theme}`
    : `file://${join(__dirname, '../dist/index.html')}#popup?title=${encodeURIComponent(title)}&message=${encodeURIComponent(message)}&type=${type}&theme=${theme}`;

  popupWindow.loadURL(url);

  popupWindow.once('ready-to-show', () => {
    popupWindow?.show();
    // Auto close after 5 seconds
    setTimeout(() => {
      popupWindow?.close();
      popupWindow = null;
    }, 5000);
  });

  popupWindow.on('closed', () => {
    popupWindow = null;
  });
}
