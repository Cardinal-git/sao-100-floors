---
quest_id: "quest-f001-tray-upstairs"
floor: 1
strata_act: 1
title_zh: "二樓的托盤"
title_en: "The Tray Upstairs"
quest_type: "支線任務"
estimated_duration_min: 15
cross_floor_thread: ""
prerequisites:
  - "敲門隨時可以；要讓門打開，需先完成《兩個碗》"
world_flags_set:
  - "flag_f001_upstairs_answered"
  - "flag_f001_upstairs_opened"
flag_rules:
  flag_f001_upstairs_answered:
    npc_present: ["char-f001-ninka"]
    trigger: "玩家接下寧卡的托盤，端到二樓最裡面的房門口，敲門或出聲說話"
  flag_f001_upstairs_opened:
    requires_flags: ["flag_f001_upstairs_answered", "flag_f001_pebble_back"]
    npc_present: ["char-f001-morikawa"]
    trigger: "玩家隔著門告訴森川，自己出過城門而且回來了，並說出一件在城外親眼看到的事"
ai_assisted: true
ai_role: "AI 依原作查考與本層既有設定撰寫；未經真人逐字審校"
ai_workflow: "查考原作事實、對照本層既有設定與 3D 主城店鋪位置、撰寫後自行重讀刪修"
human_curator: "community-starter"
human_reviewed: false
design_notes:
  - "本計畫原創任務與人物。宣告後許多玩家留在旅店等待，出處為原作第 1 卷與第 2 卷。"
  - "《兩個碗》是硬性條件：沒有出過城的人說「有人回來」，森川不會信，旗標也不會成立。"
  - "森川開門後留在旅店，不成為隊友。後續要不要寫他，留給社群。"
---

# 二樓的托盤

**在哪裡開始**：廣場東側的椋鳥旅店。櫃檯上有一個擺好飯的托盤，寧卡正要送上二樓。玩家問起，或說要幫忙，她就會說：最裡面那位客人沒下過樓。

**做什麼**：

1. 端托盤上二樓，寧卡跟到樓梯口。敲門，門後有人應聲道謝。
2. 門後的人只問一件事：出了城門的人，有回來的嗎？
3. 去過里程石又回來的玩家，照實說自己看到的就好：野豬、草原、石頭頂上的凹痕，哪一件都行。
4. 門打開。他自己端著托盤下樓，坐在最靠樓梯的桌子把飯吃完。

**還沒出過城**：他不怪人，請玩家去過再來告訴他。寧卡會指路：西北門，找埃米爾。

**怎麼算完成**：玩家說出自己出城又回來，加上一件親眼看到的事。不用口才，也不用勸。

**不會發生**：不撞門、不用鑰匙。他不是壞人，也沒有祕密要查。

**結尾**：寧卡沒多問，在他桌上添了一碗熱湯。
