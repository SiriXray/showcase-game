(function () {
  "use strict";

  const asset = (name) => `assets/${name}`;
  const $ = (selector) => document.querySelector(selector);

  const dom = {
    game: $("#game"),
    canvas: $("#atmosphere"),
    image: $("#scene-image"),
    video: $("#scene-video"),
    intro: $("#intro-card"),
    start: $("#start-button"),
    uiToggle: $("#ui-toggle"),
    chapter: $("#chapter-label"),
    sceneTitle: $("#scene-title"),
    speaker: $("#speaker-label"),
    beatTitle: $("#beat-title"),
    storyText: $("#story-text"),
    storyPanel: $("#story-panel"),
    panelActions: $("#panel-actions"),
    rhythmPanel: $("#rhythm-panel"),
    syncScore: $("#sync-score"),
    syncButton: $("#sync-button"),
    choiceDock: $("#choice-dock"),
    routeDrawer: $("#route-drawer"),
    routeToggle: $("#route-toggle"),
    routeList: $("#route-list"),
    statHeat: $("#stat-heat"),
    statSignal: $("#stat-signal"),
    statRisk: $("#stat-risk"),
  };

  const state = {
    sceneId: "intro",
    heat: 2,
    signal: 0,
    risk: 1,
    sync: 0,
    route: [],
  };

  const scenes = {
    intro: {
      chapter: "序章",
      title: "雪线回声",
      image: "mohe-exterior.png",
      speaker: "旁白",
      beat: "雪夜入口",
      text: "城市停电后的第七晚，一段旧舞曲从白桦林尽头的舞厅传来。它不是怀旧，是求救频率。",
      next: "foyer",
      log: "抵达雪线外的旧舞厅。",
    },
    foyer: {
      chapter: "第一幕",
      title: "门后的温度",
      image: "winter-window.png",
      speaker: "林骁",
      beat: "窗内有灯",
      text: "玻璃上结着霜，里面却有暖光在闪。你把掌心贴上门禁，听见发电机像心跳一样断续。",
      next: "hall",
      log: "确认舞厅仍有微弱热源。",
      stat: { heat: 1, signal: 0, risk: 0 },
    },
    hall: {
      chapter: "第一幕",
      title: "最后一首歌",
      image: "dancehall-interior.png",
      speaker: "广播",
      beat: "舞池空无一人",
      text: "灯球还在慢慢转。每一次反光都指向墙后的旧式控制台。要让舞厅活过来，先把发电机频率对齐。",
      next: "sync",
      log: "进入舞厅内部，找到旧式控制台。",
    },
    sync: {
      chapter: "互动",
      title: "同步发电机",
      image: "dancehall-interior.png",
      speaker: "系统",
      beat: "节奏校准",
      text: "在光标进入亮区时按下 Space。连续同步三次，舞厅会把求救频率推向城市电网。",
      type: "rhythm",
      next: "metro",
      log: "开始手动同步发电机频率。",
    },
    metro: {
      chapter: "第二幕",
      title: "地铁回波",
      video: "metro-loop.mp4",
      image: "last-metro.png",
      speaker: "林骁",
      beat: "地下有回应",
      text: "频率接通后，地铁隧道传回一段回声。有人在末班车里敲击车窗，节拍和舞厅完全一致。",
      next: "branch",
      log: "收到地铁隧道的同频回波。",
      stat: { heat: 0, signal: 1, risk: 1 },
    },
    branch: {
      chapter: "分支",
      title: "选择救援路径",
      image: "metro-rules.png",
      speaker: "系统",
      beat: "三条路线只能选一条",
      text: "舞厅、地铁和城市信号塔同时亮起。你只有一次切换主频的机会。",
      type: "choice",
      log: "三条救援路径同时出现。",
      choices: [
        {
          key: "1",
          title: "守住舞厅",
          detail: "把这里变成临时热源站，先保护附近居民。",
          cost: "热源 +2 风险 +1",
          target: "ending_hall",
          stat: { heat: 2, signal: 0, risk: 1 },
          log: "选择守住舞厅，建立临时热源站。",
        },
        {
          key: "2",
          title: "进入末班地铁",
          detail: "跟随回波下行，寻找被困的同频乘客。",
          cost: "频率 +2 风险 +2",
          target: "ending_metro",
          stat: { heat: 0, signal: 2, risk: 2 },
          log: "选择进入末班地铁，追踪同频乘客。",
        },
        {
          key: "3",
          title: "切入红光信号",
          detail: "借机器人巡逻网广播求救，但会暴露坐标。",
          cost: "频率 +3 风险 +3",
          target: "ending_signal",
          stat: { heat: -1, signal: 3, risk: 3 },
          log: "选择切入红光信号，接管巡逻网广播。",
        },
      ],
    },
    ending_hall: {
      chapter: "结局 A",
      title: "暖灯据点",
      image: "dancehall-interior.png",
      speaker: "旁白",
      beat: "舞厅重新亮起",
      text: "第一批人推门进来时，音乐没有停。你没有救下整座城，但你保住了今晚能抵达这里的人。",
      type: "ending",
      log: "达成结局：暖灯据点。",
    },
    ending_metro: {
      chapter: "结局 B",
      title: "末班车名单",
      video: "metro-loop.mp4",
      image: "last-metro.png",
      speaker: "旁白",
      beat: "车窗后的拍击",
      text: "你在末班车里找到三十七个幸存者。代价是舞厅的热源被抽空，下一次回程必须更快。",
      type: "ending",
      log: "达成结局：末班车名单。",
    },
    ending_signal: {
      chapter: "结局 C",
      title: "红光广播",
      image: "signal-city.png",
      speaker: "哨兵",
      beat: "全城听见你的声音",
      text: "求救信号覆盖全城，机器人也锁定了你的坐标。最后一秒，你把旧舞曲写进了巡逻网的心跳。",
      type: "ending",
      log: "达成结局：红光广播。",
    },
  };

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function writeStats(delta) {
    if (delta) {
      state.heat = clamp(state.heat + (delta.heat || 0), 0, 9);
      state.signal = clamp(state.signal + (delta.signal || 0), 0, 9);
      state.risk = clamp(state.risk + (delta.risk || 0), 0, 9);
    }
    dom.statHeat.textContent = String(state.heat);
    dom.statSignal.textContent = String(state.signal);
    dom.statRisk.textContent = String(state.risk);
  }

  function addRoute(text) {
    if (!text || state.route[state.route.length - 1] === text) return;
    state.route.push(text);
    dom.routeList.innerHTML = state.route.map((item) => `<li>${item}</li>`).join("");
  }

  function setMedia(scene) {
    dom.video.pause();
    dom.video.classList.remove("active");
    dom.image.classList.remove("active");

    if (scene.image) {
      dom.image.src = asset(scene.image);
      dom.image.alt = scene.title;
      dom.image.onload = () => dom.image.classList.add("active");
      if (dom.image.complete) dom.image.classList.add("active");
    }

    if (scene.video) {
      dom.video.src = asset(scene.video);
      dom.video.classList.add("active");
      dom.video.play().catch(() => {});
    }
  }

  function makeAction(label, handler, variant) {
    const button = document.createElement("button");
    button.className = variant === "ghost" ? "utility-button panel-button" : "primary-action panel-button";
    button.type = "button";
    button.textContent = label;
    button.addEventListener("click", handler);
    return button;
  }

  function renderActions(scene) {
    dom.panelActions.innerHTML = "";
    if (scene.type === "rhythm" || scene.type === "choice") return;
    if (scene.type === "ending") {
      dom.panelActions.append(
        makeAction("重新开始", restart),
        makeAction("查看路线", () => dom.routeDrawer.classList.add("open"), "ghost")
      );
      return;
    }
    dom.panelActions.append(makeAction("继续", () => renderScene(scene.next)));
  }

  function renderChoices(scene) {
    dom.choiceDock.innerHTML = "";
    if (scene.type !== "choice") {
      dom.choiceDock.hidden = true;
      return;
    }
    dom.choiceDock.hidden = false;
    scene.choices.forEach((choice, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "choice-button";
      button.dataset.key = choice.key;
      button.innerHTML = [
        `<span class="choice-key">${index + 1}</span>`,
        `<span class="choice-copy"><strong>${choice.title}</strong><span>${choice.detail}</span></span>`,
        `<span class="choice-cost">${choice.cost}</span>`,
      ].join("");
      button.addEventListener("click", () => choose(choice));
      dom.choiceDock.append(button);
    });
  }

  function renderScene(id) {
    const scene = scenes[id];
    if (!scene) return;

    state.sceneId = id;
    dom.game.dataset.mode = scene.type || "story";
    dom.intro.hidden = true;
    dom.chapter.textContent = scene.chapter;
    dom.sceneTitle.textContent = scene.title;
    dom.speaker.textContent = scene.speaker;
    dom.beatTitle.textContent = scene.beat;
    dom.storyText.textContent = scene.text;
    dom.storyPanel.classList.add("active");
    dom.rhythmPanel.hidden = scene.type !== "rhythm";
    state.sync = scene.type === "rhythm" ? 0 : state.sync;
    if (scene.type === "rhythm") {
      dom.syncScore.textContent = "0 / 3";
      dom.syncButton.textContent = "在亮区按下 Space";
      dom.syncButton.classList.remove("hit", "miss");
    }
    writeStats(scene.stat);
    addRoute(scene.log);
    setMedia(scene);
    renderActions(scene);
    renderChoices(scene);
  }

  function choose(choice) {
    writeStats(choice.stat);
    addRoute(choice.log);
    dom.choiceDock.hidden = true;
    renderScene(choice.target);
  }

  function syncHit() {
    if (state.sceneId !== "sync") return;
    const cursor = $(".beat-cursor").getBoundingClientRect();
    const zone = $(".beat-zone").getBoundingClientRect();
    const cursorCenter = (cursor.left + cursor.right) / 2;
    const hit = cursorCenter >= zone.left && cursorCenter <= zone.right;

    dom.syncButton.classList.remove("hit", "miss");
    void dom.syncButton.offsetWidth;
    dom.syncButton.classList.add(hit ? "hit" : "miss");

    if (hit) {
      state.sync += 1;
      state.signal = clamp(state.signal + 1, 0, 9);
      dom.syncButton.textContent = state.sync >= 3 ? "频率已锁定" : "命中，继续同步";
    } else {
      state.risk = clamp(state.risk + 1, 0, 9);
      dom.syncButton.textContent = "偏离亮区，重试";
    }

    writeStats();
    dom.syncScore.textContent = `${state.sync} / 3`;
    if (state.sync >= 3) {
      addRoute("发电机频率同步完成。");
      window.setTimeout(() => renderScene("metro"), 520);
    }
  }

  function toggleUi() {
    dom.game.classList.toggle("ui-hidden");
    dom.uiToggle.textContent = dom.game.classList.contains("ui-hidden") ? "显示界面" : "隐藏界面";
  }

  function restart() {
    state.heat = 2;
    state.signal = 0;
    state.risk = 1;
    state.sync = 0;
    state.route = [];
    dom.routeList.innerHTML = "";
    dom.routeDrawer.classList.remove("open");
    renderScene("intro");
    dom.intro.hidden = false;
  }

  function keydown(event) {
    if (event.key === "h" || event.key === "H") toggleUi();
    if (event.key === "l" || event.key === "L") dom.routeDrawer.classList.toggle("open");
    if (event.key === " " || event.code === "Space") {
      event.preventDefault();
      syncHit();
    }
    if (/^[1-3]$/.test(event.key) && !dom.choiceDock.hidden) {
      const choice = scenes[state.sceneId].choices.find((item) => item.key === event.key);
      if (choice) choose(choice);
    }
  }

  function drawSnow() {
    const canvas = dom.canvas;
    const ctx = canvas.getContext("2d");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const particles = Array.from({ length: reduce ? 28 : 90 }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: 0.6 + Math.random() * 2.4,
      s: 0.15 + Math.random() * 0.65,
      drift: -0.2 + Math.random() * 0.4,
    }));

    function resize() {
      canvas.width = Math.floor(window.innerWidth * window.devicePixelRatio);
      canvas.height = Math.floor(window.innerHeight * window.devicePixelRatio);
      ctx.setTransform(window.devicePixelRatio, 0, 0, window.devicePixelRatio, 0, 0);
    }

    function frame() {
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      ctx.fillStyle = "rgba(238, 247, 244, .72)";
      particles.forEach((p) => {
        p.y += p.s / window.innerHeight;
        p.x += p.drift / window.innerWidth;
        if (p.y > 1) p.y = -0.02;
        if (p.x < -0.02) p.x = 1.02;
        if (p.x > 1.02) p.x = -0.02;
        ctx.beginPath();
        ctx.arc(p.x * window.innerWidth, p.y * window.innerHeight, p.r, 0, Math.PI * 2);
        ctx.fill();
      });
      if (!reduce) window.requestAnimationFrame(frame);
    }

    resize();
    window.addEventListener("resize", resize, { passive: true });
    frame();
  }

  dom.start.addEventListener("click", () => renderScene("foyer"));
  dom.syncButton.addEventListener("click", syncHit);
  dom.uiToggle.addEventListener("click", toggleUi);
  dom.routeToggle.addEventListener("click", () => dom.routeDrawer.classList.toggle("open"));
  document.addEventListener("keydown", keydown);

  writeStats();
  setMedia(scenes.intro);
  drawSnow();
})();
