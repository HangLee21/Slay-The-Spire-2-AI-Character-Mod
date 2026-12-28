(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const W = window.Well;
  const firstLook = $("meeting").innerHTML;
  const towel = "<p>你拿毛巾蒙住了她的眼睛。<br>头顶那根呆毛还在朝井口一点，一点。</p>" +
    "<p>“你先别急。”<br>“嗯嗯，不急。”<br>她的尾巴已经替你把鞋勾过来了。</p>" +
    '<p class="callout">“那……咱们能边擦边走吗？”</p>';
  let drying = false;
  $("towel").onclick = () => {
    drying = !drying;
    $("meeting").innerHTML = drying ? towel : firstLook;
    $("towel").textContent = drying ? "再听一遍" : "先给她擦擦头发";
  };
  const scenes = {
    guess: [
      ["留白","“等我们出去以后……”"],
      ["小寻","“去海边！”"],
      ["留白","“猜错啦。我可没说要去海边。”"],
      ["","小寻把一张折了八折的纸摊开。上面连哪天退潮都算好了。"],
      ["小寻","“嗯，我知道。”"],
      ["小寻","“这回是我想去。你们去不去？”"]
    ],
    watch: [
      ["小寻","“您的表慢了一刻。”"],
      ["大小姐","“……是么。那就有劳您修一修了。”"],
      ["","隔天，表走准了。表背多了一颗小小的铜钮。"],
      ["小寻","“客人要是还没到，您按这里，就能再慢一刻。谁也瞧不出来。”"],
      ["","大小姐用扇子挡住了两个人。"],
      ["大小姐","“能按几次？”"]
    ],
    theory: [
      ["","小寻趴在井沿上，念了半页水声、绳长和浮力。"],
      ["小寻","“所以我有九成把握，底下还有一口井。”"],
      ["","咚，咚。有什么东西从底下敲了两下桶。"],
      ["小寻","“啊，我猜错啦！”"],
      ["你","“你怎么这么高兴？”"],
      ["小寻","“井哪会敲门呀！”"]
    ],
    home: [
      ["你","“我有点想家了。”"],
      ["","她立刻在桌上摊开地图。赶头班船，换两次马车，还有空买包热栗子。"],
      ["你","“小寻，路我认识。”"],
      ["","笔停了。她慢慢把地图翻到空白那面，把笔递给你。"],
      ["小寻","“那……画给我看看吧。”"],
      ["小寻","“您家门口，第一家铺子卖什么？”"]
    ],
    sea: [
      ["","小寻给旅店客人找东西，找钥匙，找丢了的歌。有天，柜台上多了张字条，只写了一个字。"],
      ["小寻","“海。谁把海弄丢了呀？”"],
      ["","她问了一夜。天亮时，老板把纸翻了个面。背面是她自己写的购物单。"],
      ["小寻","“……噢。是我。”"],
      ["","她把木牌翻到“外出”，拎上桶，头一回给自己出了一趟门。"]
    ],
    truth: [
      ["你","“小寻，这根绳子压根儿没系在你身上啊。”"],
      ["小寻","“嗯。我会游泳嘛。”"],
      ["你","“那我在上头拉了半宿，拉的什么？”"],
      ["","她轻轻拽了两下。你顺手也回了两下。"],
      ["小寻","“就这个。”"],
      ["小寻","“以前我一个人下去，拽多少下都没人回我。”"]
    ]
  };
  function tell(scene) {
    for (const b of $("cast").children) b.setAttribute("aria-pressed", b.dataset.scene === scene);
    $("conversation").innerHTML = scenes[scene].map(([who, words]) => who
      ? '<p class="say ' + (who === "小寻" ? "xun" : "") + '"><b>' + who + '</b><span>' + words + '</span></p>'
      : '<p class="remark">' + words + '</p>').join("");
  }
  for (const b of $("cast").children) b.onclick = () => tell(b.dataset.scene);
  tell("guess");

  // Read the images already in the document. The portable edition only embeds each file once.
  const art = {cover: document.querySelector(".hero-art"), origin: $("sheet").content.querySelector("img")};
  for (const b of document.querySelectorAll("#gallery button[data-picture]")) {
    const img = b.querySelector("img");
    if (img) art[b.dataset.picture] = img;
  }
  // A short per-document URL keeps multi-megabyte data strings out of the changing hand.
  const sources = {};
  for (const key of Object.keys(W.cards)) {
    const src = art[key].src;
    if (src.startsWith("data:image/png;base64,") && typeof URL.createObjectURL === "function") {
      const bytes = atob(src.substring(src.indexOf(",")+1));
      const data = new Uint8Array(bytes.length);
      for (let i = 0; i < data.length; ++i) data[i] = bytes.charCodeAt(i);
      sources[key] = URL.createObjectURL(new Blob([data], {type: "image/png"}));
    } else sources[key] = src;
  }
  function modal(title, body, picture = false) {
    $("modalTitle").textContent = title;
    $("modal").classList.toggle("picture", picture);
    if (typeof body === "string") $("body").innerHTML = body;
    else $("body").replaceChildren(body);
    if (!$("modal").open) $("modal").showModal();
    $("modal").scrollTop = 0;
    $("close").focus({preventScroll: true});
  }
  $("close").onclick = () => $("modal").close();
  $("modal").onclick = e => {
    const rect = $("modal").getBoundingClientRect();
    if (e.target === $("modal") && (e.clientX < rect.left || e.clientX > rect.right ||
      e.clientY < rect.top || e.clientY > rect.bottom)) $("modal").close();
  };
  for (const button of document.querySelectorAll("[data-picture]")) {
    const k = button.dataset.picture;
    button.onclick = () => modal(W.cards[k]?.name ?? button.textContent, art[k].cloneNode(), true);
  }
  $("notebook").onclick = () => {
    modal("夜班记录 · 正面", [
      '<p class="jot">温水一杯。已送到。<br>杯沿有一道缺口，朝着我这边放。</p>',
      "<p>正面就写了两行，纸背却透出密密麻麻一整页蓝墨水。</p>",
      '<p><button class="quiet" id="reverse">翻到背面</button></p>'
    ].join(""));
    $("reverse").onclick = () => modal("夜班记录 · 背面", [
      '<span class="stamp">已深度思考　半宿</span>',
      '<p class="jot">怎么开口，请人陪我去一趟井边？<br><s>我怕黑。</s>　上次才夸过自己有夜视。<br><s>我不会游泳。</s>　尾巴藏不住。<br><s>井底有宝贝。</s>　万一没有呢？</p>',
      '<p>再往下，勾勾画画十几行。只有最后一句没划掉。</p>',
      '<p class="final-line">“您喝完了，能陪我再去一趟吗？”</p>'
    ].join(""));
  };
  $("deck").onclick = () => {
    const list = pile => Object.keys(W.cards).map(k => {
      const count = pile.filter(id => state.types[id] === k).length;
      return count ? W.cards[k].name + " × " + count : "";
    }).filter(Boolean).join("、") || "空";
    const base = W.bottom(state);
    modal("绳子那头还有什么", [
      "<p><b>抽牌堆 · " + state.draw.length + " 张</b><br>" + list(state.draw) + "</p>",
      "<p>按种类合并显示。井底" + (base === null ? "已经空了。" : "是《" + W.describe(state,base).name + "》。") + "</p>",
      "<p><b>弃牌堆 · " + state.discard.length + " 张</b><br>" + list(state.discard) + "</p>",
      state.exhaust.length ? "<p><b>已消耗</b><br>" + list(state.exhaust) + "</p>" : ""
    ].join(""));
  };
  $("info").onclick = () => modal("把绳子递给我", [
    "<p><b>手里的牌</b>　每回合抽 5 张，获得 3 点能量。左上角是费用。点牌直接打出，伤害削减机关耐久，格挡抵消本回合的来袭伤害。拆掉机关立即获胜。</p>",
    "<p><b>打捞</b>　始终能看见抽牌堆最底下一张。点它，再选一张手牌，免费交换位置。已经用光能量也可以交换。再点井底可取消。交换本身不会打出牌。</p>",
    "<p><b>《搭把手》和《借过一下》</b>　本回合用绳子捞上来再打出，数值额外加 4。正常抽到没有加成。井底展示的是捞起后可用的数值。</p>",
    "<p><b>结束回合</b>　承受没挡住的伤害，手牌进弃牌堆，格挡清零。下回合抽不够牌才洗弃牌堆。抽牌堆空的时候没有井底牌。</p>",
    "<p><b>第三场的金卡</b>　《有人吗？》获得 6 格挡，在抽牌堆底生成《在呢》。回音是 0 费 7 格挡，本回合打捞上来再用还能回复 1 能量。两张牌打出后都消耗，本场不再洗回。</p>",
    "<p>初始牌有四张《打击》、四张《防御》，《借过一下》《搭把手》各一张。第三场拿掉两张《防御》，加入一张金卡。前三场起手固定。自由洗牌按「换一手」换新牌序。</p>"
  ].join(""));
  $("epilogue").onclick = () => {
    modal("井底的邻居", [
      "<p>原来是只小螃蟹。谁来打水，它都用钳子在桶底托一下。</p>",
      "<p>小寻借了你的茶碟，给它也做了一架小绞盘。绳子一直牵到你们床头。</p>",
      '<p class="final-line">“万一哪天，它也想请咱们搭把手呢？”</p>',
      "<p>第二天，天还没亮，绳子就动了两下。你们跑到井边，拉上来两颗洗得干干净净的小石头。</p>",
      '<p class="final-line">“您先挑。”</p>',
      '<div class="controls"><button class="quiet" id="white">拿白色的</button><button class="quiet" id="blue">拿蓝色的</button></div>'
    ].join(""));
    $("white").onclick = () => modal("两下就好", [
      "<p>小寻拿蓝石头敲了敲白石头。叮，叮。</p>",
      "<p>“下回您要找我，就这么敲两下。”</p>",
      "<p>“隔那么远，你听得见？”</p>",
      "<p>“您试试。”</p>",
      '<p class="final-line">当晚，你才敲了一下，门就开了。</p>'
    ].join(""));
    $("blue").onclick = () => modal("一颗蓝石头", [
      "<p>“我也最喜欢这颗！”</p>",
      "<p>你把石头递回去，她却把你的手指一根根合拢了。</p>",
      '<p class="final-line">“我最喜欢的东西，当然想让您也有一颗呀。”</p>',
      "<p>她掀起围裙。兜里叮叮当当，得有三十多颗。</p>"
    ].join(""));
  };

  let state, history, slots, choosing;
  const sceneKeys = Object.keys(W.rooms);
  function start(room) {
    $("room").value = room;
    state = W.create(room, room === "free" ? Math.floor(Math.random() * 4294967296) : 1);
    slots = [...state.hand];
    history = [];
    choosing = false;
    paint();
  }
  function perform(type, id) {
    const before = state;
    const next = W.act(before, type, id);
    if (next === before) return;
    history.push({state: before, slots});
    if (type === "end") slots = [...next.hand];
    else if (type === "lift") slots = slots.map(n => n === id ? next.lifted : n);
    state = next;
    choosing = false;
    paint();
    if (state.outcome) $("after").scrollIntoView({block: "nearest"});
  }
  $("room").onchange = () => start($("room").value);
  $("try-echo").onclick = () => start("echo");
  $("reset").onclick = () => start(state.room);
  $("next").onclick = () => start(sceneKeys[(sceneKeys.indexOf(state.room) + 1) % sceneKeys.length]);
  $("end").onclick = () => perform("end");
  $("undo").onclick = () => {
    if (choosing) choosing = false;
    else if (history.length) ({state, slots} = history.pop());
    paint();
  };
  $("bottom").onclick = () => {
    if (!W.canLift(state)) return;
    choosing = !choosing;
    paint();
  };
  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && choosing && !$("modal").open) {
      choosing = false;
      paint();
      $("bottom").focus({preventScroll:true});
    }
  });
  $("log").onclick = () => modal("绳上的记号", state.log.map(item =>
    "<div><b>第 " + item.turn + " 回合</b>　" + item.text + "</div>").join("") || "<p>桶还没下水。试试打出一张牌，或者点井底那张。</p>");
  $("clue").onclick = () => {
    const room = state.room;
    if (room === "first") modal("来，您拉这头", [
      "<p>《搭把手》捞起来能挡 10。要紧的是，打算把哪张牌放下去？</p>",
      "<p>第一回合只剩五张待抽，放下去的牌下回合一定能摸到。试试先放下《打击》，这回合打出《搭把手》和《借过一下》。</p>",
      "<p>下回合三张《打击》正好打出 18。再试一次，把《借过一下》放下去，也能不掉血过关。</p>"
    ].join(""));
    else if (room === "rush") modal("井盖快撞过来了", "<p>留一张《打击》在手里。把《防御》放下去，捞起《借过一下》，两张刚好打出 24。在井盖撞上来前拆掉它就不用格挡了。</p>");
    else if (room === "echo") modal("这一声，等不等", "<p>先打《有人吗？》。用《防御》换井底的《在呢》，打出它，恰好挡满 13 点，能量也回到 3 点。接《借过一下》和《打击》。</p><p>再试试先用绳子捞《搭把手》，再打《有人吗？》。这次让小螃蟹自己爬上来，下回合照常抽到它，格挡还在，少了 1 点回能。</p>");
    else modal("这次不赶时间", "<p>先算算手牌能打多少，再看绳子那头。如果井底的牌不合用，今天就不捞。能量还够不够打出它，也记得看一眼。</p>");
  };
  function cardFace(btn, id, well) {
    const c = W.describe(state, id, well);
    const marked = !well && c.active;
    const image = new Image();
    image.src = sources[state.types[id]];
    image.alt = "";
    const tag = !well && choosing ? "放下" : marked ? "捞起" : "";
    const note = well ? (choosing ? "取消打捞" : W.canLift(state) ? (c.reply ? "捞起 · 打出回 1" : "捞起这张") : state.touched ? "绳已用过" : "留在井底")
      : choosing ? "与井底交换" : c.call ? "唤来《在呢》· 消耗" : c.reply ? (marked ? "回 1 能量 · 消耗" : "消耗") :
        marked && c.bonus ? "已含打捞加成" : c.bonus ? "捞起后本轮 +4" : c.attack ? "攻击" : "技能";
    const action = well ? note : choosing ? "放下" : "打出";
    btn.setAttribute("aria-label", action + "《" + c.name + "》，" + c.cost + " 费，" + c.amount + " " + c.effect +
      (c.call ? "，将《在呢》放到抽牌堆底" : "") + (c.energyGain ? "，获得 1 点能量" : "") + (c.exhaust ? "，消耗" : ""));
    btn.className = [well ? "" : "card", marked ? "lifted" : "", c.block ? "block" : "hit", c.call ? "rare" : ""].join(" ");
    btn.replaceChildren(image);
    btn.insertAdjacentHTML("beforeend", '<span class="cost">' + c.cost + '</span>' +
      (tag ? '<span class="tag">' + tag + '</span>' : "") +
      '<span class="title">' + c.name + '</span><span class="effect"><b>' + c.amount + '</b> ' + c.effect + '</span><span class="note">' + note + '</span>');
    btn.disabled = well ? !W.canLift(state) : !!state.outcome || (!choosing && c.cost > state.energy);
  }
  function remark() {
    const s = state;
    if (s.outcome === "won") return "“嘘，您听。桶底又响了两下。”";
    if (s.outcome === "lost") return "“绳子还在呢。来，我拉您上去。”";
    if (choosing) return "“您挑一张放下去。想好了？咱们就换这一回哦。”";
    if (s.room === "echo") {
      if (s.hand.some(i => s.types[i] === "r")) return s.types[s.lifted] === "r" ?
        "“它拽了两下！打出《在呢》，还能回 1 点能量。”" : "“原来我不拉绳，你也会来找我呀。”";
      if (s.types[W.bottom(s)] === "r") return W.canLift(s) ?
        "“它回我了！您看井底。”" : "“这回绳子用过了。没关系，等一手。”";
    }
    if (s.touched && s.hand.includes(s.lifted)) {
      const card = W.describe(s, s.lifted);
      if (card.cost > s.energy) return "“捞是捞上来了……您还有力气用它吗？”";
      if (s.types[s.lifted] === "h") return "“桶忽然轻了。您看，底下那一对小钳子！”";
      if (s.types[s.lifted] === "p") return "“您稍微往旁边让一让。再远点儿！”";
      return "“拿稳了。这张还得您自己打出去。”";
    }
    if (s.energy === 0) return "“这一手打完啦。咱们看看下一手？”";
    if (s.turn === 2 && s.room === "first" && s.foe === 18) {
      const count = s.hand.filter(id => s.types[id] === "s").length;
      if (count === 3) return "“一、二……第三张，是您刚才放下去的！”";
      if (count === 2) return "“只差一张打击呀。刚才咱们放下去的是什么来着？”";
    }
    if (s.turn === 1 && !s.log.length) return W.rooms[s.room].hint;
    if (s.block >= W.intent(s)) return "“挡住啦。现在能腾出手来拆它了。”";
    return "“先瞧瞧它打算撞多重。”";
  }
  function paint() {
    const s = state, room = W.rooms[s.room], finished = !!s.outcome;
    const base = W.bottom(s), loss = Math.max(0, W.intent(s) - s.block);
    $("play").classList.toggle("choosing",choosing);
    $("round").textContent = "第 " + s.turn + " 回合";
    $("health").textContent = "生命 " + s.hp + "/72";
    $("energy").textContent = "能量 " + s.energy + "/3";
    $("guard").textContent = "格挡 " + s.block;
    $("foe").textContent = room.name + "　" + s.foe + "/" + room.hp;
    $("danger").textContent = finished ? s.foe ? "演练结束" : "已拆除" : "来袭 " + W.intent(s);
    $("line").textContent = remark();
    $("depth").textContent = W.canLift(s) ? "井底 · 可捞" : "井底";
    $("deck").textContent = "待抽 " + s.draw.length + "　弃牌 " + s.discard.length + " ↗";
    $("action").textContent = choosing ? "选一张放下去" : "手牌";
    $("damage").textContent = !loss ? "已挡住" : "结束将掉 " + loss + " 血";
    $("undo").disabled = !choosing && !history.length;
    $("reset").lastChild.textContent = s.room === "free" ? "换一手" : "重来";
    $("clue").hidden = finished;
    $("end").closest(".end").hidden = finished;
    $("end").disabled = choosing;
    $("bottom").setAttribute("aria-pressed",String(choosing));
    if (base !== null) cardFace($("bottom"), base, true);
    else {
      $("bottom").className = "idle";
      $("bottom").innerHTML = '<svg><use href="#rope"/></svg>抽牌堆空了';
      $("bottom").setAttribute("aria-label", "抽牌堆空了，无法打捞");
      $("bottom").disabled = true;
    }
    $("hand").replaceChildren();
    for (const id of slots) {
      const used = !s.hand.includes(id);
      const el = document.createElement(used ? "div" : "button");
      if (used) {
        el.className = "used";
        el.innerHTML = '<svg><use href="#whale"/></svg><span>' + W.describe(s,id).name + ' · 已出</span>';
      } else {
        cardFace(el, id, false);
        el.onclick = () => perform(choosing ? "lift" : "play", id);
      }
      $("hand").append(el);
    }
    $("after").hidden = !finished;
    if (finished) {
      const won = s.outcome === "won";
      $("result").textContent = won ? "机关停了　·　第 " + s.turn + " 回合" : "先歇一歇";
      $("post").textContent = !won ? "可以撤回这一步，或者从头再来。" :
        (s.hp === 72 ? "没掉一滴血。" : "一共失去 " + (72 - s.hp) + " 点生命。") + "小寻已经把半个脑袋探进了井里。";
      $("epilogue").hidden = !won;
      $("next").textContent = s.room === "free" ? "回到第一场" : "下一场";
    }
  }
  start("first");
})();
