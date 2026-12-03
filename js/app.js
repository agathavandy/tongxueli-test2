/* ==========================================================
 * app.js — 測驗流程控制
 *   - 計分以「第一次作答」為準；答錯可按「重算」再試，但燈號與分數維持紅燈
 * ========================================================== */
(function (Q) {
  'use strict';

  var KEYS = ['A', 'B', 'C', 'D'];
  // 成績頁星星圖示
  var STAR_SVG = '<svg viewBox="0 0 24 24" width="1em" height="1em"><path fill="#ffc93c" stroke="#f0a400" stroke-width="1.2" stroke-linejoin="round" d="M12 2.6l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.4l-5.8 3.1 1.1-6.5L2.6 9.4l6.5-.9z"/></svg>';
  var $ = function (sel) { return document.querySelector(sel); };

  var el = {
    lights:   $('#progressList'),
    progText: $('#progressText'),
    quiz:     $('#quizView'),
    result:   $('#resultView')
  };

  var state;

  function reset() {
    state = {
      index: 0,
      // 每題紀錄：null 未作答 | { correct: bool, picked: 第一次選的索引 }
      records: Q.questions.map(function () { return null; })
    };
  }

  /* ---------- 進度燈號 ---------- */
  function renderLights() {
    el.lights.innerHTML = Q.questions.map(function (_, i) {
      var r = state.records[i], cls = 'light';
      if (r) cls += r.correct ? ' light--correct' : ' light--wrong';
      else if (i === state.index && !el.quiz.classList.contains('is-hidden')) cls += ' light--current';
      var label = '第 ' + (i + 1) + ' 題' + (r ? (r.correct ? '：答對' : '：答錯') : '');
      return '<li><span class="' + cls + '" aria-label="' + label + '">' + (i + 1) + '</span></li>';
    }).join('');

    var done = state.records.filter(Boolean).length;
    el.progText.textContent = '已完成 ' + done + '/' + Q.questions.length + ' 題';
  }

  /* ---------- 題目 ---------- */
  function renderQuestion() {
    var q = Q.questions[state.index];
    var n = state.index + 1;

    el.quiz.innerHTML =
      '<article class="q-card">' +
        '<div class="q-card__head">' +
          '<span class="section-tag section-tag--' + q.section + '">' + Q.config.sections[q.section] + '</span>' +
          '<span class="q-card__score">本題 ' + q.points + ' 分</span>' +
        '</div>' +
        '<p class="q-card__text"><span class="q-card__no">第 ' + n + ' 題　</span>' + q.text + '</p>' +
        (q.figure ? '<div class="q-card__figure">' + q.figure + '</div>' : '') +
        '<ul class="options">' +
          q.options.map(function (opt, i) {
            return '<li><button type="button" class="option" data-i="' + i + '">' +
                     '<span class="option__key">' + KEYS[i] + '</span>' +
                     '<span class="option__text">' + opt + '</span>' +
                     '<span class="option__mark" aria-hidden="true"></span>' +
                   '</button></li>';
          }).join('') +
        '</ul>' +
        '<div class="feedback-slot" aria-live="polite"></div>' +
      '</article>';

    el.quiz.querySelectorAll('.option').forEach(function (btn) {
      btn.addEventListener('click', function () { choose(+btn.dataset.i); });
    });

    renderLights();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function choose(i) {
    var q = Q.questions[state.index];
    var correct = i === q.answer;
    var firstTry = !state.records[state.index];

    if (firstTry) state.records[state.index] = { correct: correct, picked: i };

    var btns = el.quiz.querySelectorAll('.option');
    btns.forEach(function (b, j) {
      b.disabled = true;
      if (j === i) {
        b.classList.add(correct ? 'option--correct' : 'option--wrong');
        b.querySelector('.option__mark').textContent = correct ? '✔' : '✘';
      } else {
        b.classList.add('option--dim');
      }
    });

    showFeedback(correct, firstTry);
    renderLights();
  }

  function showFeedback(correct, firstTry) {
    var isLast = state.index === Q.questions.length - 1;
    var nextLabel = isLast ? '看成績 🎉' : '下一題 ➜';
    var html;

    if (correct) {
      html = '<div class="feedback feedback--correct">' +
               '<p class="feedback__msg">✔ 好棒！你答對了！</p>' +
               (firstTry ? '' : '<p class="feedback__note">（本題以第一次作答計分）</p>') +
               '<div class="feedback__actions"><button type="button" class="btn btn--next" data-act="next">' + nextLabel + '</button></div>' +
             '</div>';
    } else {
      html = '<div class="feedback feedback--wrong">' +
               '<p class="feedback__msg">✘ 答錯了，再想想看！</p>' +
               '<div class="feedback__actions">' +
                 '<button type="button" class="btn btn--retry" data-act="retry">↻ 重算</button>' +
                 '<button type="button" class="btn btn--next" data-act="next">' + nextLabel + '</button>' +
               '</div>' +
             '</div>';
    }

    var slot = el.quiz.querySelector('.feedback-slot');
    slot.innerHTML = html;
    slot.querySelectorAll('[data-act]').forEach(function (b) {
      b.addEventListener('click', function () {
        b.dataset.act === 'retry' ? retry() : next();
      });
    });
    slot.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function retry() {
    el.quiz.querySelectorAll('.option').forEach(function (b) {
      b.disabled = false;
      b.classList.remove('option--correct', 'option--wrong', 'option--dim');
      b.querySelector('.option__mark').textContent = '';
    });
    el.quiz.querySelector('.feedback-slot').innerHTML = '';
  }

  function next() {
    if (state.index < Q.questions.length - 1) {
      state.index++;
      renderQuestion();
    } else {
      showResult();
    }
  }

  /* ---------- 成績 ---------- */
  function showResult() {
    // 每題配分可不同（questions.js 的 points）
    var full = Q.questions.reduce(function (sum, q) { return sum + q.points; }, 0);
    var score = Q.questions.reduce(function (sum, q, i) {
      var r = state.records[i];
      return sum + (r && r.correct ? q.points : 0);
    }, 0);
    var cheer = Q.cheers.filter(function (c) { return score >= c.min; })[0];
    var wrong = [];
    state.records.forEach(function (r, i) { if (!r.correct) wrong.push(i); });

    el.quiz.classList.add('is-hidden');
    el.result.classList.remove('is-hidden');

    el.result.innerHTML =
      '<section class="result">' +
        '<div class="result__head">' +
          '<span class="result__star" aria-hidden="true">' + STAR_SVG + STAR_SVG + STAR_SVG + '</span>' +
          '<span class="result__label">你的分數</span>' +
          '<span class="result__score"><span class="result__score-num">' + score + '</span><small> / ' + full + ' 分</small></span>' +
        '</div>' +
        '<p class="result__cheer">' + cheer.text + '</p>' +
        (wrong.length
          ? '<p class="result__subtitle">答錯的題目（點題號看解答）</p>' +
            '<ul class="wrong-list">' + wrong.map(function (i) {
              return '<li><button type="button" class="wrong-list__btn" data-q="' + i + '">第 ' + (i + 1) + ' 題</button></li>';
            }).join('') + '</ul>' +
            '<div id="solutionBox"></div>'
          : '<p class="perfect">全部答對，沒有錯題！</p>') +
        '<div class="result__actions">' +
          '<button type="button" class="btn btn--green" id="restartBtn">↻ 再測一次</button>' +
        '</div>' +
      '</section>';

    el.result.querySelectorAll('.wrong-list__btn').forEach(function (b) {
      b.addEventListener('click', function () {
        el.result.querySelectorAll('.wrong-list__btn').forEach(function (x) { x.classList.remove('is-active'); });
        b.classList.add('is-active');
        renderSolution(+b.dataset.q);
      });
    });
    $('#restartBtn').addEventListener('click', start);

    if (wrong.length) {
      el.result.querySelector('.wrong-list__btn').classList.add('is-active');
      renderSolution(wrong[0]);
    }

    renderLights();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // 解答步驟：「說明：算式」→ 算式整段不拆開，放不下時整段換行
  function stepHTML(step) {
    var k = step.indexOf('：');
    if (k === -1) return '<li>' + step + '</li>';
    return '<li>' + step.slice(0, k + 1) +
           '<span class="solution__expr">' + step.slice(k + 1) + '</span></li>';
  }

  function renderSolution(i) {
    var q = Q.questions[i];
    var picked = state.records[i].picked;
    $('#solutionBox').innerHTML =
      '<div class="solution">' +
        '<h3 class="solution__title">第 ' + (i + 1) + ' 題　' + Q.config.sections[q.section] + '（' + q.points + ' 分）</h3>' +
        '<p class="solution__q">' + q.text + '</p>' +
        (q.figure ? '<div class="solution__figure">' + q.figure + '</div>' : '') +
        '<p class="solution__yours">你的答案：(' + KEYS[picked] + ') ' + q.options[picked] + '</p>' +
        '<ol class="solution__steps">' + q.steps.map(stepHTML).join('') + '</ol>' +
        '<p class="solution__answer">答：(' + KEYS[q.answer] + ') ' + q.result + '</p>' +
      '</div>';
  }

  function start() {
    reset();
    el.result.classList.add('is-hidden');
    el.result.innerHTML = '';
    el.quiz.classList.remove('is-hidden');
    renderQuestion();
  }

  start();
})(window.QUIZ);
