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
