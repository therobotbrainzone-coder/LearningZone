export function createReviewUI({$, COURSES, MQ, TOPIC, EXTRA, fmt, save, record, lockLesson, activateCourse}) {
  function masteryCard(c, s, n) {
    const i = COURSES.indexOf(c), total = MQ[i].length, have = (s.mq || []).length, open = n == c.lessons.length;
    const d = document.createElement("div"), b = document.createElement("button");
    d.className = "card" + (s.gold ? " won" : "");
    d.innerHTML = `<span class="status ${s.gold ? "gold" : have ? "active" : ""}">${s.gold ? "★ Golden mastery" : !open ? "Locked" : have ? "In progress" : "Not started"}</span><h2>${c.name}</h2><div class="bar"><i style="width:${have / total * 100}%${s.gold ? ";background:#e8b923" : ""}"></i></div><small>${have} of ${total} questions answered correctly</small><div class="row"></div>`;
    b.className = "main";
    b.textContent = !open && !s.gold ? "Locked: finish all lessons" : have == total ? "Practice again" : have ? "Continue mastery" : "Start mastery";
    b.onclick = () => open || s.gold ? mastery(i) : lockLesson(c, s, c.lessons.length);
    d.lastChild.append(b);
    $("list").append(d);
  }

  function mastery(i) {
    const {c, s} = activateCourse(i, "mastery"), total = MQ[i].length;
    s.mq = s.mq || [];
    if (s.mq.length >= total) { s.mq = []; save(); }
    const queue = MQ[i].map((q, k) => k).filter(k => !s.mq.includes(k));
    $("title").textContent = c.name + " mastery";
    $("nav").innerHTML = "";
    $("home").hidden = false;
    $("reset").hidden = true;
    const ask = () => {
      $("stats").innerHTML = `${s.mq.length} of ${total} correct<div class="bar"><i style="width:${s.mq.length / total * 100}%"></i></div>`;
      if (!queue.length) {
        s.gold = true;
        save();
        $("view").innerHTML = `<div class="card won"><h2>★ Golden mastery earned</h2><p>You answered all ${total} questions in ${c.name}.</p></div>`;
        return;
      }
      const k = queue[0], [q, right, ...wrong] = MQ[i][k].split("|"), opts = [right, ...wrong].sort(() => Math.random() - .5);
      $("view").innerHTML = `<h2>${fmt(q)}</h2><div id="opts"></div><p id="fb" aria-live="polite"></p><div class="row"><button class="main" id="sub" disabled>Submit</button></div>`;
      let pick = null;
      opts.forEach(text => {
        const b = document.createElement("button");
        b.className = "opt";
        b.innerHTML = fmt(text);
        b.onclick = () => { pick = text; $("sub").disabled = false; [...$("opts").children].forEach(x => x.classList.toggle("sel", x == b)); };
        $("opts").append(b);
      });
      $("sub").onclick = () => {
        const ok = pick == right;
        record("m" + k, ok);
        queue.shift();
        if (ok) { s.mq.push(k); save(); } else queue.push(k);
        [...$("opts").children].forEach((x, j) => { x.disabled = true; x.classList.remove("sel"); if (opts[j] == right) x.classList.add("ok"); else if (opts[j] == pick) x.classList.add("no"); });
        $("fb").innerHTML = ok ? "Correct." : "Not quite. The answer is " + fmt(right) + ". This question will come back.";
        $("fb").className = ok ? "good" : "bad";
        const next = document.createElement("button");
        next.className = "main";
        next.textContent = "Continue";
        next.onclick = ask;
        $("sub").replaceWith(next);
      };
    };
    ask();
  }

  function pool(i, s) {
    const all = [], add = (id, lesson, q) => { if (s.done[lesson]) all.push({id, l: lesson, q}); };
    COURSES[i].lessons.forEach((lesson, index) => lesson.q.forEach(([q, options, answer], j) => add("l" + index + "-" + j, index, [q, options[answer], ...options.filter((value, k) => k != answer)])));
    MQ[i].forEach((question, k) => add("m" + k, +TOPIC[i][k], question.split("|")));
    EXTRA[i].forEach((question, k) => { const [lesson, ...q] = question.split("|"); add("e" + k, +lesson, q); });
    return all;
  }

  function practiceCard(c, s, n) {
    const i = COURSES.indexOf(c), items = pool(i, s), miss = s.miss || {}, seen = s.seen || [0, 0], by = {};
    items.forEach(x => { if (miss[x.id]) by[x.l] = (by[x.l] || 0) + miss[x.id]; });
    const weak = Object.keys(by).sort((a, b) => by[b] - by[a])[0], review = items.filter(x => miss[x.id]).length;
    const d = document.createElement("div"), b = document.createElement("button");
    d.className = "card";
    d.innerHTML = `<h2>${c.name}</h2><div class="bar"><i style="width:${n / c.lessons.length * 100}%"></i></div><small>${n} of ${c.lessons.length} lessons done<br>Accuracy: ${seen[1] ? Math.round(seen[0] / seen[1] * 100) + "% of " + seen[1] + " answers" : "no answers tracked yet"}<br>To review: ${review}${weak === undefined ? "" : "<br>Weakest lesson: " + c.lessons[weak].t}</small><div class="row"></div>`;
    b.className = "main";
    b.textContent = items.length ? "Start practice" : "Locked: finish lesson 1";
    b.onclick = () => items.length ? practice(i) : lockLesson(c, s, 1);
    d.lastChild.append(b);
    $("list").append(d);
  }

  function practice(i) {
    const {c, s} = activateCourse(i, "practice"), miss = s.miss || {};
    const mix = a => a.map(x => [Math.random(), x]).sort((p, q) => p[0] - q[0]).map(p => p[1]);
    const items = mix(pool(i, s)), bad = items.filter(x => miss[x.id]).sort((a, b) => miss[b.id] - miss[a.id]).slice(0, 7);
    const round = mix([...bad, ...items.filter(x => !bad.includes(x))].slice(0, 10));
    let at = 0, score = 0;
    $("title").textContent = c.name + " practice";
    $("nav").innerHTML = "";
    $("home").hidden = false;
    $("reset").hidden = true;
    const ask = () => {
      if (at == round.length) { $("stats").textContent = "Round complete"; $("view").innerHTML = `<h2>${score} of ${round.length} correct</h2><button class="main" id="again">Practice again</button>`; $("again").onclick = () => practice(i); return; }
      const x = round[at], [q, right, ...wrong] = x.q, opts = mix([right, ...wrong]);
      $("stats").textContent = "Question " + (at + 1) + " of " + round.length + (miss[x.id] ? " · review" : "");
      $("view").innerHTML = `<h2>${fmt(q)}</h2><div id="opts"></div><p id="fb" aria-live="polite"></p><div class="row"><button class="main" id="sub" disabled>Submit</button></div>`;
      let choice = null;
      opts.forEach(text => { const b = document.createElement("button"); b.className = "opt"; b.innerHTML = fmt(text); b.onclick = () => { choice = text; $("sub").disabled = false; [...$("opts").children].forEach(y => y.classList.toggle("sel", y == b)); }; $("opts").append(b); });
      $("sub").onclick = () => {
        const good = choice == right; record(x.id, good); score += good; at++;
        [...$("opts").children].forEach((y, j) => { y.disabled = true; y.classList.remove("sel"); if (opts[j] == right) y.classList.add("ok"); else if (opts[j] == choice) y.classList.add("no"); });
        $("fb").innerHTML = good ? "Correct." : "Not quite. The answer is " + fmt(right) + ".";
        $("fb").className = good ? "good" : "bad";
        const next = document.createElement("button"); next.className = "main"; next.textContent = "Continue"; next.onclick = ask; $("sub").replaceWith(next);
      };
    };
    ask();
  }

  return {masteryCard, mastery, practiceCard, practice};
}
