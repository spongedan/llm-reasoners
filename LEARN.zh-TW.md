# 從下一個 token 到搜尋樹

在 /workspace/llm-reasoners 執行下列命令。啟動腳本使用 .venv 和 ../smol 裡的 HuggingFaceTB/SmolLM2-135M-Instruct，離線使用 CPU。這是額外加入的教學範例，使用純文字續寫，建議先用英文。

```bash
./learn.sh --width 1
./learn.sh --width 2
./learn.sh "Once upon a time" --steps 6 --width 3
```

## 先看第二步

第一步列出至少三個候選 token。百分比是模型在整個詞彙表上的條件機率，畫面只列出前幾名。寬度 1 每次只沿最高分路徑前進，寬度 2 會同時保留兩條路徑。留意第二步的行數，即使最終答案相同，搜尋成本也不同。

預設例子中，模型先選 Paris 的機率約為 46.93%，接著選句點的機率約為 53.89%。兩步的聯合機率約為 25.29%。程式把各步的自然對數機率相加，分數越高代表序列越可能。這個評分不保證事實正確，也可能偏好較短的答案。達到步數上限時，句子可能還沒結束。

## 對照原始碼

1. 在 learn.py 看 NextToken.get_actions 如何從 logits 取得候選 token，再看 TextWorld.step 如何把 token 接到序列後面。
2. 在 reasoners/base.py 看 Reasoner.__call__ 如何把狀態轉移、打分與搜尋組合起來。
3. 在 reasoners/algorithm/beam_search.py 搜尋 new_reward_list 和 self._sample，追蹤分數累加與篩選。
4. 進階閱讀 reasoners/algorithm/mcts.py，思考若把一次行動改成提出一個子問題，要如何評估回答品質。可對照上游 examples/RAP 的實作，執行上游實驗前請先確認各自的模型與資料需求。

這個實驗展示模型輸出的機率和外部搜尋過程，無法直接觀察神經網路內部的思考。

<a id="lab"></a>
## 七階段互動實驗室
[介面設計與昭和配色](DESIGN.md)｜修改介面時，請一併核對文字對比與手機排版。

在專案根目錄執行 `python lab/build.py`，用瀏覽器開啟 `dist/Reasoning-Lab.html`。
只需要 Python 3.10+ 建置，生成的單檔可離線使用。若瀏覽器禁止本機檔案，
執行 `python -m http.server 3000 --bind 127.0.0.1 --directory dist`，
在同一台電腦開啟 http://127.0.0.1:3000/Reasoning-Lab.html 。

1. 預測下一個 token。選 France 範例，溫度 1.0 時 Paris 約為 46.93%。降低溫度觀察集中程度。
2. 貪婪搜尋。按兩次選取，觀察 Paris 和句點。對照 `./learn.sh --width 1`。
3. 束搜尋。把寬度從 1 改為 3，比較相同步數的保留和剪枝路徑。溫度與寬度會重新計算各層。
4. 思維鏈。完成蘋果題，改變盒數重做。這是人工設計的推理示例。
5. 思維樹。從 2 朝 17 前進，先只走最近的一枝，回溯後試乘二。每層只展開你選的父節點。
6. MCTS。先按單次模擬，再跑 50 次。第一層造訪次數之和應為 51。回合有隨機性。
7. RAP。選擇預測終點能到 17 的行動，四步後驗證結果。此處用確定性轉移和窮舉示範規劃。

前三關的 lab/samples.json 由 lab/sample.py 取樣，使用和 learn.py 相同的本機模型。
用 `.venv/bin/python lab/sample.py` 可重新生成，需要 ../smol 和已安裝的模型依賴。
介面以 JavaScript 重播預測並執行解碼，限制三組提示、五步與前三名分支。
後四關為教學模擬，沒有呼叫大型模型或執行上游基準測試。

### 最小驗證流程

- 執行 `python lab/check.py` 重新建置並用 Playwright 和系統 Chromium 驗證七關。
  需要在測試用 Python 安裝 playwright，並有 chromium 執行檔。
  覆蓋 1440 與 390 像素寬度、溫度、換題、回退、錯答、模擬及規劃。
- 執行 `git diff --check`。若改動共用模型或命令列，再跑 `./learn.sh` 核對巴黎範例。
- 驗收時確認 HTML 無外部資源需求，離線預測與規則模擬有明確標示。
