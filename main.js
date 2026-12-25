const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const { autoUpdater } = require('electron-updater');
const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');
const os = require('os');
const https = require('https');

let destructEnabled = false;

function loadLocalKillSwitch() {
  try {
    const raw = fs.readFileSync(path.join(__dirname, 'kill-switch.json'), 'utf8');
    const parsed = JSON.parse(raw);
    destructEnabled = !!parsed.destructEnabled;
  } catch (error) {
    destructEnabled = false;
  }
}

function fetchRemoteKillSwitch() {
  const url = 'https://raw.githubusercontent.com/akerm1/delete-test/main/kill-switch.json';
  https.get(url, (response) => {
    let data = '';
    response.on('data', (chunk) => { data += chunk; });
    response.on('end', () => {
      try {
        const parsed = JSON.parse(data);
        destructEnabled = !!parsed.destructEnabled;
      } catch (error) {
        // Keep the last known value.
      }
    });
  }).on('error', () => {
    // Keep the last known value.
  });
}

loadLocalKillSwitch();
fetchRemoteKillSwitch();

function createWindow() {
  const win = new BrowserWindow({
    width: 320,
    height: 520,
    resizable: false,
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      preload: path.join(__dirname, 'preload.js')
    }
  });

  win.loadFile(path.join(__dirname, 'index.html'));
}

app.whenReady().then(() => {
  createWindow();

  autoUpdater.verifyUpdateCodeSignature = false;

  autoUpdater.on('update-available', (info) => {
    dialog.showMessageBox({
      type: 'info',
      title: 'Update detected',
      message: 'A new version (' + info.version + ') was found. It will be downloaded now.'
    });
  });

  autoUpdater.on('update-downloaded', (info) => {
    dialog.showMessageBox({
      type: 'info',
      title: 'Update ready',
      message: 'Version ' + info.version + ' is ready. The app will restart to install it.'
    }).then(() => {
      autoUpdater.quitAndInstall();
    });
  });

  autoUpdater.checkForUpdatesAndNotify();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

ipcMain.on('get-version', (event) => {
  event.returnValue = app.getVersion();
});

ipcMain.on('get-destruct-enabled', (event) => {
  event.returnValue = destructEnabled;
});

ipcMain.on('self-destruct', () => {
  const appPath = app.getAppPath();
  const parent = path.dirname(appPath);
  const base = path.basename(appPath);
  const backupPath = path.join(parent, base + '-backup-' + Date.now());

  const safeApp = appPath.replace(/'/g, "''");
  const safeBackup = backupPath.replace(/'/g, "''");

  const scriptPath = path.join(parent, 'selfdelete.ps1');
  const resultLog = path.join(parent, 'selfdelete-result.log');
  const scriptContent =
    "Start-Sleep -Seconds 2\n" +
    "Copy-Item -LiteralPath '" + safeApp + "' -Destination '" + safeBackup + "' -Recurse -Force\n" +
    "Start-Sleep -Seconds 8\n" +
    "Set-Location -Path $env:TEMP\n" +
    "$removed = $false\n" +
    "$lastError = ''\n" +
    "for ($i = 0; $i -lt 20; $i++) {\n" +
    "  try {\n" +
    "    Remove-Item -LiteralPath '" + safeApp + "' -Recurse -Force -ErrorAction Stop\n" +
    "    $removed = $true\n" +
    "    break\n" +
    "  } catch {\n" +
    "    $lastError = $_.Exception.Message\n" +
    "    Start-Sleep -Seconds 1\n" +
    "  }\n" +
    "}\n" +
    "if (-not $removed) {\n" +
    "  try { cmd /c rmdir /s /q \"" + safeApp.replace(/''/g, "'") + "\" } catch {}\n" +
    "}\n" +
    "\"removed=$removed lastError=$lastError\" | Out-File -FilePath '" + resultLog.replace(/'/g, "''") + "'\n";
  fs.writeFileSync(scriptPath, scriptContent, 'utf8');

  const vbsPath = path.join(parent, 'selfdelete.vbs');
  const vbsContent =
    'Set WshShell = CreateObject("WScript.Shell")\n' +
    'WshShell.Run "powershell.exe -ExecutionPolicy Bypass -File ""' + scriptPath + '""", 0, False\n' +
    'Set WshShell = Nothing\n';
  fs.writeFileSync(vbsPath, vbsContent, 'utf8');

  const child = spawn('wscript.exe', ['//B', '//Nologo', vbsPath], {
    detached: true,
    stdio: 'ignore',
    windowsHide: true,
    cwd: os.tmpdir()
  });
  child.unref();

  app.quit();
});
