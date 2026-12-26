# 霓虹猜拳場｜Windows M1–M4

1. 在已安裝 Python 3.13 的 Windows 雙擊 start.cmd。首次缺少 FastAPI 或 Uvicorn 時會用 pip 安裝依賴。保留終端機視窗。
2. 用 Chrome 開啟 http://127.0.0.1:8000 。請勿直接雙擊 index.html。
3. 點「開啟鏡頭」，允許相機。第一次使用需連網從 jsDelivr 和 Google 載入 MediaPipe 0.10.14 及手勢模型。影像在瀏覽器處理，送到後端的是回合代碼和拳種。
4. 面向鏡頭舉單手，剪刀比 V、石頭握拳、布張掌。按「開始倒數」，倒數到 1 前出拳並保持。最後 850 毫秒內最近五次至少四次一致且分數達 65% 才計分。平手重來，先贏兩次獲勝。
5. 沒有鏡頭或無法連網時選「手動出拳」。按「重新開始」清除比分。結束時在終端機按 Ctrl+C。

## 驗收

在本目錄執行 python -m pip install -r requirements.txt 及 python -m unittest。手動檢查三種拳、無手不計分、鏡頭權限拒絕後可切換手動、重開歸零。喇叭播放勝負音，GPIO 僅輸出模擬訊息。單人單分頁、單程序，重啟不保留比分。尚未部署至樹莓派。

## Pi 4 蜂鳴器
只使用 BOARD 8（GPIO14）。先關閉 UART 並重開機，用 pinctrl get 14 確認為 ip (input) 或 op 且為 lo（低電位輸出）。測試前先停止使用蜂鳴器的伺服器。斷電後接上課堂的被動蜂鳴器驅動電路，控制訊號接實體 8，共地接 6。請勿直接接未知負載。
在專題虛擬環境安裝 python -m pip install rpi-lgpio（不可與 RPi.GPIO 共存）。先執行 python buzzer.py 試聽，再執行 BUZZER=1 python main.py 啟用實體模式，瀏覽器靜音。未指定時維持模擬模式。
