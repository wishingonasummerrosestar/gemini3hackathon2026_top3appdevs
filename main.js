const { app, BrowserWindow } = require('electron');
const path = require('path');

function createWindow() {
  const win = new BrowserWindow({
    width: 1200,
    height: 800,
    frame: true, // We want the close buttons
    autoHideMenuBar: true,
    webPreferences: {
      nodeIntegration: true, // Allows us to use require() in HTML
      contextIsolation: false // Simplifies logic for Hackathon speed
    }
  });

  win.loadFile('index.html');
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});