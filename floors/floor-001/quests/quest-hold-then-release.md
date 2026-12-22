---
quest_id: "quest-f001-hold-then-release"
floor: 1
strata_act: 1
title_zh: "停住再放"
title_en: "Hold, Then Release"
quest_type: "支線任務"
estimated_duration_min: 10
cross_floor_thread: ""
prerequisites: []
world_flags_set:
  - "flag_f001_stance_learned"
flag_rules:
  flag_f001_stance_learned:
    npc_present: ["char-f001-dolf"]
    trigger: "玩家在多爾夫面前對練習木樁出劍，並且做到先擺好架式、停住，等力道來帶身體才揮出；直接用力砍不算"
ai_assisted: true
ai_role: "AI 依原作查考與本層既有設定撰寫；未經真人逐字審校"
ai_workflow: "查考原作事實、對照本層既有設定與 3D 主城店鋪位置、撰寫後自行重讀刪修"
human_curator: "community-starter"
human_reviewed: false
design_notes:
  - "本計畫原創任務。劍技由起手動作啟動、系統接著帶動身體，出處為原作第 1 卷；鎮上有練習用的人形，出處為原作第 8 卷。木樁擺在鍛造攤旁是原創。"
  - "不判定命中或傷害，只看玩家有沒有做出「停住」這個動作。"
  - "多爾夫不接強化。玩家要求時，他會直說會弄壞。"
---

# 停住再放

**在哪裡開始**：廣場東側的鍛造攤。玩家走近、問起藤籃裡的壞劍，或請多爾夫看劍，他就會開口。

**做什麼**：

1. 多爾夫抽一把捲刃的劍給玩家看：這道傷是用手臂硬掄出來的。
2. 他指著旁邊綁繩圈的練習木樁，叫玩家砍一劍。
3. 直接用力砍，劍會彈開，虎口發麻。他說出訣竅：擺好架式，停住，等那股力道來帶你，再放。
4. 玩家照著做，劍身亮起，身體被帶著走，劍落在繩圈上。

**怎麼算完成**：玩家的行動裡有「停住、等」這一步，再出劍。一開始就這樣做也算，不必先失敗一次。

**失敗了**：沒有損失，多爾夫換個說法再教。第三次還不成，他會從背後扶住玩家的手肘，讓玩家感覺該停在哪裡。

**結尾**：多爾夫說一聲「行」，把那把捲刃的劍插回籃子：「今天少一把。」
