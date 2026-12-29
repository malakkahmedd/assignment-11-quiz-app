// true: the fixed 10 questions  |  false: fetch from the API
const USE_FIXED_QUESTIONS = true;

// [category, question, answers, index of correct answer]
const FIXED = [
  ["Science & Nature", "How many chromosomes are in your body cells?", ["24", "21", "22", "23"], 3],
  ["Science: Computers", "What does CPU stand for?", ["Central Process Unit", "Central Processing Unit", "Computer Personal Unit", "Central Processor Unit"], 1],
  ["Science & Nature", "Upwelling in the ocean provides colder nutrient rich water for plants and decomposers.", ["False", "True"], 1],
  ["Art", "Who painted the Sistine Chapel?", ["Raphael", "Leonardo da Vinci", "Pablo Picasso", "Michelangelo"], 3],
  ["Entertainment: Video Games", "Niko Bellic is the protagonist of Grand Theft Auto IV.", ["False", "True"], 1],
  ["Science: Computers", "What is the commonly used keyboard shortcut for the 'Copy' function on Windows OS?", ["Alt + X", "Ctrl + X", "Ctrl + C", "Alt + C"], 2],
  ["General Knowledge", "What do sailors call the front of a boat?", ["Starboard", "Bow", "Stern", "Port"], 1],
  ["Entertainment: Video Games", "Who in this list is one of the co-founders of Valve?", ["Gabe Newell", "Ray Ueno", "Marc Laidlaw", "Robin Walker"], 0],
  ["Entertainment: Music", "Who performed \"I Took A Pill In Ibiza\"?", ["Harry Styles", "Robbie Williams", "Mike Posner", "Avicii"], 2],
  ["Science & Nature", "What does DNA stand for?", ["Detoxic Acid", "Deoxyribogenetic Atoms", "Deoxyribonucleic Acid", "Deoxyribogenetic Acid"], 2],
];

const card = document.getElementById("card");
const form = document.getElementById("quizForm");
const screenBox = document.getElementById("screen");
const errorBox = document.getElementById("error");

function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

// The API returns entities like &quot;
function decode(text) {
  return new DOMParser().parseFromString(text, "text/html").body.textContent;
}

class Question {
  constructor(category, text, answers, correct) {
    this.category = category;
    this.text = text;
    this.answers = answers;
    this.correct = correct;
  }

  static fromApi(data) {
    const right = decode(data.correct_answer);
    const answers = data.incorrect_answers.map(decode);
    answers.splice(Math.floor(Math.random() * (answers.length + 1)), 0, right);
    return new Question(decode(data.category), decode(data.question), answers, answers.indexOf(right));
  }
}

class Sound {
  constructor() {
    this.context = new AudioContext();
  }

  play(notes) {
    notes.forEach((note, i) => {
      const oscillator = this.context.createOscillator();
      const gain = this.context.createGain();
      const start = this.context.currentTime + i * 0.15;
      oscillator.frequency.value = note;
      gain.gain.setValueAtTime(0.2, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.15);
      oscillator.connect(gain).connect(this.context.destination);
      oscillator.start(start);
      oscillator.stop(start + 0.15);
    });
  }
}

class Leaderboard {
  get scores() {
    try {
      return JSON.parse(localStorage.getItem("quizScores")) || [];
    } catch {
      return [];
    }
  }

  // returns true if this is a new high score
  add(name, percent) {
    const scores = this.scores;
    const isHigh = percent > 0 && (!scores.length || percent > scores[0].percent);
    scores.push({ name, percent });
    scores.sort((a, b) => b.percent - a.percent);
    localStorage.setItem("quizScores", JSON.stringify(scores.slice(0, 5)));
    return isHigh;
  }
}

class Quiz {
  constructor(name, difficulty, questions, sound) {
    this.name = name;
    this.difficulty = difficulty;
    this.questions = questions;
    this.sound = sound;
    this.index = 0;
    this.score = 0;
  }

  showQuestion() {
    const question = this.questions[this.index];
    const round = `${this.index + 1}/${this.questions.length}`;
    const level = this.difficulty[0].toUpperCase() + this.difficulty.slice(1);
    this.answered = false;

    screenBox.innerHTML = `
      <div class="row orb">
        <span class="progress-title"><i class="fa-solid fa-bolt"></i> PROGRESS</span>
        <span class="round">Round ${round}</span>
      </div>
      <div class="bar"><div style="width:${((this.index + 1) / this.questions.length) * 100}%"></div></div>
      <div class="row">
        <span class="badge"><i class="fa-solid fa-bookmark"></i> ${escapeHtml(question.category)}</span>
        <span class="badge green"><i class="fa-solid fa-face-smile"></i> ${level}</span>
        <span class="badge cyan orb"><i class="fa-solid fa-stopwatch"></i> <b id="time">15</b> s</span>
        <span class="badge pink orb"><i class="fa-solid fa-gamepad"></i> ${round}</span>
      </div>
      <h2 class="question">${escapeHtml(question.text)}</h2>
      <div class="answers">
        ${question.answers.map((answer, i) => `
          <button class="answer" data-index="${i}"><span>${i + 1}</span>${escapeHtml(answer)}</button>`).join("")}
      </div>
      <p class="hint"><i class="fa-regular fa-keyboard"></i> Press 1-${question.answers.length} to select</p>
      <div class="score"><p>SCORE</p><strong id="score" class="orb">${this.score}</strong></div>
    `;

    this.startTimer();
  }

  startTimer() {
    let seconds = 15;
    this.interval = setInterval(() => {
      seconds--;
      document.getElementById("time").textContent = seconds;
      if (seconds === 0) this.answer(-1);
    }, 1000);
  }

  // -1 means time is over
  answer(choice) {
    if (this.answered) return;
    this.answered = true;
    clearInterval(this.interval);

    const question = this.questions[this.index];
    const buttons = screenBox.querySelectorAll(".answer");
    buttons.forEach((button) => (button.disabled = true));
    buttons[question.correct].classList.add("correct");

    if (choice === question.correct) {
      this.score++;
      document.getElementById("score").textContent = this.score;
      this.sound.play([523, 784]);
    } else {
      if (choice >= 0) buttons[choice].classList.add("wrong");
      this.sound.play([220, 140]);
    }

    setTimeout(() => this.next(), 1500);
  }

  next() {
    card.classList.add("fade");
    setTimeout(() => {
      this.index++;
      if (this.index < this.questions.length) this.showQuestion();
      else this.showResult();
      card.classList.remove("fade");
    }, 300);
  }

  showResult() {
    const percent = Math.round((this.score / this.questions.length) * 100);
    const board = new Leaderboard();
    const isHigh = board.add(this.name, percent);

    screenBox.innerHTML = `
      <div class="result">
        <h2>QUIZ COMPLETE!</h2>
        <p class="total orb">${this.score}/${this.questions.length}</p>
        <p class="accuracy">${percent}% Accuracy</p>
        ${isHigh ? '<p class="high orb"><i class="fa-solid fa-star"></i> NEW HIGH SCORE!</p>' : ""}
        <div class="board">
          <h3><i class="fa-solid fa-trophy"></i> LEADERBOARD</h3>
          <ul>
            ${board.scores.map((item, i) => `
              <li><b class="orb">#${i + 1}</b>${escapeHtml(item.name)}<strong class="orb">${item.percent}%</strong></li>`).join("")}
          </ul>
        </div>
        <button class="btn" id="again"><i class="fa-solid fa-rotate-right"></i> Play Again</button>
      </div>
    `;

    document.getElementById("again").addEventListener("click", () => {
      currentQuiz = null;
      card.classList.remove("wide");
      screenBox.classList.add("hidden");
      form.classList.remove("hidden");
    });
  }
}

let currentQuiz = null;

async function getQuestions(amount) {
  if (USE_FIXED_QUESTIONS) {
    await new Promise((resolve) => setTimeout(resolve, 800));
    return FIXED.slice(0, amount).map((item) => new Question(...item));
  }

  const params = new URLSearchParams({
    amount,
    difficulty: document.getElementById("difficulty").value,
  });
  const category = document.getElementById("category").value;
  if (category) params.set("category", category);

  const response = await fetch(`https://opentdb.com/api.php?${params}`);
  if (response.status === 429) throw new Error("Wait 5 seconds, then try again.");
  const data = await response.json();
  if (data.response_code !== 0) throw new Error("Not enough questions, try another choice.");
  return data.results.map((item) => Question.fromApi(item));
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const sound = new Sound();
  const name = document.getElementById("playerName").value.trim() || "Player";
  const difficulty = document.getElementById("difficulty").value;
  const amount = Number(document.getElementById("amount").value) || 10;

  errorBox.textContent = "";
  form.classList.add("hidden");
  screenBox.classList.remove("hidden");
  screenBox.innerHTML = `<div class="loading"><i class="fa-solid fa-spinner fa-spin"></i>Loading questions...</div>`;

  try {
    const questions = await getQuestions(amount);
    currentQuiz = new Quiz(name, difficulty, questions, sound);
    card.classList.add("wide");
    currentQuiz.showQuestion();
  } catch (error) {
    errorBox.textContent = error.message;
    screenBox.classList.add("hidden");
    form.classList.remove("hidden");
  }
});

// one listener for all answer buttons (event delegation)
screenBox.addEventListener("click", (e) => {
  const button = e.target.closest(".answer");
  if (button) currentQuiz.answer(Number(button.dataset.index));
});

document.addEventListener("keydown", (e) => {
  if (!currentQuiz) return;
  const choice = Number(e.key) - 1;
  if (choice >= 0 && choice < screenBox.querySelectorAll(".answer").length) {
    currentQuiz.answer(choice);
  }
});