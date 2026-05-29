# 🚀 How to Run Your Astrology NFT App

## Why You Need This
MetaMask doesn't work with files opened directly (file:// protocol). You need to run a local web server.

## 📋 Quick Start Instructions

### For Windows Users:
1. Download all 3 files to the SAME folder:
   - `astrology-nft-complete__1_.html`
   - `START-SERVER-WINDOWS.bat`
   
2. Double-click `START-SERVER-WINDOWS.bat`

3. Open your browser and go to:
   ```
   http://localhost:8000/astrology-nft-complete__1_.html
   ```

4. MetaMask will now be detected! ✅

---

### For Mac/Linux Users:
1. Download all 3 files to the SAME folder:
   - `astrology-nft-complete__1_.html`
   - `START-SERVER-MAC-LINUX.sh`

2. Open Terminal and navigate to the folder:
   ```bash
   cd /path/to/your/folder
   ```

3. Run the script:
   ```bash
   ./START-SERVER-MAC-LINUX.sh
   ```

4. Open your browser and go to:
   ```
   http://localhost:8000/astrology-nft-complete__1_.html
   ```

5. MetaMask will now be detected! ✅

---

## ⚠️ Requirements
- Python installed (most computers have it by default)
- Check if you have Python:
  - Windows: Open CMD and type `python --version`
  - Mac/Linux: Open Terminal and type `python3 --version`

---

## 🛑 To Stop the Server
Press `Ctrl+C` in the terminal/command window

---

## 🔧 Troubleshooting

**"Python not found"**
- Install Python from: https://www.python.org/downloads/
- Make sure to check "Add Python to PATH" during installation

**Port 8000 already in use**
- Edit the script and change `8000` to `8080` or `3000`

**Still can't connect MetaMask**
- Make sure you're accessing via `http://localhost:8000` NOT by opening the file directly
- Check that MetaMask extension is enabled in your browser

---

## ✨ That's it!
Your app should now detect MetaMask and you can connect your wallet!
