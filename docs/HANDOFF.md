# mini-sokoban 交接紀錄

- 目前版本：`v001`（2026-12-31）
- 狀態：已完成本機建置、全套自動化驗收與獨立評審團 2.1 放行（Round 2：**93 / 100 PASS**，0 P0 / 0 P1），已乾淨提交至本機 `main` 分支，**待 GH 發布員統一建倉、推送與開啟 Pages**。
- 遊戲定位：極簡懷舊小遊戲系列 `#08`（動腦型），20 道原創精煉倉庫番關卡（全數經 BFS 演算法驗證可解且 `par` 等於理論最佳步數），支援無限悔步、可悔步重來、牆角死局自動警示、GEO／LCD 雙主題、18 國語系與離線單檔 HTML。
- 驗收紀錄：
  - `node --test tools/state-test.mjs`：2/2 PASS（含 20 關 BFS 最佳步數校驗與 `restartUndoable` 驗證）
  - `node tools/verify.mjs`：20/20 PASS
  - `node ../webapp-kit/tools/test-profile.mjs . --require-confirmed`：PASS
  - `node ../webapp-kit/tools/stability-lint.mjs . --strict`：0 error / 0 warn
  - `node ../webapp-kit/tools/stability-smoke.mjs .`：8/8 PASS
  - 四視窗截圖（`1280×800` GEO/LCD、`390×844`、`844×390`）：全數零溢位
  - 獨立評審團 2.1：Round 1 `89/100 HOLD`（修復 R099 可悔步重來 + 踩目標點可視化 + LCD 死角箱視覺區隔）→ Round 2 **`93/100 PASS`**
- 測試覆蓋：[tools/test-profile.json](../tools/test-profile.json)
