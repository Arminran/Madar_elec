'use strict';

const { app, BrowserWindow, Menu, dialog, shell, session } = require('electron');
const path = require('path');
const fs = require('fs');

const APP_ID = 'ir.kntu.madar.elec';
const APP_NAME = 'MadarElec';






























app.setName(APP_NAME);
app.setAppUserModelId(APP_ID);

// Optional profile override (handy for tests and portable setups).
if (process.env.MADAR_USER_DATA_DIR) {
  app.setPath('userData', path.resolve(process.env.MADAR_USER_DATA_DIR));
}

let mainWindow = null;

function iconPath() {
  if (app.isPackaged && process.platform === 'win32') return process.execPath;
  return path.join(__dirname, '..', 'build', 'icon.ico');
}

function sendToRenderer(code) {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  mainWindow.webContents.executeJavaScript(code).catch(() => {});
}

function saveFilters(fileName) {
  const ext = path.extname(fileName).toLowerCase().replace('.', '');
  const names = {
    png: 'تصویر PNG',
    svg: 'تصویر برداری SVG',
    txt: 'فایل متنی'
  };
  const list = [];
  if (names[ext]) list.push({ name: names[ext], extensions: [ext] });
  list.push({ name: 'همهٔ فایل‌ها', extensions: ['*'] });
  return list;
}

function configureDownloads() {
  session.defaultSession.on('will-download', (event, item, webContents) => {
    const owner = BrowserWindow.fromWebContents(webContents) || mainWindow;
    const suggested = path.join(app.getPath('downloads'), item.getFilename());
    item.pause();

    dialog.showSaveDialog(owner, {
      title: 'ذخیرهٔ فایل',
      buttonLabel: 'ذخیره',
      cancelLabel: 'انصراف',
      defaultPath: suggested,
      filters: saveFilters(item.getFilename())
    }).then((result) => {
      if (result.canceled || !result.filePath) {
        item.cancel();
        return;
      }
      item.setSavePath(result.filePath);
      item.resume();
    }).catch(() => {
      try { item.cancel(); } catch (_) { /* noop */ }
    });
  });
}

function buildMenu() {
  const template = [
    {
      label: 'پرونده',
      submenu: [
        {
          label: 'صفحهٔ اصلی درس',
          accelerator: 'Alt+Home',
          click: () => sendToRenderer('window.showLanding && window.showLanding()')
        },
        { type: 'separator' },
        { label: 'خروج', accelerator: 'Alt+F4', role: 'quit' }
      ]
    },
    {
      label: 'نمایش',
      submenu: [
        { label: 'بارگذاری مجدد', accelerator: 'CmdOrCtrl+R', role: 'reload' },
        { type: 'separator' },
        { label: 'بزرگ‌نمایی', accelerator: 'CmdOrCtrl+=', role: 'zoomIn' },
        { label: 'کوچک‌نمایی', accelerator: 'CmdOrCtrl+-', role: 'zoomOut' },
        { label: 'اندازهٔ عادی', accelerator: 'CmdOrCtrl+0', role: 'resetZoom' },
        { type: 'separator' },
        { label: 'تمام‌صفحه', accelerator: 'F11', role: 'togglefullscreen' },
        { label: 'ابزار توسعه‌دهنده', accelerator: 'CmdOrCtrl+Shift+I', role: 'toggleDevTools' }
      ]
    },
    {
      label: 'راهنما',
      submenu: [
        {
          label: 'دربارهٔ مدار',
          click: () => {
            dialog.showMessageBox(mainWindow, {
              type: 'info',
              title: 'دربارهٔ مدار',
              message: 'درس مدار های الکتریکی',
              detail: [
                'تهیه کنندگان : امیر ارشان حقی پور و آرمین رنجبران',
                'استاد : دکتر سیفی پور',
                'دانشگاه خواجه نصیرالدین طوسی',
                '',
                'جزوهٔ تعاملی، آزمایشگاه شبیه‌سازی مدار، حل گام‌به‌گام و تمرین‌های تعاملی',
                'نسخهٔ ' + app.getVersion() + ' · کاملاً آفلاین',
                '',
                'پیشرفت مطالعه به‌صورت خودکار روی همین رایانه ذخیره می‌شود.'
              ].join('\n'),
              buttons: ['باشه'],
              noLink: true
            });
          }
        },
        {
          label: 'پوشهٔ ذخیرهٔ پیشرفت',
          click: () => { shell.openPath(app.getPath('userData')).catch(() => {}); }
        }
      ]
    }
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 940,
    minWidth: 1020,
    minHeight: 680,
    show: false,
    backgroundColor: '#102e3b',
    title: 'مدار | درس مدار های الکتریکی',
    icon: iconPath(),
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
      devTools: true
    }
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
    mainWindow.focus();
  });

  mainWindow.on('closed', () => { mainWindow = null; });

  // Keep the app self-contained: external pages open in the default browser,
  // in-app navigation is restricted to the bundled index.html.
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) shell.openExternal(url).catch(() => {});
    return { action: 'deny' };
  });

  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (url.startsWith('file://')) return;
    event.preventDefault();
    if (/^https?:\/\//i.test(url)) shell.openExternal(url).catch(() => {});
  });

  mainWindow.webContents.on('before-input-event', (event, input) => {
    if (input.type === 'keyDown' && input.key === 'F5') {
      event.preventDefault();
      mainWindow.webContents.reload();
    }
  });

  const indexFile = path.join(__dirname, '..', 'web', 'index.html');
  if (!fs.existsSync(indexFile)) {
    dialog.showErrorBox('خطا در اجرای برنامه', 'فایل برنامه پیدا نشد: ' + indexFile);
    app.quit();
    return;
  }
  mainWindow.loadFile(indexFile).catch((err) => {
    dialog.showErrorBox('خطا در اجرای برنامه', String(err));
  });
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
  });

  app.whenReady().then(() => {
    configureDownloads();
    buildMenu();
    session.defaultSession.setPermissionRequestHandler((_wc, _permission, callback) => callback(false));
    createWindow();
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
}
