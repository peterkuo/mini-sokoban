# Mini Sokoban（倉庫搬運工）

極簡懷舊推箱解謎小遊戲（極簡懷舊小遊戲系列 `#08`）。

## 特色
- 20 道精煉原創關卡，全數經 BFS 驗證可解並附理論最佳 Par 步數
- 無限悔步（`Z`）＋可悔步重來（`R`）＋牆角死局自動警示
- GEO（極簡幾何）與 LCD（單色掌機）雙主題一鍵切換
- Web Audio 合成極簡復古音效（可靜音、`pagehide` 自動釋放）
- 支援 18 種語言、PWA 安裝、與單檔離線 `offline.html` 下載

## 本機開發與驗證
```bash
node tools/icons.mjs
node tools/prepare-preview.mjs
node --test tools/state-test.mjs
node tools/verify.mjs
```

## 授權
MIT License © 2026 TaiOne
