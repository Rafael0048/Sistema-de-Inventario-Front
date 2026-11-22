const { app, BrowserWindow, shell } = require('electron');
const path = require('path');

// Modo desarrollo: carga el servidor de Vite (npm run dev en el puerto 4000).
// ELECTRON_LOAD_DIST=1 fuerza cargar dist/ sin empaquetar, para probar el build como en producción.
const isDev = !app.isPackaged && process.env.ELECTRON_LOAD_DIST !== '1';

function createWindow() {
  const mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true
    }
  });

  // Los enlaces externos se abren en el navegador del sistema, no dentro de la app
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });

  if (isDev) {
    mainWindow.loadURL('http://localhost:4000');
    mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadFile(path.join(__dirname, 'dist/index.html'));
  }
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
